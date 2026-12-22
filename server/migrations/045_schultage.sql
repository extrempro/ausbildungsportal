-- Schulblöcke taggenau: Ein Block beginnt oder endet oft mitten in der Woche. Das Raster des Plans bleiben die Wochen
-- (von/bis sind weiter die Montage der ersten und letzten Woche); dazu kommen der erste und der letzte Schultag.
-- Leer heißt: der Montag der ersten bzw. der Freitag der letzten Woche – so gelten alle vorhandenen Blöcke weiter
-- für ganze Wochen. Nur bei Einträgen der Art „Schule“ gefüllt.
ALTER TABLE schulblock ADD COLUMN erster_tag TEXT;    -- JJJJ-MM-TT (Dienstag bis Freitag der ersten Woche) oder leer
ALTER TABLE schulblock ADD COLUMN letzter_tag TEXT;   -- JJJJ-MM-TT (Montag bis Donnerstag der letzten Woche) oder leer
ALTER TABLE plan_eintrag ADD COLUMN erster_tag TEXT;
ALTER TABLE plan_eintrag ADD COLUMN letzter_tag TEXT;
