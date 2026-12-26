import { meldeAbgelaufeneAusbildungen } from './aufbewahrung';
import { fileURLToPath } from 'node:url';
import { wechsleZumBesitzer } from './benutzer-wechsel';
import { loadConfig } from './config';
import { dailyBackup, letzteTaeglicheSicherung, openDatabase } from './db';
import { merkePflege, merkeSicherung, pruefeProtokoll } from './alarm';
import { erzeugeServer } from './http';
import { loescheErledigteMeldungen, MELDUNG_TAGE } from './meldungen';
import { loescheAltesProtokoll, PROTOKOLL_TAGE } from './protokoll';
import { raeumeAuf } from './sitzung';
import { erzeugeKontext, REDIRECT_PFAD } from './start';
import { teamsAktiv } from './teams';
import { lernpakete } from './lernen';
import { verschickeFaellige } from './benachrichtigung';
import { bereiteImportOrdner } from './import-dienst';
import { meldeFaelligeErinnerungen } from './erinnerung';

const cfg = loadConfig();
wechsleZumBesitzer(cfg.dataDir);
const db = await openDatabase(cfg.dataDir);
bereiteImportOrdner(cfg.dataDir);
const k = await erzeugeKontext(db, cfg);

if (cfg.production && !cfg.sicher && !/^http:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(cfg.appUrl)) {
  console.warn(
    'WARNUNG: APP_URL beginnt nicht mit https:// – Sitzungs-Cookies gehen unverschlüsselt über das Netz.',
  );
}
console.log(
  cfg.entra
    ? `Microsoft-Anmeldung aktiv. Umleitungs-URI für Entra: ${cfg.appUrl}${REDIRECT_PFAD}`
    : 'Microsoft-Anmeldung nicht eingerichtet (ENTRA_* fehlen) – nur der Super-Admin kann sich anmelden.',
);
if (cfg.teamsWebhookAlt)
  console.warn(
    'HINWEIS: TEAMS_CHAT_WEBHOOK_URL wird nicht mehr genutzt – Benachrichtigungen per Teams kommen jetzt über die Teams-App (README, „Teams-App“). Den Eintrag aus der .env löschen und den Workflow abschalten.',
  );
console.log(
  teamsAktiv(k)
    ? `Teams-App eingeschaltet${cfg.teamsAppId ? ' (TEAMS_APP_ID aus der .env)' : ''}: Benachrichtigungen per Teams sind möglich.`
    : 'Teams-App nicht eingeschaltet (Erscheinungsbild → Teams-App) – keine Benachrichtigungen per Teams.',
);
if (cfg.devAnmeldung)
  console.warn('WARNUNG: DEV_ANMELDUNG ist an – Anmeldung als Testkonto ohne Passwort möglich.');

/**
 * Pflege, beim Start und dann stündlich:
 * - abgelaufene Sitzungen und Anmeldevorgänge entfernen,
 * - Protokolleinträge nach 90 Tagen löschen,
 * - erledigte Rückmeldungen 30 Tage nach „erledigt“ löschen,
 * - fällige Erinnerungen von Beauftragten und Ausbildern in die Glocke stellen,
 * - 30 Tage nach dem Ende einer Ausbildung den zuständigen Ausbilder ans Löschen des Kontos erinnern (aufbewahrung.ts),
 * - einmal am Tag eine Sicherung anlegen (die letzten sieben bleiben, siehe KEEP in db.ts).
 */
