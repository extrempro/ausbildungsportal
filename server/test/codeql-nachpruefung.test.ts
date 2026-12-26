import assert from 'node:assert/strict';
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  renameSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { cookieName } from '../api';
import { erzeugeServer } from '../http';
import { ladeInhalte } from '../lernen/store';
import { parseThemaMarkdown } from '../lernen/parse';
import { admin, konto, ohneWechsel, sitzung, umgebung, type Umgebung } from './hilfe';

/** Nachprüfung der Änderungen aus den CodeQL-Meldungen: Cookie-Parser ohne Prototyp, SVG über einen Dateideskriptor lesen. */

// ---------- Cookie-Parser über den echten Webserver ----------

let server: Server;
let basis: string;
let u: Umgebung;
let gueltig: string;
let name: string;

before(async () => {
  const dist = mkdtempSync(join(tmpdir(), 'ap-dist-'));
  writeFileSync(join(dist, 'index.html'), '<!doctype html><title>Ausbildungsportal</title>');
  u = await umgebung();
  ohneWechsel(u.db, admin(u.db).id);
  const anna = konto(u.db, 'azubi', 'Anna');
  name = cookieName(u.cfg, 'sitzung');
  gueltig = sitzung(u, anna)[name];
  server = erzeugeServer(u.k, dist);
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  basis = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => server.close());

const ich = (cookie: string) => fetch(`${basis}/api/ich`, { headers: { cookie } });

test('Cookie: __proto__, constructor, prototype, toString, hasOwnProperty – kein Absturz, keine Anmeldung, Prototyp unverändert', async () => {
  for (const cookie of [
    '__proto__=x',
    '__proto__[ap_sitzung]=x',
    'constructor=y; prototype=z; toString=a; valueOf=b; hasOwnProperty=c',
    `__proto__=${gueltig}`,
    `constructor=${gueltig}`,
  ]) {
    const r = await ich(cookie);
    assert.equal(r.status, 401, cookie);
    await r.arrayBuffer();
  }
  assert.equal(
    ({} as Record<string, unknown>)[name],
    undefined,
    'Object.prototype nicht verschmutzt',
  );
  // daneben das echte Cookie: wird gefunden
  const r = await ich(`__proto__=x; constructor=y; ${name}=${gueltig}; toString=z`);
  assert.equal(r.status, 200);
  await r.arrayBuffer();
});

test('Cookie: doppelte Namen – der letzte gilt (wie bisher), kein Mischen', async () => {
  let r = await ich(`${name}=falsch; ${name}=${gueltig}`);
  assert.equal(r.status, 200);
  await r.arrayBuffer();
  r = await ich(`${name}=${gueltig}; ${name}=falsch`);
  assert.equal(r.status, 401);
  await r.arrayBuffer();
});

test('Cookie: leerer Name, nur „=“, ohne „=“, Leerzeichen, „=“ im Wert – kein Fehler, nichts wird angemeldet', async () => {
  for (const cookie of [
    '=x',
    ' =x',
    '=',
    ';;;',
    'ohnewert',
    `${name}`,
    `${name}=`,
    `${name}=${gueltig}=`,
    `x${name}=${gueltig}`,
  ]) {
    const r = await ich(cookie);
    assert.equal(r.status, 401, cookie);
    await r.arrayBuffer();
  }
  // Leerzeichen um Name und Wert werden entfernt
  const r = await ich(`  ${name}  =  ${gueltig}  `);
  assert.equal(r.status, 200);
  await r.arrayBuffer();
});

test('Cookie: sehr lange Werte und viele Namen – unterhalb der Kopfgrenze 401, darüber 431 vom Node-Server', async () => {
  let r = await ich(`${name}=${'a'.repeat(12_000)}`);
  assert.equal(r.status, 401);
  await r.arrayBuffer();
  r = await ich(Array.from({ length: 1500 }, (_, i) => `c${i}=v`).join('; '));
  assert.equal(r.status, 401);
  await r.arrayBuffer();
  r = await ich(`${name}=${'a'.repeat(70_000)}`).catch(() => null as unknown as Response);
  if (r) {
    assert.equal(r.status, 431);
    await r.arrayBuffer();
  }
  // der Server läuft danach weiter
  r = await ich(`${name}=${gueltig}`);
  assert.equal(r.status, 200);
  await r.arrayBuffer();
});

// ---------- SVG-Bilder der Lerninhalte ----------

const SVG = (text: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><text x="1" y="5">${text}</text></svg>`;

function paket(bild = 'bild.svg'): string {
  const dir = mkdtempSync(join(tmpdir(), 'lern-np-'));
  mkdirSync(join(dir, 'themen'));
  mkdirSync(join(dir, 'bilder'));
  writeFileSync(join(dir, 'meta.json'), JSON.stringify({ stand: '2026-11-01' }));
  writeFileSync(
    join(dir, 'themenfelder.json'),
    JSON.stringify([{ id: 'netz', icon: 'network', lernfelder: [], pruefung: [] }]),
  );
  writeFileSync(
    join(dir, 'themen', 'netz.md'),
    `---\ntitel: Netz\n---\n\nWorum es geht.\n\n## Aufbau {#aufbau}\n\n### Abbildung: Aufbau\n![Ein Beispielbild](${bild})\n`,
  );
  return dir;
}

