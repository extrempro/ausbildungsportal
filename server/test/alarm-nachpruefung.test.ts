import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import type { Server } from 'node:http';
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  alarm,
  merkeAbgelehnt,
  merkeFehlversuch,
  merkePflege,
  pruefeProtokoll,
  RUHE_MS,
  zustand,
} from '../alarm';
import { loadConfig } from '../config';
import { erzeugeServer } from '../http';
import { protokolliere } from '../protokoll';
import type { Mail } from '../smtp';
import { erzeugeKontext } from '../start';
import { admin, APP, konto, ohneWechsel, ruf, sitzung, umgebung } from './hilfe';

/*
 * Nachprüfung (unabhängiger Prüfer) für Alarm und Messwerte: Jeder Test ist ein Angriffsweg.
 */

const ALARM = {
  ALARM_WEBHOOK_URL: 'https://alarm.firma.test/kanal/geheim-123',
  ALARM_MAIL: 'it@firma.test',
  SMTP_HOST: 'mail.firma.test',
  SMTP_ABSENDER: 'portal@firma.test',
};
const TOKEN = 'k7Qx2'.repeat(8);
const warte = () => new Promise((r) => setTimeout(r, 20));

async function mitAlarm(env: Record<string, string> = {}, sendeStatus = 200) {
  const karten: string[] = [];
  const mails: Mail[] = [];
  const u = await umgebung(
    { ...ALARM, ...env },
    null,
    async (_url, body) => {
      karten.push(JSON.stringify(body));
      return { ok: sendeStatus < 300, status: sendeStatus };
    },
    async (m) => {
      mails.push(m);
    },
  );
  pruefeProtokoll(u.k);
  return { u, karten, mails };
}

// ---------- /metrics ----------

/** Rohe Anfrage (fetch normalisiert Pfade wie //metrics) */
function roh(
  port: number,
  methode: string,
  pfad: string,
  headers: Record<string, string> = {},
): Promise<{ status: number; text: string }> {
  return new Promise((ok, fehl) => {
    const r = request({ host: '127.0.0.1', port, method: methode, path: pfad, headers }, (res) => {
      let text = '';
      res.on('data', (d) => (text += d));
      res.on('end', () => ok({ status: res.statusCode ?? 0, text }));
    });
    r.on('error', fehl);
    r.end();
  });
}

async function metrikServer() {
  const dist = mkdtempSync(join(tmpdir(), 'ap-nachpruefung-'));
  writeFileSync(join(dist, 'index.html'), '<!doctype html><title>Portal</title>');
  const u = await umgebung({ METRIKEN_TOKEN: TOKEN });
  const server: Server = erzeugeServer(u.k, dist);
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  return { u, server, port: (server.address() as AddressInfo).port };
}

test('Nachprüfung /metrics: ohne, mit falschem, zu kurzem, zu langem und anders geschriebenem Token → 401 ohne Inhalt', async () => {
  const { server, port } = await metrikServer();
  try {
    const falsch: Record<string, string>[] = [
      {},
      { authorization: '' },
      { authorization: `Bearer ${TOKEN.slice(0, -1)}` },
      { authorization: `Bearer ${TOKEN}x` },
      { authorization: `bearer ${TOKEN}` },
      { authorization: `Basic ${Buffer.from(`x:${TOKEN}`).toString('base64')}` },
      { authorization: TOKEN },
      { authorization: `Bearer ${'ä'.repeat(TOKEN.length / 2)}` }, // gleiche Bytelänge, andere Zeichen
    ];
    for (const h of falsch) {
      const r = await roh(port, 'GET', '/metrics', h);
      assert.equal(r.status, 401, JSON.stringify(h));
      assert.doesNotMatch(r.text, /ausbildungsportal_/);
    }
    assert.equal(
      (await roh(port, 'GET', '/metrics', { authorization: `Bearer ${TOKEN}` })).status,
      200,
    );
    // Leerzeichen am Ende entfernt Node beim Lesen des Kopfes (HTTP-Regel) – gleichwertig zum richtigen Token, kein Fund
    assert.equal(
      (await roh(port, 'GET', '/metrics', { authorization: `Bearer ${TOKEN} ` })).status,
      200,
    );
  } finally {
    server.close();
  }
});

