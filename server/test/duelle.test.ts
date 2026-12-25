import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { pruefeMemory } from '../duelle';
import { vergissLernpakete } from '../lernen';
import type { BenutzerZeile } from '../typen';
import { admin, koerper, konto, ohneWechsel, ruf, sitzung, umgebung } from './hilfe';

const NETZ = `---
titel: Netzwerkgrundlagen
---

Wie Daten durch ein Netz kommen.

## Dienste {#dienste}

### Kernbegriffe
- **DHCP:** Vergibt Geräten im Netz automatisch eine IP-Adresse.
- **DNS:** Übersetzt Namen in IP-Adressen.
- **Router:** Verbindet verschiedene Netze.
- **Switch:** Verbindet Geräte im selben Netz.
- **Firewall:** Lässt nur erlaubten Datenverkehr durch.
- **Backup:** Sicherungskopie von Daten.
- **VLAN:** Teilt ein physisches Netz in logische Netze.
`;

function inhalte(): string {
  const dir = mkdtempSync(join(tmpdir(), 'duell-'));
  const p = join(dir, 'technik');
  mkdirSync(join(p, 'themen'), { recursive: true });
  writeFileSync(
    join(p, 'paket.json'),
    JSON.stringify({
      titel: 'Technik-Grundlagen',
      quelle: 'Beispielquelle',
      lizenz: 'CC BY-SA 4.0',
    }),
  );
  writeFileSync(join(p, 'meta.json'), JSON.stringify({ stand: '2026-11-01' }));
  writeFileSync(
    join(p, 'themenfelder.json'),
    JSON.stringify([{ id: 'netz', icon: 'network', lernfelder: [], pruefung: [] }]),
  );
  writeFileSync(join(p, 'themen', 'netz.md'), NETZ);
  return dir;
}

async function welt() {
  vergissLernpakete();
  const u = await umgebung({ LERN_DIR: inhalte() });
  const chef = admin(u.db);
  ohneWechsel(u.db, chef.id);
  const ausbilder = konto(u.db, 'ausbilder', 'Petra Lang');
  const bea = konto(u.db, 'beauftragter', 'Bea Auft');
  const anna = konto(u.db, 'azubi', 'Anna Azubi');
  const ben = konto(u.db, 'azubi', 'Ben Beispiel');
  const clara = konto(u.db, 'azubi', 'Clara Muster');
  const david = konto(u.db, 'azubi', 'David Probe');
  const emma = konto(u.db, 'azubi', 'Emma Test');
  const mia = konto(u.db, 'azubi', 'Mia Maler');
  const r = async (wer: BenutzerZeile, m: string, p: string, body?: unknown) => {
    const a = await ruf(u, m, p, { cookies: sitzung(u, wer), body });
    return { status: a.status, b: koerper(a) as Record<string, any> };
  };
  const beruf = async (bezeichnung: string) =>
    (
      await r(ausbilder, 'POST', '/api/stammdaten/berufe', {
        bezeichnung,
        fachrichtung: '',
        regeldauerMonate: 36,
        lernpaket: 'technik',
      })
    ).b.beruf.id as number;
  const technik = await beruf('Mechatroniker');
  const anderer = await beruf('Elektroniker');
  for (const [a, b] of [
    [anna, technik],
    [ben, technik],
    [clara, technik],
    [david, technik],
    [emma, technik],
    [mia, anderer],
  ] as const) {
    assert.equal(
      (
        await r(ausbilder, 'PUT', `/api/azubis/${a.id}/profil`, {
          ausbildungsbeginn: '2025-08-01',
          berufId: b,
          ausbilderId: ausbilder.id,
        })
      ).status,
      200,
    );
  }
  assert.equal((await r(chef, 'PUT', '/api/regal/einstellung', { an: true })).status, 200);
  const dabei = async (...wer: BenutzerZeile[]) => {
    for (const x of wer) {
      assert.equal((await r(x, 'POST', '/api/regal', {})).status, 200);
      assert.equal((await r(x, 'PUT', '/api/duelle/teilnahme', { an: true })).status, 200);
    }
  };
  const weiter = (ms: number) => (u.uhr.jetzt = new Date(u.uhr.jetzt.getTime() + ms));
  const glocke = async (wer: BenutzerZeile) =>
    (
      (await r(wer, 'GET', '/api/aktivitaeten')).b.gruppen as { art: string; akteurName: string }[]
    ).filter((g) => g.art.startsWith('duell_'));
  return { u, chef, ausbilder, bea, anna, ben, clara, david, emma, mia, r, dabei, weiter, glocke };
}

