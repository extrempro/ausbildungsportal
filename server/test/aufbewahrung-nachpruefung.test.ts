import assert from 'node:assert/strict';
import { test } from 'node:test';
import { meldeAbgelaufeneAusbildungen } from '../aufbewahrung';
import { SAMMEL_MS, verschickeFaellige } from '../benachrichtigung';
import type { Mail } from '../smtp';
import type { BenutzerZeile } from '../typen';
import { admin, koerper, konto, ohneWechsel, ruf, sitzung, umgebung, zuweisen } from './hilfe';
import type { Umgebung } from './hilfe';

// Nachprüfung (unabhängiger Prüfer) der Erinnerung „Aufbewahrung nach der Ausbildung“.
// „heute“ ist in der Testumgebung Dienstag, der 10.11.2026.

const APP_ID = '7a1b2c3d-0000-4000-8000-000000000001';
const MIT_TEAMS = {
  ENTRA_TENANT_ID: '11111111-2222-4333-8444-555555555555',
  ENTRA_CLIENT_ID: 'client-id',
  ENTRA_CLIENT_SECRET: 'geheim',
  TEAMS_APP_ID: APP_ID,
};

/**
 * Anna: Ende 30.09.2026, zuständig Petra, Beauftragte Bea, Vertretung Olaf.
 * Ben: Ende 31.08.2026, zuständig Olaf.
 * Gerd: Ausbilder mit Gesamtsicht. Cem: läuft noch (Ende 2027).
 */
async function welt() {
  const mails: Mail[] = [];
  const teams: { pfad: string; body: unknown }[] = [];
  const u = await umgebung(
    { ...MIT_TEAMS, SMTP_HOST: 'mail.firma.test', SMTP_ABSENDER: 'portal@firma.test' },
    null,
    undefined,
    async (m) => {
      mails.push(m);
    },
    async (pfad, body) => {
      teams.push({ pfad, body });
    },
  );
  ohneWechsel(u.db, admin(u.db).id);
  const w = {
    u,
    mails,
    teams,
    chef: admin(u.db),
    petra: konto(u.db, 'ausbilder', 'Petra Lang'),
    olaf: konto(u.db, 'ausbilder', 'Olaf Berg'),
    gerd: konto(u.db, 'ausbilder', 'Gerd Gesamt'),
    bea: konto(u.db, 'beauftragter', 'Bea Auft'),
    anna: konto(u.db, 'azubi', 'Anna Azubi'),
    ben: konto(u.db, 'azubi', 'Ben Bauer'),
    cem: konto(u.db, 'azubi', 'Cem Neu'),
  };
  u.db.prepare('UPDATE benutzer SET alle_azubis = 1 WHERE id = ?').run(w.gerd.id);
  const profil = async (azubi: BenutzerZeile, body: Record<string, unknown>) =>
    assert.equal(
      (
        await ruf(u, 'PUT', `/api/azubis/${azubi.id}/profil`, {
          cookies: sitzung(u, w.gerd),
          body: { ausbildungsbeginn: '2023-08-01', ...body },
        })
      ).status,
      200,
    );
  await profil(w.anna, { vertragsende: '2026-09-30', ausbilderId: w.petra.id });
  await profil(w.ben, { vertragsende: '2026-08-31', ausbilderId: w.olaf.id });
  await profil(w.cem, { vertragsende: '2027-07-31', ausbilderId: w.petra.id });
  zuweisen(u.db, w.anna, w.bea);
  zuweisen(u.db, w.anna, w.olaf); // Olaf vertritt bei Anna
  return w;
}

const neu = (u: Umgebung, b: BenutzerZeile) =>
  u.db.prepare('SELECT * FROM benutzer WHERE id = ?').get(b.id) as unknown as BenutzerZeile;
const glocke = async (u: Umgebung, wer: BenutzerZeile) => {
  const a = await ruf(u, 'GET', '/api/aktivitaeten', { cookies: sitzung(u, neu(u, wer)) });
  if (a.status !== 200) return { status: a.status, titel: [] as string[] };
  return {
    status: 200,
    titel: (koerper(a).gruppen as { art: string; titel: string[] }[])
      .filter((g) => g.art === 'aufbewahrung_faellig')
      .flatMap((g) => g.titel),
  };
};
const beendet = async (u: Umgebung, wer: BenutzerZeile) => {
  const a = await ruf(u, 'GET', '/api/konten', { cookies: sitzung(u, neu(u, wer)) });
  if (a.status !== 200) return { status: a.status, ids: [] as number[] };
  return {
    status: 200,
    ids: (koerper(a).konten as { id: number; ausbildungBeendet?: unknown }[])
      .filter((k) => k.ausbildungBeendet)
      .map((k) => k.id)
      .sort(),
  };
};

