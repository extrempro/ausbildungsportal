import { plusTage } from '../api';
import type { PlanArt, PlanEintrag, PlanWoche } from '../api';

// Kleine Hilfen und Typen, die sich die Teile des Ausbildungsplans (src/pages/Plan.tsx) teilen.

/** Reihenfolge der Arten in einer Woche und in der Legende */
export const REIHENFOLGE: PlanArt[] = ['schule', 'einsatz', 'termin', 'aufgabe', 'notiz'];

export interface Woche extends PlanWoche {
  sonntag: string;
  /** Ausbildungswoche, gezählt ab 1; 0 = außerhalb der Ausbildung */
  nummer: number;
}

export const tagMonat = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
export const jahrTitel = (j: number) =>
  j === 0 ? 'Außerhalb der Ausbildung' : `${j}. Ausbildungsjahr`;
/** Monat einer Woche = Monat ihres Donnerstags (wie bei der Kalenderwoche). */
export const monatDerWoche = (w: Woche) =>
  new Date(`${plusTage(w.montag, 3)}T00:00:00Z`).toLocaleDateString('de-DE', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

export function lies(schluessel: string): string | null {
  try {
    return localStorage.getItem(schluessel);
  } catch {
    return null;
  }
}
export function merke(schluessel: string, wert: string): void {
  try {
    localStorage.setItem(schluessel, wert);
  } catch {
    // ohne Speicher gilt die Auswahl nur bis zum Neuladen
  }
}

/** Höhe dessen, was oben fest stehen bleibt: Kopfzeile und – am PC – die Legende bzw. – darunter – die Zeile „Inhalt“. Ausgeblendetes zählt 0. */
export function obenBelegt(): number {
  const hoehe = (sel: string) => document.querySelector(sel)?.getBoundingClientRect().height ?? 0;
  return (
    (document.querySelector('.leiste')?.getBoundingClientRect().height ?? 60) +
    hoehe('.plan-legende') +
    hoehe('.plan-inhalt')
  );
}

/** liegt der Tag in dieser Woche? */
export const d2 = (tag: string | null, w: Woche) => !!tag && tag >= w.montag && tag <= w.sonntag;

export interface Aktionen {
  bearbeite: (e: PlanEintrag) => void;
  hake: (e: PlanEintrag, body: { erledigt: boolean; unteraufgabe?: number }) => void;
}

const WOCHENTAG = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export const TAG_LANG = [
  'Sonntag',
  'Montag',
  'Dienstag',
  'Mittwoch',
  'Donnerstag',
  'Freitag',
  'Samstag',
];
export const wtVon = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay();
export const tagKurz = (iso: string) =>
  `${WOCHENTAG[new Date(`${iso}T00:00:00Z`).getUTCDay()]} ${tagMonat(iso)}`;
export const montagVon = (iso: string) =>
  plusTage(iso, -((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7));
