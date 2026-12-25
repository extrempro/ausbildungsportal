import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { alarm, merkeMicrosoft, metriken, pruefeProtokoll, RUHE_MS, zustand } from '../alarm';
import { loadConfig } from '../config';
import { erzeugeServer } from '../http';
import { protokolliere } from '../protokoll';
import type { Mail } from '../smtp';
import { admin, APP, konto, ohneWechsel, ruf, sitzung, umgebung } from './hilfe';

const ENTRA = {
  ENTRA_TENANT_ID: '11111111-2222-4333-8444-555555555555',
  ENTRA_CLIENT_ID: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
  ENTRA_CLIENT_SECRET: 'geheim',
};
const ALARM = {
  ALARM_WEBHOOK_URL: 'https://alarm.firma.test/kanal',
  ALARM_MAIL: 'it@firma.test, bereitschaft@firma.test',
  SMTP_HOST: 'mail.firma.test',
  SMTP_ABSENDER: 'portal@firma.test',
};

/** Umgebung, die Teams-Karten und Mails sammelt statt sie zu senden */
async function mitAlarm(env: Record<string, string> = {}, graph?: () => Promise<void>) {
  const karten: { url: string; text: string }[] = [];
  const mails: Mail[] = [];
  const u = await umgebung(
    { ...ALARM, ...env },
    null,
    async (url, body) => {
      karten.push({ url, text: JSON.stringify(body) });
      return { ok: true, status: 200 };
    },
    async (m) => {
      mails.push(m);
    },
    graph,
  );
  pruefeProtokoll(u.k); // merkt sich die Stelle
  const warte = () => new Promise((r) => setTimeout(r, 20));
  return { u, karten, mails, warte };
}

test('Alarm: Anmeldung des Super-Admins geht an Teams und an jede Mail-Adresse – ohne Namen und ohne IP', async () => {
  const { u, karten, mails, warte } = await mitAlarm();
  const r = await ruf(u, 'POST', '/api/auth/lokal', {
    body: { benutzername: 'chef', passwort: 'Start-Passwort-2026!' },
    ip: '10.0.0.77',
  });
  assert.equal(r.status, 200);
  pruefeProtokoll(u.k);
  await warte();
  assert.equal(karten.length, 1);
  assert.equal(karten[0].url, 'https://alarm.firma.test/kanal');
  assert.match(karten[0].text, /Super-Admin angemeldet/);
  assert.deepEqual(mails.map((m) => m.an).sort(), ['bereitschaft@firma.test', 'it@firma.test']);
  assert.match(mails[0].betreff, /^Alarm Ausbildungsportal: Super-Admin angemeldet$/);
  for (const inhalt of [karten[0].text, mails[0].text, mails[0].html ?? '']) {
    assert.doesNotMatch(inhalt, /chef|10\.0\.0\.77/, 'weder Name noch IP');
  }
  assert.ok(u.logs.some((l) => l.startsWith('ALARM [admin_anmeldung]')));
});

test('Alarm: Notfallzugang über die Kommandozeile und erweiterte Rechte lösen aus, gewöhnliche Änderungen nicht', async () => {
  const { u, karten, warte } = await mitAlarm();
  const chef = admin(u.db);
  const ausbilder = konto(u.db, 'ausbilder', 'Petra Lang');
  // gewöhnlich: Rolle Beauftragte, Gesamtsicht aus, Stammdaten
  protokolliere(
    u.db,
    u.uhr.jetzt,
    'konto',
    'konto_angelegt',
    ausbilder,
    null,
    'Rolle beauftragter',
  );
  protokolliere(
    u.db,
    u.uhr.jetzt,
    'konto',
    'konto_geaendert',
    chef,
    ausbilder,
    'Gesamtsicht über alle Azubis ausgeschaltet',
  );
  protokolliere(
    u.db,
    u.uhr.jetzt,
    'konto',
    'passwort_zurueckgesetzt',
    chef,
    ausbilder,
    'im Portal',
  );
  pruefeProtokoll(u.k);
  await warte();
  assert.equal(karten.length, 0);
  // Notfallzugang wie in scripts/admin-reset.ts
  protokolliere(
    u.db,
    u.uhr.jetzt,
    'konto',
    'passwort_zurueckgesetzt',
    null,
    chef,
    'über die Kommandozeile',
  );
  // Rechte: Rolle Ausbilder (Änderung und neues Konto) und Gesamtsicht – selten, deshalb jedes Ereignis einzeln
  protokolliere(
    u.db,
    u.uhr.jetzt,
    'konto',
    'rolle_geaendert',
    chef,
    ausbilder,
    'beauftragter → ausbilder',
  );
  protokolliere(u.db, u.uhr.jetzt, 'konto', 'konto_angelegt', chef, ausbilder, 'Rolle ausbilder');
  protokolliere(
    u.db,
    u.uhr.jetzt,
    'konto',
    'konto_geaendert',
    chef,
    ausbilder,
    'Gesamtsicht über alle Azubis eingeschaltet',
  );
  pruefeProtokoll(u.k);
  await warte();
  assert.equal(karten.length, 4);
  assert.match(karten[0].text, /Notfallzugang/);
  for (const kk of karten.slice(1)) assert.match(kk.text, /Rechte erweitert/);
});

