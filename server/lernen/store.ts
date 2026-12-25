import { closeSync, existsSync, fstatSync, openSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BILD_DATEI, ID_MUSTER, parseThemaMarkdown } from './parse';
import { parsePlaner, PLANER_DATEI } from './planer';
import type { Planer } from './planer';
import type {
  AblaufSzenario,
  Bild,
  KatalogEintrag,
  Meldung,
  Meta,
  Themenfeld,
  Zusatz,
} from './typen';

export interface Inhalte {
  themenfelder: Themenfeld[];
  meta: Meta;
  umbenennungen: Record<string, string>;
  /** Planer für das Prüfungsvorhaben (planer.md) – null, wenn das Paket keinen hat */
  planer: Planer | null;
  meldungen: Meldung[];
}

const DATUM = /^\d{4}-\d{2}-\d{2}$/;

function leseJson<T>(pfad: string, datei: string, meldungen: Meldung[]): T | null {
  if (!existsSync(pfad)) {
    meldungen.push({ level: 'fehler', datei, text: 'Datei fehlt' });
    return null;
  }
  try {
    return JSON.parse(readFileSync(pfad, 'utf8')) as T;
  } catch (e) {
    meldungen.push({ level: 'fehler', datei, text: `Ungültiges JSON: ${(e as Error).message}` });
    return null;
  }
}

/**
 * Liest alle Inhalte aus dem Inhaltsordner.
 * `vorher` ist der zuletzt gültige Stand: Hat eine Themen-Datei Fehler, wird – falls vorhanden –
 * ihre letzte gültige Fassung weiterverwendet.
 */
export function ladeInhalte(dir: string, vorher?: Inhalte | null): Inhalte {
  const meldungen: Meldung[] = [];

  const meta = leseJson<Meta>(join(dir, 'meta.json'), 'meta.json', meldungen) ?? { stand: '' };
  if (!meta.stand || !DATUM.test(meta.stand)) {
    meldungen.push({
      level: 'fehler',
      datei: 'meta.json',
      text: '"stand" fehlt oder ist kein Datum im Format JJJJ-MM-TT',
    });
  }

  const katalog =
    leseJson<KatalogEintrag[]>(join(dir, 'themenfelder.json'), 'themenfelder.json', meldungen) ??
    [];
  const umbenennungen =
    (existsSync(join(dir, 'umbenennungen.json'))
      ? leseJson<Record<string, string>>(
          join(dir, 'umbenennungen.json'),
          'umbenennungen.json',
          meldungen,
        )
      : {}) ?? {};

  const themenDir = join(dir, 'themen');
  const dateien = existsSync(themenDir)
    ? readdirSync(themenDir).filter((f) => f.endsWith('.md'))
    : [];
  const katalogIds = new Set<string>();

  const themenfelder: Themenfeld[] = [];
  for (const eintrag of katalog) {
    const datei = `themen/${eintrag.id}.md`;
    if (!eintrag.id || !ID_MUSTER.test(eintrag.id)) {
      meldungen.push({
        level: 'fehler',
        datei: 'themenfelder.json',
        text: `Ungültige Themenfeld-ID "${eintrag.id}"`,
      });
      continue;
    }
    if (katalogIds.has(eintrag.id)) {
      meldungen.push({
        level: 'fehler',
        datei: 'themenfelder.json',
        text: `Themenfeld "${eintrag.id}" doppelt`,
      });
      continue;
    }
    katalogIds.add(eintrag.id);

    const pfad = join(dir, datei);
    if (!existsSync(pfad)) {
      meldungen.push({ level: 'fehler', datei, text: 'Markdown-Datei zum Katalogeintrag fehlt' });
      const alt = vorher?.themenfelder.find((t) => t.id === eintrag.id);
      if (alt) themenfelder.push(alt);
      continue;
    }

    const { thema, meldungen: m } = parseThemaMarkdown(readFileSync(pfad, 'utf8'), datei);
    const zusatz = thema.zusatz.map((z) => ({
      ...ladeAblauf(dir, z, datei, m),
      zu: z.zu.map((ref) => (ref.includes('.') ? ref : `${eintrag.id}.${ref}`)),
    }));
    const bilder = new BildCache(dir, datei, m);
    for (const u of thema.unterthemen)
      for (const a of u.abbildungen) a.bilder.forEach((b) => bilder.fuelle(b));
    for (const z of zusatz) {
      for (const a of z.abschnitte) {
        a.bilder.forEach((b) => bilder.fuelle(b));
        for (const k of a.karten) if (k.bild) bilder.fuelle(k.bild);
      }
    }
    meldungen.push(...m);

    const feld: Themenfeld = {
      id: eintrag.id,
      titel: thema.titel || eintrag.id,
      icon: eintrag.icon || 'book-open',
      lernfelder: eintrag.lernfelder || [],
      pruefung: eintrag.pruefung || [],
      worum: thema.worum,
      unterthemen: thema.unterthemen,
      fehler: thema.fehler,
      links: thema.links,
      zusatz,
    };

    const hatFehler = m.some((x) => x.level === 'fehler');
    const alt = vorher?.themenfelder.find((t) => t.id === eintrag.id);
    themenfelder.push(hatFehler && alt ? alt : feld);
  }

  for (const f of dateien) {
    const id = f.replace(/\.md$/, '');
    if (!katalogIds.has(id)) {
      meldungen.push({
        level: 'fehler',
        datei: `themen/${f}`,
        text: 'Kein Eintrag in themenfelder.json',
      });
    }
  }

  pruefeUmbenennungen(umbenennungen, themenfelder, meldungen);
  pruefeUngenutzteBilder(dir, themenfelder, meldungen);
  pruefeZuVerweise(themenfelder, meldungen);

  // Planer (freiwillig): mit Fehlern gilt – falls vorhanden – die zuletzt gültige Fassung weiter
  let planer: Planer | null = null;
  if (existsSync(join(dir, PLANER_DATEI))) {
    const r = parsePlaner(readFileSync(join(dir, PLANER_DATEI), 'utf8'));
    meldungen.push(...r.meldungen);
    planer = r.planer ?? vorher?.planer ?? null;
  }

  return { themenfelder, meta, umbenennungen, planer, meldungen };
}

