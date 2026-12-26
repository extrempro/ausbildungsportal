import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GraphFehler } from '../teams';
import type { BenutzerZeile } from '../typen';
import { admin, koerper, konto, ohneWechsel, ruf, sitzung, umgebung } from './hilfe';

const ENTRA = {
  ENTRA_TENANT_ID: '11111111-2222-4333-8444-555555555555',
  ENTRA_CLIENT_ID: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
  ENTRA_CLIENT_SECRET: 'geheim',
};

async function welt(env: Record<string, string> = {}) {
  const u = await umgebung(env);
  ohneWechsel(u.db, admin(u.db).id);
  const w = {
    u,
    chef: admin(u.db),
    petra: konto(u.db, 'ausbilder', 'Petra Lang'),
    olaf: konto(u.db, 'ausbilder', 'Olaf Berg'),
    bea: konto(u.db, 'beauftragter', 'Bea Auft'),
    anna: konto(u.db, 'azubi', 'Anna Azubi'),
  };
  return w;
}
type Welt = Awaited<ReturnType<typeof welt>>;
const als = (w: Welt, wer: BenutzerZeile) => sitzung(w.u, wer);
const mehrere = (w: Welt, wer: BenutzerZeile, body: unknown) =>
  ruf(w.u, 'POST', '/api/konten/mehrere', { cookies: als(w, wer), body });
const status = (a: { body?: unknown }) =>
  (koerper(a as never).zeilen as { status: string; grund?: string }[]).map(
    (z) => z.status + (z.grund ? `: ${z.grund}` : ''),
  );

test('Mehrere Konten: Prüflauf speichert nichts, Anlegen überspringt fehlerhafte, doppelte und vorhandene Zeilen', async () => {
  const w = await welt();
  const zeilen = [
    { anzeigename: 'Ben Beispiel', anmeldename: 'Ben.Beispiel@firma.test', rolle: 'azubi' },
    { anzeigename: 'Cem Kaya', anmeldename: 'cem.kaya@firma.test', rolle: 'beauftragter' },
    { anzeigename: 'Dana Dorn', anmeldename: 'dana.dorn@firma', rolle: 'azubi' },
    { anzeigename: 'Ben B.', anmeldename: 'ben.beispiel@firma.test', rolle: 'azubi' },
    { anzeigename: 'Anna', anmeldename: w.anna.anmeldename, rolle: 'azubi' },
    { anzeigename: 'Ida Ilse', anmeldename: 'ida@firma.test', rolle: 'ausbilder' },
    { anzeigename: '', anmeldename: 'leer@firma.test', rolle: 'azubi' },
  ];
  const vorher = (w.u.db.prepare('SELECT COUNT(*) AS n FROM benutzer').get() as { n: number }).n;
  const p = await mehrere(w, w.petra, { pruefen: true, zeilen });
  assert.equal(p.status, 200);
  assert.deepEqual(status(p), [
    'neu',
    'neu',
    'fehler: Der Anmeldename muss der Entra-Anmeldename sein, z. B. vorname.nachname@firma.de',
    'doppelt: steht schon in Zeile 1',
    'vorhanden: gibt es schon',
    'fehler: Diese Rolle vergibt nur der Super-Admin',
    'fehler: Name fehlt',
  ]);
  assert.equal(
    (w.u.db.prepare('SELECT COUNT(*) AS n FROM benutzer').get() as { n: number }).n,
    vorher,
    'der Prüflauf legt nichts an',
  );

  const r = await mehrere(w, w.petra, { zeilen });
  assert.equal(r.status, 201);
  assert.equal(koerper(r).angelegt, 2);
  assert.deepEqual(status(r).slice(0, 2), ['angelegt', 'angelegt']);
  const ben = w.u.db
    .prepare("SELECT * FROM benutzer WHERE anmeldename = 'ben.beispiel@firma.test'")
    .get() as unknown as BenutzerZeile;
  assert.deepEqual(
    [ben.anzeigename, ben.rolle, ben.anmeldung, ben.erstellt_von],
    ['Ben Beispiel', 'azubi', 'entra', w.petra.id],
  );
  // wie beim einzelnen Anlegen: Petra ist gleich zuständig
  assert.equal(
    (
      w.u.db
        .prepare('SELECT ausbilder_id AS a FROM azubi_profil WHERE benutzer_id = ?')
        .get(ben.id) as { a: number }
    ).a,
    w.petra.id,
  );
  const protokoll = koerper(await ruf(w.u, 'GET', '/api/protokoll', { cookies: als(w, w.chef) }))
    .eintraege as { aktion: string }[];
  assert.equal(protokoll.filter((e) => e.aktion === 'konto_angelegt').length >= 2, true);

  // ein zweiter Lauf mit denselben Zeilen legt nichts doppelt an
  const nochmal = await mehrere(w, w.petra, { zeilen: zeilen.slice(0, 2) });
  assert.equal(nochmal.status, 200);
  assert.deepEqual(status(nochmal), ['vorhanden: gibt es schon', 'vorhanden: gibt es schon']);
});

