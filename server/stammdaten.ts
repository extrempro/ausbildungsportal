import { alleFirmentermine } from './firmentermin';
import { merkeAktivitaet } from './aktivitaet';
import { allgemeinesPaketId, lernpakete, paketListe, setzeAllgemeinesPaket } from './lernen';
import { planerDesBerufs, planerDesPakets } from './planer';
import { Fehler, holeBenutzer, idAus, istObjekt, koerper, text } from './api-basis';
import { alleKlassen, gleicheSchulbloeckeAb, klasseVon } from './klassen';
import type { Ctx, Kontext, Route } from './api-basis';
import type { DB } from './db';
import { heute } from './datum';
import { BUNDESLAENDER, feiertageZwischen, istBundesland } from './feiertage';
import { ferienZwischen, ladeFerien } from './ferien';
import {
  ausbildungsdauer,
  ausbildungsstand,
  gueltigesDatum,
  hoechsteVerkuerzung,
  montagVon,
  plusTage,
} from './kalender';
import type { Ausbildungsstand, Dauer } from './kalender';
import { protokolliere } from './protokoll';
import { betreuung, darfAzubiSehen, darfAzubiVerwalten } from './rechte';
import { bildPfad } from './typen';
import type { BenutzerZeile } from './typen';

/**
 * Stammdaten (Berufe, Berufsschulen, Form des Berichtshefts), die Angaben zum Betrieb (nur Super-Admin), das Profil der Azubis und der Kalender mit
 * Feiertagen und Schulferien. Gepflegt von den Ausbildern; der Super-Admin hat hier keinen Zugriff.
 */
export interface Beruf {
  id: number;
  bezeichnung: string;
  fachrichtung: string;
  regeldauer_monate: number;
  /** Inhaltspaket des Lernmoduls für diesen Beruf (Ordnername in LERN_DIR) oder null */
  lernpaket: string | null;
}

export interface Berufsschule {
  id: number;
  name: string;
  ort: string;
  bundesland: string;
  form: 'block' | 'teilzeit';
}

export interface Betrieb {
  name: string;
  anschrift: string;
  bundesland: string;
  /** Mail-Adresse der Personalstelle – dorthin geht die Nachricht über genehmigten Urlaub */
  personalMail: string;
  /** Form neuer Berichte im Berichtsheft: Tätigkeiten der ganzen Woche oder je Tag */
  berichtForm: 'woche' | 'tag';
  /** wie die Mail an die Personalstelle beginnt, z. B. „Hallo Kim“ – leer heißt „Guten Tag“ */
  personalAnrede: string;
}

interface ProfilZeile {
  benutzer_id: number;
  beruf_id: number | null;
  berufsschule_id: number | null;
  klasse_id: number | null;
  ausbilder_id: number | null;
  ausbildungsbeginn: string;
  vertragsende: string;
  verkuerzung_monate: number;
  verkuerzung_art: 'ende' | 'anfang';
  verkuerzung_grund: string;
  vorzeitige_zulassung: number;
  wochenstunden: number;
  pruefungen: string;
  urlaubstage: number | null;
  bericht_form: 'woche' | 'tag' | null;
  planer_frei: number;
  wochenende: number;
}

export interface Pruefung {
  bezeichnung: string;
  datum: string;
}

export interface Profil {
  berufId: number | null;
  berufsschuleId: number | null;
  /** Klasse an der Berufsschule – an ihr hängen die Schulblöcke (bleibt die ganze Ausbildung) */
  klasseId: number | null;
  ausbilderId: number | null;
  ausbildungsbeginn: string;
  vertragsende: string;
  verkuerzungMonate: number;
  verkuerzungArt: 'ende' | 'anfang';
  verkuerzungGrund: string;
  vorzeitigeZulassung: boolean;
  wochenstunden: number;
  pruefungen: Pruefung[];
  /** Urlaubsanspruch je Kalenderjahr in Arbeitstagen; null = nicht eingetragen */
  urlaubstage: number | null;
  /** Form des Berichtshefts für diesen Azubi; null = wie im Betrieb eingestellt */
  berichtForm: 'woche' | 'tag' | null;
  /** Planer für das Prüfungsvorhaben freigeschaltet (durch den Ausbilder) */
  planerFrei: boolean;
  /** Samstag und Sonntag im Berichtsheft (Tagesform) freigeschaltet (durch den Ausbilder) */
  wochenende: boolean;
}

const STANDARD_REGELDAUER = 36;
const LEERES_PROFIL: Profil = {
  berufId: null,
  berufsschuleId: null,
  klasseId: null,
  ausbilderId: null,
  ausbildungsbeginn: '',
  vertragsende: '',
  verkuerzungMonate: 0,
  verkuerzungArt: 'ende',
  verkuerzungGrund: '',
  vorzeitigeZulassung: false,
  wochenstunden: 40,
  pruefungen: [],
  urlaubstage: null,
  berichtForm: null,
  planerFrei: false,
  wochenende: false,
};

// ---------- Lesen ----------

function ungueltigeForm(): never {
  throw new Fehler(400, 'Form des Berichtshefts: erlaubt sind „woche“ und „tag“');
}

