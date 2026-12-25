import { timingSafeEqual } from 'node:crypto';
import { metriken } from './alarm';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { behandle, cookieName } from './api';
import { pruefeSitzung } from './sitzung';
import { TEAMS_EINBETTEN, teamsAktiv, teamsReiter } from './teams';
import type { Anfrage, Kontext } from './api';

/**
 * Webserver ohne Zusatzpakete: reicht /api an die API weiter und liefert sonst das gebaute Frontend aus.
 * Alle Pfade außerhalb von /api und den Dateien in dist liefern index.html (für die Seitenadressen der Oberfläche).
 */
const MAX_BODY = 256 * 1024;
/** nur hier darf eine Datei hochgeladen werden (Lerninhalte als ZIP) – etwas Luft über der Grenze, damit die API den Grund nennen kann */
const UPLOAD_PFAD = '/api/lernpakete/einreichungen';
const MAX_UPLOAD = 16 * 1024 * 1024;
/** … und hier: ein Foto oder eine Datei als Anhang an einem Bericht (die API erlaubt 5 MB) */
const ANHANG_PFAD = /^\/api\/azubis\/\d{1,12}\/berichte\/\d{4}-\d{2}-\d{2}\/anhaenge$/;
const MAX_ANHANG_UPLOAD = 8 * 1024 * 1024;
/** … und hier: eine PDF zum Einlesen – der Plan einer Berufsschule oder alte Berichte eines Azubis (die API erlaubt 10 MB) */
const PDF_PFAD = /^\/api\/(schulbloecke\/einlesen|azubis\/\d{1,12}\/einlesen)$/;
const MAX_PDF_UPLOAD = 11 * 1024 * 1024;

const TYPEN: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

