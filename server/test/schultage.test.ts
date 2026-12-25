import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Fehler } from '../api-basis';
import { erinnerungenAm } from '../begleiter-erinnerung';
import { schultageAus, schultageVon } from '../schultage';
import type { BenutzerZeile } from '../typen';
import { koerper, konto, ruf, sitzung, umgebung, zustaendig } from './hilfe';
import type { Umgebung } from './hilfe';

// „heute“ ist in der Testumgebung Dienstag, der 10.11.2026. Der 16.11.2026 ist ein Montag.
interface Welt {
  u: Umgebung;
  petra: BenutzerZeile;
  anna: BenutzerZeile;
  ben: BenutzerZeile;
  klasse: number;
}

async function welt(): Promise<Welt> {
  const u = await umgebung();
  const petra = konto(u.db, 'ausbilder', 'Petra Lang');
  const anna = konto(u.db, 'azubi', 'Anna Azubi');
  const ben = konto(u.db, 'azubi', 'Ben Beispiel');
  const c = sitzung(u, petra);
  const schule = koerper(
    await ruf(u, 'POST', '/api/stammdaten/berufsschulen', {
      cookies: c,
      body: {
        name: 'Berufliche Schule Musterstadt',
        ort: 'Musterstadt',
        bundesland: 'BB',
        form: 'block',
      },
    }),
  ).berufsschule.id as number;
  const klasse = koerper(
    await ruf(u, 'POST', '/api/stammdaten/klassen', {
      cookies: c,
      body: { berufsschuleId: schule, name: 'FI-25a' },
    }),
  ).klasse.id as number;
  for (const a of [anna, ben]) zustaendig(u.db, a, petra);
  // Anna ist in der Klasse, Ben nicht
  await ruf(u, 'PUT', `/api/azubis/${anna.id}/profil`, {
    cookies: c,
    body: {
      ausbildungsbeginn: '2025-08-01',
      ausbilderId: petra.id,
      berufsschuleId: schule,
      klasseId: klasse,
    },
  });
  await ruf(u, 'PUT', `/api/azubis/${ben.id}/profil`, {
    cookies: c,
    body: { ausbildungsbeginn: '2025-08-01', ausbilderId: petra.id, berufsschuleId: schule },
  });
  return { u, petra, anna, ben, klasse };
}

const als = (w: Welt, b: BenutzerZeile) => sitzung(w.u, b);
type Eintrag = {
  id: number;
  art: string;
  von: string;
  bis: string;
  ersterTag: string | null;
  letzterTag: string | null;
  titel: string;
};
const plan = async (w: Welt, a: BenutzerZeile) =>
  koerper(await ruf(w.u, 'GET', `/api/azubis/${a.id}/plan`, { cookies: als(w, a) }))
    .eintraege as Eintrag[];
const glocke = (w: Welt, a: BenutzerZeile, art: string) =>
  (
    w.u.db
      .prepare(
        'SELECT COALESCE(SUM(anzahl), 0) AS n FROM aktivitaet WHERE azubi_id = ? AND art = ?',
      )
      .get(a.id, art) as { n: number }
  ).n;
const meldung = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    assert.ok(e instanceof Fehler);
    return `${e.status}: ${e.message}`;
  }
  return 'kein Fehler';
};

