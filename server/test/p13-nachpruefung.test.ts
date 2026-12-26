import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { test } from 'node:test';
import { TEAMS_CLIENTS, teamsRessource } from '../teams-sso';
import type { BenutzerZeile } from '../typen';
import {
  admin,
  cookiesAus,
  koerper,
  konto,
  ohneWechsel,
  ruf,
  sitzung,
  umgebung,
  setzeBetrieb,
} from './hilfe';
import type { Umgebung } from './hilfe';

/**
 * Nachprüfung P13: Ein Ausbilder darf kein Microsoft-Konto, das er selbst kontrolliert, an das Konto einer bestehenden
 * Ausbildungsbeauftragten oder eines anderen Ausbilders binden – und so auch keinen Zugriff auf fremde Azubis bekommen.
 * Die Anmeldung läuft hier echt über die Teams-Anmeldung (POST /api/auth/teams) mit einem selbst signierten Token,
 * damit entraKonto() genau so bindet wie im Betrieb.
 */

const TID = '11111111-2222-4333-8444-555555555555';
const CLIENT = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const ENV = {
  ENTRA_TENANT_ID: TID,
  ENTRA_CLIENT_ID: CLIENT,
  ENTRA_CLIENT_SECRET: 'geheim',
  TEAMS_APP_ID: '7a1b2c3d-0000-4000-8000-000000000001',
};
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });

/** Das zweite Microsoft-Konto des Ausbilders */
const ZWEIT = { oid: 'oid-zweitkonto-des-ausbilders', upn: 'zweit@firma.test' };

function token(oid: string, upn: string): string {
  const jetzt = Math.floor(new Date('2026-11-10T09:00:00Z').getTime() / 1000);
  const kopf = Buffer.from(JSON.stringify({ alg: 'RS256', kid: 'k1', typ: 'JWT' })).toString(
    'base64url',
  );
  const daten = Buffer.from(
    JSON.stringify({
      iss: `https://sts.windows.net/${TID}/`,
      aud: teamsRessource('https://portal.test', CLIENT),
      tid: TID,
      exp: jetzt + 3600,
      nbf: jetzt - 60,
      scp: 'access_as_user',
      appid: Object.keys(TEAMS_CLIENTS)[0],
      oid,
      upn,
      name: 'Bea Auft',
    }),
  ).toString('base64url');
  return `${kopf}.${daten}.${sign('RSA-SHA256', Buffer.from(`${kopf}.${daten}`), privateKey).toString('base64url')}`;
}

/** Meldet ein Microsoft-Konto über Teams an; gibt das Konto im Portal zurück (oder null). */
async function meldeAn(
  u: Umgebung,
  oid: string,
  upn: string,
): Promise<{ status: number; id: number | null; cookies: Record<string, string> }> {
  const r = await ruf(u, 'POST', '/api/auth/teams', {
    headers: { authorization: `Bearer ${token(oid, upn)}` },
  });
  if (r.status !== 200) return { status: r.status, id: null, cookies: {} };
  const ich = await ruf(u, 'GET', '/api/ich', { cookies: cookiesAus(r) });
  return { status: r.status, id: koerper(ich).konto?.id ?? null, cookies: cookiesAus(r) };
}

const zeile = (u: Umgebung, id: number) =>
  u.db.prepare('SELECT * FROM benutzer WHERE id = ?').get(id) as unknown as
    BenutzerZeile | undefined;

/**
 * Mallory: angreifender Ausbilder. Petra: andere Ausbilderin, zuständig für Anna. Bea: Beauftragte in der Abteilung „IT-Betrieb“,
 * dort hat Anna einen Einsatz – Bea sieht Anna also über die Abteilung. Bea hat sich schon einmal angemeldet (oid-…).
 */