test('Nachprüfung /metrics: HEAD, POST, PUT und Pfadvarianten liefern keine Messwerte', async () => {
  const { server, port } = await metrikServer();
  const mit = { authorization: `Bearer ${TOKEN}` };
  try {
    for (const m of ['HEAD', 'POST', 'PUT', 'DELETE', 'OPTIONS'])
      assert.equal((await roh(port, m, '/metrics', mit)).status, 404, m);
    // Abfrage-Teil ändert nichts am Schutz
    assert.equal((await roh(port, 'GET', '/metrics?format=json')).status, 401);
    assert.equal((await roh(port, 'GET', '/metrics?format=json', mit)).status, 200);
    // andere Schreibweisen: nie Messwerte, egal ob mit oder ohne Token
    for (const pfad of [
      '/metrics/',
      '/METRICS',
      '//metrics',
      '/%6detrics',
      '/metrics%2f',
      '/metrics;x',
      '/metrics.txt',
      '/api/metrics',
    ]) {
      for (const h of [{}, mit] as Record<string, string>[]) {
        const r = await roh(port, 'GET', pfad, h);
        assert.doesNotMatch(
          r.text,
          /ausbildungsportal_ereignisse_total/,
          `${pfad} ${JSON.stringify(h)}`,
        );
      }
    }
    // /./metrics und /api/../metrics: new URL() normalisiert zu /metrics – dann gilt derselbe Token-Schutz
    for (const pfad of ['/./metrics', '/api/../metrics', '/api/%2e%2e/metrics']) {
      assert.equal((await roh(port, 'GET', pfad)).status, 401, pfad);
      assert.equal((await roh(port, 'GET', pfad, mit)).status, 200, pfad);
    }
  } finally {
    server.close();
  }
});

test('Nachprüfung /metrics: Antwort ohne Namen, Kennungen, Anmeldenamen, Pfade; Zeitunterschied falsch/richtig unauffällig', async () => {
  const { u, server, port } = await metrikServer();
  try {
    const anna = konto(u.db, 'azubi', 'Anna Musterfrau');
    const c = sitzung(u, anna);
    for (let i = 0; i < 3; i++)
      await ruf(u, 'GET', `/api/azubis/${anna.id + 900 + i}/profil`, { cookies: c });
    await ruf(u, 'POST', '/api/auth/lokal', {
      body: { benutzername: 'ben.beispiel@firma.test', passwort: 'x' },
      ip: '10.9.8.7',
    });
    pruefeProtokoll(u.k);
    pruefeProtokoll(u.k);
    merkePflege(u.k, 12, `SQLITE_FULL: /daten/${'x'}/portal.db`);
    const r = await roh(port, 'GET', '/metrics', { authorization: `Bearer ${TOKEN}` });
    assert.equal(r.status, 200);
    assert.doesNotMatch(
      r.text,
      /Anna|Musterfrau|ben\.beispiel|firma\.test|10\.9\.8\.7|\/daten|SQLITE|azubi[0-9]|oid-/,
    );
    // keine Kennungen von Konten als Label
    assert.doesNotMatch(r.text, /benutzer|konto="|id="/);
    // grobe Zeitprüfung: falsches Token kostet nicht messbar mehr/weniger als ein zu kurzes (nur Länge verrät sich, das ist gewollt)
    const mess = async (h: Record<string, string>) => {
      const t = process.hrtime.bigint();
      for (let i = 0; i < 50; i++) await roh(port, 'GET', '/metrics', h);
      return Number(process.hrtime.bigint() - t) / 50;
    };
    const a = await mess({ authorization: `Bearer ${'0'.repeat(TOKEN.length)}` });
    const b = await mess({ authorization: `Bearer ${TOKEN.slice(0, -1)}0` });
    assert.ok(Math.abs(a - b) < Math.max(a, b), 'kein grober Unterschied');
  } finally {
    server.close();
  }
});

// ---------- Einschleusen in Teams-Karte, Mail und Log ----------