// ---------------------------------------------------------------- GET /api/konten

test('A1: Azubi und Beauftragte kommen nicht an die Kontenliste (und damit nicht an ausbildungBeendet)', async () => {
  const w = await welt();
  for (const wer of [w.anna, w.bea])
    assert.equal((await beendet(w.u, wer)).status, 403, wer.anzeigename);
});

test('A2: Ausbilder sieht ausbildungBeendet nur bei eigenen Azubis – nicht als Vertretung, nicht bei fremden', async () => {
  const w = await welt();
  assert.deepEqual((await beendet(w.u, w.petra)).ids, [w.anna.id]);
  // Olaf: eigener Ben ja, Anna (nur Vertretung) nein
  assert.deepEqual((await beendet(w.u, w.olaf)).ids, [w.ben.id]);
  // Gesamtsicht: beide
  assert.deepEqual((await beendet(w.u, w.gerd)).ids, [w.anna.id, w.ben.id].sort());
});

test('A3: Super-Admin bekommt das Ausbildungsende (Azubi-Profildaten) nicht über die Kontenliste', async () => {
  const w = await welt();
  assert.deepEqual((await beendet(w.u, w.chef)).ids, []);
});

test('A4: Rollenwechsel Azubi → Beauftragte: kein Hinweis mehr, keine Erinnerung', async () => {
  const w = await welt();
  assert.equal(
    (
      await ruf(w.u, 'PATCH', `/api/konten/${w.anna.id}`, {
        cookies: sitzung(w.u, w.chef),
        body: { rolle: 'beauftragter' },
      })
    ).status,
    200,
  );
  assert.deepEqual((await beendet(w.u, w.gerd)).ids, [w.ben.id]);
  assert.equal(meldeAbgelaufeneAusbildungen(w.u.db, w.u.uhr.jetzt), 1, 'nur Ben');
  assert.deepEqual((await glocke(w.u, w.petra)).titel, []);
});

// ---------------------------------------------------------------- Glocke

test('A5: Glocke – nur der zuständige Ausbilder; nicht Beauftragte, Vertretung, Gesamtsicht, der Azubi selbst; Super-Admin 403', async () => {
  const w = await welt();
  assert.equal(meldeAbgelaufeneAusbildungen(w.u.db, w.u.uhr.jetzt), 2);
  assert.deepEqual((await glocke(w.u, w.petra)).titel, ['Ausbildung beendet am 30.09.2026']);
  assert.deepEqual(
    (await glocke(w.u, w.olaf)).titel,
    ['Ausbildung beendet am 31.08.2026'],
    'Olaf als Vertretung bei Anna bekommt Annas Eintrag nicht',
  );
  for (const wer of [w.gerd, w.bea, w.anna, w.ben, w.cem])
    assert.deepEqual((await glocke(w.u, wer)).titel, [], wer.anzeigename);
  assert.equal((await glocke(w.u, w.chef)).status, 403);
});

test('A6: zuständiger Ausbilder gesperrt → alle aktiven Ausbilder (wie zustaendiger()); der gesperrte nicht', async () => {
  const w = await welt();
  w.u.db.prepare("UPDATE benutzer SET status = 'gesperrt' WHERE id = ?").run(w.petra.id);
  meldeAbgelaufeneAusbildungen(w.u.db, w.u.uhr.jetzt);
  const an = w.u.db
    .prepare(
      "SELECT azubi_id FROM aktivitaet WHERE art = 'aufbewahrung_faellig' AND titel LIKE '%30.09.2026' ORDER BY azubi_id",
    )
    .all() as { azubi_id: number }[];
  assert.deepEqual(
    an.map((z) => z.azubi_id),
    [w.olaf.id, w.gerd.id].sort((a, b) => a - b),
  );
  // jeder Empfänger darf Anna auch sehen (ohne zuständigen Ausbilder: alle Ausbilder)
  for (const wer of [w.olaf, w.gerd])
    assert.ok((await beendet(w.u, wer)).ids.includes(w.anna.id), wer.anzeigename);
});

test('A7: ausbilder_id zeigt auf ein Konto, das kein Ausbilder (mehr) ist → keine Erinnerung an dieses Konto', async () => {
  const w = await welt();
  // direkt in der Datenbank (über die Oberfläche setzt der Rollenwechsel ausbilder_id auf NULL)
  w.u.db.prepare("UPDATE benutzer SET rolle = 'beauftragter' WHERE id = ?").run(w.petra.id);
  meldeAbgelaufeneAusbildungen(w.u.db, w.u.uhr.jetzt);
  assert.equal(
    (
      w.u.db
        .prepare(
          "SELECT COUNT(*) AS n FROM aktivitaet WHERE art = 'aufbewahrung_faellig' AND azubi_id = ?",
        )
        .get(w.petra.id) as { n: number }
    ).n,
    0,
  );
});

