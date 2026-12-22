-- Schulblöcke taggenau: Ein Block beginnt oder endet oft mitten in der Woche. Das Raster des Plans bleiben die Wochen
-- (von/bis sind weiter die Montage der ersten und letzten Woche); dazu kommen der erste und der letzte Schultag.
-- Leer heißt: der Montag der ersten bzw. der Freitag der letzten Woche – so gelten alle vorhandenen Blöcke weiter
-- für ganze Wochen. Nur bei Einträgen der Art „Schule“ gefüllt.
-- JJJJ-MM-TT (Dienstag bis Freitag der ersten bzw. Montag bis Donnerstag der letzten Woche) oder leer. Die Form prüft
-- auch die Datenbank: Ein kaputter Wert (Wiederherstellung, Eingriff von Hand) soll gar nicht erst hineinkommen.
ALTER TABLE schulblock ADD COLUMN erster_tag TEXT CHECK (erster_tag IS NULL OR erster_tag GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]');
ALTER TABLE schulblock ADD COLUMN letzter_tag TEXT CHECK (letzter_tag IS NULL OR letzter_tag GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]');
ALTER TABLE plan_eintrag ADD COLUMN erster_tag TEXT CHECK (erster_tag IS NULL OR erster_tag GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]');
ALTER TABLE plan_eintrag ADD COLUMN letzter_tag TEXT CHECK (letzter_tag IS NULL OR letzter_tag GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]');