test('Nachprüfung Alarm: Anzeigenamen, Benutzernamen und Detailtexte gelangen nicht in Karte, Mail oder Alarm-Log', async () => {
  const { u, karten, mails } = await mitAlarm({ ALARM_FEHLVERSUCHE: '3' });
  const boese =
    '**[Jetzt klicken](https://boese.firma.test)**\n\n{"type":"Action.OpenUrl"}<img src=x>';
  // Anzeigename des Super-Admins mit Markdown und Kartenfeldern
  const chef = admin(u.db);
  u.db.prepare('UPDATE benutzer SET anzeigename = ? WHERE id = ?').run(boese, chef.id);
  assert.equal(
    (
      await ruf(u, 'POST', '/api/auth/lokal', {
        body: { benutzername: 'chef', passwort: 'Start-Passwort-2026!' },
        ip: '10.1.2.3',
      })
    ).status,
    200,
  );
  // Benutzername beim Anmelden und Entra-/Teams-Details mit Markdown
  for (let i = 0; i < 3; i++)
    await ruf(u, 'POST', '/api/auth/lokal', {
      body: { benutzername: boese, passwort: 'x' },
      ip: `10.1.3.${i}`,
    });
  protokolliere(
    u.db,
    u.uhr.jetzt,
    'konto',
    'anmeldung_fehlgeschlagen',
    null,
    null,
    `Entra-Konto ${boese} ohne Konto in der App`,
  );
  protokolliere(
    u.db,
    u.uhr.jetzt,
    'konto',
    'anmeldung_fehlgeschlagen',
    null,
    null,
    `Teams: ${boese}`,
  );
  pruefeProtokoll(u.k);
  await warte();
  assert.ok(karten.length >= 2, 'Admin-Anmeldung und Fehlversuche');
  const alarmLog = u.logs.filter((l) => l.startsWith('ALARM')).join('\n');
  for (const inhalt of [
    ...karten,
    ...mails.map((m) => `${m.betreff}\n${m.text}\n${m.html ?? ''}`),
    alarmLog,
  ]) {
    assert.doesNotMatch(inhalt, /boese|Jetzt klicken|<img|10\.1\.[23]\.|chef/);
  }
  // die Karte hat genau eine Aktion, und die zeigt auf das Protokoll des Portals
  const karte = JSON.parse(karten[0]);
  assert.deepEqual(
    karte.attachments[0].content.actions.map((a: { url: string }) => a.url),
    [`${APP}/verwaltung/protokoll`],
  );
});

test('Nachprüfung Alarm: die Adresse des Teams-Kanals steht nie im Log, auch nicht bei Fehlern', async () => {
  const { u } = await mitAlarm({}, 500);
  alarm(u.k, 'sicherung');
  await warte();
  assert.ok(u.logs.some((l) => l.includes('Alarm an Teams fehlgeschlagen: Status 500')));
  assert.ok(!u.logs.some((l) => l.includes('geheim-123') || l.includes('alarm.firma.test')));
});

test('Nachprüfung Alarm: Zusatz der Pflege (Fehlermeldung) bleibt einzeilig im Log', async () => {
  const { u, karten } = await mitAlarm();
  merkePflege(u.k, 5, 'kaputt\nALARM [admin_anmeldung] Super-Admin angemeldet');
  await warte();
  assert.equal(u.logs.filter((l) => l.startsWith('ALARM')).length, 1);
  assert.ok(!u.logs.some((l) => l.includes('\n')), 'Log-Zeile ohne Zeilenumbruch');
  assert.doesNotMatch(karten[0], /\\n/);
});

// ---------- Ruhezeit: Unterdrücken ----------

test('Nachprüfung Ruhezeit: erst harmlose Fehlversuche, dann Sperre des Super-Admins – die Sperre geht trotzdem sofort hinaus', async () => {
  const { u, karten } = await mitAlarm({ ALARM_FEHLVERSUCHE: '5' });
  for (let i = 0; i < 5; i++)
    await ruf(u, 'POST', '/api/auth/lokal', {
      body: { benutzername: `niemand${i}`, passwort: 'x' },
      ip: `10.2.0.${i}`,
    });
  pruefeProtokoll(u.k);
  await warte();
  assert.equal(karten.length, 1);
  // jetzt das eigentliche Ziel: der Super-Admin wird gesperrt
  for (let i = 0; i < 5; i++)
    await ruf(u, 'POST', '/api/auth/lokal', {
      body: { benutzername: 'chef', passwort: 'falsch' },
      ip: `10.2.1.${i}`,
    });
  pruefeProtokoll(u.k);
  await warte();
  // die Sperre ist eine eigene Art – die Ruhezeit der Fehlversuche verdeckt sie nicht
  assert.equal(karten.length, 2);
  assert.match(karten[1], /gesperrt/);
});