test('Duelle: nur wer mitmacht und denselben Beruf hat, sieht andere und kann herausfordern', async () => {
  const w = await welt();
  // ohne Regal geht es nicht
  assert.equal((await w.r(w.anna, 'PUT', '/api/duelle/teilnahme', { an: true })).status, 409);
  assert.equal((await w.r(w.anna, 'GET', '/api/duelle')).b.regal, false);
  await w.r(w.anna, 'POST', '/api/regal', {});
  assert.equal((await w.r(w.anna, 'GET', '/api/duelle')).b.dabei, false);
  await w.dabei(w.ben, w.mia);
  // Anna macht nicht mit: sie sieht niemanden, und Ben sieht sie nicht
  assert.deepEqual((await w.r(w.anna, 'GET', '/api/duelle')).b.mitspieler, []);
  assert.deepEqual((await w.r(w.ben, 'GET', '/api/duelle')).b.mitspieler, []);
  assert.equal(
    (await w.r(w.anna, 'POST', '/api/duelle', { gegen: w.ben.id, spiel: 'sprint', feld: 'alle' }))
      .status,
    409,
  );
  assert.equal((await w.r(w.anna, 'PUT', '/api/duelle/teilnahme', { an: true })).status, 200);
  const sicht = (await w.r(w.anna, 'GET', '/api/duelle')).b;
  assert.deepEqual(
    sicht.mitspieler.map((m: { name: string }) => m.name),
    ['Ben Beispiel'],
    'Mia hat einen anderen Beruf',
  );
  assert.deepEqual(sicht.felder, [{ id: 'netz', titel: 'Netzwerkgrundlagen' }]);
  // Mia ist für Anna nicht da
  assert.equal(
    (await w.r(w.anna, 'POST', '/api/duelle', { gegen: w.mia.id, spiel: 'sprint', feld: 'alle' }))
      .status,
    404,
  );
  assert.equal(
    (await w.r(w.anna, 'POST', '/api/duelle', { gegen: w.ben.id, spiel: 'schach', feld: 'alle' }))
      .status,
    400,
  );
  assert.equal(
    (
      await w.r(w.anna, 'POST', '/api/duelle', {
        gegen: w.ben.id,
        spiel: 'sprint',
        feld: 'gibt-es-nicht',
      })
    ).status,
    400,
  );
  // andere Rollen haben hier nichts
  for (const x of [w.ausbilder, w.bea, w.chef])
    assert.equal((await w.r(x, 'GET', '/api/duelle')).status, 403);
});

