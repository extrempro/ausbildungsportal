import { Fehler, koerper } from './api-basis';
import type { Route } from './api-basis';
import type { DB } from './db';
import { heute } from './datum';
import { darfBerichtSehen, fruehereAzubis, sichtbareAzubis } from './rechte';
import type { BenutzerZeile } from './typen';
import { stelleEin } from './benachrichtigung';

/**
 * Aktivitäten für die Glocke in der Kopfzeile.
 * Gemerkt wird nur „wer hat was für welchen Azubi in welcher Woche getan“ – nie der Inhalt eines Berichts.
 * Wer eine Aktivität sieht, entscheidet allein rechte.ts (sichtbareAzubis; nach dem Ende einer Zuweisung nur noch Berichte aus
 * dem eigenen Zeitraum – siehtAktivitaet); die eigenen Handlungen sieht niemand.
 */
export type AktivitaetArt =
  | 'plan_neu'
  // ein Schulblock der Klasse wurde verschoben, geändert oder entfernt (Planung → Schulblöcke)
  | 'schule_geaendert'
  | 'bericht_eingereicht'
  | 'bericht_abgezeichnet'
  | 'bericht_zurueck'
  | 'bericht_geoeffnet'
  | 'urlaub_beantragt'
  | 'urlaub_bestaetigt'
  | 'urlaub_genehmigt'
  | 'urlaub_abgelehnt'
  | 'urlaub_zurueckgezogen'
  | 'urlaub_storniert'
  // Planer für das Prüfungsvorhaben: freigeschaltet (durch den Ausbilder) bzw. Termine geändert (durch den Azubi)
  | 'planer_frei'
  | 'planer_termine'
  // Lerninhalte des Berufs bzw. die Anleitungen für alle Berufe wurden aktualisiert – nur für den Azubi selbst, nur in der Glocke
  | 'lernen_aktualisiert'
  | 'anleitungen_aktualisiert'
  // Rückfrage zu einer eigenen Fehlermeldung oder Idee bzw. sie ist erledigt – nur für die meldende Person (jede Rolle)
  | 'meldung_rueckfrage'
  | 'meldung_erledigt'
  // Einsatzwunsch eines Azubis: gestellt (für den Ausbilder), genehmigt bzw. abgelehnt (für den Azubi) – nicht für Beauftragte
  | 'wunsch_neu'
  | 'wunsch_genehmigt'
  | 'wunsch_abgelehnt'
  // eigene Erinnerung (Beauftragte oder Ausbilder) ist fällig – nur für diese Person
  | 'erinnerung_faellig'
  // Ausbildung eines Azubis seit 30 Tagen beendet: Konto löschen? – nur für den zuständigen Ausbilder (aufbewahrung.ts)
  | 'aufbewahrung_faellig'
  // Duell im Game Vault: neue Herausforderung bzw. Ergebnis da – nur für den Azubi selbst, nur in der Glocke, ohne Namen
  | 'duell_neu'
  | 'duell_ergebnis';

/**
 * Persönliche Einträge: In `azubi_id` steht hier die Person, für die der Eintrag ist – sie allein sieht ihn,
 * egal welche Rolle sie hat. Alle anderen Einträge sieht, wer den Azubi sehen darf.
 */
export const PERSOENLICH: AktivitaetArt[] = [
  'lernen_aktualisiert',
  'anleitungen_aktualisiert',
  'meldung_rueckfrage',
  'meldung_erledigt',
  'erinnerung_faellig',
  'aufbewahrung_faellig',
  'duell_neu',
  'duell_ergebnis',
];
const PERSOENLICH_SQL = PERSOENLICH.map((a) => `'${a}'`).join(', ');
/** Einsatzwünsche entscheidet der Ausbilder – Beauftragte sehen sie nicht (auch nicht per Teams oder E-Mail) */
export const NICHT_FUER_BEAUFTRAGTE: AktivitaetArt[] = [
  'wunsch_neu',
  'wunsch_genehmigt',
  'wunsch_abgelehnt',
];
const NICHT_FUER_BEAUFTRAGTE_SQL = NICHT_FUER_BEAUFTRAGTE.map((a) => `'${a}'`).join(', ');