test('Alarm: was in der Ruhezeit unterdrückt wird, geht danach als Sammelmeldung hinaus – auch ohne neues Ereignis', async () => {
  const { u, karten, warte } = await mitAlarm();
  alarm(u.k, 'sicherung');
  alarm(u.k, 'sicherung');
  alarm(u.k, 'sicherung');
  pruefeProtokoll(u.k);
  await warte();
  assert.equal(karten.length, 1, 'in der Ruhezeit nur einer');
  u.uhr.jetzt = new Date(u.uhr.jetzt.getTime() + RUHE_MS + 1000);
  pruefeProtokoll(u.k);
  await warte();
  assert.equal(karten.length, 2);
  assert.match(karten[1].text, /Tägliche Sicherung fehlgeschlagen – noch 2 weitere Male/);
  pruefeProtokoll(u.k);
  await warte();
  assert.equal(karten.length, 2, 'nur einmal');
});

test('Alarm: die gelesene Stelle im Protokoll übersteht einen Neustart', async () => {
  const { u, karten, warte } = await mitAlarm();
  // „Neustart“: neuer Kontext auf derselben Datenbank, dazwischen ein Notfallzugang
  protokolliere(
    u.db,
    u.uhr.jetzt,
    'konto',
    'passwort_zurueckgesetzt',
    null,
    admin(u.db),
    'über die Kommandozeile',
  );
  const { erzeugeKontext } = await import('../start');
  const k2 = await erzeugeKontext(u.db, u.cfg, {
    log: () => {},
    jetzt: () => u.uhr.jetzt,
    entra: null,
    sende: u.k.sende,
    mail: u.k.mail,
  });
  pruefeProtokoll(k2);
  await warte();
  assert.equal(karten.length, 1);
  assert.match(karten[0].text, /Notfallzugang/);
});

test('Alarm: viele fehlgeschlagene Anmeldungen (Schwelle einstellbar) und eine Sperre des Super-Admins', async () => {
  const { u, karten, warte } = await mitAlarm({ ALARM_FEHLVERSUCHE: '5' });
  for (let i = 0; i < 4; i++)
    assert.equal(
      (
        await ruf(u, 'POST', '/api/auth/lokal', {
          body: { benutzername: 'niemand', passwort: 'falsch' },
          ip: `10.0.1.${i}`,
        })
      ).status,
      401,
    );
  pruefeProtokoll(u.k);
  await warte();
  assert.equal(karten.length, 0, 'unter der Schwelle');
  await ruf(u, 'POST', '/api/auth/lokal', {
    body: { benutzername: 'niemand', passwort: 'falsch' },
    ip: '10.0.1.9',
  });
  pruefeProtokoll(u.k);
  await warte();
  assert.equal(karten.length, 1);
  assert.match(karten[0].text, /Viele fehlgeschlagene Anmeldungen – 5 in 15 Minuten/);
  // Sperre: steht im Protokoll und zählt als Alarm derselben Art (in der Ruhezeit nur mitgezählt)
  for (let i = 0; i < 10; i++)
    await ruf(u, 'POST', '/api/auth/lokal', {
      body: { benutzername: 'chef', passwort: 'falsch' },
      ip: `10.0.2.${i}`,
    });
  assert.ok(
    (
      u.db
        .prepare("SELECT COUNT(*) AS n FROM protokoll WHERE aktion = 'anmeldung_gesperrt'")
        .get() as { n: number }
    ).n >= 1,
  );
  pruefeProtokoll(u.k);
  await warte();
  // die Sperre ist eine eigene Art: die Ruhezeit der Fehlversuche verdeckt sie nicht
  assert.ok(
    karten.some((x) => /Super-Admin nach Fehlversuchen vorübergehend gesperrt/.test(x.text)),
  );
  assert.ok((zustand(u.k).ereignisse.get('sperre') ?? 0) >= 1);
});