test('A8: Rollenwechsel Ausbilder → Beauftragte: der Eintrag mit Namen und Ende eines nicht mehr sichtbaren Azubis bleibt nicht in der Glocke', async () => {
  const w = await welt();
  meldeAbgelaufeneAusbildungen(w.u.db, w.u.uhr.jetzt);
  assert.equal(
    (
      await ruf(w.u, 'PATCH', `/api/konten/${w.petra.id}`, {
        cookies: sitzung(w.u, w.chef),
        body: { rolle: 'beauftragter' },
      })
    ).status,
    200,
  );
  // Petra ist jetzt Beauftragte ohne Zuweisung – sie darf Anna nicht mehr sehen
  assert.deepEqual((await glocke(w.u, w.petra)).titel, []);
});

test('A9: Rollenwechsel Ausbilder → Azubi: ein Azubi sieht nie Namen und Ende anderer Azubis', async () => {
  const w = await welt();
  meldeAbgelaufeneAusbildungen(w.u.db, w.u.uhr.jetzt);
  assert.equal(
    (
      await ruf(w.u, 'PATCH', `/api/konten/${w.petra.id}`, {
        cookies: sitzung(w.u, w.chef),
        body: { rolle: 'azubi' },
      })
    ).status,
    200,
  );
  assert.deepEqual((await glocke(w.u, w.petra)).titel, []);
});

test('A10: Konto des Azubis gelöscht → sein Name bleibt nicht in der Glocke des Ausbilders', async () => {
  const w = await welt();
  meldeAbgelaufeneAusbildungen(w.u.db, w.u.uhr.jetzt);
  assert.equal(
    (await ruf(w.u, 'DELETE', `/api/konten/${w.anna.id}`, { cookies: sitzung(w.u, w.petra) }))
      .status,
    200,
  );
  // der Eintrag nennt nur das Ende, keinen Namen
  for (const t of (await glocke(w.u, w.petra)).titel) assert.doesNotMatch(t, /Anna/);
});

test('A11: gesperrter Azubi wird trotzdem gemeldet (Löschen ist gewollt); Konto weg → keine erneute Meldung, keine Fehler', async () => {
  const w = await welt();
  w.u.db.prepare("UPDATE benutzer SET status = 'gesperrt' WHERE id = ?").run(w.anna.id);
  assert.equal(meldeAbgelaufeneAusbildungen(w.u.db, w.u.uhr.jetzt), 2);
  w.u.db.prepare('DELETE FROM benutzer WHERE id = ?').run(w.ben.id);
  assert.equal(meldeAbgelaufeneAusbildungen(w.u.db, w.u.uhr.jetzt), 0);
  assert.equal((await beendet(w.u, w.gerd)).status, 200);
});

test('A12: Ausbilder gelöscht → seine persönlichen Einträge und Warteschlange fallen mit weg', async () => {
  const w = await welt();
  meldeAbgelaufeneAusbildungen(w.u.db, w.u.uhr.jetzt);
  w.u.db.prepare('DELETE FROM benutzer WHERE id = ?').run(w.petra.id);
  assert.equal(
    (
      w.u.db
        .prepare(
          "SELECT COUNT(*) AS n FROM aktivitaet WHERE art = 'aufbewahrung_faellig' AND titel LIKE '%30.09.2026'",
        )
        .get() as { n: number }
    ).n,
    0,
  );
});

// ---------------------------------------------------------------- Teams und E-Mail