const pflege = () => {
  const start = Date.now();
  try {
    pflegeSchritte();
    merkePflege(k, Date.now() - start, null);
  } catch (e) {
    // über k.log: ohne eingeschleuste Zeilen (sichererLog)
    k.log(`FEHLER: Pflege fehlgeschlagen: ${e instanceof Error ? e.message : String(e)}`);
    merkePflege(k, Date.now() - start, e instanceof Error ? e.message : String(e));
  }
  dailyBackup(db, cfg.dataDir).then(
    (datei) => {
      if (datei) console.log(`Tägliche Sicherung angelegt: ${datei}`);
      const zeit = letzteTaeglicheSicherung(cfg.dataDir);
      if (zeit !== null) merkeSicherung(k, true, zeit);
    },
    (e: unknown) => {
      console.error(
        `FEHLER: Tägliche Sicherung fehlgeschlagen: ${e instanceof Error ? e.message : String(e)}`,
      );
      merkeSicherung(k, false);
    },
  );
};
const pflegeSchritte = () => {
  const jetzt = new Date();
  raeumeAuf(db, jetzt);
  const geloescht = loescheAltesProtokoll(db, jetzt);
  if (geloescht > 0)
    console.log(`Protokoll: ${geloescht} Einträge älter als ${PROTOKOLL_TAGE} Tage gelöscht`);
  const meldungen = loescheErledigteMeldungen(db, jetzt);
  if (meldungen > 0)
    console.log(
      `Rückmeldungen: ${meldungen} seit mehr als ${MELDUNG_TAGE} Tagen erledigte gelöscht`,
    );
  const erinnert = meldeFaelligeErinnerungen(db, jetzt);
  if (erinnert > 0) console.log(`Erinnerungen: ${erinnert} fällig gemeldet`);
  // ein Fehler hier darf die Sicherung danach nicht verhindern
  try {
    const beendet = meldeAbgelaufeneAusbildungen(db, jetzt);
    if (beendet > 0) console.log(`Aufbewahrung: an ${beendet} beendete Ausbildungen erinnert`);
  } catch (e) {
    console.error('Aufbewahrung: Erinnerungen fehlgeschlagen', e instanceof Error ? e.message : e);
  }
};
pflege();
setInterval(pflege, 60 * 60 * 1000).unref();
// Alarm an die IT (alarm.ts): jede Minute neue Einträge im Protokoll ansehen – auch Schritte über die Kommandozeile
pruefeProtokoll(k);
setInterval(() => {
  try {
    pruefeProtokoll(k);
  } catch (e) {
    console.error('Alarm: Protokoll nicht lesbar', e instanceof Error ? e.message : e);
  }
}, 60 * 1000).unref();
if (cfg.alarm.webhook || cfg.alarm.mail.length)
  console.log(
    `Alarm an die IT eingerichtet: ${[cfg.alarm.webhook ? 'Teams-Kanal' : '', cfg.alarm.mail.length ? `Mail an ${cfg.alarm.mail.length} Adresse(n)` : ''].filter(Boolean).join(' und ')}.`,
  );
else
  console.log(
    'Alarm an die IT nicht eingerichtet (ALARM_WEBHOOK_URL, ALARM_MAIL) – Alarme stehen nur im Log.',
  );
if (cfg.alarm.mail.length && !cfg.smtp)
  console.warn(
    'WARNUNG: ALARM_MAIL ist gesetzt, aber der Mailversand nicht (SMTP_HOST) – Alarme per Mail gehen nicht hinaus.',
  );
// Benachrichtigungen per Teams und E-Mail: jede Minute verschicken, was lange genug gesammelt wurde
setInterval(
  () =>
    void verschickeFaellige(k).catch(() =>
      k.log('Benachrichtigungen konnten nicht verschickt werden'),
    ),
  60 * 1000,
).unref();

const server = erzeugeServer(k, fileURLToPath(new URL('../dist', import.meta.url)));
server.listen(cfg.port, cfg.host, () => {
  console.log(
    `Ausbildungsportal ${k.version} gestartet. Adresse im Browser laut APP_URL: ${cfg.appUrl}`,
  );
  console.log(`Anmeldung des Super-Admins: ${cfg.appUrl.replace(/\/$/, '')}/super`);
  // In Docker ist das immer der Port im Container – welcher Port außen gilt, bestimmt die Compose-Datei.
  console.log(
    `Lauscht auf ${cfg.host}:${cfg.port} (mit Docker ist das der Port im Container; den Port außen zeigt: docker compose ps)`,
  );
  // Lernmodul: gleich beim Start einlesen, damit Fehler in den Inhalten und ein leerer Ordner im Log stehen
  if (lernpakete(k).size === 0)
    console.log(
      `Lernmodul: keine Lerninhalte gefunden in ${cfg.lernDir} – Einrichtung siehe lerninhalte/README.md`,
    );
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
  });
}
