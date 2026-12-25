import { merkeAufbewahrung } from './aktivitaet';
import type { DB } from './db';
import { heute } from './datum';
import { gueltigesDatum, plusTage } from './kalender';
import { dauerVon, leseProfil } from './stammdaten';

/**
 * Aufbewahrung nach der Ausbildung (docs/datenschutz.md): Das Portal löscht nichts von selbst. 30 Tage nach dem Ende
 * laut Profil erinnert es den zuständigen Ausbilder – ohne Ausbilder alle Ausbilder –, das Konto zu löschen und vorher
 * bei Bedarf das Berichtsheft als PDF zu sichern. Die Erinnerung ist persönlich und nennt keinen Namen, nur das Ende –
 * welcher Azubi gemeint ist, zeigt die Liste der Konten (und damit nur, wer ihn sehen darf).
 * Ändert sich das Ende im Profil, erinnert das Portal zum neuen Termin erneut.
 */
export const AUFBEWAHRUNG_TAGE = 30;

export interface AbgelaufeneAusbildung {
  azubiId: number;
  name: string;
  /** Ende laut Profil (JJJJ-MM-TT) */
  ende: string;
  /** ab diesem Tag sollte das Konto gelöscht werden */
  loeschenAb: string;
  ausbilderId: number | null;
  gemeldetFuer: string | null;
}

/** Alle Azubis, deren Ausbildung vor mindestens 30 Tagen geendet hat. */
export function abgelaufeneAusbildungen(db: DB, tag: string): AbgelaufeneAusbildung[] {
  const azubis = db
    .prepare(
      `SELECT b.id, b.anzeigename, p.ausbilder_id, p.aufbewahrung_gemeldet_fuer FROM benutzer b JOIN azubi_profil p ON p.benutzer_id = b.id
        WHERE b.rolle = 'azubi'`,
    )
    .all() as unknown as {
    id: number;
    anzeigename: string;
    ausbilder_id: number | null;
    aufbewahrung_gemeldet_fuer: string | null;
  }[];
  const liste: AbgelaufeneAusbildung[] = [];
  for (const a of azubis) {
    const dauer = dauerVon(db, leseProfil(db, a.id));
    // nur echte Daten in sinnvollem Bereich – sonst stimmt der Vergleich als Text nicht (z. B. Jahr 10000)
    if (
      !dauer ||
      !gueltigesDatum(dauer.ende) ||
      dauer.ende < '1990-01-01' ||
      dauer.ende > '2100-12-31'
    )
      continue;
    const loeschenAb = plusTage(dauer.ende, AUFBEWAHRUNG_TAGE);
    if (loeschenAb > tag) continue;
    liste.push({
      azubiId: a.id,
      name: a.anzeigename,
      ende: dauer.ende,
      loeschenAb,
      ausbilderId: a.ausbilder_id,
      gemeldetFuer: a.aufbewahrung_gemeldet_fuer,
    });
  }
  return liste;
}

/** Für die stündliche Pflege: fällige Erinnerungen in die Glocke stellen. Gibt die Zahl der erinnerten Azubis zurück. */
export function meldeAbgelaufeneAusbildungen(db: DB, jetzt: Date): number {
  const tag = heute(jetzt);
  let n = 0;
  for (const a of abgelaufeneAusbildungen(db, tag)) {
    if (a.gemeldetFuer === a.ende) continue;
    const zustaendig =
      a.ausbilderId !== null
        ? (db
            .prepare(
              "SELECT id FROM benutzer WHERE id = ? AND rolle = 'ausbilder' AND status = 'aktiv'",
            )
            .all(a.ausbilderId) as { id: number }[])
        : [];
    // ohne (aktiven) zuständigen Ausbilder sehen alle Ausbilder den Azubi – dann bekommen alle die Erinnerung
    const an = zustaendig.length
      ? zustaendig
      : (db
          .prepare("SELECT id FROM benutzer WHERE rolle = 'ausbilder' AND status = 'aktiv'")
          .all() as { id: number }[]);
    // ohne Namen: Der Eintrag gehört dem Ausbilder und hängt nicht am Konto des Azubis – wer gemeint ist, zeigt die Liste der Konten
    const [j, m, t] = a.ende.split('-');
    for (const { id } of an)
      merkeAufbewahrung(db, jetzt, id, `Ausbildung beendet am ${t}.${m}.${j}`);
    db.prepare('UPDATE azubi_profil SET aufbewahrung_gemeldet_fuer = ? WHERE benutzer_id = ?').run(
      a.ende,
      a.azubiId,
    );
    n++;
  }
  return n;
}