/** Zeichenreferenzen in einem Attributwert auflösen (`&#115;`, `&#x73;`, `&colon;` …) – so liest sie der Browser. */
function entitaetenAufloesen(s: string): string {
  const benannt: Record<string, string> = {
    colon: ':',
    tab: '\t',
    newline: '\n',
    sol: '/',
    lpar: '(',
    rpar: ')',
    amp: '&',
  };
  return s
    .replace(/&#x([0-9a-f]+);?/gi, (_, h: string) =>
      String.fromCodePoint(Math.min(parseInt(h, 16), 0x10ffff)),
    )
    .replace(/&#(\d+);?/g, (_, d: string) => String.fromCodePoint(Math.min(Number(d), 0x10ffff)))
    .replace(/&([a-z]+);/gi, (ganz, n: string) =>
      Object.hasOwn(benannt, n.toLowerCase()) ? benannt[n.toLowerCase()] : ganz,
    );
}

/**
 * Entfernt aus einer SVG alles Ausführbare: <script>, <foreignObject>, eingebettete Dokumente und Stilblöcke,
 * Event-Attribute (on…), Verweise nach außen und Adressen mit javascript:, vbscript: oder data: –
 * auch wenn sie mit Zeichenreferenzen geschrieben sind (`java&#115;cript:`). Die Grafiken werden direkt ins HTML
 * eingebettet, damit sie die Farben von Hell- und Dunkelmodus übernehmen. Zusätzlich verbietet die CSP jedes Skript
 * im Seitentext – dieser Filter ist die erste von zwei Schutzschichten. Am Ende bleibt nur, was auf der Positivliste
 * steht (`nurSvg`): ein <svg>-Element mit erlaubten Elementen und Attributen.
 *
 * Jede Regel läuft, bis sich nichts mehr ändert: Sonst ließe sich ein Verbot aus Teilen zusammensetzen,
 * die erst nach dem Entfernen zueinanderfinden (`<scr<script></script>ipt>`, `javajavascript:script:`).
 */
export function bereinigeSvg(roh: string): string {
  const regeln: [RegExp, string][] = [
    [/<\?xml[^>]*\?>/gi, ''],
    [/<!DOCTYPE[^>]*>/gi, ''],
    [/<!--[\s\S]*?(?:-->|$)/g, ''],
    // ganze Blöcke samt Inhalt; das Ende-Tag darf Leerzeichen und Angaben enthalten (`</script foo>`)
    [/<script\b[\s\S]*?(?:<\/script\b[^>]*>|$)/gi, ''],
    [/<foreignObject\b[\s\S]*?(?:<\/foreignObject\b[^>]*>|$)/gi, ''],
    // eingebettete Dokumente und Stilblöcke (`<iframe srcdoc>`, `<style>@import …`) – in den Grafiken nie nötig
    [/<(iframe|frame|embed|object|style)\b[\s\S]*?(?:<\/\1\b[^>]*>|$)/gi, ''],
    // übrig gebliebene einzelne Tags dieser Art
    [/<\/?(?:script|foreignObject|iframe|frame|embed|object|style)\b[^>]*>/gi, ''],
    // Event-Attribute, auch direkt nach dem Tag-Namen oder einem Schrägstrich (`<svg/onload=…>`)
    [/[\s/]on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, ' '],
    // Verweise: nur Sprungmarken in der eigenen Grafik (#…) bleiben
    [/\s(?:xlink:)?href\s*=\s*("(?!#)[^"]*"|'(?!#)[^']*'|(?!["'#])[^\s>]+)/gi, ''],
  ];
  // gefährliche Adressen in Attributwerten, auch in Stilangaben (`style="fill:url(javascript:…)"`) – Text bleibt unberührt
  const gefaehrlich = /(?:java|vb)script\s*:|data\s*:/gi;
  const werte = /=\s*("[^"]*"|'[^']*'|[^\s>"']+)/g;
  // so, wie der Browser den Wert liest: Zeichenreferenzen aufgelöst, Steuerzeichen und Leerraum entfernt
  const gelesen = (wert: string) =>
    entitaetenAufloesen(wert).replace(/[\u0000-\u0020\u007f]+/g, '');
  let s = roh.replace(/^\uFEFF/, '');
  for (let vorher = ''; vorher !== s;) {
    vorher = s;
    for (const [muster, ersatz] of regeln) s = s.replace(muster, ersatz);
    // mit Zeichenreferenzen verschleiert: den ganzen Wert leeren
    s = s.replace(werte, (wert) =>
      wert.includes('&') && /(?:java|vb)script:|data:/i.test(gelesen(wert))
        ? '=""'
        : wert.replace(gefaehrlich, ''),
    );
  }
  return nurSvg(s);
}

/** Was in einer Grafik vorkommen darf – alles andere fällt weg (Positivliste, Sicherheitsprüfung 05.12.2026, P9). */
const SVG_ELEMENTE = new Set(
  'svg g defs symbol use path rect circle ellipse line polyline polygon text tspan title desc marker lineargradient radialgradient stop clippath mask pattern'.split(
    ' ',
  ),
);
const SVG_ATTRIBUTE = new Set(
  (
    'id class x y x1 y1 x2 y2 cx cy r rx ry dx dy fx fy width height d points viewbox xmlns xmlns:xlink version preserveaspectratio transform ' +
    'fill fill-opacity fill-rule stroke stroke-width stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin stroke-miterlimit stroke-opacity opacity color ' +
    'text-anchor dominant-baseline alignment-baseline baseline-shift font-family font-size font-weight font-style text-decoration letter-spacing word-spacing textlength lengthadjust rotate ' +
    'marker-start marker-mid marker-end markerwidth markerheight markerunits refx refy orient offset stop-color stop-opacity gradientunits gradienttransform spreadmethod ' +
    'clip-path clip-rule clippathunits mask maskunits maskcontentunits patternunits patterntransform patterncontentunits pathlength vector-effect paint-order shape-rendering text-rendering ' +
    'display visibility href xlink:href role aria-label aria-hidden aria-labelledby aria-describedby focusable lang xml:space'
  ).split(' '),
);

/**
 * Lässt von einer Grafik nur übrig, was eine Grafik braucht: das eine <svg>-Element mit erlaubten Elementen und Attributen.
 * Alles davor und danach, jedes andere Element (`<meta>`, `<form>`, `<a>`, `<img>` …) und jedes andere Attribut fällt weg;
 * Text bleibt Text. Die Grafik wird aus den erkannten Teilen neu geschrieben – was sich nicht als Tag lesen lässt, kann
 * deshalb im Browser auch keins werden.
 */
function nurSvg(roh: string): string {
  const anfang = roh.search(/<svg[\s/>]/i);
  const ende = roh.toLowerCase().lastIndexOf('</svg');
  if (anfang < 0 || ende < anfang) return '';
  const s = roh.slice(anfang, roh.indexOf('>', ende) < 0 ? roh.length : roh.indexOf('>', ende) + 1);
  const text = (t: string) => t.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const tag = /<(\/?)([a-zA-Z][^\s/>]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
  const attribut = /([^\s"'<>/=]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s"'>]+))?/g;
  let aus = '';
  let pos = 0;
  for (let m = tag.exec(s); m; m = tag.exec(s)) {
    aus += text(s.slice(pos, m.index));
    pos = m.index + m[0].length;
    const [, zu, name, rest] = m;
    if (!SVG_ELEMENTE.has(name.toLowerCase())) continue;
    if (zu) {
      aus += `</${name}>`;
      continue;
    }
    let attribute = '';
    for (let a = attribut.exec(rest); a; a = attribut.exec(rest)) {
      const n = a[1].toLowerCase();
      if (!SVG_ATTRIBUTE.has(n) || a[2] === undefined) continue;
      const wert = /^["']/.test(a[2]) ? a[2].slice(1, -1) : a[2];
      const gelesen = entitaetenAufloesen(wert).replace(/[\u0000-\u0020\u007f]+/g, '');
      // Verweise nur auf Sprungmarken in der eigenen Grafik; url(…) ebenso
      if ((n === 'href' || n === 'xlink:href') && !gelesen.startsWith('#')) continue;
      if (/(?:java|vb)script:|data:/i.test(gelesen) || /url\((?!["']?#)/i.test(gelesen)) continue;
      attribute += ` ${a[1]}="${wert.replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}"`;
    }
    aus += `<${name}${attribute}${/\/\s*$/.test(rest) ? '/' : ''}>`;
  }
  return (aus + text(s.slice(pos))).trim();
}

class BildCache {
  private static cache = new Map<string, { mtime: number; svg: string }>();
  constructor(
    private dir: string,
    private datei: string,
    private meldungen: Meldung[],
  ) {}

  fuelle(b: Bild): void {
    const pfad = join(this.dir, 'bilder', b.datei);
    // einmal öffnen, dann Stand und Inhalt aus derselben Datei – kein Prüfen-dann-Lesen über den Namen
    let fd: number;
    try {
      fd = openSync(pfad, 'r');
    } catch {
      this.meldungen.push({
        level: 'fehler',
        datei: this.datei,
        text: `Bild "bilder/${b.datei}" fehlt`,
      });
      return;
    }
    let mtime: number;
    let inhalt: string | null = null;
    try {
      mtime = fstatSync(fd).mtimeMs;
      const alt = BildCache.cache.get(pfad);
      if (alt && alt.mtime === mtime) {
        b.svg = alt.svg;
        return;
      }
      inhalt = readFileSync(fd, 'utf8');
    } catch {
      // z. B. ein Ordner an Stelle der Datei: nur dieses Bild melden, nicht das ganze Paket
      this.meldungen.push({
        level: 'fehler',
        datei: `bilder/${b.datei}`,
        text: 'Bild nicht lesbar',
      });
      return;
    } finally {
      closeSync(fd);
    }
    const svg = bereinigeSvg(inhalt);
    if (!/^<svg[\s>]/i.test(svg) || !/viewBox=/.test(svg)) {
      this.meldungen.push({
        level: 'fehler',
        datei: `bilder/${b.datei}`,
        text: 'Keine gültige SVG (muss mit <svg …> beginnen und eine viewBox haben)',
      });
      return;
    }
    BildCache.cache.set(pfad, { mtime, svg });
    b.svg = svg;
  }
}

/** "zu: …" im Zusatzwissen muss auf vorhandene Unterthemen zeigen. */
function pruefeZuVerweise(felder: Themenfeld[], meldungen: Meldung[]): void {
  const vorhanden = new Set(felder.flatMap((f) => f.unterthemen.map((u) => `${f.id}.${u.id}`)));
  for (const f of felder) {
    for (const z of f.zusatz) {
      for (const ref of z.zu) {
        if (!vorhanden.has(ref)) {
          meldungen.push({
            level: 'fehler',
            datei: `themen/${f.id}.md`,
            text: `Zusatz "${z.titel}": "zu: ${ref}" – dieses Unterthema gibt es nicht`,
          });
        }
      }
    }
  }
}

function pruefeUngenutzteBilder(dir: string, felder: Themenfeld[], meldungen: Meldung[]): void {
  const ordner = join(dir, 'bilder');
  if (!existsSync(ordner)) return;
  const genutzt = new Set<string>();
  for (const f of felder) {
    for (const u of f.unterthemen)
      for (const a of u.abbildungen) for (const b of a.bilder) genutzt.add(b.datei);
    for (const z of f.zusatz) {
      for (const a of z.abschnitte) {
        for (const b of a.bilder) genutzt.add(b.datei);
        for (const k of a.karten) if (k.bild) genutzt.add(k.bild.datei);
      }
    }
  }
  for (const d of readdirSync(ordner)) {
    if (!d.endsWith('.svg')) continue;
    if (!BILD_DATEI.test(d)) {
      meldungen.push({
        level: 'fehler',
        datei: `bilder/${d}`,
        text: 'Dateiname ungültig (erlaubt: a–z, 0–9, -, Endung .svg)',
      });
    } else if (!genutzt.has(d)) {
      meldungen.push({
        level: 'warnung',
        datei: `bilder/${d}`,
        text: 'Bild wird nirgends verwendet',
      });
    }
  }
}

function ladeAblauf(dir: string, z: Zusatz, datei: string, meldungen: Meldung[]): Zusatz {
  if (z.typ !== 'ablauf' || !z.ablaufDatei) return z;
  const rel = `zusatz/${z.ablaufDatei}`;
  const daten = leseJson<{ szenarien: AblaufSzenario[] }>(join(dir, rel), rel, meldungen);
  if (!daten) {
    meldungen.push({
      level: 'fehler',
      datei,
      text: `Zusatz "${z.titel}": Ablauf-Datei ${rel} nicht lesbar`,
    });
    return z;
  }
  const fehler = (text: string) => meldungen.push({ level: 'fehler', datei: rel, text });
  if (!Array.isArray(daten.szenarien) || !daten.szenarien.length) {
    fehler('"szenarien" fehlt oder ist leer');
    return z;
  }
  daten.szenarien.forEach((s, si) => {
    const wo = `Szenario ${si + 1} (${s.id || 'ohne id'})`;
    if (!s.id || !s.label) fehler(`${wo}: "id" und "label" sind Pflicht`);
    const n = Array.isArray(s.geraete) ? s.geraete.length : 0;
    if (n < 2) fehler(`${wo}: mindestens zwei Geräte nötig`);
    if (
      s.spalten !== undefined &&
      (!Array.isArray(s.spalten) ||
        s.spalten.length !== 3 ||
        s.spalten.some((x) => typeof x !== 'string'))
    ) {
      fehler(`${wo}: "spalten" muss genau drei Texte enthalten`);
    }
    const r = Array.isArray(s.regeln) ? s.regeln.length : 0;
    if (!Array.isArray(s.schritte) || !s.schritte.length) {
      fehler(`${wo}: keine Schritte`);
      return;
    }
    s.schritte.forEach((st, i) => {
      const w = `${wo}, Schritt ${i + 1}`;
      if (!st.titel || !st.text) fehler(`${w}: "titel" und "text" sind Pflicht`);
      if (
        !Array.isArray(st.aktiv) ||
        st.aktiv.some((a) => !Number.isInteger(a) || a < 0 || a >= n)
      ) {
        fehler(`${w}: "aktiv" verweist auf ein Gerät außerhalb 0–${n - 1}`);
      }
      if (typeof st.position !== 'number' || st.position < 0 || st.position > n - 1) {
        fehler(`${w}: "position" muss zwischen 0 und ${n - 1} liegen`);
      }
      if (
        st.regel !== undefined &&
        (!Number.isInteger(st.regel) || st.regel < 0 || st.regel >= r)
      ) {
        fehler(`${w}: "regel" verweist auf eine Regel außerhalb 0–${r - 1}`);
      }
      if (!Array.isArray(st.zeilen)) fehler(`${w}: "zeilen" fehlt`);
      else if (st.zeilen.some((z) => !Array.isArray(z) || z.length !== 4))
        fehler(`${w}: jede Zeile in "zeilen" braucht vier Werte [Feld, Quelle, Ziel, hervorheben]`);
      if (
        st.ziele !== undefined &&
        (!Array.isArray(st.ziele) || st.ziele.some((a) => !Number.isInteger(a) || a < 0 || a >= n))
      ) {
        fehler(`${w}: "ziele" verweist auf ein Gerät außerhalb 0–${n - 1}`);
      }
      if (st.tabelle !== undefined) {
        const t = st.tabelle;
        if (!t || !t.titel || !Array.isArray(t.kopf) || !Array.isArray(t.zeilen))
          fehler(`${w}: "tabelle" braucht titel, kopf und zeilen`);
        else {
          if (t.zeilen.some((z) => !Array.isArray(z) || z.length !== t.kopf.length))
            fehler(`${w}: Tabelle "${t.titel}" – jede Zeile braucht ${t.kopf.length} Spalten`);
          if (
            t.neu !== undefined &&
            (!Array.isArray(t.neu) ||
              t.neu.some((x) => !Number.isInteger(x) || x < 0 || x >= t.zeilen.length))
          ) {
            fehler(`${w}: Tabelle "${t.titel}" – "neu" verweist auf eine Zeile, die es nicht gibt`);
          }
        }
      }
    });
  });
  return { ...z, szenarien: daten.szenarien };
}

function pruefeUmbenennungen(
  map: Record<string, string>,
  felder: Themenfeld[],
  meldungen: Meldung[],
): void {
  const vorhanden = new Set<string>();
  for (const f of felder) {
    for (const u of f.unterthemen) vorhanden.add(`${f.id}.${u.id}`);
    for (const z of f.zusatz) vorhanden.add(`${f.id}.${z.id}`);
  }
  for (const [alt, neu] of Object.entries(map)) {
    const wo = { level: 'fehler' as const, datei: 'umbenennungen.json' };
    if (!vorhanden.has(neu))
      meldungen.push({ ...wo, text: `Ziel-ID "${neu}" (von "${alt}") existiert nicht` });
    if (neu in map)
      meldungen.push({ ...wo, text: `Kette oder Kreis: "${alt}" → "${neu}" → "${map[neu]}"` });
    if (alt === neu) meldungen.push({ ...wo, text: `"${alt}" verweist auf sich selbst` });
  }
}

/** Alle Lernstand-IDs mit Hash, z. B. "netzwerkgrundlagen.subnetting". */
export function unterthemaIndex(
  inhalte: Inhalte,
): Map<string, { hash: string; keinHinweis: boolean }> {
  const m = new Map<string, { hash: string; keinHinweis: boolean }>();
  for (const f of inhalte.themenfelder) {
    for (const u of f.unterthemen)
      m.set(`${f.id}.${u.id}`, { hash: u.hash, keinHinweis: u.keinHinweis });
  }
  return m;
}

export function zusatzIds(inhalte: Inhalte): Set<string> {
  const s = new Set<string>();
  for (const f of inhalte.themenfelder) for (const z of f.zusatz) s.add(`${f.id}.${z.id}`);
  return s;
}

export function inhaltsStand(inhalte: Inhalte) {
  let mitInhalt = 0;
  let geruest = 0;
  let befuellt = 0;
  for (const f of inhalte.themenfelder) {
    const n = f.unterthemen.filter((u) => u.hatInhalt).length;
    mitInhalt += n;
    geruest += f.unterthemen.length - n;
    if (n > 0) befuellt++;
  }
  return {
    stand: inhalte.meta.stand,
    themenfelder: inhalte.themenfelder.length,
    befuellt,
    unterthemenMitInhalt: mitInhalt,
    unterthemenGeruest: geruest,
  };
}