test('Nachprüfung Ruhezeit: Unterdrücktes geht nach Ablauf der Ruhezeit auch ohne neues Ereignis hinaus', async () => {
  const { u, karten } = await mitAlarm();
  const chef = admin(u.db);
  // erste Anmeldung des Super-Admins (z. B. die echte), fünf Minuten später eine zweite (z. B. ein Angreifer)
  protokolliere(u.db, u.uhr.jetzt, 'konto', 'anmeldung', chef, null, 'lokal');
  pruefeProtokoll(u.k);
  u.uhr.jetzt = new Date(u.uhr.jetzt.getTime() + 5 * 60 * 1000);
  protokolliere(u.db, u.uhr.jetzt, 'konto', 'anmeldung', chef, null, 'lokal');
  pruefeProtokoll(u.k);
  await warte();
  // Anmeldungen des Super-Admins haben keine Ruhezeit: jede wird sofort gemeldet
  assert.equal(karten.length, 2, 'die zweite Anmeldung wird gemeldet');
  u.uhr.jetzt = new Date(u.uhr.jetzt.getTime() + RUHE_MS + 60_000);
  pruefeProtokoll(u.k);
  await warte();
  assert.equal(karten.length, 2, 'nichts doppelt');
});

test('Nachprüfung Ruhezeit: ein Konto löst „abgelehnt“ aus, ein zweites probiert danach unbemerkt durch', async () => {
  const { u, karten } = await mitAlarm({ ALARM_ABGELEHNT: '10' });
  const a = konto(u.db, 'azubi', 'Anna Azubi');
  const b = konto(u.db, 'azubi', 'Ben Beispiel');
  for (let i = 0; i < 10; i++)
    await ruf(u, 'GET', `/api/azubis/${a.id + 500 + i}/profil`, { cookies: sitzung(u, a) });
  await warte();
  assert.equal(karten.length, 1);
  const cb = sitzung(u, b);
  for (let i = 0; i < 200; i++)
    await ruf(u, 'GET', `/api/azubis/${b.id + 1000 + i}/profil`, { cookies: cb });
  await warte();
  assert.equal(karten.length, 2, 'ein anderes Konto ist ein neuer Vorfall');
});

test('Nachprüfung abgelehnt: Wer probiert hat, steht im Protokoll (der Alarm verweist darauf)', async () => {
  const { u, karten } = await mitAlarm({ ALARM_ABGELEHNT: '5' });
  const a = konto(u.db, 'azubi', 'Anna Azubi');
  for (let i = 0; i < 5; i++)
    await ruf(u, 'GET', `/api/azubis/${a.id + 500 + i}/profil`, { cookies: sitzung(u, a) });
  await warte();
  assert.equal(karten.length, 1);
  assert.match(karten[0], /Protokoll/);
  const n = (
    u.db
      .prepare('SELECT COUNT(*) AS n FROM protokoll WHERE benutzer_id = ? OR ziel_id = ?')
      .get(a.id, a.id) as { n: number }
  ).n;
  assert.ok(n >= 1, 'Eintrag zum Konto im Protokoll');
});

// ---------- Massenhaft auslösen / Speicher ----------

