import { plusTage } from '../api';
import type { BerichtListe, PlanAntwort, WocheKurz } from '../api';
import { montagVon } from './hilfen';
import type { Woche } from './hilfen';

// Was sich aus der Antwort des Servers für die Seite ergibt – reine Rechnung, ohne React und ohne Browser.
// Wochen sind überall durch ihren Montag benannt (JJJJ-MM-TT).

/** Ein Stück des Abteilungsdurchlaufs: ein Einsatz in einer Abteilung oder eine Lücke („noch nicht geplant“). Montage der ersten und letzten Woche. */
export interface Abschnitt {
  name: string | null;
  von: string;
  bis: string;
  kwVon: number;
  kwBis: number;
}

/** Alle Wochen der Ausbildung und was die Seite daraus ableitet. */
export interface Zeitraum {
  wochen: Woche[];
  /** Wochen je Ausbildungsjahr; 0 = außerhalb der Ausbildung */
  jahre: Map<number, Woche[]>;
  /** die laufende Woche und die danach, falls sie im Plan stehen */
  aktuelle: Woche | null;
  naechste: Woche | null;
  /** Montag der laufenden Woche; leer, wenn sie nicht im Plan steht */
  dieseWoche: string;
  /** Anzahl der Ausbildungswochen */
  gesamt: number;
  laufendesJahr: number;
  schulWochen: Set<string>;
  pruefungsWochen: Set<string>;
  /** Wochen in einer Abteilung (Montag → Name) */
  abteilungsWochen: Map<string, string>;
  durchlauf: Abschnitt[];
}

export function berechneZeitraum(d: PlanAntwort | null): Zeitraum {
  const wochen = zaehleWochen(d);
  const aktuelle = (d && wochen.find((w) => w.montag <= d.heute && w.sonntag >= d.heute)) ?? null;
  const naechste = aktuelle
    ? (wochen.find((w) => w.montag === plusTage(aktuelle.montag, 7)) ?? null)
    : null;
  const schulWochen = findeSchulWochen(d);
  const abteilungsWochen = findeAbteilungsWochen(d);
  return {
    wochen,
    jahre: nachJahren(wochen),
    aktuelle,
    naechste,
    dieseWoche: aktuelle?.montag ?? '',
    gesamt: wochen.filter((w) => w.nummer > 0).length,
    laufendesJahr: findeLaufendesJahr(d, wochen, aktuelle),
    schulWochen,
    pruefungsWochen: new Set((d?.pruefungen ?? []).map((p) => montagVon(p.datum))),
    abteilungsWochen,
    durchlauf: berechneDurchlauf(d, wochen, schulWochen, abteilungsWochen),
  };
}

function zaehleWochen(d: PlanAntwort | null): Woche[] {
  let nr = 0;
  return (d?.wochen ?? []).map((w) => ({
    ...w,
    sonntag: plusTage(w.montag, 6),
    nummer: w.ausbildungsjahr === null ? 0 : ++nr,
  }));
}

function nachJahren(wochen: Woche[]): Map<number, Woche[]> {
  const jahre = new Map<number, Woche[]>();
  for (const w of wochen) {
    const jahr = w.ausbildungsjahr ?? 0;
    jahre.set(jahr, [...(jahre.get(jahr) ?? []), w]);
  }
  return jahre;
}

/** Das laufende Jahr; vor Beginn das erste, nach dem Ende das letzte. */
function findeLaufendesJahr(
  d: PlanAntwort | null,
  wochen: Woche[],
  aktuelle: Woche | null,
): number {
  if (!d || !wochen.length) return 0;
  const nochNichtBegonnen = wochen[0].montag > d.heute;
  const woche = aktuelle ?? (nochNichtBegonnen ? wochen[0] : wochen[wochen.length - 1]);
  return woche.ausbildungsjahr ?? 0;
}