const AUFBEWAHRUNG_TAGE = 60;
/** so viele Aktivitäten werden höchstens gelesen und zusammengefasst */
const MAX_GELESEN = 300;
/** so viele Zeilen zeigt die Glocke höchstens */
const MAX_GRUPPEN = 30;
const MAX_TITEL = 3;

/**
 * Lerninhalte wurden aktualisiert: ein Eintrag je Azubi, ohne handelnde Person und ohne Teams/E-Mail
 * (das wurde so entschieden – Inhalte werden oft nachgebessert). Betreuende sehen den Eintrag nicht.
 */
export function merkeLernAktualisierung(
  db: DB,
  jetzt: Date,
  art: 'lernen_aktualisiert' | 'anleitungen_aktualisiert',
  azubiIds: number[],
  titel: string,
  anzahl: number,
): void {
  const grenze = new Date(jetzt.getTime() - AUFBEWAHRUNG_TAGE * 86_400_000).toISOString();
  db.prepare('DELETE FROM aktivitaet WHERE zeit < ?').run(grenze);
  const neu = db.prepare(
    "INSERT INTO aktivitaet (zeit, azubi_id, akteur_id, akteur_name, art, montag, titel, anzahl) VALUES (?, ?, NULL, '', ?, NULL, ?, ?)",
  );
  for (const id of azubiIds) neu.run(jetzt.toISOString(), id, art, titel.slice(0, 200), anzahl);
}

/**
 * Eine eigene Erinnerung ist fällig: persönlicher Eintrag für die Person, die sie angelegt hat (in `azubi_id`),
 * ohne handelnde Person. Der Titel nennt Azubi und Text – die Glocke sieht nur diese Person;
 * Teams und E-Mail nennen keinen Inhalt (benachrichtigung.ts).
 */
export function merkeErinnerung(db: DB, jetzt: Date, benutzerId: number, titel: string): void {
  const r = db
    .prepare(
      "INSERT INTO aktivitaet (zeit, azubi_id, akteur_id, akteur_name, art, montag, titel, anzahl) VALUES (?, ?, NULL, '', 'erinnerung_faellig', NULL, ?, 1)",
    )
    .run(jetzt.toISOString(), benutzerId, titel.slice(0, 200));
  stelleEin(db, jetzt, Number(r.lastInsertRowid), 'erinnerung_faellig', benutzerId, null);
}

/**
 * Aufbewahrung abgelaufen: persönlicher Eintrag für einen Ausbilder (in `azubi_id`). Der Titel nennt nur das Ende, keinen
 * Namen – so bleibt nach dem Löschen des Azubis oder einem Rollenwechsel nichts über ihn in der Glocke.
 */
export function merkeAufbewahrung(db: DB, jetzt: Date, ausbilderId: number, titel: string): void {
  const r = db
    .prepare(
      "INSERT INTO aktivitaet (zeit, azubi_id, akteur_id, akteur_name, art, montag, titel, anzahl) VALUES (?, ?, NULL, '', 'aufbewahrung_faellig', NULL, ?, 1)",
    )
    .run(jetzt.toISOString(), ausbilderId, titel.slice(0, 200));
  stelleEin(db, jetzt, Number(r.lastInsertRowid), 'aufbewahrung_faellig', ausbilderId, null);
}

/**
 * Duell im Game Vault: persönlicher Eintrag für den Azubi, ohne handelnde Person, ohne Namen und ohne Punkte –
 * und ohne Teams oder E-Mail (ein freiwilliges Spiel soll niemanden außerhalb des Portals erreichen).
 */
export function merkeDuell(
  db: DB,
  jetzt: Date,
  art: 'duell_neu' | 'duell_ergebnis',
  azubiId: number,
): void {
  const grenze = new Date(jetzt.getTime() - AUFBEWAHRUNG_TAGE * 86_400_000).toISOString();
  db.prepare('DELETE FROM aktivitaet WHERE zeit < ?').run(grenze);
  db.prepare(
    "INSERT INTO aktivitaet (zeit, azubi_id, akteur_id, akteur_name, art, montag, titel, anzahl) VALUES (?, ?, NULL, '', ?, NULL, '', 1)",
  ).run(jetzt.toISOString(), azubiId, art);
}