test('Mehrere Konten: Grenzen und Rechte', async () => {
  const w = await welt();
  const eine = { anzeigename: 'X', anmeldename: 'x@firma.test', rolle: 'azubi' };
  assert.equal((await mehrere(w, w.petra, { zeilen: [] })).status, 400);
  assert.equal((await mehrere(w, w.petra, { zeilen: 'x' })).status, 400);
  assert.equal(
    (
      await mehrere(w, w.petra, {
        zeilen: Array.from({ length: 51 }, (_, i) => ({
          ...eine,
          anmeldename: `x${i}@firma.test`,
        })),
      })
    ).status,
    400,
  );
  for (const wer of [w.bea, w.anna])
    assert.equal((await mehrere(w, wer, { zeilen: [eine] })).status, 403, wer.rolle);
  // Super-Admins nur einzeln (Startpasswort)
  assert.deepEqual(
    status(await mehrere(w, w.chef, { pruefen: true, zeilen: [{ ...eine, rolle: 'admin' }] })),
    ['fehler: Super-Admins einzeln anlegen'],
  );
  // der Super-Admin darf Ausbilder anlegen, aber keine Abteilung setzen
  assert.deepEqual(
    status(await mehrere(w, w.chef, { pruefen: true, zeilen: [{ ...eine, rolle: 'ausbilder' }] })),
    ['neu'],
  );
  assert.equal(
    (
      await ruf(w.u, 'POST', '/api/konten/mehrere', {
        cookies: als(w, w.petra),
        body: { zeilen: [eine] },
        origin: 'https://fremd.test',
      })
    ).status,
    403,
  );
});

