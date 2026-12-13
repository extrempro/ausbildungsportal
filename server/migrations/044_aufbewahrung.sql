-- Aufbewahrung nach der Ausbildung: 30 Tage nach dem Ende laut Profil erinnert das Portal den zuständigen Ausbilder
-- (persönlich in der Glocke), das Konto zu löschen – vorher bei Bedarf das Berichtsheft als PDF sichern.
-- Gelöscht wird nur von Hand. Gemerkt wird, für welches Ende schon erinnert wurde: Ändert sich das Ende im Profil,
-- erinnert das Portal zum neuen Termin erneut.
ALTER TABLE azubi_profil ADD COLUMN aufbewahrung_gemeldet_fuer TEXT;