test('A13: Teams und E-Mail – nur an den Empfänger der Erinnerung, ohne Namen und ohne Datum', async () => {
  const w = await welt();
  const alle = ['berichtsheft', 'urlaub', 'plan', 'rueckmeldungen'].map((bereich) => ({
    bereich,
    teams: true,
    mail: true,
  }));
  for (const wer of [w.petra, w.olaf, w.gerd, w.bea, w.anna])
    assert.equal(
      (
        await ruf(w.u, 'PUT', '/api/ich/benachrichtigungen', {
          cookies: sitzung(w.u, wer),
          body: { wahl: alle },
        })
      ).status,
      200,
    );
  meldeAbgelaufeneAusbildungen(w.u.db, w.u.uhr.jetzt);
  const warte = w.u.db
    .prepare('SELECT DISTINCT benutzer_id FROM benachrichtigung_warte ORDER BY benutzer_id')
    .all() as { benutzer_id: number }[];
  assert.deepEqual(
    warte.map((z) => z.benutzer_id),
    [w.petra.id, w.olaf.id].sort((a, b) => a - b),
  );
  w.u.uhr.jetzt = new Date(w.u.uhr.jetzt.getTime() + SAMMEL_MS + 1000);
  await verschickeFaellige(w.u.k);
  assert.equal(w.mails.length, 2);
  const nachaussen = JSON.stringify([w.mails.map((m) => [m.betreff, m.text, m.html]), w.teams]);
  for (const verboten of [
    'Anna',
    'Azubi:',
    'Ben Bauer',
    'Bauer',
    '30.09.2026',
    '31.08.2026',
    '2026-09-30',
  ])
    assert.ok(!nachaussen.includes(verboten), `„${verboten}“ geht nach außen`);
  assert.ok(nachaussen.includes('seit 30 Tagen beendet'));
});

// ---------------------------------------------------------------- kaputte Daten

test('A14: kaputte Profildaten (Prüfungen, Daten, Verkürzung) → kein 500, keine Ausnahme in der Pflege', async () => {
  const w = await welt();
  w.u.db
    .prepare(
      "UPDATE azubi_profil SET pruefungen = '{kaputt', vertragsende = 'gestern', ausbildungsbeginn = '2023-02-30' WHERE benutzer_id = ?",
    )
    .run(w.anna.id);
  w.u.db
    .prepare(
      "UPDATE azubi_profil SET verkuerzung_monate = 'viel', vertragsende = '' WHERE benutzer_id = ?",
    )
    .run(w.ben.id);
  assert.doesNotThrow(() => meldeAbgelaufeneAusbildungen(w.u.db, w.u.uhr.jetzt));
  assert.equal((await beendet(w.u, w.gerd)).status, 200);
});

test('A15: Regeldauer des Berufs unlesbar (sonst RangeError in plusMonate → 500 und Absturz der Pflege) – die Datenbank lässt sie nicht zu', async () => {
  const w = await welt();
  assert.throws(
    () =>
      w.u.db
        .prepare(
          "INSERT INTO beruf (bezeichnung, fachrichtung, regeldauer_monate, lernpaket) VALUES ('Musterberuf', '', 'drei Jahre', NULL)",
        )
        .run(),
    /CHECK constraint/,
  );
  assert.throws(
    () =>
      w.u.db
        .prepare(
          "INSERT INTO beruf (bezeichnung, fachrichtung, regeldauer_monate, lernpaket) VALUES ('Musterberuf', '', 100000000, NULL)",
        )
        .run(),
    /CHECK constraint/,
  );
  assert.doesNotThrow(() => meldeAbgelaufeneAusbildungen(w.u.db, w.u.uhr.jetzt));
});

test('A16: Beginn im Jahr 9999 wird nicht mehr angenommen (Daten nur 1900 bis 2199); ein später Beginn (errechnetes Ende nach 2199) gilt nicht als „vor 30 Tagen beendet“', async () => {
  const w = await welt();
  assert.equal(
    (
      await ruf(w.u, 'PUT', `/api/azubis/${w.cem.id}/profil`, {
        cookies: sitzung(w.u, w.petra),
        body: { ausbildungsbeginn: '9999-06-01', ausbilderId: w.petra.id },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await ruf(w.u, 'PUT', `/api/azubis/${w.cem.id}/profil`, {
        cookies: sitzung(w.u, w.petra),
        body: { ausbildungsbeginn: '2199-06-01', ausbilderId: w.petra.id },
      })
    ).status,
    200,
  );
  assert.ok(!(await beendet(w.u, w.petra)).ids.includes(w.cem.id));
  meldeAbgelaufeneAusbildungen(w.u.db, w.u.uhr.jetzt);
  assert.ok(!(await glocke(w.u, w.petra)).titel.some((t) => t.startsWith('Cem')));
});

test('A17: Anzeigename mit Markup/Überlänge landet gekürzt als reiner Text im Titel (kein Zusatzfeld, keine Ausnahme)', async () => {
  const w = await welt();
  w.u.db
    .prepare('UPDATE benutzer SET anzeigename = ? WHERE id = ?')
    .run(`<img src=x onerror=alert(1)>${'x'.repeat(300)}`, w.anna.id);
  meldeAbgelaufeneAusbildungen(w.u.db, w.u.uhr.jetzt);
  const [titel] = (await glocke(w.u, w.petra)).titel;
  assert.ok(titel.length <= 200);
});