export function merkeAktivitaet(
  db: DB,
  jetzt: Date,
  art: AktivitaetArt,
  azubiId: number,
  wer: Pick<BenutzerZeile, 'id' | 'anzeigename'>,
  montag: string | null,
  titel = '',
  anzahl = 1,
  /** Lauf der Sammelplanung, zu dem die Aktivität gehört – wird mit ihm zurückgenommen */
  sammelId: number | null = null,
): void {
  if (anzahl < 1) return;
  const grenze = new Date(jetzt.getTime() - AUFBEWAHRUNG_TAGE * 86_400_000).toISOString();
  db.prepare('DELETE FROM aktivitaet WHERE zeit < ?').run(grenze);
  const r = db
    .prepare(
      'INSERT INTO aktivitaet (zeit, azubi_id, akteur_id, akteur_name, art, montag, titel, anzahl, sammel_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
    .run(
      jetzt.toISOString(),
      azubiId,
      wer.id,
      wer.anzeigename,
      art,
      montag,
      titel.slice(0, 200),
      anzahl,
      sammelId,
    );
  // wer dafür eine Nachricht per Teams oder E-Mail gewählt hat, bekommt sie etwas später gebündelt
  stelleEin(db, jetzt, Number(r.lastInsertRowid), art, azubiId, wer.id);
}

interface Zeile {
  id: number;
  zeit: string;
  azubi_id: number;
  azubi_name: string;
  akteur_id: number | null;
  akteur_name: string;
  art: AktivitaetArt;
  montag: string | null;
  titel: string;
  anzahl: number;
}

export interface AktivitaetGruppe {
  /** höchste ID der Gruppe – dient als Schlüssel */
  id: number;
  art: AktivitaetArt;
  /** Zeit der jüngsten Aktivität der Gruppe */
  zeit: string;
  azubiId: number;
  azubiName: string;
  akteurName: string;
  /** zusammengefasste Aktivitäten (eine übernommene Vorlage zählt mit all ihren Einträgen) */
  anzahl: number;
  /** bis zu drei Titel neuer Plan-Einträge, die jüngsten zuerst */
  titel: string[];
  /** betroffene Wochen (Montage), aufsteigend */
  wochen: string[];
  neu: boolean;
}

function sichtbar(db: DB, wer: BenutzerZeile, tag: string): Zeile[] {
  const ids = sichtbareAzubis(db, wer, tag);
  // nach dem Ende einer Zuweisung: nur noch, was einen Bericht aus dem eigenen Zeitraum betrifft (unten je Woche geprüft)
  const frueher = fruehereAzubis(db, wer, tag).map((a) => a.id);
  // Einträge zu den sichtbaren Azubis – außer den persönlichen; dazu die persönlichen Einträge für einen selbst
  const ohne = wer.rolle === 'beauftragter' ? `, ${NICHT_FUER_BEAUFTRAGTE_SQL}` : '';
  const zuAzubis = ids.length
    ? `(a.azubi_id IN (${ids.map(() => '?').join(',')}) AND a.art NOT IN (${PERSOENLICH_SQL}${ohne})) OR `
    : '';
  const zuFrueheren = frueher.length
    ? `(a.azubi_id IN (${frueher.map(() => '?').join(',')}) AND a.art LIKE 'bericht\\_%' ESCAPE '\\' AND a.montag IS NOT NULL) OR `
    : '';
  const zeilen = db
    .prepare(
      `SELECT a.*, b.anzeigename AS azubi_name FROM aktivitaet a JOIN benutzer b ON b.id = a.azubi_id
        WHERE (${zuAzubis}${zuFrueheren}(a.art IN (${PERSOENLICH_SQL}) AND a.azubi_id = ?)) AND (a.akteur_id IS NULL OR a.akteur_id <> ?)
        ORDER BY a.id DESC LIMIT ?`,
    )
    .all(...ids, ...frueher, wer.id, wer.id, MAX_GELESEN) as unknown as Zeile[];
  const nurZeitraum = new Set(frueher);
  return zeilen.filter(
    (z) =>
      !nurZeitraum.has(z.azubi_id) ||
      PERSOENLICH.includes(z.art) ||
      (z.montag !== null && darfBerichtSehen(db, wer, z.azubi_id, z.montag, tag)),
  );
}

/**
 * Fasst zusammen, was zusammengehört: gleiche Person, gleicher Azubi, gleiche Art, gleicher Tag –
 * neue und schon gesehene Aktivitäten bleiben getrennt.
 */
export function leseAktivitaeten(
  db: DB,
  wer: BenutzerZeile,
  jetzt: Date,
): { neu: number; bis: number; gruppen: AktivitaetGruppe[] } {
  const gesehen = (
    db.prepare('SELECT aktivitaet_gesehen AS g FROM benutzer WHERE id = ?').get(wer.id) as {
      g: number;
    }
  ).g;
  const zeilen = sichtbar(db, wer, heute(jetzt));
  const gruppen = new Map<string, AktivitaetGruppe & { alleWochen: Set<string> }>();
  for (const z of zeilen) {
    const neu = z.id > gesehen;
    const schluessel = [
      z.art,
      z.azubi_id,
      z.akteur_id ?? z.akteur_name,
      heute(new Date(z.zeit)),
      neu ? 1 : 0,
    ].join('|');
    let g = gruppen.get(schluessel);
    if (!g) {
      g = {
        id: z.id,
        art: z.art,
        zeit: z.zeit,
        azubiId: z.azubi_id,
        azubiName: z.azubi_name,
        akteurName: z.akteur_name,
        anzahl: 0,
        titel: [],
        wochen: [],
        neu,
        alleWochen: new Set(),
      };
      gruppen.set(schluessel, g);
    }
    g.anzahl += z.anzahl;
    if (z.titel && g.titel.length < MAX_TITEL && !g.titel.includes(z.titel)) g.titel.push(z.titel);
    if (z.montag) g.alleWochen.add(z.montag);
  }
  const liste = [...gruppen.values()]
    .slice(0, MAX_GRUPPEN)
    .map(({ alleWochen, ...g }) => ({ ...g, wochen: [...alleWochen].sort() }));
  return {
    neu: zeilen.filter((z) => z.id > gesehen).reduce((n, z) => n + z.anzahl, 0),
    bis: zeilen[0]?.id ?? gesehen,
    gruppen: liste,
  };
}

const FACHROLLEN: Route['wer'] = ['ausbilder', 'beauftragter', 'azubi'];

export const AKTIVITAET_ROUTEN: Route[] = [
  {
    m: 'GET',
    p: '/api/aktivitaeten',
    wer: FACHROLLEN,
    h: (c) => ({ status: 200, body: leseAktivitaeten(c.k.db, c.b, c.k.jetzt()) }),
  },
  {
    // „bis“ kommt aus der letzten Abfrage – was danach passiert ist, bleibt neu
    m: 'POST',
    p: '/api/aktivitaeten/gesehen',
    wer: FACHROLLEN,
    h: (c) => {
      const bis = koerper(c).bis;
      if (typeof bis !== 'number' || !Number.isInteger(bis) || bis < 0)
        throw new Fehler(400, 'Ungültige Angabe');
      const hoechste = (
        c.k.db.prepare('SELECT COALESCE(MAX(id), 0) AS m FROM aktivitaet').get() as { m: number }
      ).m;
      c.k.db
        .prepare('UPDATE benutzer SET aktivitaet_gesehen = MAX(aktivitaet_gesehen, ?) WHERE id = ?')
        .run(Math.min(bis, hoechste), c.b.id);
      return { status: 200, body: leseAktivitaeten(c.k.db, c.b, c.k.jetzt()) };
    },
  },
];
