import type { Rolle } from '../api';
import type { IconName } from '../icons';
import type { Freigaben } from './useKonto';
import type { Zahlen } from './useZahlen';

/**
 * Die Menüpunkte je Rolle – nur hier gepflegt. Kopfzeile, Leiste unten und „Mehr“ werden daraus gebaut
 * (docs/bedienregeln.md: „Navigation ist überall gleich“).
 */
export interface Punkt {
  zu: string;
  text: string;
  /** kurzer Name für die Leiste unten */
  kurz?: string;
  icon: IconName;
  aktivAb?: string;
  /** zweiter Bereich, der zu diesem Menüpunkt gehört (z. B. die Anleitungen unter „Lernen“) */
  auch?: string;
  /** auf dem Handy nicht in der Leiste unten, sondern unter „Mehr“ – die Leiste fasst nur fünf Punkte */
  mehr?: boolean;
  /** Zahl am Menüpunkt, z. B. offene Fehlermeldungen */
  zahl?: number;
}

export interface Gruppe {
  id: 'planung' | 'verwaltung';
  text: string;
  punkte: Punkt[];
}
export interface Navigation {
  /** tägliche Arbeit: Hauptleiste und Leiste unten */
  haupt: Punkt[];
  /** aufklappbar in der Kopfzeile, am Handy unter „Mehr“ – nur Gruppen mit Punkten */
  gruppen: Gruppe[];
  /** Menü am Namen */
  persoenlich: Punkt[];
}

interface Stand {
  pfad: string;
  rolle: Rolle;
  freigaben: Freigaben;
  zahlen: Zahlen;
}

export function navigation(stand: Stand): Navigation {
  const { rolle } = stand;
  const gruppen: Gruppe[] =
    rolle === 'ausbilder'
      ? [
          { id: 'planung', text: 'Planung', punkte: planung(stand) },
          { id: 'verwaltung', text: 'Verwaltung', punkte: verwaltung(stand) },
        ]
      : [];
  return { haupt: haupt(stand), gruppen, persoenlich: persoenlich(stand) };
}

/** Steht man gerade auf der Seite des Punkts oder darunter? */
export const istOffen = (p: Punkt, pfad: string): boolean =>
  p.zu === pfad || (!!p.aktivAb && pfad.startsWith(`${p.aktivAb}/`));

/** Was in einem Menü offen ist, zeigt der Knopf davor als Summe – sonst merkt man es erst beim Aufklappen */
export const summe = (punkte: Punkt[]): number => punkte.reduce((n, p) => n + (p.zahl ?? 0), 0);

function haupt(stand: Stand): Punkt[] {
  if (stand.rolle === 'admin') return hauptAdmin(stand);
  return stand.rolle === 'azubi' ? hauptAzubi(stand) : hauptBetreuer(stand);
}

const hauptAdmin = ({ zahlen }: Stand): Punkt[] => [
  { zu: '/verwaltung/konten', text: 'Konten', icon: 'konten' },
  { zu: '/verwaltung/protokoll', text: 'Protokoll', icon: 'protokoll' },
  {
    zu: '/verwaltung/meldungen',
    text: 'Rückmeldungen',
    kurz: 'Meldungen',
    icon: 'ruf',
    zahl: zahlen.meldungen,
  },
  {
    zu: '/verwaltung/lerninhalte',
    text: 'Lerninhalte',
    icon: 'lernen',
    zahl: zahlen.einreichungen,
  },
  // selten gebraucht – am Handy unter „Mehr“
  {
    zu: '/verwaltung/einrichtung',
    text: 'Einrichtung',
    icon: 'bild',
    mehr: true,
    aktivAb: '/verwaltung/einrichtung',
  },
];