test('Alarm: viele abgelehnte Zugriffe eines Kontos (fremde Kennungen durchprobieren)', async () => {
  const { u, karten, warte } = await mitAlarm({ ALARM_ABGELEHNT: '10' });
  const azubi = konto(u.db, 'azubi', 'Anna Azubi');
  const fremd = konto(u.db, 'azubi', 'Ben Beispiel');
  const c = sitzung(u, azubi);
  for (let i = 0; i < 9; i++)
    assert.equal(
      (await ruf(u, 'GET', `/api/azubis/${fremd.id + 100 + i}/profil`, { cookies: c })).status,
      404,
    );
  await warte();
  assert.equal(karten.length, 0);
  await ruf(u, 'GET', `/api/azubis/${fremd.id}/profil`, { cookies: c });
  await warte();
  assert.equal(karten.length, 1);
  assert.match(karten[0].text, /Viele abgelehnte Zugriffe eines Kontos – 10 in 5 Minuten/);
  assert.doesNotMatch(karten[0].text, /Anna/);
  // wer gemeint ist, steht im Protokoll
  const eintrag = u.db
    .prepare("SELECT ziel_id FROM protokoll WHERE aktion = 'alarm_abgelehnt'")
    .get() as { ziel_id: number };
  assert.equal(eintrag.ziel_id, azubi.id);
  // ein zweites Konto in der Ruhezeit des ersten: eigener Alarm
  const c2 = sitzung(u, fremd);
  for (let i = 0; i < 10; i++)
    await ruf(u, 'GET', `/api/azubis/${azubi.id + 500 + i}/profil`, { cookies: c2 });
  await warte();
  assert.equal(karten.length, 2);
  // ohne Anmeldung zählt nichts (das sind die 401)
  for (let i = 0; i < 20; i++) await ruf(u, 'GET', '/api/azubis/1/profil');
  await warte();
  assert.equal(karten.length, 2);
});

test('Alarm: Microsoft erst nach drei Stunden Störung, einmal; ein Erfolg setzt zurück', async () => {
  const { u, karten, warte } = await mitAlarm(ENTRA, async () => {
    throw new Error('gestört');
  });
  await assert.rejects(u.k.graph('/x', {}));
  u.uhr.jetzt = new Date(u.uhr.jetzt.getTime() + 2 * 60 * 60 * 1000);
  await assert.rejects(u.k.graph('/x', {}));
  await warte();
  assert.equal(karten.length, 0, 'nach zwei Stunden noch nicht');
  u.uhr.jetzt = new Date(u.uhr.jetzt.getTime() + 61 * 60 * 1000);
  await assert.rejects(u.k.graph('/x', {}));
  await assert.rejects(u.k.graph('/x', {}));
  await warte();
  assert.equal(karten.length, 1);
  assert.match(karten[0].text, /Microsoft/);
  merkeMicrosoft(u.k, true);
  assert.match(metriken(u.k), /ausbildungsportal_microsoft_gestoert 0/);
});

test('Alarm: ohne Kanal und Mail nur im Log; ein Fehler beim Senden stört das Portal nicht', async () => {
  const u = await umgebung();
  assert.equal(alarm(u.k, 'sicherung'), true);
  assert.ok(
    u.logs.some((l) => l.startsWith('ALARM [sicherung] Tägliche Sicherung fehlgeschlagen')),
  );
  const kaputt = await umgebung(ALARM, null, async () => {
    throw new Error('weg');
  });
  assert.equal(alarm(kaputt.k, 'pflege', 'x'), true);
  await new Promise((r) => setTimeout(r, 20));
  assert.ok(kaputt.logs.some((l) => l.includes('Alarm an Teams fehlgeschlagen')));
  assert.ok(kaputt.logs.some((l) => l.includes('Alarm per Mail fehlgeschlagen')));
});