test('Schultage: aus der Eingabe – ganze Wochen bleiben leer, Wochenende und verdrehte Daten werden abgelehnt', () => {
  // ohne Angabe: der Block gilt wie bisher für ganze Wochen
  assert.equal(schultageAus({}), null);
  assert.equal(schultageAus({ ersterTag: '', letzterTag: null }), null);
  // Mittwoch bis Mittwoch zwei Wochen später
  assert.deepEqual(schultageAus({ ersterTag: '2026-11-18', letzterTag: '2026-12-02' }), {
    von: '2026-11-16',
    bis: '2026-11-30',
    ersterTag: '2026-11-18',
    letzterTag: '2026-12-02',
  });
  // Montag und Freitag sind die Ränder einer ganzen Woche: nichts Besonderes zu merken
  assert.deepEqual(schultageAus({ ersterTag: '2026-11-16', letzterTag: '2026-11-27' }), {
    von: '2026-11-16',
    bis: '2026-11-23',
    ersterTag: null,
    letzterTag: null,
  });
  // ohne letzten Tag: bis Freitag derselben Woche
  assert.deepEqual(schultageAus({ ersterTag: '2026-11-18' }), {
    von: '2026-11-16',
    bis: '2026-11-16',
    ersterTag: '2026-11-18',
    letzterTag: null,
  });
  // ein einzelner Schultag
  assert.deepEqual(schultageAus({ ersterTag: '2026-11-18', letzterTag: '2026-11-18' }), {
    von: '2026-11-16',
    bis: '2026-11-16',
    ersterTag: '2026-11-18',
    letzterTag: '2026-11-18',
  });
  assert.match(
    meldung(() => schultageAus({ ersterTag: '2026-11-21', letzterTag: '2026-11-27' })),
    /^400: Der erste Schultag liegt am Wochenende/,
  );
  assert.match(
    meldung(() => schultageAus({ ersterTag: '2026-11-18', letzterTag: '2026-11-29' })),
    /^400: Der letzte Schultag liegt am Wochenende/,
  );
  assert.match(
    meldung(() => schultageAus({ ersterTag: '2026-11-19', letzterTag: '2026-11-18' })),
    /^400: Das Ende liegt vor dem Beginn/,
  );
  assert.match(
    meldung(() => schultageAus({ letzterTag: '2026-11-18' })),
    /^400: Erster Schultag fehlt/,
  );
  for (const falsch of ['18.11.2026', '2026-02-30', 20261118, ['2026-11-18'], { tag: 1 }, true]) {
    assert.match(
      meldung(() => schultageAus({ ersterTag: falsch })),
      /^400: Erster Schultag/,
      String(falsch),
    );
    assert.match(
      meldung(() => schultageAus({ ersterTag: '2026-11-18', letzterTag: falsch })),
      /^400: Letzter Schultag/,
      String(falsch),
    );
  }
  // wie sie gelten: leer heißt Montag bzw. Freitag
  assert.deepEqual(schultageVon({ von: '2026-11-16', bis: '2026-11-30' }), {
    erster: '2026-11-16',
    letzter: '2026-12-04',
  });
  assert.deepEqual(
    schultageVon({
      von: '2026-11-16',
      bis: '2026-11-30',
      erster_tag: '2026-11-18',
      letzter_tag: '2026-12-02',
    }),
    { erster: '2026-11-18', letzter: '2026-12-02' },
  );
  // unstimmige Werte in der Datenbank (Wiederherstellung, Eingriff von Hand) fallen auf Montag bzw. Freitag zurück
  for (const kaputt of [
    'kaputt',
    '',
    '2026-11-18\r\nATTENDEE:mailto:x@firma.test',
    '2026-11-22',
    '2027-01-01',
  ]) {
    assert.deepEqual(
      schultageVon({
        von: '2026-11-16',
        bis: '2026-11-30',
        erster_tag: kaputt,
        letzter_tag: kaputt,
      }),
      { erster: '2026-11-16', letzter: '2026-12-04' },
      kaputt,
    );
  }
  assert.deepEqual(
    schultageVon({
      von: '2026-11-16',
      bis: '2026-11-16',
      erster_tag: '2026-11-19',
      letzter_tag: '2026-11-17',
    }),
    { erster: '2026-11-16', letzter: '2026-11-20' },
  );
});