const hauptAzubi = ({ freigaben: { lernen, anleitungen, planer } }: Stand): Punkt[] => [
  // die Startseite des Azubis ist sein Ausbildungsplan
  {
    zu: '/',
    text: 'Ausbildungsplan',
    kurz: 'Plan',
    icon: 'plan',
    auch: '/einsatzwuensche',
  },
  { zu: '/berichtsheft', text: 'Berichtsheft', icon: 'heft', aktivAb: '/berichtsheft' },
  // ohne eigenes Lernmodul führt „Lernen“ zu den Anleitungen für alle Berufe
  ...(lernen
    ? [
        {
          zu: '/lernen',
          text: 'Lernen',
          icon: 'lernen',
          aktivAb: '/lernen',
          auch: '/anleitungen',
        } as Punkt,
      ]
    : anleitungen
      ? [
          {
            zu: '/anleitungen',
            text: 'Lernen',
            icon: 'lernen',
            aktivAb: '/anleitungen',
          } as Punkt,
        ]
      : []),
  ...(planer ? [{ zu: '/planer', text: planer, icon: 'haken', mehr: true } as Punkt] : []),
  { zu: '/urlaub', text: 'Urlaub', icon: 'urlaub' },
];

/** Ausbilder und Beauftragte */
const hauptBetreuer = ({ rolle, zahlen }: Stand): Punkt[] => [
  { zu: '/', text: 'Start', icon: 'start' },
  { zu: '/azubis', text: 'Azubis', icon: 'azubis', aktivAb: '/azubis' },
  { zu: '/abzeichnen', text: 'Abzeichnen', icon: 'abzeichnen' },
  {
    zu: '/jahreskalender',
    text: 'Jahreskalender',
    kurz: 'Jahr',
    icon: 'uebersicht',
    aktivAb: '/jahreskalender',
  },
  { zu: '/urlaub', text: 'Urlaub', icon: 'urlaub', mehr: true, zahl: zahlen.urlaub },
  // Ausbilder finden die Erinnerungen unter „Planung“
  ...(rolle === 'beauftragter'
    ? [
        {
          zu: '/erinnerungen',
          text: 'Erinnerungen',
          icon: 'glocke',
          mehr: true,
          zahl: zahlen.erinnerungen,
        } as Punkt,
      ]
    : []),
  // Ausbilder finden die Lerninhalte unter „Planung“ – ihre Hauptleiste ist sonst zu voll
  ...(rolle === 'beauftragter'
    ? [
        {
          zu: '/lerninhalte',
          text: 'Lerninhalte',
          icon: 'lernen',
          aktivAb: '/lerninhalte',
          mehr: true,
        } as Punkt,
      ]
    : []),
];

/** Planung: was zum Planen über einzelne Azubis hinaus gehört */
const planung = ({ zahlen }: Stand): Punkt[] => [
  {
    zu: '/planung/einsatzwuensche',
    text: 'Einsatzwünsche',
    icon: 'plan',
    zahl: zahlen.einsatzwuensche,
  },
  { zu: '/erinnerungen', text: 'Erinnerungen', icon: 'glocke', zahl: zahlen.erinnerungen },
  { zu: '/planung/sammelplanung', text: 'Sammelplanung', icon: 'sammel' },
  {
    zu: '/planung/schulbloecke',
    text: 'Schulblöcke',
    icon: 'schule',
    aktivAb: '/planung/schulbloecke',
  },
  { zu: '/planung/bausteine', text: 'Planbausteine', icon: 'baustein' },
  { zu: '/lerninhalte', text: 'Lerninhalte', icon: 'lernen', aktivAb: '/lerninhalte' },
];

const verwaltung = ({ zahlen }: Stand): Punkt[] => [
  { zu: '/verwaltung/konten', text: 'Konten', icon: 'konten' },
  {
    zu: '/verwaltung/stammdaten',
    text: 'Stammdaten',
    icon: 'stammdaten',
    aktivAb: '/verwaltung/stammdaten',
  },
  { zu: '/rueckmeldungen', text: 'Rückmeldungen', icon: 'ruf', zahl: zahlen.lernwuensche },
];

const persoenlich = ({ pfad, zahlen }: Stand): Punkt[] => [
  { zu: '/konto', text: 'Konto', icon: 'konto' },
  // erst, wenn man selbst etwas gemeldet hat – die Zahl sind neue Antworten darauf
  ...(zahlen.meine.da || pfad === '/meine-meldungen'
    ? [
        {
          zu: '/meine-meldungen',
          text: 'Meine Meldungen',
          icon: 'ruf',
          zahl: zahlen.meine.neu,
        } as Punkt,
      ]
    : []),
  { zu: '/handbuch', text: 'Handbuch', icon: 'hilfe' },
  { zu: '/versionen', text: 'Versionshinweise', icon: 'versionen' },
];