const svgVon = (i: ReturnType<typeof ladeInhalte>) =>
  i.themenfelder[0]?.unterthemen[0]?.abbildungen[0]?.bilder[0]?.svg ?? '';
const fehlerText = (i: ReturnType<typeof ladeInhalte>) =>
  i.meldungen
    .filter((m) => m.level === 'fehler')
    .map((m) => m.text)
    .join(' | ');
const offeneFds = () => readdirSync('/proc/self/fd').length;

test('SVG: Pfadangaben wie ../, absolute Pfade, Unterordner, Großbuchstaben, Nullbyte werden schon beim Lesen der Markdown-Datei abgelehnt', () => {
  for (const datei of [
    '../geheim.svg',
    '../../etc/passwd.svg',
    '/etc/x.svg',
    'unter/bild.svg',
    'Bild.svg',
    'bild.svg/..',
    'bild.svg\u0000',
    '..svg/../x.svg',
    'bild.SVG',
    '%2e%2e%2fx.svg',
  ]) {
    const { thema, meldungen } = parseThemaMarkdown(
      `---\ntitel: T\n---\n\nW.\n\n## A {#a}\n\n### Abbildung: A\n![Beschreibung](${datei})\n`,
      'themen/t.md',
    );
    const bilder = thema.unterthemen[0]?.abbildungen[0]?.bilder ?? [];
    assert.equal(bilder.length, 0, datei);
    assert.ok(
      meldungen.some((m) => m.level === 'fehler'),
      datei,
    );
  }
  // auch über ladeInhalte: keine Datei außerhalb des Pakets wird gelesen
  const dir = paket('../geheim.svg');
  writeFileSync(join(dir, 'geheim.svg'), SVG('GEHEIM'));
  const i = ladeInhalte(dir);
  assert.doesNotMatch(JSON.stringify(i), /GEHEIM/);
});