function sicherheitsHeader(k: Kontext): Record<string, string> {
  return {
    // nur eigene Quellen: keine fremden Skripte, Schriften oder Bilder, keine Einbettung in fremde Seiten
    'Content-Security-Policy':
      "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; " +
      `object-src 'none'; base-uri 'none'; form-action 'self'; ${teamsAktiv(k) ? TEAMS_EINBETTEN : "frame-ancestors 'none'"}`,
    'X-Content-Type-Options': 'nosniff',
    // mit Teams-App darf das Portal in Teams eingebettet werden – dann gilt nur frame-ancestors (X-Frame-Options kennt keine Liste)
    ...(teamsAktiv(k) ? {} : { 'X-Frame-Options': 'DENY' }),
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
    // display-capture: „Bildschirmfoto aufnehmen“ beim Melden eines Fehlers – nur für das Portal selbst
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), display-capture=(self)',
    // auch für Unteradressen der Adresse des Portals (ASVS 5.0, 3.4.1) – andere Adressen der Firma betrifft das nicht
    ...(k.cfg.sicher ? { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' } : {}),
  };
}

function cookiesAus(header: string | undefined): Record<string, string> {
  // erst in eine Map – kein Name aus dem Header wird je als Eigenschaft geschrieben
  const paare = new Map<string, string>();
  for (const teil of (header ?? '').split(';')) {
    const i = teil.indexOf('=');
    if (i <= 0) continue;
    const name = teil.slice(0, i).trim();
    // solche Namen braucht kein Cookie des Portals – sie werden gar nicht erst übernommen
    if (name === '__proto__' || name === 'constructor' || name === 'prototype') continue;
    paare.set(name, teil.slice(i + 1).trim());
  }
  // ohne Prototyp: Namen wie „toString“ aus dem Header sind gewöhnliche Schlüssel
  return Object.assign(Object.create(null) as Record<string, string>, Object.fromEntries(paare));
}

function clientIp(k: Kontext, req: IncomingMessage): string {
  if (k.cfg.trustProxy) {
    // der letzte Eintrag stammt vom eigenen Reverse Proxy; frühere kann der Client frei erfinden
    const xff = String(req.headers['x-forwarded-for'] ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (xff.length) return xff[xff.length - 1];
  }
  return req.socket.remoteAddress ?? '';
}

/** Welche Art Körper die Anfrage hat und wie groß er sein darf – Dateien nur auf ihren Routen, sonst JSON bis 256 KB. */
function koerperArt(
  req: IncomingMessage,
  pfad: string,
): { typ: string; upload: boolean; grenze: number } {
  const typ = String(req.headers['content-type'] ?? '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  const anhang =
    req.method === 'POST' && ANHANG_PFAD.test(pfad) && typ === 'application/octet-stream';
  const pdf = req.method === 'POST' && PDF_PFAD.test(pfad) && typ === 'application/pdf';
  const upload =
    anhang || pdf || (req.method === 'POST' && pfad === UPLOAD_PFAD && typ === 'application/zip');
  return {
    typ,
    upload,
    grenze: anhang ? MAX_ANHANG_UPLOAD : pdf ? MAX_PDF_UPLOAD : upload ? MAX_UPLOAD : MAX_BODY,
  };
}

async function leseBody(req: IncomingMessage, pfad: string): Promise<unknown> {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined;
  const { typ, upload, grenze } = koerperArt(req, pfad);
  const teile: Buffer[] = [];
  let groesse = 0;
  for await (const stueck of req) {
    groesse += (stueck as Buffer).length;
    if (groesse > grenze) throw new Error('zu_gross');
    teile.push(stueck as Buffer);
  }
  if (groesse === 0) return undefined;
  if (upload) return Buffer.concat(teile);
  if (typ !== 'application/json') throw new Error('kein_json');
  return JSON.parse(Buffer.concat(teile).toString('utf8'));
}

function sende(
  res: ServerResponse,
  status: number,
  header: Record<string, string | string[]>,
  body?: string | Buffer,
): void {
  // jede Antwort mit Inhalt nennt ihren Typ samt Zeichensatz (ASVS 5.0, 4.1.1) – auch kurze Fehlertexte außerhalb der API
  if (body !== undefined && !Object.keys(header).some((n) => n.toLowerCase() === 'content-type')) {
    header = {
      ...header,
      'Content-Type':
        typeof body === 'string' && body.startsWith('{')
          ? 'application/json; charset=utf-8'
          : 'text/plain; charset=utf-8',
    };
  }
  res.writeHead(status, header);
  res.end(body);
}

async function api(
  k: Kontext,
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  basis: Record<string, string>,
): Promise<void> {
  // X-App-Version: Daran merkt eine noch geöffnete, ältere Oberfläche, dass der Server aktualisiert wurde
  const kopf = {
    ...basis,
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json; charset=utf-8',
    'X-App-Version': k.version,
  };
  // Große Körper (Dateien) nimmt der Server nur von angemeldeten Konten an und nie über die angekündigte Grenze hinaus –
  // sonst könnte jeder ohne Konto viele Megabyte in den Speicher legen, bevor die Anmeldung geprüft wird.
  const art = koerperArt(req, url.pathname);
  const ablehnen = (status: number, fehler: Record<string, string>) => {
    res.once('finish', () => req.destroy());
    sende(res, status, { ...kopf, Connection: 'close' }, JSON.stringify(fehler));
  };
  if (Number(req.headers['content-length'] ?? 0) > art.grenze)
    return ablehnen(413, { fehler: 'Anfrage zu groß' });
  if (art.upload) {
    const cookies = cookiesAus(req.headers.cookie);
    if (
      !pruefeSitzung(
        k.db,
        cookies[cookieName(k.cfg, 'sitzung')] ?? cookies[cookieName(k.cfg, 'teams')],
        k.jetzt(),
      )
    )
      return ablehnen(401, { fehler: 'Nicht angemeldet', code: 'anmeldung' });
  }
  let body: unknown;
  try {
    body = await leseBody(req, url.pathname);
  } catch (e) {
    const zuGross = e instanceof Error && e.message === 'zu_gross';
    return sende(
      res,
      zuGross ? 413 : 400,
      kopf,
      JSON.stringify({ fehler: zuGross ? 'Anfrage zu groß' : 'Anfrage muss gültiges JSON sein' }),
    );
  }
  const headers: Record<string, string | undefined> = {};
  for (const [name, wert] of Object.entries(req.headers))
    headers[name] = Array.isArray(wert) ? wert.join(', ') : wert;
  const anfrage: Anfrage = {
    methode: req.method ?? 'GET',
    pfad: url.pathname,
    query: url.searchParams,
    headers,
    cookies: cookiesAus(req.headers.cookie),
    body,
    ip: clientIp(k, req),
  };
  const a = await behandle(k, anfrage);
  const extra: Record<string, string | string[]> = {};
  if (a.cookies?.length) extra['Set-Cookie'] = a.cookies;
  if (a.sitzungEnde) extra['X-Sitzung-Ende'] = a.sitzungEnde;
  if (a.redirect)
    return sende(res, a.status, {
      ...basis,
      'Cache-Control': 'no-store',
      Location: a.redirect,
      ...extra,
    });
  if (a.text) {
    return sende(
      res,
      a.status,
      {
        ...basis,
        'Cache-Control': 'private, no-store',
        'Content-Type': a.text.typ,
        ...(a.text.dateiname
          ? { 'Content-Disposition': `inline; filename="${a.text.dateiname}"` }
          : {}),
      },
      a.text.inhalt,
    );
  }
  if (a.bild) {
    // Profilbilder dürfen kurz im Browser bleiben; Anhänge an Berichten nicht (ASVS 14.3.2)
    return sende(
      res,
      a.status,
      {
        ...basis,
        'Cache-Control': a.bild.vertraulich ? 'private, no-store' : 'private, max-age=3600',
        'Content-Type': a.bild.typ,
        'Content-Length': String(a.bild.inhalt.length),
        'X-Content-Type-Options': 'nosniff',
      },
      a.bild.inhalt,
    );
  }
  if (a.datei) {
    // Dateiname: einmal nur mit einfachen Zeichen (für alte Browser), einmal vollständig nach RFC 5987
    const einfach = a.datei.dateiname
      .normalize('NFD')
      .replace(/[^\x20-\x7e]/g, '')
      .replace(/["\\]/g, '');
    return sende(
      res,
      a.status,
      {
        ...basis,
        'Cache-Control': 'private, no-store',
        'Content-Type': a.datei.typ,
        'Content-Length': String(a.datei.inhalt.length),
        'Content-Disposition': `attachment; filename="${einfach}"; filename*=UTF-8''${encodeURIComponent(a.datei.dateiname)}`,
        ...extra,
      },
      a.datei.inhalt,
    );
  }
  sende(res, a.status, { ...kopf, ...extra }, JSON.stringify(a.body ?? {}));
}

function datei(
  res: ServerResponse,
  methode: string,
  pfad: string,
  basis: Record<string, string>,
  cache: string,
): void {
  res.writeHead(200, {
    ...basis,
    'Content-Type': TYPEN[extname(pfad).toLowerCase()] ?? 'application/octet-stream',
    'Content-Length': String(statSync(pfad).size),
    'Cache-Control': cache,
  });
  if (methode === 'HEAD') res.end();
  else createReadStream(pfad).pipe(res);
}

export function erzeugeServer(k: Kontext, distDir: string): Server {
  const wurzel = resolve(distDir);
  return createServer((req, res) => {
    const basis = sicherheitsHeader(k);
    let url: URL;
    try {
      url = new URL(req.url ?? '/', 'http://x');
    } catch {
      return sende(res, 400, basis, 'Ungültige Adresse');
    }
    // Reiter der Teams-App: eine eigene kleine Seite, die als einzige in Teams eingebettet werden darf
    if (url.pathname === '/teams/app' && (req.method === 'GET' || req.method === 'HEAD')) {
      // mit Anmeldung über Teams nur, wenn die Bibliothek von Microsoft mitgebaut ist (dist/teams/teams.js)
      const r = teamsReiter(
        k,
        url.searchParams.get('ziel'),
        Boolean(teamsAktiv(k)) && existsSync(join(wurzel, 'teams', 'teams.js')),
        url.searchParams.has('abgemeldet'),
      );
      const { 'X-Frame-Options': _ohne, ...ohneRahmenverbot } = basis;
      return sende(
        res,
        200,
        {
          ...ohneRahmenverbot,
          'Content-Security-Policy': r.csp,
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
        },
        req.method === 'HEAD' ? undefined : r.html,
      );
    }
    // Messwerte für Zabbix/Prometheus – nur mit METRIKEN_TOKEN, sonst gibt es den Pfad nicht
    if (url.pathname === '/metrics') {
      const token = k.cfg.metrikenToken;
      if (!token || req.method !== 'GET') return sende(res, 404, basis, 'Nicht gefunden');
      const gesendet = Buffer.from(String(req.headers.authorization ?? ''));
      const erwartet = Buffer.from(`Bearer ${token}`);
      if (gesendet.length !== erwartet.length || !timingSafeEqual(gesendet, erwartet))
        return sende(res, 401, { ...basis, 'WWW-Authenticate': 'Bearer' }, 'Nicht angemeldet');
      return sende(
        res,
        200,
        {
          ...basis,
          'Content-Type': 'text/plain; version=0.0.4; charset=utf-8',
          'Cache-Control': 'no-store',
        },
        metriken(k),
      );
    }
    if (url.pathname.startsWith('/api/')) {
      api(k, req, res, url, basis).catch((e) => {
        k.log(`Unerwarteter Fehler: ${e instanceof Error ? (e.stack ?? e.message) : String(e)}`);
        if (!res.headersSent) sende(res, 500, basis, '{"fehler":"Interner Fehler"}');
        else res.end();
      });
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD')
      return sende(res, 405, basis, 'Methode nicht erlaubt');

    let pfad: string;
    try {
      pfad = normalize(join(wurzel, decodeURIComponent(url.pathname)));
    } catch {
      return sende(res, 400, basis, 'Ungültige Adresse');
    }
    // nie aus dem dist-Ordner heraus
    const innerhalb = pfad === wurzel || pfad.startsWith(wurzel + sep);
    if (
      innerhalb &&
      pfad !== wurzel &&
      existsSync(pfad) &&
      statSync(pfad).isFile() &&
      !pfad.endsWith('index.html')
    ) {
      // Dateien unter /assets tragen einen Hash im Namen und dürfen lange im Cache bleiben
      return datei(
        res,
        req.method,
        pfad,
        basis,
        url.pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
      );
    }
    if (url.pathname.startsWith('/assets/')) return sende(res, 404, basis, 'Nicht gefunden');
    // Browser fragen von sich aus nach /favicon.ico – dafür gibt es nur das SVG
    if (url.pathname === '/favicon.ico') return sende(res, 404, basis, 'Nicht gefunden');
    const index = join(wurzel, 'index.html');
    if (!existsSync(index)) {
      return sende(
        res,
        503,
        { ...basis, 'Content-Type': 'text/plain; charset=utf-8' },
        'Die Oberfläche ist noch nicht gebaut: npm run build',
      );
    }
    // index.html nie cachen – sonst sieht der Browser nach einem Update die alte Version
    datei(res, req.method, index, basis, 'no-store');
  });
}