test('Nachprüfung Speicher: viele Konten und viele Fehlversuche lassen Listen nicht unbegrenzt wachsen; je Art höchstens ein Alarm in 15 Minuten', async () => {
  const { u, karten } = await mitAlarm({ ALARM_ABGELEHNT: '100000', ALARM_FEHLVERSUCHE: '3' });
  const z = zustand(u.k);
  for (let id = 1; id <= 6000; id++) merkeAbgelehnt(u.k, id);
  for (let i = 0; i < 3000; i++) merkeAbgelehnt(u.k, 1);
  assert.ok((z.abgelehnt.get(1)?.length ?? 0) <= 1000);
  // nach dem Fenster räumt der nächste Aufruf alte Konten weg (Grenze 5000)
  u.uhr.jetzt = new Date(u.uhr.jetzt.getTime() + 6 * 60 * 1000);
  merkeAbgelehnt(u.k, 999_999);
  assert.ok(z.abgelehnt.size <= 2, `Konten im Speicher: ${z.abgelehnt.size}`);
  for (let i = 0; i < 20_000; i++) merkeFehlversuch(u.k);
  assert.ok(z.fehlversuche.length <= 10_001);
  await warte();
  assert.equal(karten.length, 1, 'Flut → ein Alarm');
  assert.ok((z.ruhe.get('fehlversuche')?.unterdrueckt ?? 0) > 0);
});

test('Nachprüfung Protokoll-Leser: eine Flut gewöhnlicher Einträge eines Azubis verzögert den Alarm „Super-Admin angemeldet“', async () => {
  const { u, karten } = await mitAlarm();
  const anna = konto(u.db, 'azubi', 'Anna Azubi');
  const c = sitzung(u, anna);
  // der Weg von damals ist je Konto begrenzt: Der Kalender-Link schreibt nicht mehr beliebig viele Einträge
  for (let i = 0; i < 20; i++)
    assert.equal((await ruf(u, 'POST', '/api/ich/kalender', { cookies: c })).status, 200);
  assert.equal((await ruf(u, 'POST', '/api/ich/kalender', { cookies: c })).status, 429);
  // und selbst eine Flut gewöhnlicher Einträge (hier direkt geschrieben) hält den Alarm nicht auf
  for (let i = 0; i < 1200; i++)
    protokolliere(u.db, u.k.jetzt(), 'fach', 'kalender_link_neu', anna);
  assert.equal(
    (
      await ruf(u, 'POST', '/api/auth/lokal', {
        body: { benutzername: 'chef', passwort: 'Start-Passwort-2026!' },
      })
    ).status,
    200,
  );
  pruefeProtokoll(u.k); // ein Lauf = eine Minute
  await warte();
  assert.equal(karten.length, 1, 'Admin-Anmeldung im nächsten Lauf gemeldet');
});

// ---------- Fehlversuche: Anmeldewege ----------

test('Nachprüfung Fehlversuche: lokal (auch unbekanntes Konto, leerer Name, gesperrtes Konto), Entra und Teams zählen', async () => {
  const { u } = await mitAlarm({ ALARM_FEHLVERSUCHE: '1000' });
  const z = zustand(u.k);
  await ruf(u, 'POST', '/api/auth/lokal', {
    body: { benutzername: 'unbekannt', passwort: 'x' },
    ip: '10.3.0.1',
  });
  await ruf(u, 'POST', '/api/auth/lokal', { body: {}, ip: '10.3.0.2' });
  await ruf(u, 'POST', '/api/auth/lokal', {
    body: { benutzername: ['chef'], passwort: 1 },
    ip: '10.3.0.3',
  });
  // Super-Admin sperren, dann mit richtigem Passwort während der Sperre
  for (let i = 0; i < 5; i++)
    await ruf(u, 'POST', '/api/auth/lokal', {
      body: { benutzername: 'chef', passwort: 'falsch' },
      ip: `10.3.1.${i}`,
    });
  assert.equal(
    (
      await ruf(u, 'POST', '/api/auth/lokal', {
        body: { benutzername: 'chef', passwort: 'Start-Passwort-2026!' },
        ip: '10.3.2.1',
      })
    ).status,
    401,
  );
  // Entra ohne Konto und Teams-Fehler schreiben dieselbe Aktion (Formate wie in api.ts)
  protokolliere(
    u.db,
    u.uhr.jetzt,
    'konto',
    'anmeldung_fehlgeschlagen',
    null,
    null,
    'Entra-Konto x@firma.test ohne Konto in der App',
  );
  protokolliere(
    u.db,
    u.uhr.jetzt,
    'konto',
    'anmeldung_fehlgeschlagen',
    null,
    null,
    'Teams: Token abgelaufen',
  );
  pruefeProtokoll(u.k);
  assert.equal(z.ereignisse.get('anmeldung_fehlgeschlagen'), 3 + 5 + 1 + 2);
  assert.equal(z.ereignisse.get('sperre'), 1, 'die Sperre zählt als eigenes Ereignis');
});