test('Alarm: Einstellungen werden geprüft', () => {
  const basis = { APP_URL: APP };
  assert.throws(
    () => loadConfig({ ...basis, ALARM_WEBHOOK_URL: 'http://unsicher.firma.test' }, []),
    /ALARM_WEBHOOK_URL/,
  );
  assert.throws(
    () => loadConfig({ ...basis, ALARM_MAIL: 'it@firma.test, keine-adresse' }, []),
    /ALARM_MAIL/,
  );
  assert.throws(() => loadConfig({ ...basis, ALARM_FEHLVERSUCHE: '0' }, []), /ALARM_FEHLVERSUCHE/);
  for (const w of ['1e3', '0x10', '+5', '5.0'])
    assert.throws(() => loadConfig({ ...basis, ALARM_ABGELEHNT: w }, []), /ALARM_ABGELEHNT/, w);
  assert.throws(() => loadConfig({ ...basis, METRIKEN_TOKEN: 'zu-kurz' }, []), /METRIKEN_TOKEN/);
  const cfg = loadConfig({ ...basis }, []);
  assert.deepEqual(cfg.alarm, { webhook: null, mail: [], fehlversuche: 20, abgelehnt: 30 });
  assert.equal(cfg.metrikenToken, null);
});

test('Messwerte: GET /metrics nur mit Token, im Textformat von Prometheus, ohne Namen', async () => {
  const TOKEN = 'a'.repeat(40);
  const dist = mkdtempSync(join(tmpdir(), 'ap-metriken-'));
  writeFileSync(join(dist, 'index.html'), '<!doctype html><title>Ausbildungsportal</title>');
  const start = async (env: Record<string, string>) => {
    const u = await umgebung(env);
    const server: Server = erzeugeServer(u.k, dist);
    await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
    return { u, server, basis: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
  };
  // ohne Token gibt es den Pfad nicht
  const ohne = await start({});
  assert.equal((await fetch(`${ohne.basis}/metrics`)).status, 404);
  ohne.server.close();

  const m = await start({ METRIKEN_TOKEN: TOKEN });
  try {
    assert.equal((await fetch(`${m.basis}/metrics`)).status, 401);
    assert.equal(
      (
        await fetch(`${m.basis}/metrics`, {
          headers: { authorization: `Bearer ${'b'.repeat(40)}` },
        })
      ).status,
      401,
    );
    assert.equal(
      (
        await fetch(`${m.basis}/metrics`, {
          method: 'POST',
          headers: { authorization: `Bearer ${TOKEN}` },
        })
      ).status,
      404,
    );
    // ein paar Anfragen und ein Ereignis
    const chef = admin(m.u.db);
    ohneWechsel(m.u.db, chef.id);
    const azubi = konto(m.u.db, 'azubi', 'Anna Azubi');
    await ruf(m.u, 'GET', '/api/ich', { cookies: sitzung(m.u, azubi) });
    await ruf(m.u, 'GET', '/api/ich');
    alarm(m.u.k, 'sicherung');
    const r = await fetch(`${m.basis}/metrics`, { headers: { authorization: `Bearer ${TOKEN}` } });
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type') ?? '', /^text\/plain; version=0\.0\.4/);
    assert.equal(r.headers.get('cache-control'), 'no-store');
    const text = await r.text();
    assert.match(text, /^ausbildungsportal_info\{version="\d+\.\d+\.\d+"\} 1$/m);
    assert.match(text, /^ausbildungsportal_ereignisse_total\{art="sicherung"\} 1$/m);
    assert.match(text, /^ausbildungsportal_ereignisse_total\{art="admin_anmeldung"\} 0$/m);
    assert.match(text, /^ausbildungsportal_anfragen_total\{status="2xx"\} [1-9]\d*$/m);
    assert.match(text, /^ausbildungsportal_anfragen_total\{status="4xx"\} [1-9]\d*$/m);
    assert.match(text, /^ausbildungsportal_sicherung_alter_sekunden -1$/m);
    assert.doesNotMatch(text, /Anna|chef/);
    // jede Zeile ist Kommentar oder „Name{…} Zahl“
    for (const z of text.trim().split('\n'))
      assert.match(z, /^(# (HELP|TYPE) .+|[a-z_]+(\{[a-z]+="[^"\n]*"\})? -?\d+(\.\d+)?)$/, z);
  } finally {
    m.server.close();
  }
});