test('Mehrere Konten: Beauftragte gleich in eine Abteilung eintragen – gesperrte Abteilungen bleiben gesperrt', async () => {
  const w = await welt();
  const c = als(w, w.petra);
  const werkstatt = koerper(
    await ruf(w.u, 'POST', '/api/abteilungen', {
      cookies: c,
      body: { name: 'Werkstatt', beauftragte: [w.bea.id] },
    }),
  ).abteilung.id as number;
  const lager = koerper(
    await ruf(w.u, 'POST', '/api/abteilungen', { cookies: c, body: { name: 'Lager' } }),
  ).abteilung.id as number;
  // Anna ist Olafs Azubi und hat einen Einsatz im Lager: Petra darf die Personen dort nicht ändern
  assert.equal(
    (
      await ruf(w.u, 'PUT', `/api/azubis/${w.anna.id}/profil`, {
        cookies: als(w, w.olaf),
        body: { ausbildungsbeginn: '2025-08-01', ausbilderId: w.olaf.id, urlaubstage: 30 },
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await ruf(w.u, 'POST', `/api/azubis/${w.anna.id}/plan`, {
        cookies: als(w, w.olaf),
        body: { art: 'einsatz', von: '2026-11-09', bis: '2026-11-30', abteilungId: lager },
      })
    ).status,
    201,
  );

  const r = await mehrere(w, w.petra, {
    zeilen: [
      {
        anzeigename: 'Cem Kaya',
        anmeldename: 'cem@firma.test',
        rolle: 'beauftragter',
        abteilung: werkstatt,
      },
      {
        anzeigename: 'Erik Ernst',
        anmeldename: 'erik@firma.test',
        rolle: 'beauftragter',
        abteilung: werkstatt,
        als: 'stellvertretung',
      },
      {
        anzeigename: 'Lia Lager',
        anmeldename: 'lia@firma.test',
        rolle: 'beauftragter',
        abteilung: lager,
      },
      {
        anzeigename: 'Ali Azubi',
        anmeldename: 'ali@firma.test',
        rolle: 'azubi',
        abteilung: werkstatt,
      },
      {
        anzeigename: 'Udo Unbekannt',
        anmeldename: 'udo@firma.test',
        rolle: 'beauftragter',
        abteilung: 9999,
      },
    ],
  });
  assert.deepEqual(status(r), [
    'angelegt',
    'angelegt',
    'fehler: „Lager“ ist gesperrt: Dort haben Azubis Einsätze, für die du nicht zuständig bist',
    'fehler: Eine Abteilung gibt es nur für Ausbildungsbeauftragte',
    'fehler: Diese Abteilung gibt es nicht',
  ]);
  const abt = koerper(await ruf(w.u, 'GET', '/api/abteilungen', { cookies: c })).abteilungen.find(
    (a: { id: number }) => a.id === werkstatt,
  );
  // Bea bleibt, die neuen kommen dazu
  assert.deepEqual(
    [
      abt.beauftragte.map((p: { anzeigename: string }) => p.anzeigename),
      abt.stellvertretung.map((p: { anzeigename: string }) => p.anzeigename),
    ],
    [['Bea Auft', 'Cem Kaya'], ['Erik Ernst']],
  );
  // keine halben Zustände: Lia gibt es nicht
  assert.equal(
    w.u.db.prepare("SELECT 1 FROM benutzer WHERE anmeldename = 'lia@firma.test'").get(),
    undefined,
  );
  // Olaf verwaltet Anna und darf im Lager eintragen
  assert.deepEqual(
    status(
      await mehrere(w, w.olaf, {
        zeilen: [
          {
            anzeigename: 'Lia Lager',
            anmeldename: 'lia@firma.test',
            rolle: 'beauftragter',
            abteilung: lager,
          },
        ],
      }),
    ),
    ['angelegt'],
  );
  // der Super-Admin pflegt keine Stammdaten
  assert.deepEqual(
    status(
      await mehrere(w, w.chef, {
        pruefen: true,
        zeilen: [
          {
            anzeigename: 'Z',
            anmeldename: 'z@firma.test',
            rolle: 'beauftragter',
            abteilung: werkstatt,
          },
        ],
      }),
    ),
    ['fehler: Abteilungen legen Ausbilder in den Stammdaten fest'],
  );
});

test('Suche in Entra: nur eingeschaltet, Gäste und abgeschaltete Konten fallen weg, genaue Namen gehen vor', async () => {
  const aus = await welt();
  assert.equal(
    (
      await ruf(aus.u, 'POST', '/api/konten/suche', {
        cookies: als(aus, aus.petra),
        body: { namen: ['Ben'] },
      })
    ).status,
    409,
  );
  assert.equal(
    koerper(await ruf(aus.u, 'GET', '/api/konten', { cookies: als(aus, aus.petra) })).suche,
    false,
  );

  const w = await welt({ ...ENTRA, ENTRA_SUCHE: 'true' });
  assert.equal(
    koerper(await ruf(w.u, 'GET', '/api/konten', { cookies: als(w, w.petra) })).suche,
    true,
  );
  const anfragen: { pfad: string; kopf?: Record<string, string> }[] = [];
  const verzeichnis = [
    {
      displayName: 'Ben Beispiel',
      userPrincipalName: 'Ben.Beispiel@firma.test',
      userType: 'Member',
      accountEnabled: true,
      department: 'Werkstatt',
    },
    {
      displayName: 'Ben Beispiel',
      userPrincipalName: 'ben.beispiel2@firma.test',
      userType: 'Member',
      accountEnabled: true,
      department: 'Vertrieb',
    },
    {
      displayName: 'Ben Beispielmann',
      userPrincipalName: 'ben.bm@firma.test',
      userType: 'Member',
      accountEnabled: true,
    },
    {
      displayName: 'Ben Beispiel',
      userPrincipalName: 'ben_gast#EXT#@firma.test',
      userType: 'Guest',
      accountEnabled: true,
    },
    {
      displayName: 'Ben Beispiel',
      userPrincipalName: 'alt@firma.test',
      userType: 'Member',
      accountEnabled: false,
    },
    {
      displayName: 'Jürgen Müller',
      userPrincipalName: 'juergen.mueller@firma.test',
      userType: 'Member',
      accountEnabled: true,
    },
  ];
  w.u.k.graphLesen = async (pfad, kopf) => {
    anfragen.push({ pfad, kopf });
    const suche = decodeURIComponent(
      new URL(pfad, 'https://graph.test').searchParams.get('$search') ?? '',
    );
    const woerter = [...suche.matchAll(/"displayName:([^"]+)"/g)].map((m) => m[1].toLowerCase());
    return {
      value: verzeichnis.filter((n) =>
        woerter.every((x) =>
          n.displayName
            .toLowerCase()
            .split(' ')
            .some((t) => t.startsWith(x)),
        ),
      ),
    };
  };
  const r = await ruf(w.u, 'POST', '/api/konten/suche', {
    cookies: als(w, w.petra),
    body: { namen: ['Ben Beispiel', 'Jürgen Müller', 'Niemand Da', 'Ben Beispielm'] },
  });
  assert.equal(r.status, 200);
  const e = koerper(r).ergebnisse as { treffer: { anmeldename: string; abteilung?: string }[] }[];
  assert.deepEqual(e[0].treffer, [
    { anmeldename: 'ben.beispiel@firma.test', anzeigename: 'Ben Beispiel', abteilung: 'Werkstatt' },
    { anmeldename: 'ben.beispiel2@firma.test', anzeigename: 'Ben Beispiel', abteilung: 'Vertrieb' },
  ]);
  assert.deepEqual(
    e[1].treffer.map((t) => t.anmeldename),
    ['juergen.mueller@firma.test'],
  );
  assert.deepEqual(e[2].treffer, []);
  assert.deepEqual(
    e[3].treffer.map((t) => t.anmeldename),
    ['ben.bm@firma.test'],
    'ohne genauen Namen die ähnlichen',
  );
  assert.equal(anfragen[0].kopf?.ConsistencyLevel, 'eventual');
  assert.match(anfragen[0].pfad, /^\/users\?\$search=/);

  // Anführungszeichen in Namen verändern die Abfrage nicht
  anfragen.length = 0;
  await ruf(w.u, 'POST', '/api/konten/suche', {
    cookies: als(w, w.petra),
    body: { namen: ['Ben" OR "x'] },
  });
  assert.doesNotMatch(decodeURIComponent(anfragen[0].pfad), /"x"/);

  // fehlen Felder in der Berechtigung, wird mit dem Basisprofil wiederholt
  anfragen.length = 0;
  w.u.k.graphLesen = async (pfad) => {
    anfragen.push({ pfad });
    if (pfad.includes('department')) throw new GraphFehler(403, 'Authorization_RequestDenied');
    return {
      value: [{ displayName: 'Ben Beispiel', userPrincipalName: 'ben.beispiel@firma.test' }],
    };
  };
  const basis = koerper(
    await ruf(w.u, 'POST', '/api/konten/suche', {
      cookies: als(w, w.petra),
      body: { namen: ['Ben Beispiel'] },
    }),
  ).ergebnisse;
  assert.deepEqual(basis[0].treffer, [
    { anmeldename: 'ben.beispiel@firma.test', anzeigename: 'Ben Beispiel' },
  ]);
  assert.equal(anfragen.length, 2);

  // fehlt die Berechtigung ganz, steht im Fehler, welche
  w.u.k.graphLesen = async () => {
    throw new GraphFehler(403, 'Authorization_RequestDenied');
  };
  const f = await ruf(w.u, 'POST', '/api/konten/suche', {
    cookies: als(w, w.petra),
    body: { namen: ['Ben Beispiel'] },
  });
  assert.equal(f.status, 502);
  assert.match(String(koerper(f).fehler), /User\.ReadBasic\.All/);

  assert.equal(
    (
      await ruf(w.u, 'POST', '/api/konten/suche', {
        cookies: als(w, w.bea),
        body: { namen: ['Ben'] },
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await ruf(w.u, 'POST', '/api/konten/suche', {
        cookies: als(w, w.petra),
        body: { namen: Array.from({ length: 51 }, () => 'Ben') },
      })
    ).status,
    400,
  );
});