test('SVG: Datei fehlt → Meldung „fehlt“, kein Absturz, kein offener Deskriptor', () => {
  const dir = paket();
  const vorher = offeneFds();
  const i = ladeInhalte(dir);
  assert.match(fehlerText(i), /bilder\/bild\.svg" fehlt/);
  assert.equal(svgVon(i), '');
  assert.equal(offeneFds(), vorher);
});

test('SVG: ordner „bilder“ fehlt ganz → Meldung, kein Absturz', () => {
  const dir = paket();
  rmSync(join(dir, 'bilder'), { recursive: true });
  const i = ladeInhalte(dir);
  assert.match(fehlerText(i), /fehlt/);
});

test('SVG: an Stelle der Datei ein Ordner → nur dieses Bild wird gemeldet, Deskriptor geschlossen', () => {
  const dir = paket();
  mkdirSync(join(dir, 'bilder', 'bild.svg'));
  const vorher = offeneFds();
  assert.match(fehlerText(ladeInhalte(dir)), /Bild nicht lesbar/);
  assert.equal(offeneFds(), vorher, 'Deskriptor nach dem Fehler geschlossen');
});

test('SVG: gültige Datei, Cache-Treffer und Fehlerfall lassen keinen Deskriptor offen (100 Durchläufe)', () => {
  const dir = paket();
  writeFileSync(join(dir, 'bilder', 'bild.svg'), SVG('Anna'));
  ladeInhalte(dir); // füllt den Cache
  const vorher = offeneFds();
  for (let n = 0; n < 100; n++) assert.match(svgVon(ladeInhalte(dir)), /Anna/);
  writeFileSync(join(dir, 'bilder', 'bild.svg'), 'kein svg');
  for (let n = 0; n < 100; n++) {
    utimesSync(join(dir, 'bilder', 'bild.svg'), new Date(), new Date(Date.now() + n * 1000 + 5000));
    assert.match(fehlerText(ladeInhalte(dir)), /Keine gültige SVG/);
  }
  assert.equal(offeneFds(), vorher);
});

test('SVG: Cache – neue Änderungszeit liest neu, gleiche Änderungszeit nimmt den Cache (wie vorher)', () => {
  const dir = paket();
  const pfad = join(dir, 'bilder', 'bild.svg');
  writeFileSync(pfad, SVG('Erste'));
  const t1 = new Date('2026-01-01T00:00:00Z');
  utimesSync(pfad, t1, t1);
  assert.match(svgVon(ladeInhalte(dir)), /Erste/);
  writeFileSync(pfad, SVG('Zweite'));
  utimesSync(pfad, t1, t1);
  assert.match(svgVon(ladeInhalte(dir)), /Erste/, 'gleiche mtime: Cache (bekannt, vorher genauso)');
  const t2 = new Date('2026-01-02T00:00:00Z');
  utimesSync(pfad, t2, t2);
  assert.match(svgVon(ladeInhalte(dir)), /Zweite/);
  // ungültige Datei kommt nicht in den Cache: danach wieder gültig mit gleicher mtime wird gelesen
  writeFileSync(pfad, 'kaputt');
  const t3 = new Date('2026-01-03T00:00:00Z');
  utimesSync(pfad, t3, t3);
  assert.match(fehlerText(ladeInhalte(dir)), /Keine gültige SVG/);
  writeFileSync(pfad, SVG('Dritte'));
  utimesSync(pfad, t3, t3);
  assert.match(svgVon(ladeInhalte(dir)), /Dritte/);
});

test('SVG: Datei wird ausgetauscht (umbenennen über die alte) – es wird die neue gelesen, Inhalt und mtime aus derselben Datei', () => {
  const dir = paket();
  const pfad = join(dir, 'bilder', 'bild.svg');
  writeFileSync(pfad, SVG('Alt'));
  utimesSync(pfad, new Date('2026-02-01T00:00:00Z'), new Date('2026-02-01T00:00:00Z'));
  assert.match(svgVon(ladeInhalte(dir)), /Alt/);
  const neu = join(dir, 'bilder', 'neu.tmp');
  writeFileSync(neu, SVG('Neu'));
  utimesSync(neu, new Date('2026-02-02T00:00:00Z'), new Date('2026-02-02T00:00:00Z'));
  renameSync(neu, pfad);
  assert.match(svgVon(ladeInhalte(dir)), /Neu/);
});

test('SVG: Symlink in bilder/ auf eine Datei außerhalb wird gefolgt (wie vorher) – Inhalt wird aber bereinigt', () => {
  const dir = paket();
  const aussen = mkdtempSync(join(tmpdir(), 'aussen-'));
  writeFileSync(
    join(aussen, 'fremd.svg'),
    `<svg viewBox="0 0 1 1" onload="alert(1)"><script>alert(2)</script><text>Fremd</text></svg>`,
  );
  symlinkSync(join(aussen, 'fremd.svg'), join(dir, 'bilder', 'bild.svg'));
  const svg = svgVon(ladeInhalte(dir));
  assert.match(
    svg,
    /Fremd/,
    'Symlinks werden weiterhin gefolgt – LERN_DIR ist Sache des Betreibers',
  );
  assert.doesNotMatch(svg, /script|onload/i);
  // Symlink auf eine Nicht-SVG-Datei außerhalb (z. B. /etc/passwd): kein Inhalt gelangt in die Ausgabe
  const dir2 = paket();
  symlinkSync('/etc/passwd', join(dir2, 'bilder', 'bild.svg'));
  const i2 = ladeInhalte(dir2);
  assert.equal(svgVon(i2), '');
  assert.doesNotMatch(JSON.stringify(i2), /root:/);
  assert.match(fehlerText(i2), /Keine gültige SVG/);
  // kaputter Symlink → „fehlt“
  const dir3 = paket();
  symlinkSync(join(aussen, 'gibtsnicht.svg'), join(dir3, 'bilder', 'bild.svg'));
  assert.match(fehlerText(ladeInhalte(dir3)), /fehlt/);
});