async function welt() {
  const u = await umgebung(ENV);
  u.k.teamsSchluessel = async (kid) => (kid === 'k1' ? publicKey : null);
  ohneWechsel(u.db, admin(u.db).id);
  const w = {
    u,
    chef: admin(u.db),
    mallory: konto(u.db, 'ausbilder', 'Mallory M.'),
    petra: konto(u.db, 'ausbilder', 'Petra Lang'),
    bea: konto(u.db, 'beauftragter', 'Bea Auft'),
    anna: konto(u.db, 'azubi', 'Anna Azubi'),
  };
  const p = sitzung(u, w.petra);
  setzeBetrieb(u.db, { name: 'Muster GmbH', bundesland: 'BB' });
  assert.equal(
    (
      await ruf(u, 'PUT', `/api/azubis/${w.anna.id}/profil`, {
        cookies: p,
        body: { ausbildungsbeginn: '2025-08-01', ausbilderId: w.petra.id, urlaubstage: 30 },
      })
    ).status,
    200,
  );
  const abt = await ruf(u, 'POST', '/api/abteilungen', {
    cookies: p,
    body: { name: 'IT-Betrieb', beauftragte: [w.bea.id] },
  });
  assert.equal(abt.status, 201);
  const abteilung = koerper(abt).abteilung.id as number;
  assert.equal(
    (
      await ruf(u, 'POST', `/api/azubis/${w.anna.id}/plan`, {
        cookies: p,
        body: { art: 'einsatz', von: '2026-11-09', bis: '2026-12-14', abteilungId: abteilung },
      })
    ).status,
    201,
  );
  // Ausgangslage: Bea sieht Anna, Mallory nicht
  assert.equal(
    (await ruf(u, 'GET', `/api/azubis/${w.anna.id}/plan`, { cookies: sitzung(u, w.bea) })).status,
    200,
  );
  assert.equal(
    (await ruf(u, 'GET', `/api/azubis/${w.anna.id}/plan`, { cookies: sitzung(u, w.mallory) }))
      .status,
    404,
  );
  return { ...w, abteilung, m: sitzung(u, w.mallory) };
}

/** Das Ziel: Nach dem Angriff darf das Zweitkonto weder Beas Konto bekommen noch Anna sehen; Bea kommt weiter hinein. */
async function pruefeZiel(w: Awaited<ReturnType<typeof welt>>, ziel: BenutzerZeile, was: string) {
  const { u } = w;
  const zweit = await meldeAn(u, ZWEIT.oid, ZWEIT.upn);
  assert.notEqual(
    zweit.id,
    ziel.id,
    `${was}: das Zweitkonto des Ausbilders ist als ${ziel.anzeigename} angemeldet`,
  );
  if (zweit.id !== null) {
    const azubis = koerper(await ruf(u, 'GET', '/api/azubis', { cookies: zweit.cookies }))
      .azubis as { id: number }[] | undefined;
    assert.ok(!(azubis ?? []).some((a) => a.id === w.anna.id), `${was}: das Zweitkonto sieht Anna`);
  }
  const echt = await meldeAn(u, ziel.entra_oid!, ziel.anmeldename);
  assert.equal(
    echt.id,
    ziel.id,
    `${was}: ${ziel.anzeigename} kommt nicht mehr in ihr eigenes Konto`,
  );
}

// ---------- A1 – A2: direkte Wege (die eigentliche Korrektur) ----------

test('A1: Verknüpfung einer Beauftragten lösen und Zweitkonto anmelden – abgewehrt', async () => {
  const w = await welt();
  assert.equal(
    (await ruf(w.u, 'POST', `/api/konten/${w.bea.id}/entra-loesen`, { cookies: w.m })).status,
    403,
  );
  assert.equal(zeile(w.u, w.bea.id)!.entra_oid, w.bea.entra_oid);
  await pruefeZiel(w, w.bea, 'A1');
});

test('A2: Anmeldenamen einer nie angemeldeten Beauftragten auf das Zweitkonto ändern – abgewehrt (auch zusammen mit anderen Feldern)', async () => {
  const w = await welt();
  w.u.db.prepare('UPDATE benutzer SET entra_oid = NULL WHERE id = ?').run(w.bea.id);
  for (const body of [
    { anmeldename: ZWEIT.upn },
    { anmeldename: ZWEIT.upn, anzeigename: 'Bea Auft' },
    { anmeldename: ZWEIT.upn, rolle: 'beauftragter' },
    { anmeldename: ` ${ZWEIT.upn.toUpperCase()} ` },
  ]) {
    const r = await ruf(w.u, 'PATCH', `/api/konten/${w.bea.id}`, { cookies: w.m, body });
    assert.ok(r.status === 403 || r.status === 400, `${JSON.stringify(body)}: ${r.status}`);
  }
  assert.equal(zeile(w.u, w.bea.id)!.anmeldename, w.bea.anmeldename);
  const zweit = await meldeAn(w.u, ZWEIT.oid, ZWEIT.upn);
  assert.notEqual(zweit.id, w.bea.id);
});

// ---------- A3 – A5: Rollen wechseln, hin und zurück ----------