test('Nachprüfung Fehlversuche: nicht gezählt werden Entwicklungsanmeldung, abgewiesener Entra-Rückruf und 429 (bewusst, kein Fund)', async () => {
  const { u } = await mitAlarm({ ALARM_FEHLVERSUCHE: '1000', DEV_ANMELDUNG: 'true' });
  const z = zustand(u.k);
  assert.equal(
    (await ruf(u, 'POST', '/api/auth/dev', { body: { anmeldename: 'niemand@firma.test' } })).status,
    401,
  );
  assert.equal((await ruf(u, 'GET', '/api/auth/entra/callback?state=x&code=y')).status, 302);
  // 30 je IP, danach 429 ohne Protokolleintrag
  for (let i = 0; i < 40; i++)
    await ruf(u, 'POST', '/api/auth/lokal', {
      body: { benutzername: 'niemand', passwort: 'x' },
      ip: '10.4.0.1',
    });
  pruefeProtokoll(u.k);
  assert.equal(
    z.ereignisse.get('anmeldung_fehlgeschlagen'),
    30,
    'nur bis zur Grenze je IP (30), die 429 danach werden nicht gezählt',
  );
});

// ---------- abgelehnt: Fehlalarme ----------

test('Nachprüfung abgelehnt: unbekannte Routen, 401, 405, Herkunftsfehler und fehlende Rolle', async () => {
  const { u } = await mitAlarm({ ALARM_ABGELEHNT: '100000' });
  const anna = konto(u.db, 'azubi', 'Anna Azubi');
  const c = sitzung(u, anna);
  const z = zustand(u.k);
  await ruf(u, 'GET', '/api/gibt-es-nicht', { cookies: c }); // 404 vor der Sitzung: nicht gezählt
  await ruf(u, 'DELETE', '/api/health', { cookies: c }); // 405
  await ruf(u, 'POST', '/api/ich/kalender', { cookies: c, origin: 'https://fremd.firma.test' }); // 403 Herkunft vor der Sitzung
  assert.equal(
    z.abgelehnt.get(anna.id)?.length ?? 0,
    0,
    'Routenraten und Herkunftsfehler zählen nicht',
  );
  assert.equal((await ruf(u, 'GET', '/api/konten', { cookies: c })).status, 403);
  assert.equal(z.abgelehnt.get(anna.id)?.length ?? 0, 1, 'fehlende Rolle zählt');
  // gewöhnliche Bedienung des Azubis: die eigenen Seiten ergeben kein 403/404
  for (const p of ['/api/ich', '/api/ich/sitzungen', '/api/versionshinweise'])
    assert.equal((await ruf(u, 'GET', p, { cookies: c })).status, 200, p);
  assert.equal(z.abgelehnt.get(anna.id)?.length ?? 0, 1);
});

// ---------- Neustart, Löschen alter Einträge ----------

test('Nachprüfung Neustart: Notfallzugang, während das Portal stand, löst nach dem Start einen Alarm aus', async () => {
  const { u } = await mitAlarm();
  const chef = admin(u.db);
  // Portal steht, auf der Kommandozeile wird das Passwort zurückgesetzt (scripts/admin-reset.ts)
  protokolliere(
    u.db,
    u.uhr.jetzt,
    'konto',
    'passwort_zurueckgesetzt',
    null,
    chef,
    'über die Kommandozeile',
  );
  // Neustart: neuer Kontext auf derselben Datenbank
  const logs: string[] = [];
  const k2 = await erzeugeKontext(u.db, u.cfg, {
    log: (t) => logs.push(t),
    jetzt: () => u.uhr.jetzt,
    sende: async () => ({ ok: true, status: 200 }),
    mail: async () => {},
  });
  pruefeProtokoll(k2);
  pruefeProtokoll(k2);
  assert.ok(logs.some((l) => l.startsWith('ALARM [notfallzugang]')));
});

