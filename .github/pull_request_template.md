## Was sich ändert

<!-- In zwei, drei Sätzen: Was kann man jetzt, was vorher nicht ging? Wer sieht es (Azubi, Beauftragte, Ausbilder, Super-Admin)? -->

## Checkliste

Bitte abhaken. Trifft ein Punkt nicht zu, kurz dahinter schreiben, warum (z. B. „keine Änderung an der Oberfläche“). Die Regeln stehen in `CONTRIBUTING.md`.

- [ ] Größere Funktion: vorher als Issue abgestimmt (Nummer: #…)
- [ ] Versionsnummer an drei Stellen gleich erhöht (`package.json`, `README.md`, `docs/entra-einrichtung.md`) und `CHANGELOG.md` ergänzt
- [ ] `npm run typecheck`, `npm test` und `npm run build` laufen; die E2E-Tests (`npm run e2e`) sind grün und – wo sich ein Ablauf geändert hat oder dazukam – angepasst
- [ ] Bedienregeln (`docs/bedienregeln.md`) durchgegangen
- [ ] `docs/spec.md` angepasst (Funktion, Tabelle, Seite) – oder „nicht betroffen“
- [ ] Handbuch ergänzt – für jede Rolle, die die Änderung sieht – und im Portal verlinkt; Aufbau nach `docs/handbuch-regeln.md`
- [ ] Führung (`src/fuehrung.tsx`) bedacht: Station ergänzt oder angepasst und durchgeklickt – oder kurz begründet, warum keine nötig ist
- [ ] Benachrichtigungen bedacht: neues Ereignis steht in der Glocke (Teams und E-Mail gehen dann mit) – oder kurz begründet, warum keins nötig ist
- [ ] Im Browser durchgespielt: PC und Handybreite (390 px), hell und dunkel
- [ ] Neue Routen stehen in der Rechte-Tabelle (`server/test/api.test.ts`), der verbotene Zugriff ist getestet
- [ ] Keine neuen Abhängigkeiten
- [ ] Keine Geheimnisse, privaten Daten oder fremden Inhalte ohne Lizenz
- [ ] Sicherheitskritische Pfade (`.github/sicherheitskritisch.txt`) berührt? Dann Nachprüfung mit unabhängigem Prüfer, Abschnitt in `docs/sicherheit.md`, berührte Pfade hier nennen – oder „nicht berührt“
- [ ] Keine unbehobenen Sicherheitsfunde in diesem Text, in Commits oder in der Doku
- [ ] Vertraulichkeit: nur Platzhalter, keine Hausbegriffe, Orte oder Namen aus dem Betrieb

## Abweichungen von den Bedienregeln

<!-- „Keine“ – oder welche Regel nicht passt und warum. -->

## Neue Daten über Personen oder neue Rechte

<!-- „Keine“ – oder: Was wird gespeichert, wer sieht es, wann wird es gelöscht? (für die Leistungsbeschreibung an den Betriebsrat) -->

## Nicht geprüft

<!-- Ehrlich aufzählen, z. B. echte Geräte, echter Entra-Mandant, echter Mailserver. -->