function findeSchulWochen(d: PlanAntwort | null): Set<string> {
  const s = new Set<string>();
  for (const e of d?.eintraege ?? [])
    if (e.art === 'schule') for (let m = e.von; m <= e.bis; m = plusTage(m, 7)) s.add(m);
  return s;
}

/** Ferienwoche = mindestens drei Werktage Ferien (einzelne freie Tage färben das Band nicht). */
export function findeFerienWochen(d: PlanAntwort, wochen: Woche[]): Set<string> {
  const s = new Set<string>();
  for (const w of wochen) {
    let tage = 0;
    for (let i = 0; i < 5; i++) {
      const tag = plusTage(w.montag, i);
      if (d.ferien.some((f) => f.von <= tag && f.bis >= tag)) tage++;
    }
    if (tage >= 3) s.add(w.montag);
  }
  return s;
}

function findeAbteilungsWochen(d: PlanAntwort | null): Map<string, string> {
  const m = new Map<string, string>();
  for (const e of d?.eintraege ?? [])
    if (e.art === 'einsatz' && e.abteilungId !== null)
      for (let w = e.von; w <= e.bis; w = plusTage(w, 7)) m.set(w, e.abteilung || e.titel);
  return m;
}

/** Die Abteilungen der Reihe nach, ab heute mit den Lücken dazwischen. */
function berechneDurchlauf(
  d: PlanAntwort | null,
  wochen: Woche[],
  schulWochen: Set<string>,
  abteilungsWochen: Map<string, string>,
): Abschnitt[] {
  const aus: Abschnitt[] = [];
  if (!d || abteilungsWochen.size === 0) return aus;
  // verplant ist eine Woche auch durch Berufsschule oder einen Einsatz ohne Abteilung – das ist keine Lücke
  const verplant = new Set<string>(schulWochen);
  for (const e of d.eintraege)
    if (e.art === 'einsatz') for (let w = e.von; w <= e.bis; w = plusTage(w, 7)) verplant.add(w);
  const heuteMontag = montagVon(d.heute);
  let jahr: number | null = null;
  for (const w of wochen) {
    if (w.ausbildungsjahr === null) continue;
    const name = abteilungsWochen.get(w.montag) ?? null;
    // Lücken nur ab der laufenden Woche – was vorbei ist, muss niemand mehr planen
    const istLuecke = name === null && !verplant.has(w.montag) && w.montag >= heuteMontag;
    if (name === null && !istLuecke) {
      jahr = null;
      continue;
    }
    // ein Abschnitt endet am Wechsel der Abteilung und an der Grenze des Ausbildungsjahres
    const letzter = aus[aus.length - 1];
    if (
      letzter &&
      jahr === w.ausbildungsjahr &&
      letzter.name === name &&
      plusTage(letzter.bis, 7) === w.montag
    ) {
      letzter.bis = w.montag;
      letzter.kwBis = w.kw;
    } else aus.push({ name, von: w.montag, bis: w.montag, kwVon: w.kw, kwBis: w.kw });
    jahr = w.ausbildungsjahr;
  }
  return aus;
}

export interface BerichtStand {
  /** Berichte aller Wochen vor der laufenden */
  faellig: WocheKurz[];
  /** davon noch nicht geschrieben */
  fehlend: WocheKurz[];
  /** vom Ausbilder zurückgegeben */
  zurueck: WocheKurz[];
}

/** Wie es um die Berichte steht; null, solange sie nicht geladen sind oder der Ausbildungsbeginn fehlt. */
export function berechneBerichtStand(
  berichte: BerichtListe | null,
  dieseWoche: string,
): BerichtStand | null {
  if (!berichte || berichte.beginnFehlt) return null;
  const faellig = berichte.wochen.filter((w) => dieseWoche && w.montag < dieseWoche);
  return {
    faellig,
    fehlend: faellig.filter((w) => w.status === 'fehlt'),
    zurueck: berichte.wochen.filter((w) => w.status === 'zurueck'),
  };
}