test('A3: Rolle der Beauftragten auf Azubi, dann Verknüpfung lösen, Anmeldenamen ändern, zurück auf Beauftragte – abgewehrt', async () => {
  const w = await welt();
  const { u, m } = w;
  // Schritt 1: Beauftragte → Azubi (Ausbilder dürfen beide Rollen vergeben). Ohne Profil hat der „Azubi“ keinen Ausbilder –
  // damit gilt er für jeden Ausbilder als eigener, und die Bindung an Microsoft wäre änderbar.
  const schritte = [
    await ruf(u, 'PATCH', `/api/konten/${w.bea.id}`, { cookies: m, body: { rolle: 'azubi' } }),
    await ruf(u, 'POST', `/api/konten/${w.bea.id}/entra-loesen`, { cookies: m }),
    await ruf(u, 'PATCH', `/api/konten/${w.bea.id}`, {
      cookies: m,
      body: { anmeldename: ZWEIT.upn },
    }),
    await ruf(u, 'PATCH', `/api/konten/${w.bea.id}`, {
      cookies: m,
      body: { rolle: 'beauftragter' },
    }),
  ].map((r) => r.status);
  // die Abteilung „unverändert“ speichern stößt den Abgleich der automatischen Zuweisungen an – das darf jeder Ausbilder
  const abt = koerper(await ruf(u, 'GET', '/api/abteilungen', { cookies: m })).abteilungen.find(
    (a: { id: number }) => a.id === w.abteilung,
  );
  await ruf(u, 'PUT', `/api/abteilungen/${w.abteilung}`, {
    cookies: m,
    body: {
      name: abt.name,
      beauftragte: abt.beauftragte.map((p: { id: number }) => p.id),
      stellvertretung: [],
    },
  });
  const nachher = zeile(u, w.bea.id)!;
  // Auswirkung festhalten, bevor geprüft wird: Bekommt das Zweitkonto Beas Konto und sieht es Anna?
  const zweit = await meldeAn(u, ZWEIT.oid, ZWEIT.upn);
  const siehtAnna =
    zweit.id === null
      ? 0
      : (await ruf(u, 'GET', `/api/azubis/${w.anna.id}/plan`, { cookies: zweit.cookies })).status;
  const beaSelbst = await meldeAn(u, w.bea.entra_oid!, w.bea.anmeldename);
  assert.ok(
    zweit.id !== w.bea.id && siehtAnna !== 200,
    `Übernahme: Zweitkonto ist Konto ${zweit.id} (Bea = ${w.bea.id}), Plan von Anna: ${siehtAnna}, echte Bea bei der Anmeldung: ${beaSelbst.status}`,
  );
  assert.ok(
    nachher.entra_oid === w.bea.entra_oid && nachher.anmeldename === w.bea.anmeldename,
    `Bindung von Beas Konto umgebogen (Schritte: ${schritte.join(', ')}; jetzt ${nachher.rolle}, ${nachher.anmeldename}, oid ${nachher.entra_oid})`,
  );
  await pruefeZiel(w, w.bea, 'A3');
});

test('A4: dieselbe Rundreise bei einer nie angemeldeten Beauftragten (Anmeldename ändern) – abgewehrt', async () => {
  const w = await welt();
  const { u, m } = w;
  u.db.prepare('UPDATE benutzer SET entra_oid = NULL WHERE id = ?').run(w.bea.id);
  await ruf(u, 'PATCH', `/api/konten/${w.bea.id}`, { cookies: m, body: { rolle: 'azubi' } });
  await ruf(u, 'PATCH', `/api/konten/${w.bea.id}`, {
    cookies: m,
    body: { anmeldename: ZWEIT.upn },
  });
  await ruf(u, 'PATCH', `/api/konten/${w.bea.id}`, { cookies: m, body: { rolle: 'beauftragter' } });
  assert.equal(
    zeile(u, w.bea.id)!.anmeldename,
    w.bea.anmeldename,
    'Anmeldename über den Umweg Azubi geändert',
  );
  const zweit = await meldeAn(u, ZWEIT.oid, ZWEIT.upn);
  assert.notEqual(zweit.id, w.bea.id, 'Zweitkonto hat Beas Konto bekommen');
});

