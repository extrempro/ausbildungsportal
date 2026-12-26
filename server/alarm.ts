import { protokolliere } from './protokoll';
import type { Kontext } from './api-basis';
import { gestalteMail } from './mail-gestalt';

/**
 * Alarm an die IT und Messwerte (docs/inbetriebnahme.md, „Überwachung“).
 *
 * Ein Alarm nennt nur Art, Zeit und Anzahl – keine Namen, keine IP-Adressen, keine Inhalte. Wer und von wo steht im
 * Protokoll des Super-Admins. Je Art höchstens ein Alarm in 15 Minuten; was in der Zeit dazukommt, geht als Sammelmeldung
 * mit dem nächsten Alarm derselben Art hinaus. Wege: Teams-Kanal (ALARM_WEBHOOK_URL) und Mail (ALARM_MAIL), immer das Log.
 *
 * Die Messwerte (GET /metrics, nur mit METRIKEN_TOKEN) zählen seit dem Start; Zabbix und Prometheus lesen das Textformat
 * von Prometheus.
 */

export type AlarmArt =
  | 'admin_anmeldung'
  | 'notfallzugang'
  | 'rechte'
  | 'fehlversuche'
  | 'sperre'
  | 'abgelehnt'
  | 'sicherung'
  | 'pflege'
  | 'microsoft';

/** selten und immer wichtig: ohne Ruhezeit, jedes Ereignis einzeln */
const OHNE_RUHE: AlarmArt[] = ['admin_anmeldung', 'notfallzugang', 'rechte'];

export const ALARM_TEXT: Record<AlarmArt, string> = {
  admin_anmeldung: 'Super-Admin angemeldet',
  notfallzugang:
    'Notfallzugang benutzt: Passwort des Super-Admins über die Kommandozeile zurückgesetzt',
  rechte: 'Rechte erweitert (Rolle Ausbilder oder Gesamtsicht vergeben)',
  fehlversuche: 'Viele fehlgeschlagene Anmeldungen',
  sperre: 'Super-Admin nach Fehlversuchen vorübergehend gesperrt',
  abgelehnt: 'Viele abgelehnte Zugriffe eines Kontos',
  sicherung: 'Tägliche Sicherung fehlgeschlagen',
  pflege: 'Stündliche Pflege fehlgeschlagen',
  microsoft: 'Zugriff auf Microsoft (Graph) seit mehreren Stunden gestört',
};

export const RUHE_MS = 15 * 60 * 1000;
export const FEHLVERSUCHE_FENSTER_MS = 15 * 60 * 1000;
export const ABGELEHNT_FENSTER_MS = 5 * 60 * 1000;
export const MICROSOFT_GESTOERT_MS = 3 * 60 * 60 * 1000;

interface Zustand {
  /** je Art (bei „abgelehnt“ je Konto): wann die Ruhezeit endet, wie viele Ereignisse seitdem unterdrückt */
  ruhe: Map<string, { art: AlarmArt; bis: number; unterdrueckt: number }>;
  /** Zeitpunkte fehlgeschlagener Anmeldungen (alle Konten) */
  fehlversuche: number[];
  /** je Konto: Zeitpunkte abgelehnter Zugriffe (403/404) */
  abgelehnt: Map<number, number[]>;
  /** Microsoft: seit wann gestört (null = zuletzt erfolgreich) */
  microsoftGestoertSeit: number | null;
  microsoftGemeldet: boolean;
  /** letzter gelesener Eintrag im Protokoll */
  protokollBis: number | null;
  /** Messwerte */
  ereignisse: Map<string, number>;
  anfragen: Map<string, number>;
  letzteSicherung: number | null;
  pflegeMs: number | null;
}

const zustaende = new WeakMap<Kontext, Zustand>();

export function zustand(k: Kontext): Zustand {
  let z = zustaende.get(k);
  if (!z) {
    z = {
      ruhe: new Map(),
      fehlversuche: [],
      abgelehnt: new Map(),
      microsoftGestoertSeit: null,
      microsoftGemeldet: false,
      protokollBis: null,
      ereignisse: new Map(),
      anfragen: new Map(),
      letzteSicherung: null,
      pflegeMs: null,
    };
    zustaende.set(k, z);
  }
  return z;
}