test('Duelle: Zeit-Sprint – gleiche Fragen, Server zählt, Glocke ohne Namen, Pokal, Tropfen, danach gelöscht', async () => {
  const w = await welt();
  await w.dabei(w.anna, w.ben, w.mia);
  const neu = await w.r(w.anna, 'POST', '/api/duelle', {
    gegen: w.ben.id,
    spiel: 'sprint',
    feld: 'alle',
  });
  assert.equal(neu.status, 200);
  const id = neu.b.neu as number;
  assert.equal(neu.b.duelle[0].stand, 'spielen', 'wer herausfordert, kann sofort spielen');
  // nur ein Duell je Paar – auch andersherum
  assert.equal(
    (await w.r(w.anna, 'POST', '/api/duelle', { gegen: w.ben.id, spiel: 'memory', feld: 'alle' }))
      .status,
    409,
  );
  assert.equal(
    (await w.r(w.ben, 'POST', '/api/duelle', { gegen: w.anna.id, spiel: 'sprint', feld: 'alle' }))
      .status,
    409,
  );

  // Glocke nur für Ben, ohne handelnde Person; Betreuende sehen nichts
  assert.deepEqual(
    (await w.glocke(w.ben)).map((g) => [g.art, g.akteurName]),
    [['duell_neu', '']],
  );
  assert.deepEqual(await w.glocke(w.anna), []);
  assert.deepEqual(await w.glocke(w.ausbilder), []);
  assert.equal((await w.r(w.ben, 'GET', '/api/duelle')).b.duelle[0].stand, 'einladung');
  // nichts geht per Teams oder E-Mail hinaus
  assert.equal(
    (w.u.db.prepare('SELECT COUNT(*) AS n FROM benachrichtigung_warte').get() as { n: number }).n,
    0,
  );

  // ein fremdes Duell gibt es nicht – auch nicht für Mia, die mitmacht
  for (const [m, p] of [
    ['GET', ''],
    ['POST', '/start'],
    ['POST', '/annehmen'],
    ['DELETE', ''],
  ] as const)
    assert.equal(
      (await w.r(w.mia, m, `/api/duelle/${id}${p}`, m === 'POST' ? {} : undefined)).status,
      404,
      `${m} ${p}`,
    );

  // Anna spielt
  const a = await w.r(w.anna, 'POST', `/api/duelle/${id}/start`, {});
  assert.equal(a.status, 200);
  assert.equal(a.b.fragen.length, 7);
  assert.equal(
    (await w.r(w.anna, 'POST', `/api/duelle/${id}/start`, {})).status,
    409,
    'ein zweiter Start geht nicht',
  );
  const fragen = a.b.fragen as { richtig: string; optionen: string[] }[];
  const antworten = (n: number) =>
    fragen
      .map((f, i) => (i < n ? f.richtig : f.optionen.find((o) => o !== f.richtig)!))
      .slice(0, n + 1);
  w.weiter(30_000);
  assert.equal(
    (await w.r(w.anna, 'POST', `/api/duelle/${id}/ergebnis`, { antworten: ['x', 1] })).status,
    400,
  );
  const nachAnna = await w.r(w.anna, 'POST', `/api/duelle/${id}/ergebnis`, {
    antworten: antworten(4),
  });
  assert.equal(nachAnna.b.stand, 'warten');
  assert.equal(nachAnna.b.ergebnis, null, 'Punkte erst, wenn beide fertig sind');
  assert.equal(
    (await w.r(w.anna, 'POST', `/api/duelle/${id}/ergebnis`, { antworten: antworten(5) })).status,
    409,
    'nur einmal',
  );
  assert.equal(
    (await w.r(w.anna, 'DELETE', `/api/duelle/${id}`)).status,
    200,
    'nicht angenommen: zurückziehen geht noch',
  );
});

test('Duelle: ablehnen, zurückziehen, annehmen; Ergebnis für beide, dann gelöscht', async () => {
  const w = await welt();
  await w.dabei(w.anna, w.ben);
  const fordere = async () =>
    (await w.r(w.anna, 'POST', '/api/duelle', { gegen: w.ben.id, spiel: 'sprint', feld: 'netz' })).b
      .neu as number;

  // ablehnen ohne Grund
  let id = await fordere();
  assert.equal((await w.r(w.ben, 'DELETE', `/api/duelle/${id}`)).status, 200);
  assert.deepEqual((await w.r(w.anna, 'GET', '/api/duelle')).b.duelle, []);

  id = await fordere();
  assert.equal(
    (await w.r(w.anna, 'POST', `/api/duelle/${id}/annehmen`, {})).status,
    409,
    'die eigene Herausforderung nimmt man nicht an',
  );
  assert.equal((await w.r(w.ben, 'POST', `/api/duelle/${id}/annehmen`, {})).b.stand, 'spielen');
  assert.equal(
    (await w.r(w.ben, 'DELETE', `/api/duelle/${id}`)).status,
    409,
    'angenommen: läuft bis zum Ende',
  );

  const a = (await w.r(w.anna, 'POST', `/api/duelle/${id}/start`, {})).b;
  const b = (await w.r(w.ben, 'POST', `/api/duelle/${id}/start`, {})).b;
  assert.deepEqual(a.fragen, b.fragen, 'beide bekommen dieselben Fragen in derselben Reihenfolge');
  const richtig = (n: number) =>
    (a.fragen as { richtig: string }[]).slice(0, n).map((f) => f.richtig);
  await w.r(w.anna, 'POST', `/api/duelle/${id}/ergebnis`, { antworten: richtig(5) });
  const ende = await w.r(w.ben, 'POST', `/api/duelle/${id}/ergebnis`, {
    antworten: [...richtig(3), 'falsch'],
  });
  assert.equal(ende.b.stand, 'ergebnis');
  assert.deepEqual(ende.b.ergebnis, {
    ich: { punkte: 3 },
    er: { punkte: 5 },
    ausgang: 'niederlage',
    pokal: false,
  });
  const annas = (await w.r(w.anna, 'GET', `/api/duelle/${id}`)).b;
  assert.deepEqual(annas.ergebnis, {
    ich: { punkte: 5 },
    er: { punkte: 3 },
    ausgang: 'sieg',
    pokal: true,
  });
  // Glocke „Ergebnis da“ für Anna (Ben hat es gerade selbst gesehen) – ohne Punkte, ohne Namen
  assert.deepEqual(
    (await w.glocke(w.anna)).map((g) => [g.art, g.akteurName]),
    [['duell_ergebnis', '']],
  );

  // Regal: beide 3 Tropfen fürs Mitmachen, Anna einen Sprint-Pokal
  const ra = (await w.r(w.anna, 'GET', '/api/regal')).b;
  const rb = (await w.r(w.ben, 'GET', '/api/regal')).b;
  assert.equal(ra.herkunft.duelle, 3);
  assert.equal(rb.herkunft.duelle, 3);
  assert.deepEqual(ra.pokale, { sprint: 1, memory: 0 });
  assert.deepEqual(rb.pokale, { sprint: 0, memory: 0 });

  // angesehen: erst bei beiden weg
  assert.equal((await w.r(w.anna, 'POST', `/api/duelle/${id}/gesehen`, {})).status, 200);
  assert.equal((await w.r(w.ben, 'GET', `/api/duelle/${id}`)).status, 200);
  assert.equal((await w.r(w.ben, 'POST', `/api/duelle/${id}/gesehen`, {})).status, 200);
  assert.equal((await w.r(w.anna, 'GET', `/api/duelle/${id}`)).status, 404);
  assert.equal((w.u.db.prepare('SELECT COUNT(*) AS n FROM duell').get() as { n: number }).n, 0);
  // Revanche geht sofort wieder
  assert.equal(
    (await w.r(w.ben, 'POST', '/api/duelle', { gegen: w.anna.id, spiel: 'sprint', feld: 'netz' }))
      .status,
    200,
  );
});

