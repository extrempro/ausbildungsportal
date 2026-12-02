-- Duelle im Game Vault: freiwillig, nur unter Azubis desselben Ausbildungsberufs, die beide mitmachen.
-- Gespeichert wird nur, solange ein Duell läuft: wer gegen wen spielt, welches Spiel und die Ergebnisse.
-- Haben beide das Ergebnis gesehen oder ist die Frist (3 Tage) um, wird die Zeile gelöscht.
-- Es gibt keine Route für Ausbilder, Beauftragte oder Super-Admin, keine Liste vergangener Duelle und keine Rangliste.
ALTER TABLE regal ADD COLUMN duelle_an INTEGER NOT NULL DEFAULT 0;     -- macht bei Duellen mit
ALTER TABLE regal ADD COLUMN duell_tropfen INTEGER NOT NULL DEFAULT 0; -- Tropfen fürs Mitmachen (nur die Summe)
ALTER TABLE regal ADD COLUMN pokale TEXT NOT NULL DEFAULT '{}';        -- JSON: gewonnene Pokale je Spiel, z. B. {"sprint":1}

CREATE TABLE duell (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  spiel          TEXT NOT NULL CHECK (spiel IN ('sprint', 'memory')),
  feld           TEXT NOT NULL,                 -- Themenfeld oder „alle“
  seed           INTEGER NOT NULL,              -- damit beide dieselbe Runde bekommen
  von            INTEGER NOT NULL REFERENCES benutzer(id) ON DELETE CASCADE,
  gegen          INTEGER NOT NULL REFERENCES benutzer(id) ON DELETE CASCADE,
  angenommen     INTEGER NOT NULL DEFAULT 0,
  erstellt       TEXT NOT NULL,                 -- für die Frist von 3 Tagen
  von_start      TEXT,                          -- Runde gestartet (zählt ab da)
  gegen_start    TEXT,
  von_ergebnis   TEXT,                          -- JSON: {"punkte":n} bzw. {"zuege":n,"ms":n}
  gegen_ergebnis TEXT,
  von_gesehen    INTEGER NOT NULL DEFAULT 0,
  gegen_gesehen  INTEGER NOT NULL DEFAULT 0,
  gewertet       INTEGER NOT NULL DEFAULT 0,    -- beide fertig, Pokale vergeben
  CHECK (von <> gegen)
);
CREATE INDEX duell_von ON duell (von);
CREATE INDEX duell_gegen ON duell (gegen);