test('Schulblock taggenau: an der Klasse gepflegt, steht mit erstem und letztem Schultag im Plan; Änderung nur eines Tages meldet die Glocke', async () => {
  const w = await welt();
  const c = als(w, w.petra);
  const neu = await ruf(w.u, 'POST', '/api/schulbloecke', {
    cookies: c,
    body: {
      klasseId: w.klasse,
      ersterTag: '2026-11-18',
      letzterTag: '2026-12-02',
      titel: 'Block 2',
    },
  });
  assert.equal(neu.status, 201);
  const block = koerper(neu).schulen[0].klassen[0].bloecke[0];
  assert.deepEqual(
    [block.von, block.bis, block.ersterTag, block.letzterTag],
    ['2026-11-16', '2026-11-30', '2026-11-18', '2026-12-02'],
  );
  assert.deepEqual(
    (await plan(w, w.anna)).map((e) => [e.von, e.bis, e.ersterTag, e.letzterTag]),
    [['2026-11-16', '2026-11-30', '2026-11-18', '2026-12-02']],
  );
  // unverändert speichern meldet nichts; nur der letzte Tag anders (gleiche Wochen) ist eine Änderung für die Azubis
  await ruf(w.u, 'PUT', `/api/schulbloecke/${block.id}`, {
    cookies: c,
    body: { ersterTag: '2026-11-18', letzterTag: '2026-12-02', titel: 'Block 2' },
  });
  assert.equal(glocke(w, w.anna, 'schule_geaendert'), 0);
  assert.equal(
    (
      await ruf(w.u, 'PUT', `/api/schulbloecke/${block.id}`, {
        cookies: c,
        body: { ersterTag: '2026-11-18', letzterTag: '2026-12-03', titel: 'Block 2' },
      })
    ).status,
    200,
  );
  assert.equal(glocke(w, w.anna, 'schule_geaendert'), 1);
  assert.equal((await plan(w, w.anna))[0].letzterTag, '2026-12-03');
  // ohne die neuen Felder (ältere Oberfläche) in denselben Wochen: Die Schultage bleiben – auch im Plan, wenn dort nur der Titel geändert wird
  await ruf(w.u, 'PUT', `/api/schulbloecke/${block.id}`, {
    cookies: c,
    body: { von: '2026-11-16', bis: '2026-12-06', titel: 'Block 2a' },
  });
  assert.deepEqual(
    (await plan(w, w.anna)).map((e) => [e.titel, e.von, e.bis, e.ersterTag, e.letzterTag]),
    [['Block 2a', '2026-11-16', '2026-11-30', '2026-11-18', '2026-12-03']],
  );
  // … in anderen Wochen gilt der Block wie bisher für ganze Wochen – Montag und Freitag
  await ruf(w.u, 'PUT', `/api/schulbloecke/${block.id}`, {
    cookies: c,
    body: { von: '2026-11-25', bis: '2026-12-02', titel: 'Block 2' },
  });
  assert.deepEqual(
    (await plan(w, w.anna)).map((e) => [e.von, e.bis, e.ersterTag, e.letzterTag]),
    [['2026-11-23', '2026-11-30', '2026-11-23', '2026-12-04']],
  );
  assert.deepEqual(
    {
      ...w.u.db
        .prepare('SELECT erster_tag, letzter_tag FROM schulblock WHERE id = ?')
        .get(block.id),
    },
    { erster_tag: null, letzter_tag: null },
  );
  // Eingaben werden geprüft – nichts wird halb gespeichert
  for (const body of [
    { ersterTag: '2026-11-21', letzterTag: '2026-11-27' },
    { ersterTag: '2026-11-18', letzterTag: '2026-11-29' },
    { ersterTag: '2026-11-19', letzterTag: '2026-11-18' },
    { letzterTag: '2026-11-18' },
    { ersterTag: '2026-11-18', letzterTag: '2028-11-18' },
    { ersterTag: { $ne: '' }, letzterTag: '2026-11-18' },
    // alte und neue Felder, die nicht zusammenpassen
    { ersterTag: '2026-11-18', letzterTag: '2026-11-19', von: '2026-11-25' },
    { ersterTag: '2026-11-18', letzterTag: '2026-11-19', bis: '2026-12-02' },
    { ersterTag: '2026-11-18', letzterTag: '2026-11-19', von: 'gestern' },
    // Jahre, mit denen das Portal nicht rechnet
    { ersterTag: '0999-06-04' },
    { von: '0000-01-01' },
    { von: '2026-11-18', bis: '9999-12-31' },
  ]) {
    assert.equal(
      (
        await ruf(w.u, 'PUT', `/api/schulbloecke/${block.id}`, {
          cookies: c,
          body: { ...body, titel: 'Block 2' },
        })
      ).status,
      400,
      JSON.stringify(body),
    );
    assert.equal(
      (
        await ruf(w.u, 'POST', `/api/azubis/${w.ben.id}/plan`, {
          cookies: c,
          body: { art: 'schule', ...body, titel: 'Block' },
        })
      ).status,
      400,
      JSON.stringify(body),
    );
  }
  assert.deepEqual(
    (await plan(w, w.anna)).map((e) => [e.ersterTag, e.letzterTag]),
    [['2026-11-23', '2026-12-04']],
  );
  assert.equal((await plan(w, w.ben)).length, 0);
  // nur Ausbilder pflegen Schulblöcke
  assert.equal(
    (
      await ruf(w.u, 'POST', '/api/schulbloecke', {
        cookies: als(w, w.anna),
        body: { klasseId: w.klasse, ersterTag: '2026-11-18', titel: 'x' },
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await ruf(w.u, 'POST', `/api/azubis/${w.anna.id}/plan`, {
        cookies: als(w, w.anna),
        body: { art: 'schule', ersterTag: '2026-11-18', titel: 'x' },
      })
    ).status,
    403,
  );
});

test('Schule im Plan eines Azubis taggenau; andere Arten kennen keine Schultage – auch nicht nach dem Umstellen der Art', async () => {
  const w = await welt();
  const c = als(w, w.petra);
  const neu = await ruf(w.u, 'POST', `/api/azubis/${w.ben.id}/plan`, {
    cookies: c,
    body: {
      art: 'schule',
      ersterTag: '2026-11-17',
      letzterTag: '2026-11-25',
      titel: 'Blockunterricht',
    },
  });
  assert.equal(neu.status, 201);
  const [e] = await plan(w, w.ben);
  assert.deepEqual(
    [e.von, e.bis, e.ersterTag, e.letzterTag],
    ['2026-11-16', '2026-11-23', '2026-11-17', '2026-11-25'],
  );
  // ältere Oberfläche ändert nur den Titel (Wochen gleich, Ende als Sonntag): Die Schultage bleiben
  assert.equal(
    (
      await ruf(w.u, 'PUT', `/api/azubis/${w.ben.id}/plan/${e.id}`, {
        cookies: c,
        body: { art: 'schule', von: '2026-11-16', bis: '2026-11-29', titel: 'Blockunterricht 1' },
      })
    ).status,
    200,
  );
  assert.deepEqual(
    (await plan(w, w.ben)).map((x) => [x.titel, x.ersterTag, x.letzterTag]),
    [['Blockunterricht 1', '2026-11-17', '2026-11-25']],
  );
  // ein Einsatz mit denselben Feldern: Sie zählen nicht, der Einsatz gilt für ganze Wochen
  await ruf(w.u, 'POST', `/api/azubis/${w.ben.id}/plan`, {
    cookies: c,
    body: {
      art: 'einsatz',
      von: '2026-12-09',
      bis: '2026-12-09',
      ersterTag: '2026-12-09',
      letzterTag: '2026-12-10',
      titel: 'Lager',
    },
  });
  const einsatz = (await plan(w, w.ben)).find((x) => x.art === 'einsatz')!;
  assert.deepEqual(
    [einsatz.von, einsatz.bis, einsatz.ersterTag, einsatz.letzterTag],
    ['2026-12-07', '2026-12-07', null, null],
  );
  // aus Schule wird ein Einsatz: Die Schultage fallen weg
  assert.equal(
    (
      await ruf(w.u, 'PUT', `/api/azubis/${w.ben.id}/plan/${e.id}`, {
        cookies: c,
        body: {
          art: 'einsatz',
          von: '2026-11-17',
          bis: '2026-11-25',
          ersterTag: '2026-11-17',
          letzterTag: '2026-11-25',
          titel: 'Werkstatt',
        },
      })
    ).status,
    200,
  );
  assert.deepEqual(
    {
      ...w.u.db
        .prepare('SELECT art, erster_tag, letzter_tag FROM plan_eintrag WHERE id = ?')
        .get(e.id),
    },
    { art: 'einsatz', erster_tag: null, letzter_tag: null },
  );
});

test('Schultage wirken: Urlaubshinweis, Jahreskalender, Kalender-Abo und Erinnerung richten sich nach den echten Tagen', async () => {
  const w = await welt();
  const c = als(w, w.petra);
  // Schule von Mittwoch, 18.11., bis Mittwoch, 25.11.
  await ruf(w.u, 'POST', `/api/azubis/${w.ben.id}/plan`, {
    cookies: c,
    body: {
      art: 'schule',
      ersterTag: '2026-11-18',
      letzterTag: '2026-11-25',
      titel: 'Blockunterricht',
    },
  });
  const hinweise = async (von: string, bis: string) =>
    (
      koerper(
        await ruf(w.u, 'GET', `/api/azubis/${w.ben.id}/urlaub/pruefen?von=${von}&bis=${bis}`, {
          cookies: als(w, w.ben),
        }),
      ).hinweise as string[]
    ).join(' | ');
  assert.doesNotMatch(
    await hinweise('2026-11-16', '2026-11-17'),
    /Berufsschule/,
    'Montag und Dienstag davor sind keine Schultage',
  );
  assert.match(await hinweise('2026-11-17', '2026-11-18'), /Berufsschule \(Blockunterricht\)/);
  assert.match(await hinweise('2026-11-25', '2026-11-25'), /Berufsschule/);
  assert.doesNotMatch(
    await hinweise('2026-11-26', '2026-11-27'),
    /Berufsschule/,
    'Donnerstag und Freitag danach sind keine Schultage',
  );

  const jahr = koerper(await ruf(w.u, 'GET', '/api/jahreskalender', { cookies: als(w, w.ben) }))
    .azubis[0];
  assert.deepEqual(jahr.eintraege, [
    { art: 'schule', von: '2026-11-18', bis: '2026-11-25', titel: 'Blockunterricht' },
  ]);

  const link = new URL(
    koerper(await ruf(w.u, 'POST', '/api/ich/kalender', { cookies: als(w, w.ben) })).url,
  ).pathname;
  const ics = (await ruf(w.u, 'GET', link)).text!.inhalt;
  // das Ende zählt in ICS nicht mit
  assert.ok(
    ics.includes(
      'DTSTART;VALUE=DATE:20261118\r\nDTEND;VALUE=DATE:20261126\r\nSUMMARY:Blockunterricht\r\n',
    ),
    ics,
  );

  // Erinnerung am letzten Arbeitstag vor dem ersten Schultag – nicht früher, nicht mehr am Tag selbst
  const schule = (tag: string) =>
    erinnerungenAm(w.u.k, w.ben.id, tag).find((e) => e.art === 'schule');
  assert.equal(
    schule('2026-11-13'),
    undefined,
    'Freitag davor ist zu früh: Montag und Dienstag wird gearbeitet',
  );
  assert.equal(schule('2026-11-16'), undefined);
  assert.equal(
    schule('2026-11-17')!.text,
    'Morgen beginnt die Berufsschule. Denk an deine Sachen.',
  );
  assert.equal(schule('2026-11-17')!.schluessel, 'schule:2026-11-18');
  assert.equal(schule('2026-11-18'), undefined);
  assert.equal(schule('2026-11-20'), undefined, 'in der zweiten Schulwoche nicht noch einmal');
  // ein zweiter Block, der am Donnerstag gleich anschließt, ist kein neuer Beginn
  await ruf(w.u, 'POST', `/api/azubis/${w.ben.id}/plan`, {
    cookies: c,
    body: {
      art: 'schule',
      ersterTag: '2026-11-26',
      letzterTag: '2026-11-27',
      titel: 'Projekttage',
    },
  });
  assert.equal(schule('2026-11-25'), undefined);
  // liegt ein Arbeitstag dazwischen, beginnt die Schule neu: Block nur am Dienstag, 01.12. – Erinnerung am Montag davor
  await ruf(w.u, 'POST', `/api/azubis/${w.ben.id}/plan`, {
    cookies: c,
    body: { art: 'schule', ersterTag: '2026-12-01', letzterTag: '2026-12-01', titel: 'Schultag' },
  });
  assert.equal(
    schule('2026-11-27'),
    undefined,
    'am Freitag (Schultag) noch nicht: Montag wird gearbeitet',
  );
  assert.equal(schule('2026-11-30')!.schluessel, 'schule:2026-12-01');
  // Beginn am Montag: wie bisher ab Freitag davor, auch am Wochenende
  await ruf(w.u, 'POST', `/api/azubis/${w.ben.id}/plan`, {
    cookies: c,
    body: { art: 'schule', von: '2026-12-14', bis: '2026-12-14', titel: 'Block 3' },
  });
  assert.equal(schule('2026-12-10'), undefined);
  assert.equal(schule('2026-12-11')!.text, 'Nächste Woche ist Berufsschule. Denk an deine Sachen.');
  assert.equal(schule('2026-12-13')!.schluessel, 'schule:2026-12-14');
});
