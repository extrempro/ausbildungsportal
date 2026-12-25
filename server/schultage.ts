import { Fehler } from './api-basis';
import { gueltigesDatum, montagVon, plusTage, tageZwischen } from './kalender';

/**
 * Schultage eines Schulblocks. Der Plan rechnet in Wochen (von/bis sind Montage); ein Schulblock kennt dazu
 * seinen ersten und letzten Schultag. Leer heißt: Montag der ersten bzw. Freitag der letzten Woche.
 */
export interface Schultage {
  /** Montag der ersten Woche */
  von: string;
  /** Montag der letzten Woche */
  bis: string;
  ersterTag: string | null;
  letzterTag: string | null;
}

/** Der erste und der letzte Schultag, so wie sie gelten (auch bei Blöcken über ganze Wochen). */
export function schultageVon(z: {
  von: string;
  bis: string;
  erster_tag?: string | null;
  letzter_tag?: string | null;
}): { erster: string; letzter: string } {
  // nur was in die Wochen des Blocks passt – ein unstimmiger Wert in der Datenbank fällt auf Montag bzw. Freitag zurück
  const passt = (tag: string | null | undefined, montag: string): tag is string =>
    gueltigesDatum(tag) && tag >= montag && tag <= plusTage(montag, 4);
  const erster = passt(z.erster_tag, z.von) ? z.erster_tag : z.von;
  const letzter = passt(z.letzter_tag, z.bis) ? z.letzter_tag : plusTage(z.bis, 4);
  return letzter < erster ? { erster: z.von, letzter: plusTage(z.bis, 4) } : { erster, letzter };
}

const leer = (x: unknown) => x === undefined || x === null || x === '';

/** Die Eingabe nennt keine Schultage (so schicken es ältere Oberflächen). */
export const ohneSchultage = (roh: { ersterTag?: unknown; letzterTag?: unknown }) =>
  leer(roh.ersterTag) && leer(roh.letzterTag);

/**
 * Liest die Schultage aus einer Eingabe – oder null, wenn sie keine nennt (dann gilt der Block wie bisher für ganze
 * Wochen aus „von“ und „bis“; so schicken es ältere Oberflächen und die Sammelplanung mit Bausteinen).
 * `ersterTag` ist Pflicht, sobald eines der beiden Felder da ist; `letzterTag` leer heißt: Freitag derselben Woche.
 * Samstag und Sonntag sind keine Schultage. Stehen daneben auch „von“ oder „bis“, müssen sie in denselben Wochen liegen.
 */
export function schultageAus(roh: {
  ersterTag?: unknown;
  letzterTag?: unknown;
  von?: unknown;
  bis?: unknown;
}): Schultage | null {
  if (ohneSchultage(roh)) return null;
  if (!gueltigesDatum(roh.ersterTag))
    throw new Fehler(400, 'Erster Schultag fehlt oder ist kein gültiges Datum');
  if (!leer(roh.letzterTag) && !gueltigesDatum(roh.letzterTag))
    throw new Fehler(400, 'Letzter Schultag ist kein gültiges Datum');
  const erster = roh.ersterTag;
  const von = montagVon(erster);
  if (tageZwischen(von, erster) > 4)
    throw new Fehler(
      400,
      'Der erste Schultag liegt am Wochenende – bitte einen Tag von Montag bis Freitag wählen',
    );
  const letzter = leer(roh.letzterTag) ? plusTage(von, 4) : (roh.letzterTag as string);
  const bis = montagVon(letzter);
  if (tageZwischen(bis, letzter) > 4)
    throw new Fehler(
      400,
      'Der letzte Schultag liegt am Wochenende – bitte einen Tag von Montag bis Freitag wählen',
    );
  if (letzter < erster) throw new Fehler(400, 'Das Ende liegt vor dem Beginn');
  for (const [feld, montag] of [
    [roh.von, von],
    [roh.bis, bis],
  ] as const) {
    if (!leer(feld) && (!gueltigesDatum(feld) || montagVon(feld) !== montag))
      throw new Fehler(400, 'Die Angaben zum Zeitraum passen nicht zu den Schultagen');
  }
  return {
    von,
    bis,
    ersterTag: erster === von ? null : erster,
    letzterTag: letzter === plusTage(bis, 4) ? null : letzter,
  };
}