test('Nachprüfung Pflege: Löschen alter Protokolleinträge bringt den Leser nicht durcheinander (AUTOINCREMENT)', async () => {
  const { u, karten } = await mitAlarm();
  const chef = admin(u.db);
  for (let i = 0; i < 50; i++) protokolliere(u.db, u.uhr.jetzt, 'konto', 'abmeldung', chef);
  pruefeProtokoll(u.k);
  u.db.exec('DELETE FROM protokoll');
  protokolliere(
    u.db,
    u.uhr.jetzt,
    'konto',
    'passwort_zurueckgesetzt',
    null,
    chef,
    'über die Kommandozeile',
  );
  pruefeProtokoll(u.k);
  await warte();
  assert.equal(karten.length, 1);
});

test('Nachprüfung Rechte: Ausbilder-Rolle über alle Wege, Beauftragte und Gesamtsicht aus lösen richtig aus', async () => {
  const { u, karten } = await mitAlarm();
  const chef = admin(u.db);
  ohneWechsel(u.db, chef.id);
  const c = sitzung(u, chef);
  const b = konto(u.db, 'beauftragter', 'Ben Beispiel');
  // ein Detail, das die Prüfung austricksen will, kommt nur aus dem Code – Anzeigename steht nicht im Detail
  u.db.prepare('UPDATE benutzer SET anzeigename = ? WHERE id = ?').run('x → ausbilder', b.id);
  protokolliere(
    u.db,
    u.uhr.jetzt,
    'konto',
    'konto_geaendert',
    chef,
    b,
    'Anzeigename jetzt x → ausbilder',
  );
  pruefeProtokoll(u.k);
  await warte();
  assert.equal(karten.length, 0, 'Anzeigename löst keinen Rechte-Alarm aus');
  const r = await ruf(u, 'PATCH', `/api/konten/${b.id}`, {
    cookies: c,
    body: { rolle: 'ausbilder' },
  });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  pruefeProtokoll(u.k);
  await warte();
  assert.equal(karten.length, 1);
  assert.match(karten[0], /Rechte erweitert/);
});

// ---------- Einstellungen ----------

test('Nachprüfung Einstellungen: Fehlermeldungen nennen keine Geheimnisse', () => {
  const basis = { APP_URL: APP };
  // erfundene Testgeheimnisse enthalten „geheim“ (Ausnahme in .betterleaks.toml)
  const geheim = 'https://user:geheim-xyz@alarm.firma.test/kanal';
  for (const [env, wert] of [
    [{ ALARM_WEBHOOK_URL: 'http://alarm.firma.test/kanal?sig=geheim-xyz' }, 'geheim-xyz'],
    [{ METRIKEN_TOKEN: 'geheim-xyz' }, 'geheim-xyz'],
    [{ METRIKEN_TOKEN: `${'geheim-xyz'.repeat(4)} z` }, 'geheim-xyz'],
  ] as const) {
    try {
      loadConfig({ ...basis, ...env }, []);
      assert.fail('erwartet: Fehler');
    } catch (e) {
      assert.doesNotMatch((e as Error).message, new RegExp(wert));
    }
  }
  // https mit Zugangsdaten in der Adresse wird angenommen – sie landet aber nur in der Konfiguration
  assert.equal(loadConfig({ ...basis, ALARM_WEBHOOK_URL: geheim }, []).alarm.webhook, geheim);
});

test('Nachprüfung Einstellungen: Schwellen nur als einfache ganze Zahl', () => {
  const basis = { APP_URL: APP };
  for (const w of ['1e3', '0x10', '5.0', '+5'])
    assert.throws(
      () => loadConfig({ ...basis, ALARM_FEHLVERSUCHE: w }, []),
      /ALARM_FEHLVERSUCHE/,
      w,
    );
  for (const w of ['abc', '-1', '1.5', '0', '100001'])
    assert.throws(() => loadConfig({ ...basis, ALARM_ABGELEHNT: w }, []), /ALARM_ABGELEHNT/, w);
});