const zaehle = (m: Map<string, number>, schluessel: string, n = 1) =>
  m.set(schluessel, (m.get(schluessel) ?? 0) + n);

/** Zeit für Menschen, ohne Sekunden, in der Zeitzone des Servers (TZ) */
function zeitText(t: Date): string {
  return t.toLocaleString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Löst einen Alarm aus. `anzahl` steht im Text („31 in 5 Minuten“). Gibt zurück, ob er hinausging (sonst: Ruhezeit).
 * Das Versenden läuft im Hintergrund und wirft nie.
 */
export function alarm(
  k: Kontext,
  art: AlarmArt,
  zusatz = '',
  ruheSchluessel: string = art,
): boolean {
  const z = zustand(k);
  const jetzt = k.jetzt();
  zaehle(z.ereignisse, art);
  if (!OHNE_RUHE.includes(art)) {
    const r = z.ruhe.get(ruheSchluessel);
    if (r && r.bis > jetzt.getTime()) {
      r.unterdrueckt++;
      return false;
    }
    z.ruhe.set(ruheSchluessel, { art, bis: jetzt.getTime() + RUHE_MS, unterdrueckt: 0 });
  }
  sendeZeile(k, art, `${ALARM_TEXT[art]}${zusatz ? ` – ${zusatz}` : ''}`, jetzt);
  return true;
}

function sendeZeile(k: Kontext, art: AlarmArt, zeile: string, jetzt: Date): void {
  k.log(`ALARM [${art}] ${zeile}`);
  void verschicke(k, art, zeile, jetzt);
}

/**
 * Nach Ablauf einer Ruhezeit: was in der Zeit unterdrückt wurde, als Sammelmeldung – auch ohne neues Ereignis.
 * Läuft jede Minute (mit pruefeProtokoll).
 */
export function sendeSammelmeldungen(k: Kontext): void {
  const z = zustand(k);
  const jetzt = k.jetzt();
  for (const [schluessel, r] of z.ruhe) {
    if (r.bis > jetzt.getTime()) continue;
    z.ruhe.delete(schluessel);
    if (r.unterdrueckt > 0)
      sendeZeile(
        k,
        r.art,
        `${ALARM_TEXT[r.art]} – noch ${r.unterdrueckt} weitere Male in den letzten 15 Minuten`,
        jetzt,
      );
  }
}

async function verschicke(k: Kontext, art: AlarmArt, zeile: string, jetzt: Date): Promise<void> {
  const { webhook, mail } = k.cfg.alarm;
  const zeit = zeitText(jetzt);
  if (webhook) {
    try {
      const r = await k.sende(webhook, karte(k, zeile, zeit));
      if (!r.ok) k.log(`Alarm an Teams fehlgeschlagen: Status ${r.status}`);
    } catch {
      k.log('Alarm an Teams fehlgeschlagen: die Adresse ist nicht erreichbar');
    }
  }
  for (const an of mail) {
    try {
      const text = `${zeile}\n\nZeit: ${zeit}\nPortal: ${k.cfg.appUrl}\n\nEinzelheiten stehen im Protokoll des Super-Admins.`;
      await k.mail({
        an,
        betreff: `Alarm Ausbildungsportal: ${ALARM_TEXT[art]}`,
        text,
        ...gestalteMail(k, {
          teile: [
            { art: 'absatz', text: zeile },
            { art: 'absatz', text: `Zeit: ${zeit}` },
            { art: 'absatz', text: 'Einzelheiten stehen im Protokoll des Super-Admins.' },
          ],
          knopf: {
            text: 'Protokoll öffnen',
            url: `${k.cfg.appUrl.replace(/\/$/, '')}/verwaltung/protokoll`,
          },
          fuss: 'Diese Mail geht an die Adressen in ALARM_MAIL.',
        }),
      });
    } catch {
      k.log('Alarm per Mail fehlgeschlagen');
    }
  }
}

function karte(k: Kontext, zeile: string, zeit: string) {
  return {
    type: 'message',
    attachments: [
      {
        contentType: 'application/vnd.microsoft.card.adaptive',
        content: {
          type: 'AdaptiveCard',
          version: '1.4',
          body: [
            {
              type: 'TextBlock',
              text: 'Alarm im Ausbildungsportal',
              weight: 'Bolder',
              size: 'Medium',
              color: 'Attention',
            },
            { type: 'TextBlock', text: zeile, wrap: true },
            { type: 'TextBlock', text: zeit, isSubtle: true, spacing: 'None' },
          ],
          actions: [
            {
              type: 'Action.OpenUrl',
              title: 'Protokoll öffnen',
              url: `${k.cfg.appUrl.replace(/\/$/, '')}/verwaltung/protokoll`,
            },
          ],
        },
      },
    ],
  };
}

/** Abgelehnter Zugriff (403/404) eines angemeldeten Kontos – Alarm ab ALARM_ABGELEHNT in 5 Minuten. */
export function merkeAbgelehnt(k: Kontext, benutzerId: number): void {
  const z = zustand(k);
  const jetzt = k.jetzt().getTime();
  // nicht unbegrenzt wachsen lassen
  if (z.abgelehnt.size > 5000)
    for (const [id, l] of z.abgelehnt)
      if (!l.length || l[l.length - 1] < jetzt - ABGELEHNT_FENSTER_MS) z.abgelehnt.delete(id);
  const liste = (z.abgelehnt.get(benutzerId) ?? []).filter((t) => t > jetzt - ABGELEHNT_FENSTER_MS);
  liste.push(jetzt);
  z.abgelehnt.set(benutzerId, liste.slice(-1000));
  if (liste.length >= k.cfg.alarm.abgelehnt) {
    // Ruhezeit je Konto: ein lautes Konto verdeckt kein anderes
    const gesendet = alarm(
      k,
      'abgelehnt',
      `${liste.length} in 5 Minuten`,
      `abgelehnt:${benutzerId}`,
    );
    z.abgelehnt.set(benutzerId, []);
    // wer gemeint ist, steht im Protokoll – der Alarm selbst nennt niemanden
    if (gesendet) {
      const ziel = k.db
        .prepare('SELECT id, anzeigename FROM benutzer WHERE id = ?')
        .get(benutzerId) as { id: number; anzeigename: string } | undefined;
      if (ziel)
        protokolliere(
          k.db,
          k.jetzt(),
          'konto',
          'alarm_abgelehnt',
          null,
          ziel,
          `${liste.length} abgelehnte Zugriffe in 5 Minuten`,
        );
    }
  }
}

/** Fehlgeschlagene Anmeldung (alle Wege) – Alarm ab ALARM_FEHLVERSUCHE in 15 Minuten. */
export function merkeFehlversuch(k: Kontext, zeit: number = k.jetzt().getTime()): void {
  const z = zustand(k);
  z.fehlversuche = z.fehlversuche.filter((t) => t > zeit - FEHLVERSUCHE_FENSTER_MS).slice(-10_000);
  z.fehlversuche.push(zeit);
  zaehle(z.ereignisse, 'anmeldung_fehlgeschlagen');
  if (z.fehlversuche.length >= k.cfg.alarm.fehlversuche) {
    if (alarm(k, 'fehlversuche', `${z.fehlversuche.length} in 15 Minuten`)) z.fehlversuche = [];
  }
}

/** Ergebnis eines Zugriffs auf Microsoft Graph – Alarm, wenn er seit 3 Stunden nur noch scheitert. */
export function merkeMicrosoft(k: Kontext, ok: boolean): void {
  const z = zustand(k);
  const jetzt = k.jetzt().getTime();
  zaehle(z.ereignisse, ok ? 'microsoft_ok' : 'microsoft_fehler');
  if (ok) {
    z.microsoftGestoertSeit = null;
    z.microsoftGemeldet = false;
    return;
  }
  z.microsoftGestoertSeit ??= jetzt;
  if (!z.microsoftGemeldet && jetzt - z.microsoftGestoertSeit >= MICROSOFT_GESTOERT_MS) {
    z.microsoftGemeldet = true;
    alarm(k, 'microsoft');
  }
}

/** Antwort einer Anfrage für die Messwerte (nach Statusklasse). */
export function merkeAnfrage(k: Kontext, status: number): void {
  zaehle(zustand(k).anfragen, `${Math.floor(status / 100)}xx`);
}

export function merkeSicherung(k: Kontext, ok: boolean, zeit: number = k.jetzt().getTime()): void {
  const z = zustand(k);
  if (ok) z.letzteSicherung = zeit;
  else alarm(k, 'sicherung');
}

export function merkePflege(k: Kontext, ms: number, fehler: string | null): void {
  zustand(k).pflegeMs = ms;
  // der Fehlertext (mit Pfaden) bleibt im Log; nach außen nur der Hinweis
  if (fehler) alarm(k, 'pflege', 'Einzelheiten im Log des Portals');
}

interface ProtokollZeile {
  id: number;
  zeit: string;
  aktion: string;
  detail: string;
  benutzer_id: number | null;
}

const ALARM_AKTIONEN = [
  'anmeldung',
  'anmeldung_fehlgeschlagen',
  'anmeldung_gesperrt',
  'passwort_zurueckgesetzt',
  'rolle_geaendert',
  'konto_angelegt',
  'konto_geaendert',
];
const STELLE = 'alarm_protokoll_bis';

/**
 * Liest neue Einträge im Protokoll und löst die Alarme aus, die dort ihre Quelle haben – auch für Schritte außerhalb des
 * laufenden Portals (Notfallzugang über die Kommandozeile). Läuft jede Minute. Die gelesene Stelle steht in der Datenbank,
 * damit nach einem Neustart nichts verloren geht; beim allerersten Lauf wird nur die Stelle gemerkt. Gelesen werden nur die
 * Aktionen, die einen Alarm auslösen können – viele andere Einträge halten den Leser nicht auf.
 */
export function pruefeProtokoll(k: Kontext): void {
  const z = zustand(k);
  if (z.protokollBis === null) {
    const gespeichert = (
      k.db.prepare('SELECT wert FROM einstellungen WHERE schluessel = ?').get(STELLE) as
        { wert: string } | undefined
    )?.wert;
    z.protokollBis =
      gespeichert !== undefined
        ? Number(gespeichert) || 0
        : (k.db.prepare('SELECT COALESCE(MAX(id), 0) AS id FROM protokoll').get() as { id: number })
            .id;
    if (gespeichert === undefined) {
      merkeStelle(k, z.protokollBis);
      return;
    }
  }
  const abfrage = k.db.prepare(
    `SELECT id, zeit, aktion, detail, benutzer_id FROM protokoll WHERE id > ? AND aktion IN (${ALARM_AKTIONEN.map(() => '?').join(', ')}) ORDER BY id LIMIT 1000`,
  );
  for (;;) {
    const zeilen = abfrage.all(z.protokollBis, ...ALARM_AKTIONEN) as unknown as ProtokollZeile[];
    for (const p of zeilen) {
      z.protokollBis = p.id;
      werteAus(k, p);
    }
    if (zeilen.length < 1000) break;
  }
  merkeStelle(k, z.protokollBis);
  sendeSammelmeldungen(k);
}

function merkeStelle(k: Kontext, id: number): void {
  k.db
    .prepare(
      'INSERT INTO einstellungen (schluessel, wert) VALUES (?, ?) ON CONFLICT(schluessel) DO UPDATE SET wert = excluded.wert',
    )
    .run(STELLE, String(id));
}

function werteAus(k: Kontext, p: ProtokollZeile): void {
  if (p.aktion === 'anmeldung' && p.benutzer_id !== null) {
    const rolle = (
      k.db.prepare('SELECT rolle FROM benutzer WHERE id = ?').get(p.benutzer_id) as
        { rolle: string } | undefined
    )?.rolle;
    if (rolle === 'admin') alarm(k, 'admin_anmeldung');
  } else if (p.aktion === 'anmeldung_fehlgeschlagen') {
    merkeFehlversuch(k, Date.parse(p.zeit));
  } else if (p.aktion === 'anmeldung_gesperrt') {
    alarm(k, 'sperre');
  } else if (p.aktion === 'passwort_zurueckgesetzt' && p.detail === 'über die Kommandozeile') {
    alarm(k, 'notfallzugang');
  } else if (
    (p.aktion === 'rolle_geaendert' && / → (ausbilder|admin)$/.test(p.detail)) ||
    (p.aktion === 'konto_angelegt' && /^Rolle (ausbilder|admin)$/.test(p.detail)) ||
    (p.aktion === 'konto_geaendert' && p.detail === 'Gesamtsicht über alle Azubis eingeschaltet')
  ) {
    alarm(k, 'rechte');
  }
}

/** Messwerte im Textformat von Prometheus (auch für Zabbix: HTTP-Agent mit Vorverarbeitung „Prometheus pattern“). */
export function metriken(k: Kontext): string {
  const z = zustand(k);
  const jetzt = k.jetzt().getTime();
  const z_ = (s: string) => s.replace(/[^a-z0-9_]/g, '_');
  const zeilen: string[] = [
    '# HELP ausbildungsportal_info Version des Portals',
    '# TYPE ausbildungsportal_info gauge',
    `ausbildungsportal_info{version="${k.version.replace(/[^0-9A-Za-z.+-]/g, '')}"} 1`,
    '# HELP ausbildungsportal_ereignisse_total Sicherheitsereignisse seit dem Start, je Art',
    '# TYPE ausbildungsportal_ereignisse_total counter',
  ];
  const arten = new Set<string>([
    ...Object.keys(ALARM_TEXT),
    'anmeldung_fehlgeschlagen',
    'microsoft_ok',
    'microsoft_fehler',
    ...z.ereignisse.keys(),
  ]);
  for (const art of [...arten].sort())
    zeilen.push(
      `ausbildungsportal_ereignisse_total{art="${z_(art)}"} ${z.ereignisse.get(art) ?? 0}`,
    );
  zeilen.push(
    '# HELP ausbildungsportal_anfragen_total Antworten der API seit dem Start, je Statusklasse',
    '# TYPE ausbildungsportal_anfragen_total counter',
  );
  for (const klasse of ['2xx', '3xx', '4xx', '5xx'])
    zeilen.push(
      `ausbildungsportal_anfragen_total{status="${klasse}"} ${z.anfragen.get(klasse) ?? 0}`,
    );
  zeilen.push(
    '# HELP ausbildungsportal_sicherung_alter_sekunden Sekunden seit der letzten täglichen Sicherung (-1: seit dem Start keine)',
    '# TYPE ausbildungsportal_sicherung_alter_sekunden gauge',
    `ausbildungsportal_sicherung_alter_sekunden ${z.letzteSicherung === null ? -1 : Math.round((jetzt - z.letzteSicherung) / 1000)}`,
    '# HELP ausbildungsportal_pflege_dauer_sekunden Dauer der letzten stündlichen Pflege',
    '# TYPE ausbildungsportal_pflege_dauer_sekunden gauge',
    `ausbildungsportal_pflege_dauer_sekunden ${z.pflegeMs === null ? -1 : (z.pflegeMs / 1000).toFixed(3)}`,
    '# HELP ausbildungsportal_microsoft_gestoert 1, wenn der letzte Zugriff auf Microsoft Graph scheiterte',
    '# TYPE ausbildungsportal_microsoft_gestoert gauge',
    `ausbildungsportal_microsoft_gestoert ${z.microsoftGestoertSeit === null ? 0 : 1}`,
  );
  return `${zeilen.join('\n')}\n`;
}