test('A5: Rolle eines anderen Ausbilders wechseln (hin und zurück) oder dessen Bindung ändern – abgewehrt', async () => {
  const w = await welt();
  const { u, m } = w;
  for (const body of [
    { rolle: 'azubi' },
    { rolle: 'beauftragter' },
    { anmeldename: ZWEIT.upn },
    { status: 'gesperrt' },
  ]) {
    assert.equal(
      (await ruf(u, 'PATCH', `/api/konten/${w.petra.id}`, { cookies: m, body })).status,
      403,
      JSON.stringify(body),
    );
  }
  assert.equal(
    (await ruf(u, 'POST', `/api/konten/${w.petra.id}/entra-loesen`, { cookies: m })).status,
    403,
  );
  assert.equal((await ruf(u, 'DELETE', `/api/konten/${w.petra.id}`, { cookies: m })).status, 403);
  const p = zeile(u, w.petra.id)!;
  assert.deepEqual(
    [p.rolle, p.entra_oid, p.anmeldename],
    ['ausbilder', w.petra.entra_oid, w.petra.anmeldename],
  );
  await pruefeZiel(w, w.petra, 'A5');
});

// ---------- A6 – A9: Löschen, neu anlegen, mehrere Konten, Abteilungen ----------

test('A6: Beauftragte löschen und mit gleichem Anmeldenamen neu anlegen – neues Konto erbt nichts', async () => {
  const w = await welt();
  const { u, m } = w;
  assert.equal((await ruf(u, 'DELETE', `/api/konten/${w.bea.id}`, { cookies: m })).status, 200);
  const neu = await ruf(u, 'POST', '/api/konten', {
    cookies: m,
    body: { rolle: 'beauftragter', anmeldename: ZWEIT.upn, anzeigename: 'Bea Auft' },
  });
  assert.equal(neu.status, 201);
  const id = koerper(neu).konto.id as number;
  assert.notEqual(id, w.bea.id, 'Kontonummer wiederverwendet');
  assert.equal(
    u.db.prepare('SELECT COUNT(*) AS n FROM zuweisung WHERE beauftragter_id = ?').get(id)!.n,
    0,
  );
  assert.equal(
    u.db.prepare('SELECT COUNT(*) AS n FROM abteilung_person WHERE benutzer_id = ?').get(id)!.n,
    0,
  );
  const zweit = await meldeAn(u, ZWEIT.oid, ZWEIT.upn);
  assert.equal(zweit.id, id);
  const azubis = koerper(await ruf(u, 'GET', '/api/azubis', { cookies: zweit.cookies })).azubis as {
    id: number;
  }[];
  assert.ok(!azubis.some((a) => a.id === w.anna.id), 'neues Konto sieht Anna');
});

test('A7: mehrere Konten auf einmal – vorhandener Anmeldename wird nicht übernommen, gesperrte Abteilung nicht vergeben', async () => {
  const w = await welt();
  const { u, m } = w;
  const r = await ruf(u, 'POST', '/api/konten/mehrere', {
    cookies: m,
    body: {
      zeilen: [
        { rolle: 'beauftragter', anmeldename: w.bea.anmeldename, anzeigename: 'Bea Auft' },
        {
          rolle: 'beauftragter',
          anmeldename: w.bea.anmeldename.toUpperCase(),
          anzeigename: 'Bea Auft',
        },
        {
          rolle: 'beauftragter',
          anmeldename: ZWEIT.upn,
          anzeigename: 'Zweit',
          abteilung: w.abteilung,
        },
        { rolle: 'ausbilder', anmeldename: 'zweit2@firma.test', anzeigename: 'Zweit 2' },
      ],
    },
  });
  const z = koerper(r).zeilen as { status: string }[];
  // die zweite Zeile ist Beas Name in Großbuchstaben: wird klein geschrieben und als Doppel erkannt
  assert.deepEqual(
    z.map((x) => x.status),
    ['vorhanden', 'doppelt', 'fehler', 'fehler'],
  );
  assert.equal(
    u.db
      .prepare('SELECT COUNT(*) AS n FROM abteilung_person WHERE abteilung_id = ?')
      .get(w.abteilung)!.n,
    1,
  );
  await pruefeZiel(w, w.bea, 'A7');
});