test('Duelle: Memory – Züge werden nachgespielt, weniger Züge gewinnen, sonst die Zeit', async () => {
  const karten = [
    { paar: 'a', art: 'begriff' },
    { paar: 'b', art: 'begriff' },
    { paar: 'a', art: 'erklaerung' },
    { paar: 'b', art: 'erklaerung' },
  ];
  assert.equal(
    pruefeMemory(karten, [
      [0, 2],
      [1, 3],
    ]),
    2,
  );
  assert.equal(
    pruefeMemory(karten, [
      [0, 1],
      [0, 2],
      [1, 3],
    ]),
    3,
  );
  assert.throws(() => pruefeMemory(karten, [[0, 2]]), /noch nicht alle Paare/);
  assert.throws(
    () =>
      pruefeMemory(karten, [
        [0, 2],
        [0, 2],
        [1, 3],
      ]),
    /Ungültige/,
    'ein gefundenes Paar zählt nicht noch einmal',
  );
  assert.throws(() => pruefeMemory(karten, [[0, 0]]), /Ungültige/);
  assert.throws(() => pruefeMemory(karten, [[0, 9]]), /Ungültige/);

  const w = await welt();
  await w.dabei(w.anna, w.ben);
  const id = (
    await w.r(w.anna, 'POST', '/api/duelle', { gegen: w.ben.id, spiel: 'memory', feld: 'alle' })
  ).b.neu as number;
  const spiele = async (wer: BenutzerZeile, extra: number, ms: number) => {
    const k = (await w.r(wer, 'POST', `/api/duelle/${id}/start`, {})).b.karten as {
      paar: string;
      art: string;
    }[];
    assert.equal(k.length, 12);
    const zuege: number[][] = [];
    // ein paar Fehlversuche, dann alle Paare
    for (let i = 0; i < extra; i++)
      zuege.push([0, k.findIndex((x, j) => j > 0 && x.paar !== k[0].paar)]);
    for (const p of new Set(k.map((x) => x.paar)))
      zuege.push([
        k.findIndex((x) => x.paar === p && x.art === 'begriff'),
        k.findIndex((x) => x.paar === p && x.art === 'erklaerung'),
      ]);
    w.weiter(ms);
    return w.r(wer, 'POST', `/api/duelle/${id}/ergebnis`, { zuege });
  };
  await spiele(w.anna, 2, 90_000);
  const ende = (await spiele(w.ben, 2, 60_000)).b;
  assert.deepEqual(ende.ergebnis.ich, { zuege: 8, ms: 60_000 });
  assert.equal(ende.ergebnis.ausgang, 'sieg', 'gleich viele Züge – Ben war schneller');
  assert.deepEqual((await w.r(w.ben, 'GET', '/api/regal')).b.pokale, { sprint: 0, memory: 1 });
});

