import { merkeAufbewahrung } from './aktivitaet';
import type { DB } from './db';
import { heute } from './datum';
import { plusTage } from './kalender';
import { dauerVon, leseProfil } from './stammdaten';

/**
 * Aufbewahrung nach der Ausbildung (docs/datenschutz.md): Das Portal löscht nichts von selbst. 30 Tage nach dem Ende
 * laut Profil erinnert es den zuständigen Ausbilder – ohne Ausbilder alle Ausbilder –, das Konto zu löschen und vorher
 * bei Bedarf das Berichtsheft als PDF zu sichern. Die Erinnerung ist persönlich (Glocke, Teams und E-Mail ohne Namen).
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
    .all() as unknown as { id: number; anzeigename: string; ausbilder_id: number | null; aufbewahrung_gemeldet_fuer: string | null }[];
  const liste: AbgelaufeneAusbildung[] = [];
  for (const a of azubis) {
    const dauer = dauerVon(db, leseProfil(db, a.id));
    if (!dauer) continue;
    const loeschenAb = plusTage(dauer.ende, AUFBEWAHRUNG_TAGE);
    if (loeschenAb > tag) continue;
    liste.push({ azubiId: a.id, name: a.anzeigename, ende: dauer.ende, loeschenAb, ausbilderId: a.ausbilder_id, gemeldetFuer: a.aufbewahrung_gemeldet_fuer });
  }
  return liste;
}

/** Für die stündliche Pflege: fällige Erinnerungen in die Glocke stellen. Gibt die Zahl der erinnerten Azubis zurück. */
export function meldeAbgelaufeneAusbildungen(db: DB, jetzt: Date): number {
  const tag = heute(jetzt);
  let n = 0;
  for (const a of abgelaufeneAusbildungen(db, tag)) {
    if (a.gemeldetFuer === a.ende) continue;
    const zustaendig = a.ausbilderId !== null ? (db.prepare("SELECT id FROM benutzer WHERE id = ? AND rolle = 'ausbilder' AND status = 'aktiv'").all(a.ausbilderId) as { id: number }[]) : [];
    // ohne (aktiven) zuständigen Ausbilder sehen alle Ausbilder den Azubi – dann bekommen alle die Erinnerung
    const an = zustaendig.length ? zustaendig : (db.prepare("SELECT id FROM benutzer WHERE rolle = 'ausbilder' AND status = 'aktiv'").all() as { id: number }[]);
    const [j, m, t] = a.ende.split('-');
    for (const { id } of an) merkeAufbewahrung(db, jetzt, id, `${a.name}: Ausbildung beendet am ${t}.${m}.${j}`);
    db.prepare('UPDATE azubi_profil SET aufbewahrung_gemeldet_fuer = ? WHERE benutzer_id = ?').run(a.ende, a.azubiId);
    n++;
  }
  return n;
}