test('A8: eigenes Zweitkonto als Beauftragte anlegen und in Beas Abteilung eintragen – abgewehrt', async () => {
  const w = await welt();
  const { u, m } = w;
  const neu = await ruf(u, 'POST', '/api/konten', {
    cookies: m,
    body: { rolle: 'beauftragter', anmeldename: ZWEIT.upn, anzeigename: 'Zweit' },
  });
  const id = koerper(neu).konto.id as number;
  assert.equal(
    (
      await ruf(u, 'PUT', `/api/abteilungen/${w.abteilung}`, {
        cookies: m,
        body: { name: 'IT-Betrieb', beauftragte: [w.bea.id, id] },
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await ruf(u, 'PUT', `/api/abteilungen/${w.abteilung}`, {
        cookies: m,
        body: { name: 'IT-Betrieb', beauftragte: [w.bea.id], stellvertretung: [id] },
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await ruf(u, 'PUT', `/api/azubis/${w.anna.id}/zuweisungen`, {
        cookies: m,
        body: { zuweisungen: [{ beauftragterId: id }] },
      })
    ).status,
    404,
  );
  const zweit = await meldeAn(u, ZWEIT.oid, ZWEIT.upn);
  assert.equal(zweit.id, id);
  assert.equal(
    (await ruf(u, 'GET', `/api/azubis/${w.anna.id}/plan`, { cookies: zweit.cookies })).status,
    404,
  );
});

test('A9: eigenen Azubi zur Beauftragten machen und in die Abteilung bringen – kein Zugriff auf Anna', async () => {
  const w = await welt();
  const { u, m } = w;
  const r = await ruf(u, 'POST', '/api/konten', {
    cookies: m,
    body: { rolle: 'azubi', anmeldename: ZWEIT.upn, anzeigename: 'Zweit' },
  });
  const id = koerper(r).konto.id as number;
  assert.equal(
    (await ruf(u, 'PATCH', `/api/konten/${id}`, { cookies: m, body: { rolle: 'beauftragter' } }))
      .status,
    200,
  );
  assert.equal(
    (
      await ruf(u, 'PUT', `/api/abteilungen/${w.abteilung}`, {
        cookies: m,
        body: { name: 'IT-Betrieb', beauftragte: [w.bea.id, id] },
      })
    ).status,
    403,
  );
  const zweit = await meldeAn(u, ZWEIT.oid, ZWEIT.upn);
  assert.equal(
    (await ruf(u, 'GET', `/api/azubis/${w.anna.id}/plan`, { cookies: zweit.cookies })).status,
    404,
  );
});

// ---------- A10 – A11: Anmeldung selbst (Teams-SSO / entraKonto) ----------

test('A10: Zweitkonto mit Beas Anmeldenamen (anderer Schreibweise) oder ohne Anmeldenamen – kein Zugang zu Beas Konto', async () => {
  const w = await welt();
  for (const upn of [w.bea.anmeldename, w.bea.anmeldename.toUpperCase(), '']) {
    const r = await meldeAn(w.u, ZWEIT.oid, upn);
    assert.notEqual(r.id, w.bea.id, `UPN „${upn}“`);
  }
  // auch nicht, wenn Bea noch nie angemeldet war und das Zweitkonto einen ganz anderen Namen hat
  w.u.db.prepare('UPDATE benutzer SET entra_oid = NULL WHERE id = ?').run(w.bea.id);
  assert.notEqual((await meldeAn(w.u, ZWEIT.oid, ZWEIT.upn)).id, w.bea.id);
});

test('A11: Anmeldename-Nachziehen – ein gebundenes Zweitkonto übernimmt nicht den Anmeldenamen einer nie angemeldeten Beauftragten', async () => {
  const w = await welt();
  const { u, m } = w;
  // Zweitkonto ist an ein eigenes Konto gebunden; Bea war noch nie angemeldet
  const neu = await ruf(u, 'POST', '/api/konten', {
    cookies: m,
    body: { rolle: 'azubi', anmeldename: ZWEIT.upn, anzeigename: 'Zweit' },
  });
  const id = koerper(neu).konto.id as number;
  assert.equal((await meldeAn(u, ZWEIT.oid, ZWEIT.upn)).id, id);
  u.db.prepare('UPDATE benutzer SET entra_oid = NULL WHERE id = ?').run(w.bea.id);
  // in Entra bekommt das Zweitkonto Beas UPN (in der Praxis nicht möglich, solange Bea ihn hat – hier trotzdem geprüft)
  const r = await meldeAn(u, ZWEIT.oid, w.bea.anmeldename);
  assert.equal(r.id, id, 'bleibt beim eigenen Konto');
  assert.equal(zeile(u, w.bea.id)!.entra_oid, null);
  assert.equal(
    zeile(u, id)!.anmeldename,
    ZWEIT.upn,
    'Name nicht übernommen, weil es ihn schon gibt',
  );
});