test('Duelle: Frist, liegen gelassene Runde, höchstens 3 offen, Aussteigen löscht alles', async () => {
  const w = await welt();
  await w.dabei(w.anna, w.ben, w.clara, w.david, w.emma);
  const fordere = (von: BenutzerZeile, gegen: BenutzerZeile) =>
    w.r(von, 'POST', '/api/duelle', { gegen: gegen.id, spiel: 'sprint', feld: 'alle' });
  assert.equal((await fordere(w.anna, w.ben)).status, 200);
  assert.equal((await fordere(w.anna, w.clara)).status, 200);
  assert.equal((await fordere(w.anna, w.david)).status, 200);
  const voll = await fordere(w.anna, w.emma);
  assert.equal(voll.status, 409);
  assert.match(voll.b.fehler, /3 Duelle offen/);
  assert.match((await fordere(w.emma, w.anna)).b.fehler, /Anna hat gerade schon 3 Duelle offen/);
  assert.equal(
    (await w.r(w.emma, 'GET', '/api/duelle')).b.mitspieler.find(
      (m: { name: string }) => m.name === 'Anna Azubi',
    ).grund,
    'voll',
  );

  // Frist: nach 3 Tagen ist ein nicht zu Ende gespieltes Duell verfallen – auch wenn eine Seite schon gespielt hat
  const ids = (
    (await w.r(w.anna, 'GET', '/api/duelle')).b.duelle as { id: number; gegner: { name: string } }[]
  ).map((d) => d.id);
  const id = ids[0];
  await w.r(w.anna, 'POST', `/api/duelle/${id}/start`, {});
  await w.r(w.anna, 'POST', `/api/duelle/${id}/ergebnis`, { antworten: [] });
  w.weiter(3 * 86_400_000 + 60_000);
  assert.deepEqual((await w.r(w.anna, 'GET', '/api/duelle')).b.duelle, []);
  assert.equal(
    (await w.r(w.anna, 'GET', '/api/regal')).b.herkunft.duelle,
    0,
    'verfallen: keine Tropfen',
  );

  // liegen gelassen: Die Zeit läuft ab, die Runde zählt als nicht beendet (0 richtig)
  const neu = (await fordere(w.anna, w.ben)).b.neu as number;
  const f = (await w.r(w.ben, 'POST', `/api/duelle/${neu}/start`, {})).b.fragen as {
    richtig: string;
  }[];
  await w.r(w.anna, 'POST', `/api/duelle/${neu}/start`, {});
  w.weiter(3 * 60_000);
  assert.equal(
    (await w.r(w.anna, 'POST', `/api/duelle/${neu}/ergebnis`, { antworten: [f[0].richtig] }))
      .status,
    409,
    'zu spät',
  );
  const d = (await w.r(w.ben, 'GET', `/api/duelle/${neu}`)).b;
  assert.equal(d.stand, 'ergebnis');
  assert.equal(d.ergebnis.ausgang, 'keiner', 'ohne richtige Antwort kein Pokal');

  // aussteigen: alle eigenen Duelle sind gelöscht, und man ist für andere nicht mehr da
  await fordere(w.clara, w.anna);
  assert.equal((await w.r(w.anna, 'PUT', '/api/duelle/teilnahme', { an: false })).status, 200);
  assert.equal(
    (
      w.u.db
        .prepare('SELECT COUNT(*) AS n FROM duell WHERE von = ? OR gegen = ?')
        .get(w.anna.id, w.anna.id) as { n: number }
    ).n,
    0,
  );
  assert.ok(
    !(await w.r(w.ben, 'GET', '/api/duelle')).b.mitspieler.some(
      (m: { name: string }) => m.name === 'Anna Azubi',
    ),
  );
  // Regal löschen nimmt Duelle mit
  await fordere(w.ben, w.clara);
  assert.equal((await w.r(w.clara, 'DELETE', '/api/regal')).status, 200);
  assert.equal(
    (
      w.u.db
        .prepare('SELECT COUNT(*) AS n FROM duell WHERE von = ? OR gegen = ?')
        .get(w.clara.id, w.clara.id) as { n: number }
    ).n,
    0,
  );
});