/** Zeichen, die man nicht sieht oder die Text anders zeigen, als er gespeichert ist: C1-Steuerzeichen, Zeilentrenner, Null-Breite, Schreibrichtung. */
const UNSICHTBAR = /[\u0080-\u009f\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/;
/** Eine Mail-Adresse aus gewöhnlichen Zeichen: Name, „@“, Domain mit mindestens einem Punkt. */
const MAIL_ADRESSE =
  /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/;

export function leseBetrieb(db: DB): Betrieb {
  const zeilen = db
    .prepare("SELECT schluessel, wert FROM einstellungen WHERE schluessel LIKE 'betrieb_%'")
    .all() as unknown as { schluessel: string; wert: string }[];
  const m = new Map(zeilen.map((z) => [z.schluessel, z.wert]));
  return {
    name: m.get('betrieb_name') ?? '',
    anschrift: m.get('betrieb_anschrift') ?? '',
    bundesland: m.get('betrieb_bundesland') ?? '',
    personalMail: m.get('betrieb_personal_mail') ?? '',
    personalAnrede: m.get('betrieb_personal_anrede') ?? '',
    berichtForm: m.get('betrieb_bericht_form') === 'tag' ? 'tag' : 'woche',
  };
}

function alleBerufe(db: DB): Beruf[] {
  return db
    .prepare('SELECT * FROM beruf ORDER BY bezeichnung COLLATE NOCASE, fachrichtung COLLATE NOCASE')
    .all() as unknown as Beruf[];
}

function alleSchulen(db: DB): Berufsschule[] {
  return db
    .prepare('SELECT * FROM berufsschule ORDER BY name COLLATE NOCASE')
    .all() as unknown as Berufsschule[];
}

export function leseProfil(db: DB, azubiId: number): Profil {
  const z = db.prepare('SELECT * FROM azubi_profil WHERE benutzer_id = ?').get(azubiId) as
    ProfilZeile | undefined;
  if (!z) return { ...LEERES_PROFIL };
  let pruefungen: Pruefung[] = [];
  try {
    pruefungen = JSON.parse(z.pruefungen) as Pruefung[];
  } catch {
    // unlesbar → keine Termine
  }
  return {
    berufId: z.beruf_id,
    berufsschuleId: z.berufsschule_id,
    klasseId: z.klasse_id ?? null,
    ausbilderId: z.ausbilder_id,
    ausbildungsbeginn: z.ausbildungsbeginn,
    vertragsende: z.vertragsende,
    verkuerzungMonate: z.verkuerzung_monate,
    verkuerzungArt: z.verkuerzung_art,
    verkuerzungGrund: z.verkuerzung_grund,
    vorzeitigeZulassung: z.vorzeitige_zulassung === 1,
    wochenstunden: z.wochenstunden,
    urlaubstage: z.urlaubstage ?? null,
    pruefungen,
    berichtForm: z.bericht_form === 'tag' || z.bericht_form === 'woche' ? z.bericht_form : null,
    planerFrei: z.planer_frei === 1,
    wochenende: z.wochenende === 1,
  };
}

/** In welcher Form dieser Azubi neue Berichte schreibt: die eigene Einstellung, sonst die des Betriebs. */
export function berichtFormVon(db: DB, azubiId: number): 'woche' | 'tag' {
  return leseProfil(db, azubiId).berichtForm ?? leseBetrieb(db).berichtForm;
}

export function standAus(
  db: DB,
  p: Profil,
  tag: string,
): { beruf: Beruf | null; stand: Ausbildungsstand } {
  const beruf = p.berufId
    ? ((db.prepare('SELECT * FROM beruf WHERE id = ?').get(p.berufId) as Beruf | undefined) ?? null)
    : null;
  const stand = ausbildungsstand(
    {
      ausbildungsbeginn: p.ausbildungsbeginn,
      vertragsende: p.vertragsende,
      verkuerzung_monate: p.verkuerzungMonate,
      verkuerzung_art: p.verkuerzungArt,
    },
    beruf?.regeldauer_monate ?? STANDARD_REGELDAUER,
    tag,
  );
  return { beruf, stand };
}

/** Dauer der Ausbildung eines Azubis oder null, solange kein Ausbildungsbeginn eingetragen ist. */
export function dauerVon(db: DB, p: Profil): Dauer | null {
  const beruf = p.berufId
    ? (db.prepare('SELECT regeldauer_monate FROM beruf WHERE id = ?').get(p.berufId) as
        { regeldauer_monate: number } | undefined)
    : undefined;
  return ausbildungsdauer(
    {
      ausbildungsbeginn: p.ausbildungsbeginn,
      vertragsende: p.vertragsende,
      verkuerzung_monate: p.verkuerzungMonate,
      verkuerzung_art: p.verkuerzungArt,
    },
    beruf?.regeldauer_monate ?? STANDARD_REGELDAUER,
  );
}

/** Wie viele Berichte warten, zurückgegeben sind oder für vergangene Wochen fehlen. */
function berichtStand(
  db: DB,
  azubiId: number,
  beginn: string | null,
  ende: string | null,
  tag: string,
) {
  // für Ausbilder und Beauftragte: Entwürfe sieht nur der Azubi, sie zählen hier als fehlend
  const zeilen = db
    .prepare("SELECT montag, status FROM bericht WHERE azubi_id = ? AND status != 'entwurf'")
    .all(azubiId) as unknown as { montag: string; status: string }[];
  const wartend = zeilen.filter((b) => b.status === 'eingereicht').length;
  const zurueck = zeilen.filter((b) => b.status === 'zurueck').length;
  let fehlend = 0;
  if (beginn && ende) {
    // fällig sind die Wochen vor der laufenden – die laufende Woche darf noch offen sein
    const dieseWoche = montagVon(tag);
    const vorhanden = new Set(zeilen.map((b) => b.montag));
    const letzte = montagVon(ende);
    for (
      let m = montagVon(beginn), n = 0;
      m < dieseWoche && m <= letzte && n < 400;
      m = plusTage(m, 7), n++
    )
      if (!vorhanden.has(m)) fehlend++;
  }
  return { wartend, zurueck, fehlend };
}

/** Kurzangaben für die Azubi-Liste. */
export function azubiUebersicht(db: DB, z: BenutzerZeile, tag: string) {
  const { beruf, stand } = standAus(db, leseProfil(db, z.id), tag);
  return {
    id: z.id,
    anzeigename: z.anzeigename,
    bild: bildPfad(z),
    anmeldename: z.anmeldename,
    status: z.status,
    beruf: beruf ? [beruf.bezeichnung, beruf.fachrichtung].filter(Boolean).join(' – ') : '',
    phase: stand.phase,
    ausbildungsjahr: stand.ausbildungsjahr,
    beginn: stand.beginn,
    ende: stand.ende,
    tage: stand.tage,
    berichte: berichtStand(db, z.id, stand.beginn, stand.ende, tag),
  };
}

// ---------- Prüfen von Eingaben ----------

function ganzzahl(x: unknown, min: number, max: number, feld: string): number {
  const n = typeof x === 'number' ? x : typeof x === 'string' && x.trim() !== '' ? Number(x) : NaN;
  if (!Number.isInteger(n) || n < min || n > max)
    throw new Fehler(400, `${feld} muss eine ganze Zahl von ${min} bis ${max} sein`);
  return n;
}

function datumOderLeer(x: unknown, feld: string): string {
  if (x === null || x === undefined || x === '') return '';
  if (!gueltigesDatum(x)) throw new Fehler(400, `${feld} ist kein gültiges Datum`);
  return x;
}

function bundesland(x: unknown, pflicht: boolean): string {
  if (!pflicht && (x === '' || x === null || x === undefined)) return '';
  if (!istBundesland(x)) throw new Fehler(400, 'Unbekanntes Bundesland');
  return x;
}

function idOderNull(x: unknown): number | null {
  if (x === null || x === undefined || x === '') return null;
  const n = Number(x);
  if (!Number.isInteger(n) || n < 1) throw new Fehler(400, 'Ungültige Auswahl');
  return n;
}

function pruefeBeruf(k: Kontext, body: Record<string, unknown>, bisher: string | null = null) {
  // Lernmodul: leer = aus; sonst muss es das Inhaltspaket geben. Fehlt die Angabe, bleibt es, wie es ist.
  let lernpaket = bisher;
  if (body.lernpaket !== undefined) {
    if (body.lernpaket === null || body.lernpaket === '') lernpaket = null;
    else if (typeof body.lernpaket === 'string' && lernpakete(k).has(body.lernpaket))
      lernpaket = body.lernpaket;
    else throw new Fehler(400, 'Dieses Lernpaket gibt es nicht');
  }
  return {
    bezeichnung: text(body.bezeichnung, 150, 'Bezeichnung'),
    fachrichtung: text(body.fachrichtung, 100, 'Fachrichtung', false),
    regeldauer: ganzzahl(body.regeldauerMonate, 12, 60, 'Regeldauer in Monaten'),
    lernpaket,
  };
}

function pruefeSchule(body: Record<string, unknown>) {
  if (body.form !== 'block' && body.form !== 'teilzeit')
    throw new Fehler(400, 'Unterrichtsform muss Block oder Teilzeit sein');
  return {
    name: text(body.name, 150, 'Name'),
    ort: text(body.ort, 100, 'Ort', false),
    bundesland: bundesland(body.bundesland, true),
    form: body.form as 'block' | 'teilzeit',
  };
}

/** Azubi, den der Aufrufer sehen darf – sonst 404, damit fremde und unbekannte IDs gleich aussehen. */
export function sichtbarerAzubi(c: Ctx): BenutzerZeile {
  const id = idAus(c.p.id);
  if (!darfAzubiSehen(c.k.db, c.b, id, heute(c.k.jetzt()))) throw new Fehler(404, 'Nicht gefunden');
  return holeBenutzer(c.k.db, id)!;
}

// ---------- Routen ----------

export const FACH: ('ausbilder' | 'beauftragter' | 'azubi')[] = [
  'ausbilder',
  'beauftragter',
  'azubi',
];

export const STAMMDATEN_ROUTEN: Route[] = [
  {
    m: 'GET',
    p: '/api/stammdaten',
    wer: FACH,
    h: (c) => ({
      status: 200,
      body: {
        // Die Personalstelle pflegt der Super-Admin (PUT /api/betrieb). Ausbilder sehen die Adresse weiter – sie genehmigen den
        // Urlaub und sollen merken, wenn die Mails woandershin gehen. Die Anrede braucht hier niemand.
        betrieb: {
          ...leseBetrieb(c.k.db),
          personalMail: c.b.rolle === 'ausbilder' ? leseBetrieb(c.k.db).personalMail : '',
          personalAnrede: '',
        },
        berufe: alleBerufe(c.k.db),
        berufsschulen: alleSchulen(c.k.db),
        // Klassen an den Berufsschulen – für die Auswahl im Profil und die Pflege unter Berufsschulen
        klassen: alleKlassen(c.k.db).map((k) => ({
          id: k.id,
          berufsschuleId: k.berufsschule_id,
          name: k.name,
          berufId: k.beruf_id,
        })),
        // Termine des Betriebs für alle – zum Pflegen (Ausbilder) und zur Übersicht
        firmentermine: alleFirmentermine(c.k.db),
        bundeslaender: Object.entries(BUNDESLAENDER).map(([kuerzel, name]) => ({ kuerzel, name })),
        // Inhaltspakete für das Lernmodul – zur Auswahl am Beruf
        lernpakete: c.b.rolle === 'ausbilder' ? paketListe(c.k) : [],
        // das Paket, das alle Azubis unter „Lernen“ zum Lesen sehen (z. B. Anleitungen zum Arbeiten und zur Prüfung)
        lernAllgemein: c.b.rolle === 'ausbilder' ? allgemeinesPaketId(c.k.db) : null,
        // nur Ausbilder brauchen die Liste, um den zuständigen Ausbilder auszuwählen
        ausbilder:
          c.b.rolle === 'ausbilder'
            ? (c.k.db
                .prepare(
                  "SELECT id, anzeigename FROM benutzer WHERE rolle = 'ausbilder' AND status = 'aktiv' ORDER BY anzeigename COLLATE NOCASE",
                )
                .all() as unknown as { id: number; anzeigename: string }[])
            : [],
      },
    }),
  },

  {
    // Form des Berichtshefts für das ganze Portal – eine fachliche Entscheidung der Ausbildung, deshalb bei den Ausbildern.
    // Gilt für Berichte, die ab jetzt begonnen werden; je Azubi lässt sie sich im Profil anders einstellen.
    m: 'PUT',
    p: '/api/stammdaten/berichtsform',
    wer: ['ausbilder'],
    h: (c) => {
      const form = koerper(c).form;
      if (form !== 'woche' && form !== 'tag') ungueltigeForm();
      const alt = leseBetrieb(c.k.db).berichtForm;
      if (alt !== form) {
        c.k.db
          .prepare(
            "INSERT INTO einstellungen (schluessel, wert) VALUES ('betrieb_bericht_form', ?) ON CONFLICT(schluessel) DO UPDATE SET wert = excluded.wert",
          )
          .run(form);
        protokolliere(
          c.k.db,
          c.k.jetzt(),
          'fach',
          'stammdaten_geaendert',
          c.b,
          null,
          `Form des Berichtshefts: ${form === 'tag' ? 'Einträge je Tag' : 'ganze Woche'}`,
        );
      }
      return { status: 200, body: { berichtForm: form } };
    },
  },

  // Der Betrieb – Name, Anschrift, Bundesland (für die Feiertage aller) und die Personalstelle (dorthin gehen die Urlaubsmails
  // aller Azubis: Name und Zeitraum). Das gilt für das ganze Portal und wird bei der Einrichtung gesetzt – deshalb nur der
  // Super-Admin. Azubi-Daten sieht er dadurch nicht. Fehlt ein Feld in der Anfrage, bleibt es, wie es ist.
  {
    m: 'GET',
    p: '/api/betrieb',
    wer: ['admin'],
    h: (c) => {
      const b = leseBetrieb(c.k.db);
      return {
        status: 200,
        body: {
          betrieb: {
            name: b.name,
            anschrift: b.anschrift,
            bundesland: b.bundesland,
            personalMail: b.personalMail,
            personalAnrede: b.personalAnrede,
          },
          mailversand: c.k.cfg.smtp !== null,
          bundeslaender: Object.entries(BUNDESLAENDER).map(([kuerzel, name]) => ({
            kuerzel,
            name,
          })),
        },
      };
    },
  },
  {
    m: 'PUT',
    p: '/api/betrieb',
    wer: ['admin'],
    h: (c) => {
      const body = koerper(c);
      const alt = leseBetrieb(c.k.db);
      // nur Text – eine Zahl, eine Liste oder ein Objekt würde sonst still zu „leer“ und stellte etwa die Urlaubsmails ab
      const FELDER = {
        name: 'Name des Betriebs',
        anschrift: 'Anschrift',
        bundesland: 'Bundesland',
        personalMail: 'Mail-Adresse der Personalstelle',
        personalAnrede: 'Anrede der Personalstelle',
      } as const;
      for (const [feld, wort] of Object.entries(FELDER)) {
        const wert = body[feld];
        if (wert !== undefined && typeof wert !== 'string')
          throw new Fehler(400, `${wort}: bitte Text angeben`);
        // unsichtbare Zeichen, Zeilentrenner und Zeichen, die die Schreibrichtung umkehren: Sie ließen Anzeige und Protokoll
        // etwas anderes zeigen, als gespeichert ist
        if (
          typeof wert === 'string' &&
          UNSICHTBAR.test(feld === 'anschrift' ? wert.replace(/\r?\n/g, ' ') : wert)
        )
          throw new Fehler(400, `${wort}: enthält unzulässige Zeichen`);
      }
      const neu = {
        name: body.name === undefined ? alt.name : text(body.name, 150, 'Name des Betriebs', false),
        anschrift:
          body.anschrift === undefined
            ? alt.anschrift
            : text(String(body.anschrift).replace(/\r?\n/g, ', '), 300, 'Anschrift', false),
        bundesland:
          body.bundesland === undefined ? alt.bundesland : bundesland(body.bundesland, false),
        // höchstens 120 Zeichen: Im Protokoll stehen alte und neue Adresse vollständig nebeneinander
        personalMail:
          body.personalMail === undefined
            ? alt.personalMail
            : text(body.personalMail, 120, 'Mail-Adresse der Personalstelle', false),
        // eine Zeile, ohne das Komma am Ende – das setzt die Mail selbst
        personalAnrede:
          body.personalAnrede === undefined
            ? alt.personalAnrede
            : text(
                String(body.personalAnrede)
                  .replace(/[\r\n]+/g, ' ')
                  .replace(/[\s,;:.!]+$/, ''),
                80,
                'Anrede der Personalstelle',
                false,
              ),
      };
      // eine einzelne Adresse aus gewöhnlichen Zeichen – keine Liste, keine Zeilenumbrüche (die kämen sonst in den Kopf der Mail),
      // keine Sonderformen wie „a@[127.0.0.1]“; Umlaut-Domains in der Schreibweise mit „xn--“
      if (neu.personalMail && !MAIL_ADRESSE.test(neu.personalMail))
        throw new Fehler(
          400,
          'Die Mail-Adresse der Personalstelle ist ungültig – bitte genau eine Adresse eintragen',
        );
      const setze = c.k.db.prepare(
        'INSERT INTO einstellungen (schluessel, wert) VALUES (?, ?) ON CONFLICT(schluessel) DO UPDATE SET wert = excluded.wert',
      );
      setze.run('betrieb_name', neu.name);
      setze.run('betrieb_anschrift', neu.anschrift);
      setze.run('betrieb_bundesland', neu.bundesland);
      setze.run('betrieb_personal_mail', neu.personalMail);
      setze.run('betrieb_personal_anrede', neu.personalAnrede);
      const geaendert = (['name', 'anschrift', 'bundesland', 'personalAnrede'] as const).filter(
        (f) => alt[f] !== neu[f],
      );
      if (geaendert.length)
        protokolliere(
          c.k.db,
          c.k.jetzt(),
          'konto',
          'betrieb_geaendert',
          c.b,
          null,
          geaendert
            .map(
              (f) =>
                ({
                  name: 'Name',
                  anschrift: 'Anschrift',
                  bundesland: `Bundesland ${alt.bundesland || '(leer)'} → ${neu.bundesland || '(leer)'}`,
                  personalAnrede: 'Anrede der Personalstelle',
                })[f],
            )
            .join(', '),
        );
      if (alt.personalMail !== neu.personalMail)
        protokolliere(
          c.k.db,
          c.k.jetzt(),
          'konto',
          'personalmail_geaendert',
          c.b,
          null,
          `${alt.personalMail || '(leer)'} → ${neu.personalMail || '(leer)'}`,
        );
      return { status: 200, body: { betrieb: neu } };
    },
  },

  {
    // Paket „für alle Berufe“ festlegen oder wegnehmen
    m: 'PUT',
    p: '/api/stammdaten/lern-allgemein',
    wer: ['ausbilder'],
    h: (c) => {
      const alt = allgemeinesPaketId(c.k.db);
      const neu = setzeAllgemeinesPaket(c.k, koerper(c).paket ?? null);
      if (neu !== alt)
        protokolliere(
          c.k.db,
          c.k.jetzt(),
          'fach',
          'stammdaten_geaendert',
          c.b,
          null,
          neu ? `Lerninhalte für alle Berufe: ${neu}` : 'Lerninhalte für alle Berufe ausgeschaltet',
        );
      return { status: 200, body: { lernAllgemein: neu } };
    },
  },

  {
    m: 'POST',
    p: '/api/stammdaten/berufe',
    wer: ['ausbilder'],
    h: (c) => {
      const b = pruefeBeruf(c.k, koerper(c));
      const r = c.k.db
        .prepare(
          'INSERT INTO beruf (bezeichnung, fachrichtung, regeldauer_monate, lernpaket) VALUES (?, ?, ?, ?)',
        )
        .run(b.bezeichnung, b.fachrichtung, b.regeldauer, b.lernpaket);
      protokolliere(
        c.k.db,
        c.k.jetzt(),
        'fach',
        'stammdaten_geaendert',
        c.b,
        null,
        `Beruf angelegt: ${b.bezeichnung}`,
      );
      return {
        status: 201,
        body: {
          beruf: c.k.db.prepare('SELECT * FROM beruf WHERE id = ?').get(Number(r.lastInsertRowid)),
        },
      };
    },
  },

  {
    m: 'PATCH',
    p: '/api/stammdaten/berufe/:id',
    wer: ['ausbilder'],
    h: (c) => {
      const id = idAus(c.p.id);
      const alt = c.k.db.prepare('SELECT * FROM beruf WHERE id = ?').get(id) as Beruf | undefined;
      if (!alt) throw new Fehler(404, 'Beruf nicht gefunden');
      const b = pruefeBeruf(c.k, koerper(c), alt.lernpaket);
      c.k.db
        .prepare(
          'UPDATE beruf SET bezeichnung = ?, fachrichtung = ?, regeldauer_monate = ?, lernpaket = ? WHERE id = ?',
        )
        .run(b.bezeichnung, b.fachrichtung, b.regeldauer, b.lernpaket, id);
      const lern =
        b.lernpaket === alt.lernpaket
          ? ''
          : b.lernpaket
            ? ` · Lernmodul eingeschaltet (${b.lernpaket})`
            : ' · Lernmodul ausgeschaltet';
      protokolliere(
        c.k.db,
        c.k.jetzt(),
        'fach',
        'stammdaten_geaendert',
        c.b,
        null,
        `Beruf geändert: ${b.bezeichnung}${lern}`,
      );
      return {
        status: 200,
        body: { beruf: c.k.db.prepare('SELECT * FROM beruf WHERE id = ?').get(id) },
      };
    },
  },

  {
    m: 'DELETE',
    p: '/api/stammdaten/berufe/:id',
    wer: ['ausbilder'],
    h: (c) => {
      const id = idAus(c.p.id);
      const beruf = c.k.db.prepare('SELECT * FROM beruf WHERE id = ?').get(id) as Beruf | undefined;
      if (!beruf) throw new Fehler(404, 'Beruf nicht gefunden');
      const n = (
        c.k.db.prepare('SELECT COUNT(*) AS n FROM azubi_profil WHERE beruf_id = ?').get(id) as {
          n: number;
        }
      ).n;
      if (n > 0)
        throw new Fehler(
          409,
          `Der Beruf ist noch ${n} Azubi(s) zugeordnet und kann deshalb nicht gelöscht werden`,
        );
      c.k.db.prepare('DELETE FROM beruf WHERE id = ?').run(id);
      protokolliere(
        c.k.db,
        c.k.jetzt(),
        'fach',
        'stammdaten_geaendert',
        c.b,
        null,
        `Beruf gelöscht: ${beruf.bezeichnung}`,
      );
      return { status: 200, body: { ok: true } };
    },
  },

  {
    m: 'POST',
    p: '/api/stammdaten/berufsschulen',
    wer: ['ausbilder'],
    h: (c) => {
      const s = pruefeSchule(koerper(c));
      const r = c.k.db
        .prepare('INSERT INTO berufsschule (name, ort, bundesland, form) VALUES (?, ?, ?, ?)')
        .run(s.name, s.ort, s.bundesland, s.form);
      protokolliere(
        c.k.db,
        c.k.jetzt(),
        'fach',
        'stammdaten_geaendert',
        c.b,
        null,
        `Berufsschule angelegt: ${s.name}`,
      );
      return {
        status: 201,
        body: {
          berufsschule: c.k.db
            .prepare('SELECT * FROM berufsschule WHERE id = ?')
            .get(Number(r.lastInsertRowid)),
        },
      };
    },
  },

  {
    m: 'PATCH',
    p: '/api/stammdaten/berufsschulen/:id',
    wer: ['ausbilder'],
    h: (c) => {
      const id = idAus(c.p.id);
      if (!c.k.db.prepare('SELECT 1 FROM berufsschule WHERE id = ?').get(id))
        throw new Fehler(404, 'Berufsschule nicht gefunden');
      const s = pruefeSchule(koerper(c));
      c.k.db
        .prepare('UPDATE berufsschule SET name = ?, ort = ?, bundesland = ?, form = ? WHERE id = ?')
        .run(s.name, s.ort, s.bundesland, s.form, id);
      protokolliere(
        c.k.db,
        c.k.jetzt(),
        'fach',
        'stammdaten_geaendert',
        c.b,
        null,
        `Berufsschule geändert: ${s.name}`,
      );
      return {
        status: 200,
        body: { berufsschule: c.k.db.prepare('SELECT * FROM berufsschule WHERE id = ?').get(id) },
      };
    },
  },

  {
    m: 'DELETE',
    p: '/api/stammdaten/berufsschulen/:id',
    wer: ['ausbilder'],
    h: (c) => {
      const id = idAus(c.p.id);
      const schule = c.k.db.prepare('SELECT * FROM berufsschule WHERE id = ?').get(id) as
        Berufsschule | undefined;
      if (!schule) throw new Fehler(404, 'Berufsschule nicht gefunden');
      const n = (
        c.k.db
          .prepare('SELECT COUNT(*) AS n FROM azubi_profil WHERE berufsschule_id = ?')
          .get(id) as { n: number }
      ).n;
      if (n > 0)
        throw new Fehler(
          409,
          `Die Berufsschule ist noch ${n} Azubi(s) zugeordnet und kann deshalb nicht gelöscht werden`,
        );
      c.k.db.prepare('DELETE FROM berufsschule WHERE id = ?').run(id);
      protokolliere(
        c.k.db,
        c.k.jetzt(),
        'fach',
        'stammdaten_geaendert',
        c.b,
        null,
        `Berufsschule gelöscht: ${schule.name}`,
      );
      return { status: 200, body: { ok: true } };
    },
  },

  {
    m: 'GET',
    p: '/api/azubis/:id/profil',
    wer: FACH,
    h: (c) => {
      const azubi = sichtbarerAzubi(c);
      const profil = leseProfil(c.k.db, azubi.id);
      const { beruf, stand } = standAus(c.k.db, profil, heute(c.k.jetzt()));
      const schule = profil.berufsschuleId
        ? (c.k.db.prepare('SELECT * FROM berufsschule WHERE id = ?').get(profil.berufsschuleId) as
            Berufsschule | undefined)
        : undefined;
      const ausbilder = profil.ausbilderId ? holeBenutzer(c.k.db, profil.ausbilderId) : undefined;
      return {
        status: 200,
        body: {
          azubi: {
            id: azubi.id,
            anzeigename: azubi.anzeigename,
            anmeldename: azubi.anmeldename,
            status: azubi.status,
          },
          profil,
          beruf,
          berufsschule: schule ?? null,
          klasse: (() => {
            const k = klasseVon(c.k.db, profil.klasseId);
            return k ? { id: k.id, name: k.name } : null;
          })(),
          ausbilder: ausbilder ? { id: ausbilder.id, anzeigename: ausbilder.anzeigename } : null,
          stand,
          hoechsteVerkuerzung: hoechsteVerkuerzung(beruf?.regeldauer_monate ?? STANDARD_REGELDAUER),
          // welche Form für neue Berichte dieses Azubis gilt – die eigene Einstellung oder die des Betriebs
          berichtFormGilt: berichtFormVon(c.k.db, azubi.id),
          // Titel des Planers aus dem Inhaltspaket des Berufs – null, wenn es für den Beruf keinen gibt (dann lässt er sich nicht freischalten)
          planerTitel: planerDesBerufs(c.k, azubi.id)?.planer.titel ?? null,
          bearbeitbar: darfAzubiVerwalten(c.k.db, c.b, azubi.id),
          betreuung: betreuung(c.k.db, c.b, azubi.id),
        },
      };
    },
  },

  {
    m: 'PUT',
    p: '/api/azubis/:id/profil',
    wer: ['ausbilder'],
    h: (c) => {
      const { db } = c.k;
      const id = idAus(c.p.id);
      if (!darfAzubiVerwalten(db, c.b, id)) throw new Fehler(404, 'Nicht gefunden');
      const azubi = holeBenutzer(db, id)!;
      const body = koerper(c);

      const berufId = idOderNull(body.berufId);
      const beruf = berufId
        ? (db.prepare('SELECT * FROM beruf WHERE id = ?').get(berufId) as Beruf | undefined)
        : undefined;
      if (berufId && !beruf) throw new Fehler(400, 'Diesen Beruf gibt es nicht');
      const schuleId = idOderNull(body.berufsschuleId);
      if (schuleId && !db.prepare('SELECT 1 FROM berufsschule WHERE id = ?').get(schuleId))
        throw new Fehler(400, 'Diese Berufsschule gibt es nicht');
      // fehlt die Angabe (ältere Oberfläche), bleibt die Klasse – solange sie zur Berufsschule passt
      const klasseRoh =
        body.klasseId === undefined ? leseProfil(db, id).klasseId : idOderNull(body.klasseId);
      const klasse = klasseVon(db, klasseRoh);
      if (klasseRoh && !klasse) throw new Fehler(400, 'Diese Klasse gibt es nicht');
      if (klasse && klasse.berufsschule_id !== schuleId) {
        if (body.klasseId !== undefined)
          throw new Fehler(400, 'Die Klasse gehört zu einer anderen Berufsschule');
      }
      const klasseId = klasse && klasse.berufsschule_id === schuleId ? klasse.id : null;
      const ausbilderId = idOderNull(body.ausbilderId);
      if (ausbilderId && holeBenutzer(db, ausbilderId)?.rolle !== 'ausbilder')
        throw new Fehler(400, 'Zuständig sein kann nur ein Konto mit der Rolle Ausbilder');

      const beginn = datumOderLeer(body.ausbildungsbeginn, 'Ausbildungsbeginn');
      const ende = datumOderLeer(body.vertragsende, 'Vertragsende');
      if (ende && !beginn)
        throw new Fehler(400, 'Ein Vertragsende braucht einen Ausbildungsbeginn');
      if (ende && ende <= beginn)
        throw new Fehler(400, 'Das Vertragsende muss nach dem Ausbildungsbeginn liegen');
      // Schutz vor Tippfehlern wie 2062
      if (ende && ende > plusTage(beginn, 366 * 6))
        throw new Fehler(
          400,
          'Das Vertragsende liegt mehr als sechs Jahre nach dem Beginn – bitte prüfen',
        );

      const hoechstens = hoechsteVerkuerzung(beruf?.regeldauer_monate ?? STANDARD_REGELDAUER);
      const verkuerzung = ganzzahl(body.verkuerzungMonate ?? 0, 0, 48, 'Verkürzung in Monaten');
      if (verkuerzung > hoechstens)
        throw new Fehler(
          400,
          `Bei diesem Beruf sind höchstens ${hoechstens} Monate Verkürzung möglich`,
        );
      if (
        body.verkuerzungArt !== undefined &&
        body.verkuerzungArt !== 'ende' &&
        body.verkuerzungArt !== 'anfang'
      )
        throw new Fehler(400, 'Unbekannte Art der Verkürzung');
      const art = body.verkuerzungArt === 'anfang' ? 'anfang' : 'ende';
      const grund = text(body.verkuerzungGrund, 200, 'Grund der Verkürzung', false);
      const stunden = Number(body.wochenstunden ?? 40);
      if (!Number.isFinite(stunden) || stunden < 1 || stunden > 60)
        throw new Fehler(400, 'Wochenstunden müssen zwischen 1 und 60 liegen');

      const urlaubRoh = body.urlaubstage;
      const urlaubstage =
        urlaubRoh === null || urlaubRoh === undefined || urlaubRoh === ''
          ? null
          : ganzzahl(urlaubRoh, 0, 60, 'Urlaubstage im Jahr');
      // fehlt die Angabe (ältere Oberfläche), bleibt die Form; null oder leer heißt „wie im Betrieb“
      const formRoh = body.berichtForm;
      const berichtForm =
        formRoh === undefined
          ? leseProfil(db, id).berichtForm
          : formRoh === null || formRoh === ''
            ? null
            : formRoh === 'tag' || formRoh === 'woche'
              ? formRoh
              : ungueltigeForm();

      // Planer freischalten: nur möglich, wenn das Inhaltspaket des (neuen) Berufs einen Planer enthält
      const vorher = leseProfil(db, id);
      const planer = planerDesPakets(c.k, beruf?.lernpaket ?? null);
      const planerFrei =
        body.planerFrei === undefined ? vorher.planerFrei : body.planerFrei === true;
      if (planerFrei && !vorher.planerFrei && !planer)
        throw new Fehler(
          400,
          'Für den Beruf dieses Azubis gibt es keinen Planer. Er gehört ins Inhaltspaket des Berufs (Datei planer.md).',
        );
      // Samstag und Sonntag im Berichtsheft: fehlt die Angabe (ältere Oberfläche), bleibt es, wie es war
      const wochenende =
        body.wochenende === undefined ? vorher.wochenende : body.wochenende === true;

      const roh = body.pruefungen ?? [];
      if (!Array.isArray(roh) || roh.length > 8)
        throw new Fehler(400, 'Höchstens acht Prüfungstermine');
      const pruefungen: Pruefung[] = roh
        .map((x) => {
          if (!istObjekt(x)) throw new Fehler(400, 'Ungültiger Prüfungstermin');
          const datum = datumOderLeer(x.datum, 'Prüfungstermin');
          const bezeichnung = text(x.bezeichnung, 80, 'Bezeichnung der Prüfung', !!datum);
          if (bezeichnung && !datum) throw new Fehler(400, `Für „${bezeichnung}“ fehlt das Datum`);
          return { bezeichnung, datum };
        })
        .filter((x) => x.datum)
        .sort((a, b) => a.datum.localeCompare(b.datum));

      db.prepare(
        `INSERT INTO azubi_profil (benutzer_id, beruf_id, berufsschule_id, ausbilder_id, ausbildungsbeginn, vertragsende, verkuerzung_monate,
                                   verkuerzung_art, verkuerzung_grund, vorzeitige_zulassung, wochenstunden, pruefungen, geaendert, geaendert_von, urlaubstage, bericht_form, planer_frei, klasse_id, wochenende)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(benutzer_id) DO UPDATE SET
           beruf_id = excluded.beruf_id, berufsschule_id = excluded.berufsschule_id, ausbilder_id = excluded.ausbilder_id, klasse_id = excluded.klasse_id,
           ausbildungsbeginn = excluded.ausbildungsbeginn, vertragsende = excluded.vertragsende,
           verkuerzung_monate = excluded.verkuerzung_monate, verkuerzung_art = excluded.verkuerzung_art,
           verkuerzung_grund = excluded.verkuerzung_grund, vorzeitige_zulassung = excluded.vorzeitige_zulassung,
           wochenstunden = excluded.wochenstunden, pruefungen = excluded.pruefungen, geaendert = excluded.geaendert, geaendert_von = excluded.geaendert_von,
           urlaubstage = excluded.urlaubstage, bericht_form = excluded.bericht_form, planer_frei = excluded.planer_frei, wochenende = excluded.wochenende`,
      ).run(
        id,
        berufId,
        schuleId,
        ausbilderId,
        beginn,
        ende,
        verkuerzung,
        art,
        grund,
        body.vorzeitigeZulassung === true ? 1 : 0,
        Math.round(stunden * 100) / 100,
        JSON.stringify(pruefungen),
        c.k.jetzt().toISOString(),
        c.b.id,
        urlaubstage,
        berichtForm,
        planerFrei ? 1 : 0,
        klasseId,
        wochenende ? 1 : 0,
      );
      // andere Klasse: Schulblöcke im Plan auf den Stand der neuen Klasse bringen
      if (klasseId !== vorher.klasseId) gleicheSchulbloeckeAb(db, c.k.jetzt(), c.b, id);
      protokolliere(
        db,
        c.k.jetzt(),
        'fach',
        'profil_geaendert',
        c.b,
        azubi,
        planerFrei !== vorher.planerFrei
          ? planerFrei
            ? 'Planer freigeschaltet'
            : 'Planer gesperrt'
          : undefined,
      );
      // der Azubi erfährt, dass es für ihn einen neuen Bereich gibt
      if (planerFrei && !vorher.planerFrei && planer)
        merkeAktivitaet(db, c.k.jetzt(), 'planer_frei', id, c.b, null, planer.titel);
      const profil = leseProfil(db, id);
      return {
        status: 200,
        body: { profil, stand: standAus(db, profil, heute(c.k.jetzt())).stand },
      };
    },
  },

  {
    m: 'GET',
    p: '/api/kalender',
    wer: FACH,
    h: (c) => {
      const land = c.a.query.get('bundesland') ?? '';
      const von = c.a.query.get('von') ?? '';
      const bis = c.a.query.get('bis') ?? '';
      if (!istBundesland(land)) throw new Fehler(400, 'Unbekanntes Bundesland');
      if (!gueltigesDatum(von) || !gueltigesDatum(bis) || bis < von)
        throw new Fehler(400, 'Zeitraum fehlt oder ist ungültig');
      if (bis > plusTage(von, 366 * 6))
        throw new Fehler(400, 'Der Zeitraum darf höchstens sechs Jahre umfassen');
      const ferien = ladeFerien(c.k.cfg.contentDir, land, c.k.log);
      return {
        status: 200,
        body: {
          bundesland: land,
          feiertage: feiertageZwischen(land, von, bis),
          ferien: {
            vorhanden: ferien.vorhanden,
            quelle: ferien.quelle,
            stand: ferien.stand,
            hinweis: ferien.hinweis,
            zeiten: ferienZwischen(ferien, von, bis),
          },
        },
      };
    },
  },
];
