# Änderungen

## Unveröffentlicht

- Die E2E-Tests laufen mit vier Testdateien gleichzeitig statt nacheinander (`npm run e2e`); die Prüfungen am Pull Request werden dadurch deutlich schneller. Kein Test fällt weg.
- `CLAUDE.md` nennt den neuen Ort der Seitenwahl und der Menüpunkte (`src/app/`).
- Welche Seite zu welcher Adresse und Rolle gehört, steht jetzt in `src/app/` statt in der großen Funktion `App()`: je Rolle eine eigene Liste, dazu die Weiterleitungen alter Adressen. Konto laden, Darstellung, Menüs, Führung und die Zahlen an den Menüpunkten liegen dort je in einer eigenen Datei. Die Menüpunkte aller Rollen stehen in `src/app/navigation.ts`, Kopfzeile und Leiste unten daneben. An Verhalten und Aussehen ändert sich nichts.
- Der Code des Ausbildungsplans ist in kleinere Teile zerlegt (`src/plan/`): Laden, Rechnen, Anzeige und die Bausteine der Seite liegen je in einer eigenen Datei. An Verhalten und Aussehen ändert sich nichts.
- Die CI prüft bei jedem Pull Request, ob der Code einheitlich gesetzt ist (`npm run format:pruefen`); `CLAUDE.md` und `CONTRIBUTING.md` nennen den Befehl `npm run format`.
- Einheitlicher Code: Prettier setzt Programmcode und Stylesheets (`npm run format`, prüfen mit `npm run format:pruefen`), Zeilen bis 100 Zeichen. Der ganze Code ist einmal neu formatiert; am Verhalten ändert sich nichts.
- Handbuch-Kapitel dürfen im Quelltext jetzt 200 statt 100 Zeilen haben, weil der Formatter dieselben Texte auf mehr Zeilen verteilt.
- E2E-Test zur abgelaufenen Anmeldung stabil: Der zweite Tab wird erst geschlossen, wenn die Anmeldung dort wirklich durch ist.
- `CLAUDE.md` nennt die Node-Version passend zu `package.json` (ab 26.15.1).
- Bildschirmfotos neu (Version 0.101.0); der Schulblock im Beispiel beginnt und endet mitten in der Woche.
- Weitere Dateien gelten als sicherheitskritisch: `.gitattributes`, `tsconfig.json` und weitere Konfigurationsdateien von Trivy und Opengrep.
- E2E-Test des Memory-Spiels stabil: Ist das letzte Paar gefunden, verschwindet im Duell das Feld – der Test wartet dann nicht mehr auf Karten, die es nicht mehr gibt (auch wenn schon beim ersten Aufdecken alle Paare nebeneinanderliegen).
- Neue Dokumente: [Datenschutz](docs/datenschutz.md) (Daten, Zweck, Speicherdauer, offene Punkte) und [technische Entscheidungen](docs/entscheidungen.md).
- Änderungen nur am Repository heben die Version nicht mehr; sie stehen hier.
- [Inbetriebnahme und Betrieb](docs/inbetriebnahme.md) an einer Stelle: Einrichten, Updates, Sicherung, Wiederherstellen, Überwachung, Störungen.
- Die CI prüft jetzt auch das Wiederherstellen aus einer Sicherung.
- Bildschirmfotos neu (Version 0.93.3), dazu die Anmeldeseite und „Mehrere Konten auf einmal“.
- Commits nach Conventional Commits, Branch-Namen nach Art der Änderung.
- Neue Ausnahme-Kommentare für Scanner im Code (z. B. `nosemgrep`, `gitleaks:allow`, `@ts-ignore`) brauchen wie sicherheitskritische Pfade eine Nachprüfung; die CI meldet sie.
- Weitere Pfade gelten als sicherheitskritisch (Änderungen brauchen eine Nachprüfung): die Ausnahmen der Scanner, `.dockerignore`, `.gitignore`, `scripts/`, `import/`, `docker-compose.build.yml` und die Rechte-Tests.

## [0.101.1] – 2026-12-26

### Behoben

- Nach dem Abmelden oder einer abgelaufenen Anmeldung bleibt im Browser-Tab nicht mehr der Titel der letzten Seite stehen, sondern nur „Ausbildungsportal“. Bei Ausbildern und Ausbildungsbeauftragten stand dort bisher zum Beispiel „Hallo“ mit ihrem Namen.
- Nach einer Weiterleitung nennt der Browser-Tab gleich die richtige Seite, zum Beispiel beim Super-Admin nach der Anmeldung oder bei Lesezeichen mit einer alten Adresse. Bisher stand dort bis zum nächsten Neuladen nur „Ausbildungsportal“.

## [0.101.0] – 2026-12-22

### Neu

- **Schulblöcke taggenau:** Ein Schulblock gilt jetzt vom ersten bis zum letzten Schultag und kann mitten in der Woche beginnen oder enden. Bisher wurde das Ende immer auf den Freitag gesetzt. Im Formular heißen die Felder „Erster Schultag“ und „Letzter Schultag“; Samstag und Sonntag nimmt es nicht an.
- Im Ausbildungsplan steht in einer angebrochenen Woche dabei, ab oder bis zu welchem Tag Schule ist. Für die übrigen Tage lässt sich in derselben Woche ein Einsatz eintragen.

### Geändert

- Jahreskalender, Zeitleiste und der abonnierte Kalender zeigen Schulblöcke mit ihren echten Tagen. Im abonnierten Kalender endet ein Block am letzten Schultag statt am Sonntag.
- Der Hinweis „In diesem Zeitraum ist Berufsschule“ beim Urlaubsantrag kommt nur noch für echte Schultage.
- Der Begleiter erinnert am letzten Arbeitstag vor dem ersten Schultag an die Berufsschule (bei Beginn am Montag wie bisher ab Freitag davor).
- Blöcke, die es schon gab, und Blöcke aus dem eingelesenen Plan der Schule gelten weiter für ganze Wochen (Montag bis Freitag), bis jemand die Tage ändert.

### Behoben

- Datumsangaben außerhalb der Jahre 1900 bis 2199 nimmt das Portal nicht mehr an (zum Beispiel ein vertipptes Jahr im Plan oder im Profil).

## [0.100.1] – 2026-12-19

### Behoben

- **Sicherheit:** Das Portal läuft jetzt mit Node.js 26.15.1. Diese Version schließt eine kritische Lücke in Node.js 26 (CVE-2026-143945). Am Portal selbst ändert sich nichts. Bitte das Update zeitnah einspielen: das neue Abbild holen und den Container damit neu anlegen (siehe [Inbetriebnahme](docs/inbetriebnahme.md), Abschnitt „Updates“) – ein bloßer Neustart behält die alte Node.js-Version. Wer das Portal ohne Container betreibt, braucht Node.js ab 26.15.1.

## [0.100.0] – 2026-12-17

### Geändert

- **Einrichtung beim Super-Admin:** Die Seite „Erscheinungsbild“ heißt jetzt „Einrichtung“ und hat fünf Reiter – Betrieb, Personalstelle, Logo, Für Azubis (Begleiter, Game Vault) und Teams-App.
- **Angaben zum Betrieb:** Name, Anschrift und Bundesland (für die Feiertage aller) trägt jetzt der Super-Admin ein, nicht mehr die Ausbilder. Die bisherigen Angaben bleiben erhalten.
- **Personalstelle:** Adresse, Anrede und Testmail stehen zusammen beim Super-Admin. Ausbilder sehen in den Stammdaten weiter, an welche Adresse die Urlaubsmails gehen. Die Adresse darf höchstens 120 Zeichen lang sein und nur gewöhnliche Zeichen enthalten.
- **Stammdaten:** Der erste Reiter heißt „Berichtsheft“. Dort legen Ausbilder weiter fest, in welcher Form Azubis ihre Berichte schreiben; darunter steht, nach welchem Bundesland die Feiertage gelten.

## [0.99.0] – 2026-12-16

### Geändert

- **Startseite für Ausbilder und Ausbildungsbeauftragte:** Statt „Azubis“ und „Monate im Blick“ zeigen zwei Kacheln jetzt, wie viele Berichte bei deinen Azubis fehlen und wie viele nach einer Rückgabe noch nicht überarbeitet sind.
- **Urlaubsanträge:** Wartet ein Antrag noch auf die Bestätigung der Ausbildungsbeauftragten, steht das jetzt klar da – samt dem Hinweis, dass du als Ausbilder trotzdem schon entscheiden kannst.
- **Planbausteine:** „Exportieren und importieren“ ist eingeklappt; die Bausteine und das Formular stehen dadurch weiter oben.
- **Protokoll:** Suchfeld, Auswahl nach Ereignis und „Weitere Einträge anzeigen“ – statt einer langen Liste.

## [0.98.0] – 2026-12-16

### Geändert

- **Berichtsheft:** Zuerst steht „Offen“ – alle Wochen, an denen noch etwas zu tun ist. Abgezeichnete Berichte stehen darunter je Ausbildungsjahr und lassen sich aufklappen; „Alle“ zeigt wie bisher jede Woche. Die Seite ist damit vor allem am Handy viel kürzer.
- **Ausbildungsplan:** Die Seite zeigt von sich aus das laufende Ausbildungsjahr ab dieser Woche. Andere Jahre und vergangene Wochen klappst du auf. Wer aus der Übersicht oder der Zeitleiste zu einer Woche springt, landet wie bisher dort; beim Drucken steht der ganze Plan da.
- **Ausbildungsplan für Azubis:** Fehlt ein Bericht oder kam einer zurück, steht das ganz oben und führt in genau diesen Bericht. In der Karte „Diese Woche“ ist „Bericht schreiben“ jetzt der Hauptknopf.
- **Stammdaten:** Statt einer langen Seite gibt es sechs Reiter – Betrieb, Abteilungen, Ausbildungsberufe, Berufsschulen, Firmentermine, Lerninhalte. Jeder Reiter hat eine eigene Adresse; die Zahl dahinter zeigt, wie viel schon angelegt ist.
- **Kürzere Einleitungen** auf Ausbildungsplan, Berichtsheft und Stammdaten; das Weitere steht im Handbuch.

## [0.97.0] – 2026-12-15

### Geändert

- **Ausbildungsbeauftragte und Vertretungen nach dem Ende der Zuweisung:** Du siehst einen Azubi, solange die Zuweisung läuft. Danach steht er unter „Azubis“ bei „Frühere Azubis“: Du liest noch die Berichte der Wochen aus deiner Zeit und zeichnest sie ab – auch wenn der letzte Bericht erst später eingereicht wird. Profil, Ausbildungsplan, Urlaub und spätere Berichte siehst du nicht mehr.
- **Verknüpfung mit Microsoft:** „Verknüpfung lösen“ gibt es bei allen Konten nur noch beim Super-Admin. Ausbilder korrigieren den Anmeldenamen eines eigenen Azubis weiterhin selbst, solange sich der Azubi noch nie angemeldet hat.
- **Mail-Adresse der Personalstelle:** Die Adresse trägt jetzt der Super-Admin unter „Erscheinungsbild“ ein. Ausbilder sehen sie in den Stammdaten, tragen dort die Anrede ein und senden die Testmail. Jede Änderung steht mit alter und neuer Adresse im Protokoll.
- **Anmeldung:** Wer sich im selben Browser neu anmeldet, beendet damit die vorige Sitzung.
- **Schutz vor zu vielen Aufrufen:** Testmail, Test-Benachrichtigung, die Suche in Microsoft, „Mail an die Personalstelle senden“ und ein neuer Kalender-Link lassen sich je Konto nur noch begrenzt oft in einer Viertelstunde auslösen. Danach steht dort, dass es zu oft war.

### Behoben

- **Sicherheit:** Ergebnisse der vollständigen Sicherheitsprüfung nach OWASP ASVS 5.0 – Einzelheiten in [docs/sicherheit.md](docs/sicherheit.md). Unter anderem: Fotos und Dateien an Berichten merkt sich der Browser nicht mehr, große Uploads ohne Anmeldung werden sofort abgewiesen, und wer beim Ändern des Passworts mehrfach das bisherige Passwort falsch angibt, wird abgemeldet.

## [0.96.0] – 2026-12-14

### Neu

- **Alarm an die IT:** Bei Sicherheitsereignissen – Anmeldung des Super-Admins, Notfallzugang, erweiterte Rechte, viele fehlgeschlagene Anmeldungen, viele abgelehnte Zugriffe eines Kontos, fehlgeschlagene Sicherung oder Pflege, dauerhaft gestörter Zugriff auf Microsoft – schickt das Portal eine Nachricht an einen Teams-Kanal und/oder an Mail-Adressen der IT (`ALARM_WEBHOOK_URL`, `ALARM_MAIL`). Nur Art, Zeit und Anzahl, keine Namen.
- **Messwerte für Zabbix:** `GET /metrics` mit Token (`METRIKEN_TOKEN`) im Textformat von Prometheus. Einrichtung in Zabbix in der Anleitung zur Inbetriebnahme.
- **Protokoll:** Eine Sperre des Super-Admins nach Fehlversuchen steht jetzt eigens im Protokoll, ebenso, welches Konto den Alarm „viele abgelehnte Zugriffe“ ausgelöst hat.

## [0.95.2] – 2026-12-14

### Behoben

- **Sicherheit:** kleinere Härtungen beim Lesen von Cookies und von Bildern der Lerninhalte. Ein unlesbares Bild in einem Lernmodul wird jetzt einzeln gemeldet, statt das ganze Lernmodul als unlesbar anzuzeigen.

## [0.95.1] – 2026-12-14

### Behoben

- **Barrierefreiheit:** Vorleseprogramme lesen beim Menü an deinem Namen, bei den Knöpfen zum Blättern zwischen Wochen und bei den Zoomstufen der Zeitleiste jetzt zuerst den Text, den man sieht – Sprachsteuerung findet die Knöpfe damit. Die Wochentage im Jahreskalender haben mehr Kontrast.

### Geändert

- **Prüfungen:** Die CI prüft die Barrierefreiheit zusätzlich mit axe-core, greift den laufenden Container mit ZAP an (DAST) und spielt die Abläufe im Browser auch gegen das fertige Abbild durch.

## [0.95.0] – 2026-12-14

### Geändert

- **Bedienung:** Alle Knöpfe, Links und Felder sind mindestens 44 × 44 px groß – am Handy trifft man sie sicherer. Die Monate neben dem Ausbildungsplan waren bisher deutlich kleiner.
- **Navigation:** Auf Seiten weiter innen steht über der Überschrift der Pfad (zum Beispiel „Azubis › Anna Azubi › Berichtsheft“) statt eines Links „← Zurück“. Jeder Teil führt auf die Seite dort.

## [0.94.0] – 2026-12-13

### Neu

- **Aufbewahrung nach der Ausbildung:** 30 Tage nach dem Ende laut Profil erinnert dich die Glocke, das Konto des Azubis zu löschen (auch per Teams und E-Mail, ohne Namen). In der Liste der Konten steht „Ausbildung beendet am …“ mit dem Weg zum Berichtsheft, damit du es vorher als PDF sichern kannst. Das Portal löscht nichts von selbst.

## [0.93.4] – 2026-12-13

### Geändert

- **Konten:** Die Verknüpfung mit Microsoft und den Anmeldenamen von Ausbildungsbeauftragten und Ausbildern ändert nur noch der Super-Admin. Ausbilder legen Beauftragte weiter an, sperren und löschen sie und lösen die Verknüpfung bei ihren Azubis.
- **Konten:** Ein Konto, das schon eine andere Rolle hat, macht nur noch der Super-Admin zum Azubi. Wird ein Konto zum Azubi, fällt es aus den Abteilungen heraus, in denen es als Beauftragte oder Stellvertretung stand.

## [0.93.3] – 2026-12-13

### Geändert

- **Betrieb:** Der Container der App läuft mit schreibgeschütztem Dateisystem und mit Grenzen für Speicher (Standard 2 GB, `PORTAL_SPEICHER`) und CPU (Standard 2, `PORTAL_CPUS`). Die Abbilder auf ghcr.io werden vor dem Veröffentlichen auf bekannte Lücken geprüft und tragen einen Herkunftsnachweis und eine Stückliste (SBOM). An der Bedienung ändert sich nichts.
- **Betrieb:** Das Abbild enthält kein npm mehr. Sicherung und Notfall im Container heißen jetzt `docker compose exec app backup` und `docker compose exec app admin-reset` (vorher mit `npm run …`). Ohne Docker bleibt es bei `npm run backup` und `npm run admin-reset`.

## [0.93.2] – 2026-12-13

### Geändert

- Nur im Repository, in der App unverändert: neue Sicherheitsprüfungen bei jedem Pull Request und wöchentlich (statische Analyse, Suche nach Geheimnissen im ganzen Verlauf, bekannte Lücken in Paketen und Konfiguration) und eine Pflichtprüfung für Änderungen an sicherheitskritischen Stellen.

## [0.93.1] – 2026-12-13

### Geändert

- Nur im Repository, in der App unverändert: strengere Regeln für die Lieferkette (Pakete und GitHub Actions erst nach 7 Tagen, Actions fest per Commit), Regeln für die Arbeit mit KI-Assistenten, Schutzbedarf „hoch“ mit einer Übersicht aller Berechtigungen bei Microsoft ([docs/berechtigungen.md](docs/berechtigungen.md)).

## [0.93.0] – 2026-12-11

### Geändert

- **Name aus Microsoft:** Der Anzeigename eines Microsoft-Kontos wird bei jeder Anmeldung aus Microsoft Entra übernommen – im Browser und in Teams. Ändert sich ein Name dort (zum Beispiel nach einer Heirat), stimmt er nach der nächsten Anmeldung auch im Portal. Die Änderung steht im Protokoll. Unterschriften unter alten Berichten behalten den Namen von damals.
- **Mehrere Konten mit Suche:** Wählst du ein Konto aus der Suche in Microsoft, übernimmt das Portal den Namen aus Microsoft statt des eingetippten. Die Vorschau zeigt beide, wenn sie sich unterscheiden.

## [0.92.0] – 2026-12-11

### Neu

- **Mehrere Konten auf einmal anlegen:** Unter „Konten“ → „Neues Konto“ gibt es den Umschalter „Mehrere Personen“. Du fügst bis zu 50 Personen ein, eine je Zeile mit Name und Microsoft-Anmeldename – auch direkt aus Excel. Eine Vorschau prüft jede Zeile („neu“, „gibt es schon“, „doppelt“, „nicht möglich“). Rolle und – bei Ausbildungsbeauftragten – Abteilung wählst du für alle und änderst sie bei Bedarf je Zeile. Fehlerhafte Zeilen werden übersprungen und bleiben zum Korrigieren stehen; der Rest wird angelegt.
- **Abteilung gleich mit:** Ausbilder tragen neue Ausbildungsbeauftragte beim Anlegen gleich als Beauftragte oder Stellvertretung in eine Abteilung ein. Gesperrte Abteilungen (mit Azubis, für die du nicht zuständig bist) lassen sich nicht wählen.
- **Suche in Microsoft (freiwillig):** Hat der Betreiber sie eingeschaltet, genügt beim Anlegen mehrerer Konten der Name. Das Portal sucht die Person in Microsoft Entra; gibt es den Namen mehrmals, wählst du aus. Ohne Suche erklärt ein Hinweis, dass Name und Anmeldename nötig sind.
- Neues Handbuch-Kapitel „Mehrere Konten auf einmal anlegen“ für Ausbilder und Super-Admin.

## [0.91.3] – 2026-12-05

Ergebnis der Sicherheitsprüfung vom 05.12.2026 (Einzelheiten in `docs/sicherheit.md`).

### Geändert

- **Abteilungen:** Die Personen einer Abteilung kann nur noch ändern, wer für alle Azubis zuständig ist, die dort Einsätze haben – oder ein Ausbilder mit Gesamtsicht. Wer bei einer Abteilung hinterlegt ist, bekommt Zugriff auf diese Azubis; bisher konnte sich jeder Ausbilder dort selbst eintragen. Sonst sind die Kästchen gesperrt, und ein Hinweis erklärt es. Umbenennen und neue Abteilungen bleiben für alle Ausbilder.
- **Grafiken in Lerninhalten:** Das Portal übernimmt von einer SVG-Datei nur noch die Zeichnung selbst. Links, Bewegung, Stilangaben und alles vor oder nach der Grafik fallen beim Laden weg.
- **Berichtsheft als PDF:** Je Konto entsteht nur ein PDF zur selben Zeit. Wer ein zweites anfordert, während das erste noch entsteht, bekommt einen Hinweis.

### Behoben

- Ein großes Berichtsheft als PDF hält das Portal nicht mehr für alle an.
- Game Vault: Ungültige Namen für Sorte, Booster oder Zubehör führen nicht mehr zu „Interner Fehler“.
- Die Anmeldeseite bleibt bei einem unbekannten Fehlercode in der Adresse nicht mehr leer.
- Dateinamen von Anhängen: Unsichtbare Zeichen, die die Schreibrichtung drehen, fallen weg.

## [0.91.2] – 2026-12-05

### Behoben

- **Kopfzeile am PC:** Zwischen den Menüpunkten ist jetzt eine kleine Lücke. Der hervorgehobene und der gerade überfahrene Punkt stoßen nicht mehr aneinander. Der Trennstrich hinter dem Zeichen des Portals ist jetzt in der Farbe der Kopfzeile statt hellgrau.

## [0.91.1] – 2026-12-05

### Behoben

- **Kopfzeile am PC:** Der hervorgehobene Menüpunkt hat mehr Luft um Symbol und Wort. Der gelbe Strich steht jetzt frei unter dem Wort statt daran zu kleben und ist bei jedem Punkt gleich lang.
- **Kopfzeile bei Ausbildungsbeauftragten:** Das lange Wort „Ausbildungsbeauftragte“ unter dem Namen bricht jetzt in zwei Zeilen um. Vorher konnte die Navigation bei breiten Fenstern unter die Knöpfe rechts rutschen und „Rückmeldung geben“ verdecken.

## [0.91.0] – 2026-12-05

### Geändert

- **Neue Farben – wie auf der Anmeldeseite:** Die Kopfzeile ist jetzt dunkles Indigo, in heller und dunkler Darstellung. Der Bereich, in dem du gerade bist, ist hervorgehoben und hat einen gelben Strich darunter – wie die Quaste am Hut im Zeichen des Portals.
- **Indigo statt Blau:** Knöpfe, Links, Fortschrittsbalken und die Auswahl sind jetzt Indigo. Die dunkle Darstellung ist leicht violett statt grau-blau. Die Farben für einen Stand (gelb, rot, grün), die Berufsschule und die Ferien bleiben, wie sie waren.
- **Startseite für Ausbilder und Beauftragte:** Die vier Kacheln haben kleine Symbole in den Farben der Zettel von der Pinnwand.
- **Logo des Betriebs:** In der Kopfzeile steht jetzt das Logo für die dunkle Darstellung. Gibt es nur das helle, steht es dort auf einem kleinen weißen Schild.
- Die Statusleiste am Handy hat dasselbe Indigo wie die Kopfzeile.

## [0.90.0] – 2026-12-05

### Neu

- **Dateien hineinziehen:** Überall, wo das Portal eine Datei annimmt, steht jetzt dasselbe Feld mit gestricheltem Rahmen. Am PC ziehst du die Datei einfach hinein, sonst wählst du sie über den Knopf. Darunter steht, welche Dateien erlaubt sind und wie groß sie sein dürfen.
- **Fortschritt beim Hochladen:** Beim Hochladen siehst du, wie viel schon oben ist – in Prozent. Abbrechen geht mit dem Kreuz.
- **Mehrere Anhänge auf einmal:** Am Bericht ziehst du mehrere Fotos und Dateien auf die Karte „Anhänge“. Jede bekommt eine eigene Zeile: wartet, wird verkleinert, wird hochgeladen oder warum sie nicht angehängt wurde. Eine Datei mit Fehler hält die anderen nicht auf.

### Geändert

- **Fehler sofort an der Stelle:** Ist eine Datei zu groß oder im falschen Format, sagt das Feld es sofort – noch bevor etwas hochgeladen wird.
- **Gesperrt mit Grund:** Geht das Hochladen gerade nicht (zum Beispiel weil der Dienst zum Lesen von PDFs fehlt oder noch keine Berufsschule gewählt ist), bleibt das Feld sichtbar und sagt, was fehlt.
- **Am Handy** steht nur der Knopf – ohne „hierher ziehen“. „Foto aufnehmen“ gibt es bei den Anhängen weiterhin am Handy und Tablet.
- **Planbausteine:** „Importieren“ heißt jetzt „Bausteine importieren“ und steht im neuen Feld unter der Erklärung.
- Lässt man eine Datei neben dem Feld fallen, öffnet der Browser sie nicht mehr und nichts Ungespeichertes geht verloren.

## [0.89.0] – 2026-12-05

### Geändert

- **Neue Anmeldeseite:** Links steht auf dunkler Fläche eine Pinnwand mit Wochenplan, Berichtsheft, Urlaubszettel, Glocke, Karteikarte und einer Checkliste zur Prüfung, darunter „Deine Ausbildung an einem Ort.“ Rechts steht die Anmeldung, darüber das Logo des Betriebs, wenn eines hinterlegt ist. Am Handy rückt das Bild als Band über die Anmeldung. Bei „Bewegung reduzieren“ steht das Bild still.
- **Hinweise beim Anmelden:** Nach dem Abmelden steht „Du bist abgemeldet“ da – mit dem Hinweis, sich an gemeinsam genutzten Geräten auch bei Microsoft abzumelden. Ist die Sitzung abgelaufen, während das Portal offen war, sagt die Anmeldeseite das ebenfalls.

## [0.88.0] – 2026-12-02

### Neu

- **Duelle im Game Vault:** Azubis fordern andere aus ihrem Ausbildungsberuf zu einem Zeit-Sprint oder Memory heraus. Beide bekommen dieselbe Runde und spielen, wann sie wollen – innerhalb von 3 Tagen. Freiwillig: Nur wer „Ich mache bei Duellen mit“ einschaltet, sieht andere und wird gesehen. Ablehnen geht ohne Grund.
- **Pokale fürs Regal:** Wer gewinnt, bekommt einen Sprint- oder Memory-Pokal ins Pflanzenregal, bei Gleichstand beide. Fürs Mitspielen gibt es für beide 3 Tropfen.
- **Nur die zwei sehen das Ergebnis:** Haben beide es angesehen, ist das Duell gelöscht. Keine Liste vergangener Duelle, keine Rangliste; Ausbilder, Beauftragte und Super-Admin sehen nichts. Die Glocke sagt Bescheid, wenn man herausgefordert wird und wenn das Ergebnis da ist – ohne Namen, nicht per Teams oder E-Mail.

### Behoben

- **Begriffe-Memory:** Liegen zwei Karten ohne Paar offen, beginnt ein Tipp auf eine davon jetzt den nächsten Zug – vorher passierte dabei nichts.

## [0.87.1] – 2026-12-02

### Geändert

- **Pflanzenregal:** Die Erde trocknet schneller – nach etwa drei Arbeitstagen lässt sich wieder gießen, nach einer Woche haben Pflanzen Durst. So gibt es öfter Anlass, Tropfen zu sammeln.

### Behoben

- **Begriffe-Memory:** Zwei Karten ohne Paar bleiben jetzt so lange offen, dass man beide lesen kann – bei langen Texten länger. Ein Tipp auf die nächste Karte dreht sie sofort zurück.

## [0.87.0] – 2026-11-27

### Neu

- **Lernspiele im Game Vault:** Begriffe-Memory (Begriff und Erklärung als Paar finden) und Zeit-Sprint (60 Sekunden, so viele Begriffe wie möglich) mit den Begriffen aus dem Lernpaket – je Themenfeld oder mit den Karteikarten, die heute dran sind. Nichts wird gespeichert, nichts zählt für Lernstand oder Abzeichen. Mit Pflanzenregal bringt die erste geschaffte Runde je Spiel und Themenfeld einmal 2 Tropfen.

### Geändert

- **Üben und Pflanzenregal verbunden:** Wer im Game Vault ein Regal hat, sieht nach einer Runde Karteikarten oder einem bestandenen Quiz, wie viele Tropfen es gebracht hat – mit Link zum Regal. Fehlen im Regal Tropfen, führt ein Link zu Karteikarten, Quiz und Berichtsheft.

## [0.86.0] – 2026-11-27

### Neu

- **Game Vault mit Pflanzenregal** (Reiter unter „Lernen“, freiwillig): Azubis pflegen ein Regal mit Pflanzen. Gießen kostet Tropfen – die gibt es für eingereichte Berichte (egal wann), Lernstand, bestandene Quiz und wiederholte Karteikarten. Funken aus Zusatzwissen und Abzeichen kaufen in der Gärtnerei Booster. Bei jedem Meilenstein der Ausbildung (Probezeit, jedes Jahr, Halbzeit, Abschluss) gibt es ein Samenpaket zur Auswahl. Für jedes Ausbildungsjahr wächst ein Berichtsheft-Gewächs mit jedem Bericht. Pflanzen trocknen nur an Arbeitstagen im Betrieb aus und können höchstens welken.
- **Nur für den Azubi:** Niemand sonst sieht Regal, Tropfen oder Pflanzen; keine Rangliste. Das Guthaben wird jedes Mal ausgerechnet, nichts wird mit Zeitpunkt mitgeschrieben.
- **Schalter für den Super-Admin** unter „Erscheinungsbild“ – anfangs ausgeschaltet.
- **Begleiter:** Mit dem Pflanzenkalender erinnert er einmal in der Woche an durstige Pflanzen (abschaltbar).

## [0.85.1] – 2026-11-25

### Behoben

- **Alte Berichte einlesen – Exporte aus anderen digitalen Berichtsheften:** Das Portal erkennt jetzt Tage als Kasten („Mo | 05.01.2026 | Betrieb | anwesend“ oder „MO 05.01.2026“), auch Samstag und Sonntag, und übernimmt die Stunden des Tages („08:00“). Jeder Tag wird ein Eintrag – oder, wenn im Text Stunden je Abschnitt stehen („[2:30]“), jeder Abschnitt. Tag, Ort und Stunden stehen nicht mehr doppelt im Text. Deckblatt, Übersicht, Inhaltsverzeichnis und Kopfzeilen landen nicht mehr im Bericht. Urlaub, Feiertag und freie Tage bleiben leer; bei sonstiger Abwesenheit steht ein Hinweis dabei.

## [0.85.0] – 2026-11-25

### Neu

- **Bericht speichert von selbst:** Zwei Sekunden nach dem Tippen, vor dem Wechsel in eine andere Woche, vor dem Einreichen und beim Verlassen der Seite. Am Bericht steht, ob alles gespeichert ist. Fehlt die Verbindung, versucht es das Portal weiter; mit „Erneut speichern“ sofort. Der Knopf „Als Entwurf speichern“ fällt weg.
- **Im Bericht zwischen Wochen blättern:** Knöpfe zur vorherigen und nächsten Kalenderwoche, mit dem Stand der Woche. Schreiben geht bis eine Woche im Voraus, einreichen erst ab dem Montag der Woche.
- **Zwischen Azubis wechseln:** Ausbilder und Ausbildungsbeauftragte wechseln auf Profil, Plan, Berichtsheft, Bericht, Urlaub und Zeitleiste zum vorherigen oder nächsten Azubi – die Seite bleibt dieselbe.

### Behoben

- **Navigation in der Teams-App zu hoch:** Am Handy hielt das Portal unten zusätzlich Platz für die Gestensteuerung frei, obwohl Teams das schon tut.

## [0.84.0] – 2026-11-25

### Geändert

- **Teams-App im Portal einschalten:** Der Super-Admin schaltet die Teams-App unter „Erscheinungsbild“ → „Teams-App“ ein und aus, ohne `.env` und ohne Neustart. Dort lässt sich auch die App-ID ändern, etwa nach dem Neuaufsetzen des Portals, wenn in Teams schon eine App hochgeladen ist. `TEAMS_APP_ID` in der `.env` geht weiter: Das Portal übernimmt die ID beim Start und schaltet ein. Nach dem Entfernen bleibt alles, wie es ist.

## [0.83.2] – 2026-11-24

### Geändert

- **Erinnerungen vor dem Einsatz:** Ausbildungsbeauftragte können sich schon erinnern lassen, bevor ein Azubi über einen Einsatz in ihre Abteilung kommt. Im Formular stehen dann nur die Einsätze bei ihnen.
- **Erinnerungen nach dem Ende einer Zuweisung:** Siehst du einen Azubi nicht mehr, behält die Erinnerung ihren Tag, zeigt den Einsatz aber nicht mehr und wandert nicht mehr mit.

### Behoben

- **Alte Berichte als PDF einlesen:** Das Hochladen einer PDF brach mit „Anfrage muss gültiges JSON sein“ ab. Jetzt kommt die Datei beim Dienst „import“ an.
- **Sicherheit:** Das Portal liest vom Dienst „import“ nur noch echte Dateien, keine Verweise auf andere Dateien (Ergebnis der Sicherheitsprüfung).

## [0.83.1] – 2026-11-24

### Geändert

- **Zeitleiste von der Azubi-Karte aus:** Auf den Karten der Azubis (Startseite und „Azubis“) steht für Ausbilder jetzt auch „Zeitleiste“ – neben Profil, Plan, Berichtsheft und Urlaub.

## [0.83.0] – 2026-11-24

### Neu

- **Einsatz wünschen:** Azubis wünschen sich einen Einsatz in einer Abteilung für einige Wochen – im Ausbildungsplan über „Einsatz wünschen“. Zur Auswahl stehen die Abteilungen aus den Stammdaten. Den Wunsch und den Grund sieht nur der Ausbilder, nicht die Ausbildungsbeauftragten.
- **Einsatzwünsche entscheiden:** Ausbilder finden die offenen Wünsche unter „Planung → Einsatzwünsche“, mit einer Zahl am Menüpunkt und Hinweisen bei Überschneidung mit Berufsschule, anderen Einsätzen oder Urlaub. Genehmigt steht der Einsatz im Ausbildungsplan, die Beauftragten der Abteilung sind dann zugewiesen; der Zeitraum lässt sich vorher anpassen. Abgelehnt wird mit Begründung, die der Azubi liest. Beides steht in der Glocke.
- **Erinnerungen:** Ausbildungsbeauftragte (Menüpunkt „Erinnerungen“) und Ausbilder (unter „Planung“) setzen sich Erinnerungen zu ihren Azubis – vor einem Einsatz (wandert mit, wenn der Einsatz verschoben wird) oder an einem festen Tag. Nur die Person selbst sieht sie. Fällige Erinnerungen stehen in der Glocke und mit einer Zahl am Menüpunkt; per Teams oder E-Mail kommt nur der Hinweis, dass etwas fällig ist.
- **Zeitleiste eines Azubis:** Ausbilder sehen bei jedem Azubi den neuen Reiter „Zeitleiste“: die ganze Ausbildung als Wasserfall mit Einsätzen, Schulblöcken, Urlaub und Prüfungen, mit Linie für heute und Zoom bis auf ein Quartal. Ein Klick auf eine Zeile öffnet die Woche im Ausbildungsplan.

## [0.82.0] – 2026-11-24

### Neu

- **Plan der Schule einlesen – verschobene Blöcke ersetzen:** Überschneidet sich ein Zeitraum aus dem Plan mit einem Block, der schon an der Klasse liegt, sagt die Vorschau das und hakt die Zeile nicht an. Mit „Vorhandenen Block ersetzen“ bekommt der alte Block den neuen Zeitraum – bei allen Azubis der Klasse, mit Hinweis in der Glocke. Vorher standen danach beide Blöcke im Plan.
- **Plan der Schule einlesen – eigene Einträge entfernen:** Haben Azubis der Klasse in diesen Wochen schon einen eigenen Eintrag „Berufsschule“ (von Hand oder über die Sammelplanung, ohne Klasse), sagt die Vorschau das. Auf Wunsch entfernt das Übernehmen diese Einträge, damit nur der Block der Klasse bleibt; die Azubis erfahren es über die Glocke.

### Geändert

- **Alte Berichte einlesen:** Ein leerer Entwurf – gespeichert, aber ohne Einträge und ohne Anhänge – wird jetzt ersetzt, statt die Woche zu sperren. Entwürfe mit Inhalt sowie eingereichte und abgezeichnete Berichte bleiben unverändert.

## [0.81.1] – 2026-11-24

### Behoben

- **Plan der Schule einlesen – Datum ohne Jahr:** Steht bei einem Zeitraum kein Jahr (z. B. „28.02. - 03.03.“), nimmt das Portal jetzt das Jahr, mit dem er ins Schuljahr des Plans fällt – bisher das erste Jahr im Plan, also im zweiten Halbjahr ein Jahr zu früh.
- **Plan der Schule einlesen – Termine im Block:** Ein Zeitraum, der ganz in einem Block derselben Klasse liegt (z. B. eine praktische Zwischenprüfung), wird nicht mehr als eigener Schulblock vorgeschlagen.

## [0.81.0] – 2026-11-24

### Neu

- **Samstag und Sonntag im Berichtsheft freischalten:** Ausbilder schalten im Profil eines Azubis „Samstag und Sonntag im Berichtsheft“ frei – für Azubis, die auch am Wochenende arbeiten. Dann stehen beide Tage in jedem Bericht mit Einträgen je Tag. Der Schalter gilt nur für die Tagesform; sonst ist er gesperrt und sagt warum. Die Wochenstunden je Tag rechnet das Portal weiter durch fünf.

### Geändert

- **Ohne Freischaltung kein Wochenende mehr:** Bisher konnte jeder Azubi in der Tagesform Samstag und Sonntag selbst einblenden. Das geht jetzt nur noch mit Freischaltung. Was schon am Wochenende eingetragen ist, bleibt stehen und lässt sich weiter bearbeiten. Auch beim Einlesen alter Berichte sind Einträge am Wochenende erst mit Freischaltung übernehmbar.

## [0.80.3] – 2026-11-24

### Geändert

- **Plan der Schule einlesen – Pläne als Tabelle:** Der Titel jedes Schulblocks nennt jetzt auch das Thema, das im Plan unter der Klasse steht, z. B. „Block C1 – Video/Netzwerk/Software“. So hat jede Klasse ihr eigenes Thema für denselben Block.

### Behoben

- **Plan der Schule einlesen:** Nach dem Neuladen der Seite, während ein Plan gelesen wurde, war die Berufsschule nicht mehr gewählt – in der Vorschau standen dann keine Klassen zur Auswahl. Jetzt merkt sich der Auftrag seine Schule; die Klasse lässt sich in jeder Zeile von Hand ändern.

## [0.80.2] – 2026-11-24

### Behoben

- **Plan der Schule einlesen – Pläne als Tabelle:** Steht im Plan je Block eine Spalte mit ihren Zeiträumen und darunter in Zeilen die Klassen, bekam bisher jede Klasse alle Zeiträume. Jetzt bekommt jede Klasse nur die Zeiträume der Spalten, in denen sie steht, und der Schulblock heißt nach seiner Spalte (z. B. „Block A1“). Ein Zeitraum ohne Punkt nach dem Monat („15.03 - 19.03.2027“) wird jetzt auch erkannt. Was die Muster schon zugeordnet haben, ordnet das Sprachmodell nicht anders zu.

## [0.80.1] – 2026-11-24

### Geändert

- **Plan der Schule einlesen: nur angelegte Klassen.** Das Portal ordnet Zeiträume nur noch den Klassen zu, die in den Stammdaten bei der Schule angelegt sind – auch das Sprachmodell bekommt ihre Namen vorgegeben. Bezeichnungen wie „Block 2“ und Klassen, die es im Portal nicht gibt, kommen nicht mehr in die Vorschau. Der Knopf „Klasse anlegen“ in der Vorschau entfällt.

### Behoben

- **Plan der Schule einlesen:** Pläne, in denen die Klassen in Blöcke eingeteilt sind (der Block mit seinen Zeiträumen, darunter die Klassen), werden jetzt richtig gelesen – jede Klasse bekommt die Zeiträume ihres Blocks. Mehrere Klassen in einer Zeile gehen auch.

## [0.80.0] – 2026-11-23

### Neu

- **Alte Berichte einlesen:** Wer sein Berichtsheft bisher auf Papier oder in einer Datei geführt hat, muss nichts abtippen. Unter „Berichtsheft → Alte Berichte einlesen“ lädst du die Berichte als PDF hoch – auch eingescannt – oder fügst den Text ein. Das Portal erkennt die Wochen, die drei Teile und die Stunden und zeigt eine Vorschau. Die angehakten Wochen werden Entwürfe; bei einer PDF hängt die Originalseite am Bericht. Danach prüfst du sie und reichst sie auf einmal ein. Zeilen über Krankheit übernimmt das Portal nicht.
- **Abzeichnen:** Eingelesene Berichte sind als „eingelesen“ markiert, damit Ausbilder sie mit der Originalseite vergleichen können. Im Verlauf des Berichts steht „aus alten Berichten eingelesen“.

### Geändert

- **Dienst „import“:** liest jetzt auch alte Berichte und legt dafür die Seiten einer PDF einzeln ab. Gescannte Seiten sind im gelesenen Text getrennt.

### Behoben

- **Führung für Ausbilder:** Bei „Planung“ und „Verwaltung“ leuchtete zusätzlich „Start“ auf, und „Rückmeldung geben“ zeigte auf großen Bildschirmen auf den Knopf „Volle Breite“. Jetzt ist jeweils nur der gemeinte Knopf markiert.
- **Dienst „import“ ohne Schreibrecht:** Legte Docker den Ordner `data/import` beim ersten Start selbst an, gehörte er root, und der Dienst konnte kein Lebenszeichen schreiben – im Portal hieß es dann, PDFs lesen gehe nicht. Jetzt legt die App den Ordner beim Start selbst an, der Dienst startet erst nach ihr, und beide sagen im Log deutlich, was zu tun ist.

## [0.79.1] – 2026-11-23

### Geändert

- **Fertiges Abbild für das Portal:** Das Portal kommt jetzt wie der Dienst „import“ als fertiges Abbild von ghcr.io (`ghcr.io/extrempro/ausbildungsportal`, Tags `latest` und die Version). Starten und Update gehen ohne Bauen auf dem Server: `git pull`, `docker compose pull`, `docker compose up -d`. Eine feste Version lässt sich mit `PORTAL_VERSION` in der `.env` wählen. Wer selbst bauen will, nimmt zusätzlich `docker-compose.build.yml`.

## [0.79.0] – 2026-11-23

### Neu

- **Plan der Schule einlesen:** Unter „Planung → Schulblöcke“ lesen Ausbilder den Plan der Berufsschule ein – als PDF hochladen oder den Text einfügen (aus PDF, Excel, Mail oder Webseite). Das Portal schlägt die Schulblöcke je Klasse vor. In der Vorschau steht, was schon vorhanden ist, in Ferien fällt oder genehmigten Urlaub berührt; fehlende Klassen lassen sich mit einem Klick anlegen. Übernommen wird nur, was angehakt ist.
- **Dienst „import“ (freiwillig):** ein eigener Container, der PDFs liest – auch gescannte, per Texterkennung – und mit einem Sprachmodell auf dem eigenen Server (Gemma 4 E4B) ordnet. Ohne Netz, schreibgeschützt, mit Grenzen für CPU und Speicher. Starten mit `docker compose --profile import up -d`; das fertige Abbild kommt von ghcr.io. Ohne den Dienst geht „Text einfügen“, PDFs sind dann gesperrt. Die Zeiträume liest das Portal zuerst selbst; das Sprachmodell ergänzt nur, und was allein von ihm stammt, ist zum Prüfen markiert und nicht angehakt.

## [0.78.0] – 2026-11-23

### Neu

- **Klassen:** Unter Stammdaten bekommt jede Berufsschule ihre Klassen (z. B. „FI-25a“). Im Profil eines Azubis wählt der Ausbilder seine Klasse – sie gilt die ganze Ausbildung.
- **Schulblöcke an der Klasse:** Unter „Planung → Schulblöcke“ tragen Ausbilder die Schulblöcke einmal an der Klasse ein. Sie stehen im Ausbildungsplan jedes Azubis der Klasse, im Jahreskalender und im abonnierten Kalender. Verschiebt die Schule einen Block, ändert er sich bei allen. Kommt ein Azubi neu in die Klasse, hat er sofort alle Blöcke.
- Im Plan steht bei solchen Blöcken „Klasse …“. Wird ein Block im Plan eines Azubis einzeln geändert oder gelöscht, gilt das nur für ihn – die Seite „Schulblöcke“ zeigt, bei wie vielen ein Block abweicht.
- **Glocke:** neue Schulblöcke kommen als „Neuer Eintrag im Ausbildungsplan“, geänderte oder entfernte als „Schulblock im Ausbildungsplan geändert“ – auf Wunsch auch per Teams oder E-Mail.

### Geändert

- Die Führung für Ausbilder und das Handbuch nennen die Schulblöcke; die Sammelplanung bleibt für alles andere, was mehrere Azubis betrifft.

## [0.77.1] – 2026-11-23

### Behoben

- **Stunden genauer eintragen:** Im Berichtsheft (und im Planer für die Prüfung) wurde jede Angabe auf Viertelstunden gerundet – 7,8 Stunden am Tag (bei 39 Wochenstunden) wurden so zu 7,75. Jetzt gilt die Angabe auf 3 Minuten genau (0,05 Stunden); 7,8 bleibt 7,8. Auch die Vorbelegung für Urlaub und Feiertage nimmt jetzt genau ein Fünftel der Wochenstunden. Die Pfeiltasten ändern weiter um eine Viertelstunde.

## [0.77.0] – 2026-11-23

### Neu

- **Teams-App „Ausbildungsportal“:** Das Portal läuft direkt in Teams – am PC, im Browser und am Handy. Angemeldet wird mit dem Microsoft-Konto, ohne erneute Eingabe (Single Sign-on). In Teams gilt eine eigene Sitzung; unter „Angemeldete Geräte“ steht sie als „Teams“.
- Benachrichtigungen per Teams erscheinen jetzt in Teams unter „Aktivität“ (der Glocke in Teams). Absender ist die App mit dem Zeichen des Portals – nicht mehr „Workflows“. Ein Klick zeigt „In der App öffnen“ oder „Im Browser öffnen“.
- Unter „Erscheinungsbild“ lädt der Super-Admin das Paket der App für das Teams Admin Center herunter. Ändern sich Adresse oder Name des Betriebs, bekommt das nächste Paket von selbst eine höhere Version.

### Geändert

- **Der Weg über einen Teams-Workflow (`TEAMS_CHAT_WEBHOOK_URL`) entfällt.** Nachrichten gehen jetzt über Microsoft Graph mit der App-Registrierung der Anmeldung (Anwendungsberechtigung `TeamsActivity.Send`). Eine geheime Adresse, mit der man jeder Person im Mandanten schreiben konnte, gibt es damit nicht mehr. Für die Anmeldung in Teams kommt in Entra „API verfügbar machen“ mit dem Bereich `access_as_user` dazu. Einrichtung: `docs/entra-einrichtung.md`, Abschnitt „Freiwillig: Teams-App“. Bis die App eingerichtet ist (`TEAMS_APP_ID`), ist der Haken „Teams“ gesperrt.
- Mit `TEAMS_APP_ID` darf das Portal in Teams und Microsoft 365 eingebettet werden – sonst nirgends, wie bisher.
- Neue Abhängigkeit `@microsoft/teams-js` (Bibliothek von Microsoft für Apps in Teams, MIT-Lizenz). Sie wird beim Bauen nach `dist/teams/teams.js` kopiert und vom Portal selbst ausgeliefert – keine fremden Skripte.
- Nachrichten in Teams nennen gar keine Namen mehr – auch keine Anrede. E-Mails sprechen die Person weiter mit ihrem Vornamen an.
- Konten, die sich noch nie mit Microsoft angemeldet haben, können Teams nicht wählen; unter „Konto“ steht, warum.

## [0.76.1] – 2026-11-22

### Behoben

- **Rückmeldungen sind immer zu sehen – am PC, am Tablet und am Handy.** Auf langen Seiten stand eine Bestätigung oder ein Fehler oft oben, während man unten auf den Knopf gedrückt hatte (z. B. „Konto angelegt“ in der Verwaltung der Konten) – man sah nicht, ob es geklappt hat. Jetzt rollt die Seite die Rückmeldung ins Bild, frei von Kopfzeile und Leisten. Beim bloßen Öffnen einer Seite springt nichts, und wer gerade tippt, behält sein Feld im Blick.
- Kurze Bestätigungen unten („Gespeichert“) stehen am Handy über der Bildschirmtastatur statt dahinter.

### Geändert

- Regel für Mitwirkende (`docs/bedienregeln.md`, `CONTRIBUTING.md`, `CLAUDE.md`): Rückmeldungen auf eine Handlung müssen auf allen Geräten ohne Rollen sichtbar sein; ein neuer Browser-Test prüft das bei PC, Tablet und 390 px.

## [0.76.0] – 2026-11-22

### Neu

- **Schulferien für alle Bundesländer:** Mitgeliefert sind jetzt die Ferien aller 16 Länder für die Schuljahre 2024/25 bis 2028/29, übernommen aus den Übersichten der Kultusministerkonferenz. Im Plan stehen damit die Ferien der eigenen Berufsschule, egal in welchem Land sie liegt. Bewegliche Ferientage legt jede Schule selbst fest – sie stehen nicht drin.

### Geändert

- Beispiele in Tests und Bildschirmfotos sind jetzt neutral („Musterstadt“, „Berufliche Schule Musterstadt“) – sie verweisen auf keinen echten Ort und keine echte Schule mehr.
- Regel für Mitwirkende (`CONTRIBUTING.md`, `CLAUDE.md`): Nichts ins öffentliche Repository, was Rückschlüsse auf den Betrieb oder auf Personen erlaubt – keine Standorte, echten Schulen oder Kammern, internen Systeme oder Hinweise auf interne Entwürfe, auch nicht als Beispiel.

## [0.75.0] – 2026-11-21

### Neu

- **Konto – angemeldete Geräte:** Unter „Konto“ siehst du jetzt, auf welchen Geräten du gerade angemeldet bist – mit Browser und System (z. B. „Safari · iPhone“), seit wann und wann zuletzt aktiv. Ein Gerät, das du nicht kennst oder an dem du vergessen hast, dich abzumelden, meldest du hier einzeln ab, mehrere mit „Überall sonst abmelden“. Deine Geräte siehst nur du.

## [0.74.3] – 2026-11-21

### Behoben

- **Sicherheit – Nachprüfung nach OWASP ASVS 5.0 (Level 2):** vier kleine Punkte, die der neuere Standard strenger sieht. Ausnutzbar war keiner.
  - Kurze Fehlermeldungen außerhalb der Oberfläche (z. B. für eine fehlende Datei) nennen jetzt ihren Typ und Zeichensatz.
  - HTTPS gilt per HSTS auch für Unteradressen der Adresse des Portals.
  - Die Sicherheitsregeln der Seite (CSP) verbieten jetzt jede Basis-Adresse (`base-uri 'none'`).
  - Eingaben mit Zeilenumbruch können im Server-Log keine eigene, echt aussehende Zeile mehr erzeugen; Steuerzeichen werden ersetzt.

### Geändert

- `docs/sicherheit.md` nach ASVS 5.0: Stand je Kapitel, dokumentierte Sicherheitsentscheidungen (Sitzungsdauer, Grenzen, Dateitypen, Datenklassen, Protokoll) und offene Punkte.

## [0.74.2] – 2026-11-21

### Behoben

- **Sicherheit – Grafiken in Lerninhalten:** Der Filter, der aus den Grafiken alles Ausführbare entfernt, erkennt jetzt auch Adressen, die mit Zeichencodes verschleiert sind (z. B. `java&#115;cript:`), und entfernt eingebettete Dokumente und Stilblöcke. Ausgenutzt werden konnte das nicht: Die Sicherheitsregeln der Seite (Content-Security-Policy) hätten es im Browser blockiert. Jetzt greifen wieder beide Schutzschichten.

### Geändert

- **Sicherheitsprüfung nach OWASP ASVS 4.0 (Level 2)** mit unabhängigem Prüfer: Ergebnis, Stand je Kapitel und offene Punkte in `docs/sicherheit.md`.

## [0.74.1] – 2026-11-20

### Geändert

- Regeln für Mitwirkende (`CONTRIBUTING.md`, `CLAUDE.md`): Frameworks, Pakete und Werkzeuge werden – wenn möglich – in der aktuellen stabilen Version genutzt; keine veralteten oder nicht mehr gepflegten Pakete. Geht es nicht, steht der Grund im Pull Request.
- **Node 26:** Das Docker-Abbild und die CI laufen jetzt mit Node 26 (Langzeitpflege bis April 2029) statt Node 22 (Sicherheitsupdates nur noch bis April 2027). Das Portal verlangt Node ab 26. Im Betrieb genügt `docker compose up -d --build`; wer ohne Docker betreibt, installiert vorher Node 26.
- **Dependabot:** GitHub schlägt jeden Montag neue Versionen der Pakete, des Docker-Abbilds und der GitHub Actions als Pull Request vor (`.github/dependabot.yml`). Kleine Updates kommen gesammelt; den Sprung auf eine neue Hauptversion von Node gibt es bewusst nur von Hand.

## [0.74.0] – 2026-11-20

### Neu

- **Lernen – sehen, was sich geändert hat:** Wurde ein Cheatsheet aktualisiert, seit du es bewertet hast, markiert das Portal jetzt genau die Stellen, die seitdem neu sind oder sich geändert haben – Kernbegriffe, Tabellenzeilen, Befehle, Merksatz, Prüfungsfrage und Abbildungen. Sie haben einen Strich am Rand und die Marke „neu“ oder „geändert“. Der Hinweis darüber sagt auch, ob Stellen weggefallen sind. Mit „Als gesehen merken“ oder sobald du die Ampel umstellst, verschwinden die Markierungen.

### Geändert

- Lernen: Speicherst du nur eine Notiz, bleibt der Hinweis „Inhalt aktualisiert“ stehen. Bisher verschwand er bis zum Neuladen der Seite.

## [0.73.1] – 2026-11-18

### Geändert

- Dokumentation, Handbuch, Code-Kommentare und Testdaten nennen kein anderes Projekt mehr als Vorlage. Die Anleitung zum Einbinden von Lerninhalten (`lerninhalte/README.md`) beschreibt den Aufbau eines Pakets jetzt für sich, mit einem neutralen Beispiel.

## [0.73.0] – 2026-11-18

### Neu

- **Löschfrist für Rückmeldungen:** Erledigte Fehlermeldungen, Ideen und Wünsche zu Lerninhalten löscht das Portal 30 Tage nach „erledigt“ von selbst – samt Gespräch und Bildschirmfoto. Offene bleiben, bis jemand sie erledigt oder löscht. Wird eine erledigte Meldung durch eine Antwort wieder offen, beginnt die Frist neu.

### Geändert

- Bildschirmfotos in `docs/bilder/` neu erzeugt, dazu „Meine Meldungen“ und die Rückfragen.
- Dokumentation: Profilbild aus Microsoft 365, Kalender-Abo in echten Kalenderprogrammen und die Teams-Karte bei Antworten sind im Betrieb erprobt; die Kammer erkennt die Unterschrift als Bild im Berichtsheft an.
- `docs/sicherheit-owasp.md`: Reverse Proxy, TLS und Netz sowie der Entra-Mandant (Zuweisung, bedingter Zugriff) sind beim Betreiber geprüft.
- `docs/sicherheit-owasp.md`: Abgelehnte Zugriffe werden bewusst nicht protokolliert – mit Begründung.

## [0.72.1] – 2026-11-17

### Behoben

- **Safari (iPhone und Mac): Die Seite sprang an den Anfang.** Wer im Bericht „Tätigkeit im Betrieb eintragen“ (oder einen anderen Knopf) antippte, landete oben auf der Seite – in Safari und in allen Browsern auf dem iPhone. Safari gibt einem angetippten Knopf keinen Fokus, sondern dem Seiteninhalt als Ganzem, und das Portal hat dann versucht, diesen ganz ins Bild zu rollen. Jetzt bleibt die Seite, wo sie ist.
- **Stunden mit Komma auf iPhone und Mac:** In Safari ließ sich in die Stundenfelder kein Komma eintippen; am iPhone gingen so nur ganze Stunden. Die Felder nehmen jetzt Komma und Punkt, die Pfeiltasten ändern weiter um eine Viertelstunde. Betrifft Bericht, Abwesenheit, den Planer für die Prüfung und die Wochenstunden im Profil.

## [0.72.0] – 2026-11-17

### Neu

- **Teams-Hinweis bei Antworten:** Antwortet jemand auf eine Rückfrage zu seinem Fehler oder seiner Idee, erscheint im Teams-Kanal für Rückmeldungen ein Hinweis – so erfährt der Super-Admin davon, obwohl er keine Glocke hat. Wie bei neuen Meldungen ohne Namen; den Text der Antwort nur, wenn der Kanal den Text mitbekommen darf (`FEHLER_WEBHOOK_MIT_TEXT`).

## [0.71.0] – 2026-11-17

### Neu

- **Rückfragen zu Rückmeldungen:** Zu einem gemeldeten Fehler kann der Super-Admin der Person zurückschreiben, zu einer Idee fürs Portal auch die Ausbilder. Die Person sieht die Rückfrage in der Glocke und antwortet auf der neuen Seite „Meine Meldungen“. Antwortet sie auf eine schon erledigte Meldung, ist diese wieder offen. Super-Admin und Ausbilder sehen das Gespräch unter der Meldung; „Neue Antwort“ zeigt, dass die Person zuletzt geschrieben hat.
- **Meine Meldungen:** Wer einen Fehler oder eine Idee geschickt hat, findet sie im Menü mit dem eigenen Namen (am Handy unter „Mehr“) – mit Stand und Gespräch. Die Zahl daran zeigt neue Rückfragen. Nach dem Senden führt „Meine Meldungen ansehen“ direkt dorthin.
- **Benachrichtigungen:** neuer Bereich „Rückmeldungen“. Wer ihn einschaltet, bekommt per Teams oder E-Mail Bescheid, wenn es eine Rückfrage gibt oder die eigene Meldung erledigt ist – wie immer ohne Namen und ohne Inhalt.

### Geändert

- Wünsche zu Lerninhalten bleiben ohne Namen gespeichert und haben deshalb kein Gespräch.
- Wird eine Meldung gelöscht, ist das Gespräch dazu mit weg.

## [0.70.1] – 2026-11-14

### Behoben

- **Grafiken in Lerninhalten strenger geprüft:** Der Filter, der Grafiken vor dem Anzeigen von allem Ausführbaren befreit, ließ sich mit geschickt zusammengesetzten oder ungewöhnlich geschriebenen Teilen umgehen (gefunden von CodeQL). Er prüft jetzt so lange, bis nichts mehr zu entfernen ist, und entfernt auch Adressen mit „vbscript:“ und „data:“. Ausgenutzt werden konnte das nicht: Die Sicherheitsregeln des Browsers (CSP) verbieten im Portal jedes eingebettete Skript, und Lerninhalte kommen nur nach Prüfung durch den Super-Admin ins Portal.
- **Kalender-Abo:** Ein Semikolon in einem Termin (z. B. „Berufsschule; Block 1“) wurde im Kalender nicht maskiert und konnte den Titel in manchen Kalenderprogrammen abschneiden.
- **Kalender-Abo:** Der Knopf „Im Kalenderprogramm öffnen“ nimmt nur noch eine Webadresse und eine Kennung aus Ziffern in den Link.

## [0.70.0] – 2026-11-14

### Neu

- **Lesemodus im Jahreskalender:** Neben der Überschrift steht jetzt „Lesemodus“. Er blendet Leisten und Menüs aus, damit der Kalender den ganzen Bildschirm hat. Anders als bei Texten bleibt der Kalender dabei so breit wie vorher; zusammen mit „Volle Breite“ geht er über das ganze Fenster. Beim Blättern zwischen den Jahren und beim Öffnen eines einzelnen Azubis bleibt der Lesemodus an; Escape oder „Lesemodus beenden“ holt alles zurück.

## [0.69.0] – 2026-11-14

### Neu

- **„Volle Breite“ auf jeder Seite:** Der Knopf steht jetzt oben in der Leiste neben „Rückmeldung geben“ – auf jeder Seite an derselben Stelle, zum Beispiel auch im Jahreskalender und im Plan. Ist die volle Breite an, ist der Knopf hervorgehoben. Es gibt ihn ab einer Fensterbreite von 1300 Pixeln. Im Lernthema und im Handbuch steht neben der Überschrift jetzt nur noch „Lesemodus“.

## [0.68.3] – 2026-11-14

### Neu

- **Spezifikation** in `docs/spec.md`: Funktionen, Datenmodell und alle Seiten je Rolle in einem Dokument – für alle, die am Portal mitarbeiten oder es prüfen. Sie wird ab jetzt mit jeder Änderung mitgeführt.

## [0.68.2] – 2026-11-14

### Geändert

- **Feste Paketversionen:** `package-lock.json` liegt jetzt im Repository. Docker und CI installieren mit `npm ci` genau diese Versionen, jede Datei mit Prüfsumme – ein Update baut also nur, was vorher getestet wurde, und eine untergeschobene Paketversion kommt nicht mehr von selbst ins Portal. Neue Versionen kommen als Pull Request (Dependabot).

## [0.68.1] – 2026-11-14

### Geändert

- **Fotos an Berichten:** Bericht und Handbuch sagen jetzt dasselbe – auf Fotos dürfen keine anderen Personen zu sehen sein, auch nicht mit ihrem Einverständnis. Vorher erlaubte das Handbuch Personen, die zustimmen.

## [0.68.0] – 2026-11-14

### Geändert

- **Abwesenheit ohne Krankheit:** Im Bericht gibt es bei „Abwesenheit“ nur noch die Gründe Urlaub, Feiertag und **Abwesend**. „Krank“ und „Sonstiges“ entfallen – ein Grund mit Gesundheitsbezug gehört nicht in den Bericht. Vorhandene Berichte werden beim Update umgestellt: Aus „Krank“ und „Sonstiges“ wird „Abwesend“, auch in abgezeichneten Berichten und im PDF. Der freiwillige Hinweis bleibt, mit dem Platzhalter „nichts zu Gesundheit oder Privatem“.

## [0.67.0] – 2026-11-14

### Neu

- **Tägliche Sicherung:** Das Portal sichert die Datenbank jetzt einmal am Tag von selbst nach `data/backups/`; die letzten sieben Tagesstände bleiben. Darin ist alles aus der Datenbank, auch Fotos und Dateien an Berichten. Bisher wurde nur vor einem Datenbank-Update und auf Befehl gesichert.
- **Löschfrist für das Protokoll:** Einträge, die älter als 90 Tage sind, löscht das Portal von selbst – alle, auch Anmeldungen. Beim Update werden ältere Einträge gleich beim Start gelöscht.

## [0.66.0] – 2026-11-13

### Geändert

- **Letzte Anmeldung nur für den Super-Admin:** In der Kontenliste sehen Ausbilder nicht mehr, wann sich andere zuletzt angemeldet haben – die Spalte gibt es bei ihnen nicht, und der Server schickt den Zeitpunkt auch nicht mit. Der Super-Admin sieht sie weiter für alle Konten; jede Person sieht ihre eigene unter „Konto“. Das Protokoll mit den Anmeldungen sieht schon seit Version 0.9.0 nur der Super-Admin.

### Behoben

- **Konten am Handy (Super-Admin):** Der Haken „sieht alle Azubis“ wurde neben der Rollenauswahl zusammengequetscht. Er steht jetzt darunter.

## [0.65.0] – 2026-11-13

### Neu

- **Handbuch-Kapitel „Barrierefreiheit“** für alle Rollen (Gruppe „Hilfe“): was das Portal für Tastatur, Vorleseprogramm und Vergrößerung bietet, was noch nicht geprüft ist und wie du eine Hürde meldest. Der Weg dorthin steht auch unter „Konto“ → „Darstellung“.

### Geändert

- **Sicherheit nach OWASP Top 10 durchgesehen** (`docs/sicherheit-owasp.md`): Ein neuer Test ruft jede Route mit fremden Kennungen auf und prüft, dass kein Abruf etwas verändert. Die CI prüft die Pakete auf bekannte Sicherheitslücken. Der Docker-Container läuft gehärtet (`no-new-privileges`, nur die nötigen Linux-Rechte); das übernimmt das gewohnte `docker compose up -d --build` von selbst.
- **Links in Lerninhalten** gehen nur noch mit `http://` oder `https://`. Andere Adressen meldet die Prüfung als Fehler, statt sie mit einer Warnung durchzulassen.
- **Unterschrift am Handy übersichtlicher:** „Unterschrift aus meinem Namen erzeugen“ steht jetzt abgesetzt unter „Unterschrift speichern“, statt direkt daran zu kleben. Nach dem Erzeugen steht der Fokus gleich auf „Unterschrift speichern“ – wer mit der Tastatur arbeitet, drückt nur noch Enter.

## [0.64.0] – 2026-11-13

### Neu

- **Unterschrift ohne Zeichnen:** Unter „Konto“ → „Unterschrift“ gibt es „Unterschrift aus meinem Namen erzeugen“. Das Portal schreibt deinen Namen in einer einfachen Schreibschrift als Unterschrift; du siehst sie vorher und speicherst sie wie eine gezeichnete. Das geht auch nur mit der Tastatur oder mit einem Vorleseprogramm – wer keine Maus, keinen Finger und keinen Stift führen kann, kann so Berichte einreichen und abzeichnen. Für alle Rollen.

## [0.63.0] – 2026-11-13

### Neu

- **Hinweise auf neue Versionen abschaltbar:** Unter „Konto“ → „Darstellung“ lässt sich für jede Rolle einstellen, ob „Das Portal wurde aktualisiert“ erscheint. Standard: an.

### Behoben

- **Update-Hinweis in der App am Handy:** Kehrst du in die App zurück, prüft das Portal jetzt sofort, ob es eine neue Version gibt – auch ohne Glocke (Super-Admin). Bisher kam der Hinweis „Das Portal wurde aktualisiert“ manchmal erst nach dem nächsten Klick.
- **Update ohne Hinweis:** Startet die App am Handy frisch, lädt sie die neue Version gleich mit – bisher ohne jeden Hinweis. Jetzt steht einmal unten „Das Portal wurde auf Version … aktualisiert“ mit „Was ist neu?“ (führt zu den Versionshinweisen). Der Browser merkt sich dafür nur die zuletzt gesehene Versionsnummer.

## [0.62.0] – 2026-11-13

### Neu

- **Warnung vor dem Abmelden:** Fünf Minuten bevor das Portal dich abmeldet (nach acht Stunden ohne Eingabe), erscheint ein Fenster mit der verbleibenden Zeit und „Angemeldet bleiben“. Nach 24 Stunden endet jede Anmeldung fest – dann sagt das Fenster, dass du jetzt speichern und dich danach neu anmelden sollst.
- **Nichts geht verloren:** Wirst du abgemeldet, während du etwas eingibst (zum Beispiel einen Bericht), bleibt die Seite mit deinen Eingaben stehen. Du meldest dich in einem neuen Tab an, kommst zurück, wählst „Ich bin wieder angemeldet“ und speicherst. Bisher sprang das Portal sofort zur Anmeldung, und der Text war weg.

## [0.61.2] – 2026-11-13

### Behoben

Darstellung (aus der Prüfung nach WCAG 2.2 AA):

- **Sehr schmale Handys (320 px) und starker Zoom:** Lange Hinweise in einer Woche (etwa „Feiertag: Tag der Deutschen Einheit“) und die Karten der Sammelplanung ragten über den Rand. Sie brechen jetzt um.
- **Leiste unten:** Beschriftungen wie „Berichtsheft“ oder „Abzeichnen“ werden nicht mehr mit „…“ abgeschnitten, sondern bei Bedarf getrennt.
- **Dunkle Darstellung:** Grauer Nebentext auf farbigen Karten (Firmentermin, Prüfung, Beginn einer Abteilung, Lernpunkt) war zu blass. Er ist jetzt heller und gut lesbar.
- **Vorleseprogramme:** In „Konten → Was bewirkt was?“ und auf dem Blatt eines Berichts stimmen die Ebenen der Überschriften. Man springt nicht mehr von der Seitenüberschrift direkt auf die dritte Ebene.

## [0.61.1] – 2026-11-13

### Behoben

Bedienung mit der Tastatur und mit Vorleseprogrammen (aus der Prüfung nach WCAG 2.2 AA):

- **Leisten verdecken den Fokus nicht mehr:** Wer mit Tab durch eine Seite geht, sah am Handy und Tablet das gewählte Feld oft nicht – es lag unter der Leiste unten (oder unter Kopfzeile, Legende, Zeile „Inhalt“, Leiste im Bericht). Die Seite rollt jetzt so weit, dass es frei steht.
- **Fenster holen den Fokus:** „Rückmeldung geben“ und „Mehr“ am Handy setzen den Fokus beim Öffnen ins Fenster und halten ihn dort; mit Tab kommt man nicht mehr hinter das Fenster. Beim Schließen steht er wieder auf dem Knopf. Alle Fenster (auch Begleiter, Abzeichen, Großansicht von Bildern) verhalten sich jetzt gleich.
- **Glocke:** Bei mehr als 99 neuen Einträgen nennt der vorgelesene Name dieselbe Zahl, die man sieht („99+“).

## [0.61.0] – 2026-11-13

### Geändert

- **Ein Azubi (Ausbilder und Beauftragte):** Profil, Ausbildungsplan, Berichtsheft und Urlaub eines Azubis haben oben dieselben Reiter. So wechselst du direkt vom Plan zum Berichtsheft desselben Azubis. Der Zurück-Link führt überall zu „Alle Azubis“. Die Knöpfe im Profil sind dafür weggefallen, und die Karten unter „Azubis“ haben jetzt auch den Weg zum Urlaub.
- **Ausbildungsplan:**
  - Am PC heißt die Leiste links „Inhalt“ und lässt sich wie im Lernmodul einklappen; dann bleiben die Jahre als Nummern.
  - Unter 1024 px steht oben die Zeile „Inhalt“. Sie bleibt beim Rollen stehen, zeigt Jahr und KW und führt zu den Jahren, zu „Diese Woche“ und zu den Abteilungen. Dort steht unter „Farben“ auch die Legende.
  - Die Knöpfe „1. Jahr · 2. Jahr · Diese Woche“ und der aufklappbare Kasten „Abteilungen“ sind darin aufgegangen.
- **Symbole:** „Planung“ und „Verwaltung“ haben eigene Symbole statt der von „Sammelplanung“ und „Stammdaten“. „Rückmeldungen“ hat beim Super-Admin jetzt die zwei Daumen wie überall.
- **Super-Admin am Handy:** In der Leiste unten stehen „Konten · Protokoll · Meldungen · Lerninhalte“. „Erscheinungsbild“ steht unter „Mehr“, mit vollem Namen statt „Logo“.

## [0.60.0] – 2026-11-13

### Geändert

- **Navigation überall gleich:** in jeder Rolle, am PC, am Tablet und am Handy.
  - **Zahlen gehen nicht mehr verloren:** Steht ein Menüpunkt mit Zahl unter „Planung“, „Verwaltung“ oder am Handy unter „Mehr“, zeigt der Knopf davor jetzt die Summe, und im geöffneten Menü steht die Zahl am Punkt. Bisher sah man zum Beispiel offene Wünsche zu den Lerninhalten erst nach dem Aufklappen.
  - **Rückmeldungen (Ausbilder)** stehen jetzt unter „Verwaltung“ statt unter „Planung“.
  - **Eine Grenze:** Unter 1024 px Fensterbreite wechseln Lernmodul, Handbuch und Ausbildungsplan zur Darstellung für Tablet und Handy – gleichzeitig mit der Leiste unten. Bisher lag die Grenze im Lernmodul und im Ausbildungsplan bei 1000 px.
  - **Gleiche Namen:** Die Navigation im Lernmodul heißt auch am PC „Inhalt“, die im Handbuch auch am PC „Inhalt und Suche“.
- Die Regel steht in `docs/bedienregeln.md`; ein neuer Browser-Test prüft sie für jede Rolle.

## [0.59.0] – 2026-11-13

### Neu

- **Navigation einklappen:** Am PC lässt sich die Navigation links im Lernmodul (auch bei Anleitungen und „Lerninhalte ansehen“) und im Handbuch mit einem kleinen Knopf zu einer schmalen Leiste einklappen. Der Text bekommt den Platz.
  - Im Lernmodul stehen in der Leiste die Themenfelder als Nummern, bei Azubis mit dem Punkt der Ampel. Der Name erscheint, wenn man mit der Maus darauf zeigt.
  - Im Handbuch führt eine Lupe direkt zur Suche.
  - Der Browser merkt sich die Einstellung. Am Handy und Tablet bleibt alles, wie es war.

## [0.58.0] – 2026-11-13

### Neu

- **Volle Breite:** Auf einem großen Bildschirm (ab etwa 1300 Pixel Breite) kannst du im Menü an deinem Namen „Volle Breite“ einschalten. Dann nutzt jede Seite das ganze Fenster statt nur die Mitte. Der Browser merkt sich die Einstellung; Fließtext bleibt trotzdem gut lesbar breit. Auf Lernseiten und im Handbuch steht der Knopf zusätzlich neben der Überschrift.
- **Lesemodus:** Auf den Seiten eines Themenfelds im Lernmodul, bei den Anleitungen, in „Lerninhalte ansehen“ und im Handbuch blendet „Lesemodus“ Menü, Inhaltsverzeichnis und Fußzeile aus und vergrößert die Schrift etwas. Beenden mit „Lesemodus beenden“ oben rechts oder mit Escape; beim Wechsel auf eine andere Seite endet er von selbst. Geht auch am Handy.

## [0.57.0] – 2026-11-13

### Neu

- **Glocke „Lerninhalte aktualisiert“:** Kommt eine neue Fassung der Lerninhalte ins Portal (hochgeladen oder als Ordner geändert), bekommen alle Azubis des Berufs einen Eintrag in der Glocke – mit der Zahl der geänderten Abschnitte und den Themenfeldern. Beim Paket für alle Berufe bekommen ihn alle Azubis („Anleitungen aktualisiert“).
  - Nur in der Glocke, **nicht per Teams oder E-Mail** – Lerninhalte werden oft nachgebessert.
  - Ausbilder und Ausbildungsbeauftragte sehen diese Einträge nicht.
  - Änderungen mit `<!-- kein-hinweis -->` (Tippfehler, Formulierung) lösen nichts aus, ebenso umbenannte Abschnitte mit gleichem Inhalt.
  - Beim ersten Einlesen eines Pakets merkt sich das Portal nur den Stand.

## [0.56.2] – 2026-11-13

### Behoben

- **Rückmeldungen (Ausbilder):** Der Knopf an einem Wunsch zu den Lerninhalten öffnete nur die Übersicht des Lernmoduls. Er heißt jetzt „Zum Thema springen“ und führt an das Themenfeld – und, wenn der Azubi einen Abschnitt gewählt hat, genau dorthin. Das gilt auch für Wünsche, die schon da sind.

## [0.56.1] – 2026-11-13

### Geändert

- **Lernen am Handy und Tablet:** In einem Themenfeld (und in einer Anleitung) steht die Navigation jetzt wie im Handbuch als Zeile „Inhalt“ oben. Sie bleibt beim Rollen stehen, zeigt, wo du gerade liest, und klappt nach der Auswahl eines Abschnitts wieder zu. Vorher stand „Themenfeld wechseln“ nur ganz oben auf der Seite.

## [0.56.0] – 2026-11-13

### Neu

- **Rückmeldung geben:** Oben in der Leiste stehen zwei kleine Daumen, einer hoch und einer runter (neben der Glocke). Sie öffnen ein Fenster mit drei Arten:
  - **Fehler melden** – wie bisher, mit Bildschirmfoto und technischen Angaben. Geht an den Betreiber des Portals (Super-Admin).
  - **Idee fürs Portal** – wenn dir etwas fehlt oder etwas einfacher ginge. Mit Name und Seite, ohne Bild und Technik. Lesen der Super-Admin und die Ausbilder.
  - **Lerninhalt besser erklären** (nur Azubis) – wenn etwas im Lernmodul unklar ist oder fehlt. Wer gerade im Lernmodul ist, bekommt die Art und das Thema vorausgewählt. Der Wunsch geht **ohne Namen** an die Ausbilder; gespeichert werden nur Text, Lernmodul, Thema und der Tag.
- **Ausbilder:** neue Seite „Rückmeldungen“ unter „Planung“ mit den Wünschen zu den Lerninhalten (abhaken, löschen) und den Ideen fürs Portal zum Mitlesen. Die Zahl am Menüpunkt zeigt die offenen Wünsche.

### Geändert

- „Fehler melden“ steht nicht mehr im Menü am Namen, sondern im neuen Fenster „Rückmeldung geben“.
- **Super-Admin:** Der Menüpunkt „Fehlermeldungen“ heißt „Rückmeldungen“ und zeigt Fehler und Ideen; bei beidem lässt sich filtern. Die Benachrichtigung im Teams-Kanal kommt auch bei einer neuen Idee. Wünsche zu Lerninhalten sieht der Super-Admin nicht.
- Führung und Handbuch sind angepasst (Kapitel „Rückmeldung geben“, „Rückmeldungen lesen“, „Rückmeldungen bearbeiten“).

## [0.55.1] – 2026-11-13

### Behoben

- **Glocke nach einer Freischaltung:** Wurde der Planer für die Prüfung freigeschaltet, während ein Azubi das Portal offen hatte, führte der Hinweis in der Glocke zu „Seite nicht gefunden“ – erst nach dem Neuladen gab es die Seite. Jetzt fragt das Portal in diesem Fall selbst nach und zeigt den Planer; auch der Menüpunkt erscheint dann. Dasselbe gilt für „Lernen“, wenn es erst im laufenden Betrieb dazukommt.

## [0.55.0] – 2026-11-13

### Geändert

- **Lerninhalte einreichen (Ausbilder):** Die Seite „Lerninhalte“ ist neu geordnet. Jedes Lernmodul hat eine Karte, an der steht, was gerade gilt: „Im Portal“, „Neue Fassung wartet auf Prüfung“ oder „Zurückgegeben“ mit der Rückmeldung. Dort ist auch der Knopf **„Lerninhalte aktualisieren“** – die Kennung muss man dafür nicht mehr tippen. Ein neues Lernmodul hat schon eine Karte, während es geprüft wird. Das Formular für ein neues Lernmodul ist zugeklappt.
- **Verlauf statt Liste:** Die bisherige Liste der Einreichungen ist ein zugeklappter „Verlauf“ – eine Zeile je Schritt (eingereicht, zurückgegeben, hochgeladen) mit Notiz und Rückmeldung. Das gilt auch beim Super-Admin für alles Erledigte; was auf seine Prüfung wartet, steht weiter oben als Karte.
- Für Ausbildungsbeauftragte bleibt die Seite, wie sie war: Sie lesen die Lerninhalte und sehen keine Einreichungen.

## [0.54.6] – 2026-11-13

### Geändert

- **Lernen am Handy:** Die Auswahl oben (Themenfelder, Kompendium, Üben und die Anleitungen für alle Berufe) war kaum als Auswahl zu erkennen, vor allem wenn sie in zwei Zeilen umbricht. Am Handy sind es jetzt umrandete Knöpfe; der gewählte ist farbig gefüllt. Am PC bleibt es bei den Reitern.

## [0.54.5] – 2026-11-13

### Geändert

- **Lernen am Handy:** Breite Tabellen in den Lerninhalten musste man zur Seite rollen. Passt eine Tabelle nicht in die Breite, steht jetzt jede Zeile als Karte untereinander – mit der Spaltenüberschrift über jedem Wert. Am PC und bei schmalen Tabellen bleibt alles wie bisher.

## [0.54.4] – 2026-11-13

### Behoben

- **Begleiter aussuchen:** Die Auswahlpunkte an den Figuren waren viel zu groß und verdeckten einen Teil der Figur. Sie sind jetzt so klein wie üblich und sitzen in der Ecke der Karte.

## [0.54.3] – 2026-11-13

### Geändert

- **Dokumentation auf dem aktuellen Stand:** README, Sicherheitshinweise und Regeln beschrieben an mehreren Stellen einen älteren Stand (zum Beispiel ein Lernmodul „Stufe 3 von 4“, „Planvorlagen“ statt Planbausteine, das Farbschema „oben rechts“). Das ist berichtigt; die Bereiche Urlaub und Lernmodul haben im README eigene Abschnitte. Am Portal selbst ändert sich nichts.
- **Erprobt:** Die Benachrichtigungen per Teams und E-Mail und der Teams-Kanal für Fehlermeldungen laufen mit echten Systemen; die Hinweise „noch nicht erprobt“ dazu sind entfernt.
- **Handbuch durchgesehen:** Mehrere Kapitel nannten einen älteren Stand. Berichtigt sind: was im Kalender-Abo steht (auch genehmigter Urlaub und die Termine aus dem Planer), der Überblick für Azubis (nicht mehr nur „zwei Teile“), die Glocke („Abzeichnung aufgehoben“ fehlte), die Namen der Stellen beim Begleiter, die Stammdaten (Abteilungen, Firmentermine, Lerninhalte für alle Berufe, Einreichen als ZIP-Datei) und die Aufgaben des Super-Admins.

## [0.54.2] – 2026-11-13

### Behoben

- **Bildschirmfotos:** Auf allen Bildern in `docs/bilder/` stand unten der Hinweis „Das Portal wurde aktualisiert“. Die Bilder sind neu erzeugt – ohne den Hinweis.

## [0.54.1] – 2026-11-13

### Behoben

- **Berichte abzeichnen:** Ein aufgeklappter Bericht stand am PC neben seiner Zeile statt darunter, mit einer großen leeren Fläche links. Jetzt klappt er wieder unter der Zeile auf.

### Geändert

- **Bildschirmfotos:** Im Repository liegen jetzt Bildschirmfotos aller Bereiche mit erfundenen Beispieldaten (`docs/bilder/`) – je Rolle, am PC und am Handy.

## [0.54.0] – 2026-11-12

### Behoben

- **Führung ohne Ausbildungsbeginn:** Fehlt im Profil eines Azubis noch der Ausbildungsbeginn, zeigte die Führung trotzdem die Stationen „Auf einen Blick“ und „Alle Wochen“ – obwohl es beides dann noch nicht gibt. Diese Stationen werden jetzt übersprungen.

### Geändert

- **Für die Entwicklung:** Die wichtigsten Abläufe werden jetzt bei jeder Änderung automatisch im Browser durchgespielt (erste Anmeldung, Berichtsheft, Urlaub, Lernen, Planer, Begleiter, Führung jeder Rolle, Handy-Breite ohne Überlauf). Für die Nutzung des Portals ändert sich dadurch nichts.

## [0.53.1] – 2026-11-12

### Behoben

- **Handbuch am Handy und Tablet:** Wer im Handbuch gesucht und dann ein Kapitel angetippt hat, blieb im aufgeklappten Verzeichnis hängen – es schloss sich nicht. Jetzt klappt „Inhalt und Suche“ zu und das Kapitel steht da. Die Zeile zeigt weiter das Suchwort und die Zahl der Treffer; ein Antippen öffnet die Suche wieder.

## [0.53.0] – 2026-11-12

### Neu

- **Anleitungen für alle Berufe unter „Lernen“.** Ausbilder können in den Stammdaten ein Lernmodul als „Lerninhalte für alle Berufe“ festlegen – gedacht für Anleitungen, die in jedem Beruf gelten, zum Beispiel zum strukturierten Arbeiten, zur Vorbereitung auf eine Prüfung und zum Prüfungstag. Alle Azubis sehen es unter „Lernen“ als eigenen Reiter.
- **Nur zum Lesen.** In diesem Bereich gibt es keine Ampel, keine Notizen, kein Üben und keine Abzeichen. Es wird nichts über die Azubis gespeichert.
- **Auch ohne Lernmodul für den Beruf.** Azubis, deren Beruf noch kein Lernmodul hat, bekommen dadurch den Menüpunkt „Lernen“ mit den Anleitungen.
- Die Inhalte kommen wie jedes Lernmodul auf den Server: als Ordner oder als ZIP-Datei über „Lerninhalte einreichen“.

## [0.52.0] – 2026-11-12

### Neu

- **Der Begleiter erinnert.** Der Begleiter der Azubis weist jetzt auf das hin, was ansteht: Der Bericht dieser Woche ist noch nicht eingereicht (ab Donnerstag), Berichte aus vergangenen Wochen fehlen, ein Bericht kam zurück, die Unterschrift fehlt, nächste Woche beginnt die Berufsschule, ein Firmentermin steht in zwei Tagen an, ein Termin für die Prüfung steht an (eine Woche und einen Tag vorher) oder der Urlaub beginnt.
- **Höchstens eine Erinnerung am Tag, jede nur einmal.** Die Erinnerung bleibt als Sprechblase stehen, bis du sie schließt; ein Knopf führt zur passenden Seite. Ans Lernen erinnert der Begleiter nie.
- **Einzeln abschaltbar.** Unter „Konto“ bei „Begleiter“ wählst du, woran er dich erinnert.

## [0.51.0] – 2026-11-12

### Neu

- **Ein Begleiter für Azubis.** Azubis können sich eine kleine Figur aussuchen – Eule, Fuchs, Roboter, Biber oder Pinguin – und ihr einen Namen geben. Am PC sitzt sie unten rechts in der Ecke, am Handy steht ihr Kopf oben neben der Glocke. Sie grüßt einmal am Tag und sagt einen Satz, wenn ein Bericht eingereicht oder Urlaub beantragt wurde.
- **Zubehör über die Ausbildungszeit.** Der Begleiter bekommt neun Teile – vom Ausweis bis zum Abschlusshut –, gleichmäßig verteilt über die Ausbildungszeit des Azubis (bei drei Jahren alle vier Monate eines). Er behält alles. Jedes neue Teil zeigt er einmal mit einer kurzen Animation. Das hängt nur an der Zeit: keine Punkte, keine Serien, kein Vergleich.
- **Freiwillig und privat.** Jeder Azubi entscheidet selbst und kann den Begleiter unter „Konto“ jederzeit aus- und einschalten. Ausbilder, Ausbildungsbeauftragte und Super-Admin sehen nichts davon. Der Super-Admin kann den Begleiter unter „Erscheinungsbild“ für das ganze Portal ausschalten.
- **Führung: neue Stationen.** Die Führung zeigt jetzt auch „Lernen“, den Planer für die Prüfung (wenn freigeschaltet), die Urlaubsanträge, die Lerninhalte und die Benachrichtigungen per Teams und E-Mail. Stationen zu Bereichen, die ein Konto nicht hat, fallen weg.

### Geändert

- Nach der Führung fragt das Portal Azubis einmal, ob sie einen Begleiter wollen.

### Behoben

- **Führung am PC:** Bei hohen Bereichen – zum Beispiel „Auf einen Blick“ oder dem Protokoll – rutschte die Karte der Führung unten aus dem Bild, und „Weiter“ war nicht zu erreichen. Die Karte bleibt jetzt immer vollständig sichtbar.

## [0.50.0] – 2026-11-12

### Geändert

- **Handbuch am Handy und Tablet:** Die Zeile „Inhalt und Suche“ bleibt beim Rollen oben stehen und zeigt, in welchem Kapitel du bist.

### Neu

- **Planer: Hinweis, wenn etwas dazukommt.** Ergänzen die Ausbilder den Planer für die Prüfung – zum Beispiel um einen Punkt in einer Checkliste oder einen Termin –, steht beim Azubi oben „Dein Planer wurde ergänzt“ mit den neuen Punkten. Sie tragen die Marke „neu“, bis der Azubi „Als gesehen merken“ wählt. Seine Eintragungen bleiben.
- **Lerninhalte einreichen: Rückfrage, bevor etwas verloren geht.** Fehlen in einer neuen Fassung Kennungen, die es bisher gab, nennt das Portal sie vor dem Einreichen – denn daran hängen der Lernstand und die Eintragungen im Planer. Dasselbe gilt, wenn die neue Fassung keinen Planer mehr enthält.
- **Lerninhalte einreichen: Hinweis auf doppelte Wege.** Bindet der Betreiber ein Lernmodul schon als Ordner auf dem Server ein, fragt das Portal nach, bevor jemand dasselbe Lernmodul im Portal einreicht. Der Betreiber sieht an der Einreichung, was bestätigt wurde.

## [0.49.0] – 2026-11-12

### Geändert

- **Handbuch mit Inhaltsverzeichnis am linken Rand:** Am PC steht das Inhaltsverzeichnis jetzt links neben dem Text und bleibt beim Rollen sichtbar. Es zeigt, in welchem Kapitel du gerade liest. Auf Tablet und Handy klappst du es über dem Text auf.
- **Kapitel in Gruppen:** Statt einer langen Liste sind die Kapitel geordnet – zum Beispiel „Erste Schritte“, „Ausbildungsplan“, „Berichtsheft“, „Urlaub“, „Lernen und Prüfung“, „Konto und Nachrichten“, „Hilfe“.
- **Jedes Kapitel gleich aufgebaut:** erst ein, zwei Sätze, wozu etwas da ist, dann „So geht's“, „Begriffe“ und „Gut zu wissen“. Einige Titel sagen jetzt deutlicher, worum es geht.
- **Lange Kapitel geteilt:** Wie die Dateien eines Lernmoduls aufgebaut sind, steht jetzt in einem eigenen Kapitel unter „Dateien und Formate“.

### Neu

- **Suche im Handbuch:** Das Suchfeld über dem Inhaltsverzeichnis zeigt nur die Kapitel, in denen dein Wort vorkommt.

## [0.48.0] – 2026-11-12

### Neu

- **Planer für die Prüfung:** Azubis können ihr Prüfungsvorhaben im Portal planen – zum Beispiel das Abschlussprojekt oder das Gesellenstück. Der Planer zeigt den nächsten Termin, Checklisten zum Abhaken, eine Zeitplanung mit geplanten und tatsächlichen Stunden, Fragen zum Üben für das Prüfungsgespräch mit einer Uhr für den Vortrag und ein Feld für Notizen.
- **Für jeden Beruf einstellbar:** Was der Planer enthält, steht im Inhaltspaket des Berufs in der Datei `planer.md` – Name, Termine, Checklisten, Höchststunden, Fragen und Links. Ausbilder reichen sie mit den Lerninhalten ein. Hat ein Beruf keine solche Datei, gibt es für ihn keinen Planer. Das Handbuch erklärt den Aufbau mit Beispiel.
- **Freischalten je Azubi:** Ausbilder schalten den Planer im Profil des Azubis frei. Der Azubi bekommt eine Nachricht und findet den Planer im Menü. Gibt es für den Beruf keinen Planer, ist der Haken gesperrt und sagt, was fehlt.
- **Privat für den Azubi:** Was der Azubi im Planer einträgt, sieht nur er selbst – nicht Ausbilder, Ausbildungsbeauftragte oder der Betreiber des Portals. Ausnahme sind die Termine: Sie stehen im Ausbildungsplan, im Jahreskalender und im abonnierten Kalender. Ändert der Azubi Termine, erfahren es seine Ausbilder und Ausbildungsbeauftragten über die Glocke (und per Teams oder E-Mail, wenn eingeschaltet) – ohne Datum und Inhalt.
- **Aktualisierungen ohne Verlust:** Wird ein Planer überarbeitet, bleiben Haken, Termine und Stichworte der Azubis erhalten, solange die Kennungen der Punkte gleich bleiben. Für umbenannte Kennungen gibt es in der Datei den Abschnitt „Umbenennungen“.

### Geändert

- **Handbuch:** Bei „Lerninhalte für einen Beruf erstellen“ steht jetzt, wie eine Aktualisierung abläuft und warum es je Paket nur einen Weg geben soll (Ordner auf dem Server oder Einreichung im Portal).

## [0.47.0] – 2026-11-12

### Geändert

- **Navigation am PC mit Symbolen:** Die Menüpunkte in der Kopfzeile zeigen jetzt wie am Handy ein Symbol über dem Wort. Die Zahl für Offenes sitzt am Symbol.
- **Jahreskalender ohne Liste der Firmentermine:** Die Liste „Firmentermine“ über dem Kalender entfällt. Die Termine stehen weiter im Kalender selbst – als eigene Zeile und gelbes Band in der Übersicht aller Azubis, als gelber Rand im Kalender eines Azubis. Nur am Handy bleibt die Liste über der Übersicht aller Azubis, weil dort kein Titel im Kalender steht.

### Behoben

- **Knöpfe klebten aneinander:** Zwischen Knöpfen, die nebeneinander stehen (zum Beispiel „Jahreskalender anzeigen“ und „Urlaub beantragen“ im Ausbildungsplan), fehlte an mehreren Stellen der Abstand.
- **Jahreskalender aller Azubis:** Der Kalender zeigte am PC einen überflüssigen senkrechten Rollbalken.

## [0.46.1] – 2026-11-12

### Behoben

- **Jahreskalender aller Azubis:** Firmentermine standen dort nur als Liste über dem Kalender und waren im Kalender selbst nicht zu sehen. Jetzt haben sie oben eine eigene Zeile „Firmentermine“ mit Titel und ziehen sich als gelbes Band durch die Zeile jedes Azubis – auch in den Karten am Handy. Die Legende nennt sie.

## [0.46.0] – 2026-11-12

### Neu

- **Firmentermine für alle.** Ausbilder tragen unter „Stammdaten → Firmentermine“ ganztägige Termine des Betriebs ein, zum Beispiel „Betrieb geschlossen“ oder eine Betriebsversammlung – mit freiem Titel, erstem und letztem Tag und einem freiwilligen Hinweis.
  - Alle sehen sie im Ausbildungsplan in der betroffenen Woche (gelbe Zeile „Firmentermin“) und im Jahreskalender (Liste über dem Kalender; im Kalender eines Azubis zusätzlich ein gelber Rand am Tag).
  - Es ist nur eine Übersicht: Firmentermine stehen nicht im Berichtsheft, ziehen keinen Urlaub ab und lösen keine Benachrichtigung aus.
  - Vergangene Termine stehen in den Stammdaten eingeklappt.

## [0.45.0] – 2026-11-12

### Neu

- **Fotos und Dateien an Berichten.** Azubis können an einen Bericht Bilder, PDF und Office-Dateien hängen – zum Beispiel ein Foto vom fertigen Werkstück.
  - Wer Tag für Tag schreibt, hängt sie an den jeweiligen Tag. Sonst gehören sie zum ganzen Bericht (neuer Teil „Fotos und Dateien“).
  - Am Handy und Tablet öffnet „Foto aufnehmen“ direkt die Kamera.
  - Erlaubt: JPG, PNG, GIF, WebP, HEIC, PDF, DOCX, XLSX, PPTX, ODT, ODS, ODP. Je Datei höchstens 5 MB, je Bericht höchstens 12 Anhänge. Große Fotos werden vor dem Hochladen verkleinert.
  - Alte Office-Formate und Dateien mit Makros werden nicht angenommen.
  - Ein Anhang wird sofort gespeichert und sofort gelöscht – ohne „Speichern“.
  - Ausbilder und Ausbildungsbeauftragte sehen die Anhänge unter dem Bericht, sobald er eingereicht ist. Ändern kann sie nur der Azubi, solange der Bericht nicht eingereicht ist.
  - Im Ausdruck und im PDF des Berichtshefts stehen Anhänge nicht.
- **Für den Betrieb:** Die Anhänge liegen in der Datenbank. Sie wächst dadurch – bitte beim Speicherplatz und bei den Sicherungen einplanen.

## [0.44.2] – 2026-11-12

### Neu

- **Für den Betrieb mit Docker:** Adresse und Port, unter denen das Portal auf dem Server erreichbar ist, lassen sich in der `.env` einstellen – `BIND_ADRESSE` und `BIND_PORT`. Ohne Angabe bleibt es bei `127.0.0.1:3000`. Eine eigene `docker-compose.override.yml` ist dafür nicht mehr nötig; wer schon eine hat, kann sie behalten. Für Nutzer des Portals ändert sich nichts.

## [0.44.1] – 2026-11-12

### Geändert

- **Lernmodul: Cheatsheets stehen offen da.** Sie müssen nicht mehr an jedem Unterthema aufgeklappt werden – ein Themenfeld liest sich von oben nach unten.
- **Unterthemen sind deutlicher voneinander getrennt:** Jedes hat eine Nummer und einen abgesetzten Kopf mit Titel und Ampel, dazu mehr Abstand zum nächsten. Das gilt auch in der Leseansicht für Ausbilder und Beauftragte.
- „Meine Notiz“, Lösungswege und das Zusatzwissen klappen weiterhin auf.

## [0.44.0] – 2026-11-12

### Neu

- **Berichtsheft mit Einträgen je Tag.** Ausbilder wählen die Form des Berichtshefts: wie bisher die Woche im Ganzen – oder Tag für Tag. Das geht für den ganzen Betrieb unter „Stammdaten → Betrieb“ und für einzelne Azubis abweichend im Profil des Azubis.
  - In der Tagesform hat jeder Tag von Montag bis Freitag einen eigenen Kasten. Darin trägt der Azubi Zeilen für Betrieb, Unterweisung oder Berufsschule ein, jeweils mit Stunden.
  - Jeder Tag zeigt seine Stunden; „Deine Woche“ zeigt zusätzlich, welche Tage noch leer sind.
  - Samstag und Sonntag lassen sich bei Bedarf einblenden. Abwesenheit steht als Hinweis am Tag.
  - Ansicht, Ausdruck und PDF sind in der Tagesform ebenfalls nach Tagen geordnet.
  - Es bleibt ein Bericht je Woche mit einer Unterschrift und einer Abzeichnung.
- Die Wahl gilt für Berichte, die ab dann begonnen werden. Schon gespeicherte Berichte behalten ihre Form. Vorgabe ist die bisherige Wochenform – ohne Umstellen ändert sich nichts.
- Azubis sehen unter „Konto → Meine Ausbildung“, welche Form für sie gilt.
- Stunden lassen sich wie bisher in Viertelstunden eintragen (0,25).

## [0.43.0] – 2026-11-12

### Neu

- **Anrede in der Mail an die Personalstelle:** Unter „Stammdaten → Betrieb“ tragen Ausbilder ein, wie die Mail beginnt – zum Beispiel „Hallo Kim“ oder „Guten Tag Frau Beispiel“. Ohne Angabe bleibt es bei „Guten Tag“. Das gilt auch für die Testmail.

## [0.42.0] – 2026-11-12

### Geändert

- **Mail an die Personalstelle ist jetzt gestaltet** – wie die Benachrichtigungen: oben „Ausbildungsportal“, Name und Logo des Betriebs, darunter deutlich „Urlaub genehmigt“ oder „Urlaub storniert“ und die Angaben als Übersicht. Der Inhalt ist derselbe wie bisher; Bemerkung und Begründung gehen weiterhin nicht mit. Auch die Testmail sieht so aus.
- Die Personalstelle wird mit „Guten Tag,“ angesprochen: Das Portal kennt dort nur eine Adresse, keine Person.

## [0.41.1] – 2026-11-12

### Geändert

- **Regeln für die Mitarbeit:** Bei jeder neuen Funktion wird jetzt geprüft, ob sie eine Benachrichtigung braucht (Glocke, Teams, E-Mail). Das steht in den Bedienregeln, in `CONTRIBUTING.md`, `CLAUDE.md` und in der Checkliste für Pull Requests. Am Portal selbst ändert sich nichts.

## [0.41.0] – 2026-11-12

### Geändert

- **Benachrichtigungen per Teams und E-Mail sind jetzt gestaltet.**
  - Oben stehen „Ausbildungsportal“, der Name des Betriebs und das Logo.
  - Die Nachricht spricht die Person mit ihrem Vornamen an („Hallo Petra,“). Andere Namen und Inhalte stehen weiterhin nicht darin.
  - Vor jeder Zeile steht ein farbiger Punkt: grün für erledigt, gelb für „wartet auf dich“, rot für „bitte ansehen“.
  - Der Knopf „Im Portal öffnen“ führt direkt zur passenden Seite (Abzeichnen, Berichtsheft, Urlaub), wenn es nur um einen Bereich geht.
  - Die E-Mail kommt gestaltet an – mit einer reinen Textfassung für Mailprogramme, die das nicht anzeigen.
- **Für den Betrieb:** Für das Logo in der Teams-Karte muss das Portal aus dem Internet erreichbar sein. Sonst ist nichts einzurichten.

## [0.40.0] – 2026-11-12

### Neu

- **Benachrichtigungen per Teams und E-Mail** – zusätzlich zur Glocke. Azubis, Ausbildungsbeauftragte und Ausbilder stellen unter „Konto“ selbst ein, wofür sie eine Nachricht bekommen: getrennt für Berichtsheft, Urlaub und Ausbildungsplan, jeweils per Teams, per E-Mail, beides oder gar nicht. Anfangs ist alles aus.
  - Verschickt wird nur, was die Person auch in der Glocke sieht – nie die eigene Handlung.
  - In den Nachrichten stehen **keine Namen und keine Inhalte**, nur was passiert ist („Ein Bericht für KW 46 wurde eingereicht“) und ein Link ins Portal.
  - Was kurz nacheinander passiert, kommt nach etwa drei Minuten als eine Nachricht.
  - „Testnachricht senden“ zeigt, ob und wie die Nachricht ankommt.
  - Ist ein Weg im Portal nicht eingerichtet, sind seine Haken gesperrt und der Grund steht darunter.
  - Gespeichert wird nur die Auswahl; einen Verlauf verschickter Nachrichten gibt es nicht.
- **Für den Betrieb:** Teams braucht einen eigenen Workflow und die neue Einstellung `TEAMS_CHAT_WEBHOOK_URL`; E-Mail nutzt den vorhandenen Mailserver (`SMTP_…`). Die Anleitung steht im README unter „Benachrichtigungen per Teams und E-Mail“. Ohne Einrichtung ändert sich nichts.

## [0.39.3] – 2026-11-11

### Neu

- **Gestaltungsübersicht** (`docs/gestaltung.md`): Farben, Schrift, Abstände und die vorhandenen Bausteine (Knöpfe, Karten, Meldungen, Marken, Formulare) an einer Stelle – für alle, die am Portal mitarbeiten. Am Portal selbst ändert sich nichts.

## [0.39.2] – 2026-11-11

### Neu

- **Vorlage für Pull Requests:** Wer eine Änderung einreicht, bekommt die Checkliste (Bedienregeln, Handbuch, Handy, Rechte, neue Daten über Personen) automatisch vorgelegt.
- **Prüfung der Versionsnummer:** Ein Test stellt sicher, dass die Version in `package.json`, `README.md` und `docs/entra-einrichtung.md` gleich ist und oben in den Versionshinweisen steht. Am Portal selbst ändert sich nichts.

## [0.39.1] – 2026-11-11

### Neu

- **Regeln für die Mitarbeit:** `CONTRIBUTING.md` beschreibt Ablauf, Bedienung, Rechte, Datenschutz und Urheberrecht für alle, die am Portal mitarbeiten. `CLAUDE.md` enthält dieselben Regeln als Arbeitsanweisung für Claude Code. Am Portal selbst ändert sich nichts.

### Behoben

- `docs/iso-9241.md` nannte die Rückfrage bei der Zurück-Taste des Browsers noch als offen; sie gibt es seit 0.16.0.

## [0.39.0] – 2026-11-11

### Geändert

- **Ausbildungsplan: Einsätze in einer Abteilung sind besser zu erkennen.**
  - In der ersten Woche steht über dem Einsatz ein gelber Streifen „Neue Abteilung“ mit der Dauer. Die Karte zeigt die Marke „Abteilung“, die Beauftragten und die Stellvertretung (heller Kreis, zusätzlich als Text) und den Fortschritt („Woche 1 von 4“).
  - In den Folgewochen steht der Einsatz als eine Zeile mit Fortschritt und Beauftragten – der Plan wird kürzer und ruhiger.
  - Das Jahresband links zeigt Wochen in einer Abteilung grün; darunter steht beim aufgeklappten Ausbildungsjahr die Liste „Abteilungen“ in zeitlicher Reihenfolge, mit „Noch nicht geplant“ für freie Wochen ab heute. Ein Klick springt zur Woche.
  - Am Handy und Tablet (dort gibt es keine Seitenleiste) steht die Liste zum Aufklappen über den Wochen.
  - Azubis sehen dieselbe Darstellung mit „Deine Ansprechpersonen“.
- **Einsatz anlegen:** Sobald eine Abteilung gewählt ist, verschwinden das Feld „Zuständig“ und der Haken „dem Azubi zuweisen“ – zuständig sind die Beauftragten der Abteilung.
- Einsätze ohne Abteilung sehen aus wie bisher.

## [0.38.0] – 2026-11-11

### Neu

- **Abteilungen.** In den Stammdaten legen Ausbilder Abteilungen an – mit Beauftragten (Ausbildungsbeauftragte oder Ausbilder) und freiwilliger Stellvertretung.
- **Einsatz in einer Abteilung:** Im Ausbildungsplan und in der Sammelplanung lässt sich bei einem Einsatz die Abteilung wählen; der Titel wird vorgeschlagen. Einsätze ohne Abteilung (freier Text) bleiben möglich.
- **Automatisch zuständig:** Für die Dauer des Einsatzes sind die Beauftragten und die Stellvertretung der Abteilung dem Azubi zugewiesen – mit denselben Rechten wie eine Zuweisung von Hand (Plan und Berichte sehen, Berichte dieser Wochen abzeichnen, Urlaub bestätigen). Die Stellvertretung ist immer mit zuständig.
- Die Zuweisungen folgen dem Plan: Zeitraum, Abteilung oder Personen geändert – sie ändern sich sofort mit; Einsatz gelöscht – sie enden. Im Profil des Azubis stehen sie unter „Aus Einsätzen in Abteilungen (automatisch)“. Zuweisungen von Hand bleiben daneben bestehen.
- **Urlaub:** Aus einer Abteilung genügt eine Bestätigung, von einem Beauftragten oder der Stellvertretung. Wer von Hand zugewiesen ist, bestätigt weiterhin selbst. Der zuständige Ausbilder steht nicht mehr unter den Bestätigenden – er entscheidet ohnehin.
- Handbuch (Ausbilder, Beauftragte): Kapitel „Abteilungen und Einsätze“; Urlaubskapitel ergänzt.
- **Teams:** Reicht ein Ausbilder Lerninhalte ein, erscheint ein Hinweis im selben Teams-Kanal wie die Fehlermeldungen (`FEHLER_WEBHOOK_URL`) – mit Lernmodul, Umfang und Link zur Prüfung, ohne Namen.

### Behoben

- Seite „Lerninhalte“: Zwischen der Liste der Lernmodule und dem Kasten „Lerninhalte einreichen“ fehlte der Abstand.

## [0.37.0] – 2026-11-11

### Neu

- **Üben im Lernmodul** (neuer Reiter unter „Lernen“): Karteikarten und Quiz. Beides entsteht aus den Kernbegriffen und Prüfungsfragen der Cheatsheets – für jedes Lernmodul, ohne zusätzliche Inhalte.
- **Karteikarten** als Lernkartei mit fünf Fächern: Gewusste Karten kommen nach 1, 3, 7, 14 und 30 Tagen wieder, nicht gewusste sofort. Je Themenfeld oder aus allen; eine Runde hat höchstens 20 Karten.
- **Quiz je Unterthema** (ab drei Kernbegriffen): zu einer Erklärung den passenden Begriff aus vier Vorschlägen wählen, mit Rückmeldung nach jeder Antwort. Bestanden ab 80 Prozent; der Server wertet die vollständige Runde.
- **Abzeichen Silber, Gold und Meister sind jetzt erreichbar:** Silber = Quiz zur Hälfte der Unterthemen bestanden, Gold = alle, Meister = alle noch einmal fehlerfrei, frühestens eine Woche nach dem Bestehen. Bronze (Ampel und Zusatzwissen) bleibt Voraussetzung.
- Gezählt werden nur Unterthemen mit Quiz. Hat ein Themenfeld kein Quiz, ist dort Bronze die höchste Stufe und das steht am Schild.
- Handbuch (Azubi): Kapitel „Üben mit Karteikarten und Quiz“; „Abzeichen sammeln“ ergänzt.
- Übungsergebnisse sind privat wie der übrige Lernstand.

## [0.36.0] – 2026-11-11

### Neu

- **Lerninhalte einreichen.** Ausbilder laden ein Inhaltspaket als ZIP-Datei im Portal hoch (Seite „Lerninhalte“): Kennung, Datei, auf Wunsch eine Notiz. Das Portal liest das Paket sofort ein; mit Fehlern nimmt es nichts an und zeigt sie mit Datei und Zeile.
- **Status der Einreichung:** „Eingereicht – wird geprüft“ → „Zurückgegeben“ (mit Rückmeldung des Super-Admins) oder „Hochgeladen“ (mit freiwilligem Kommentar). Solange sie offen ist, kann der Ausbilder sie zurückziehen.
- **Super-Admin:** neue Seite „Lerninhalte“ mit Zahl am Menüpunkt. Er lädt die ZIP-Datei zur Durchsicht herunter, gibt die Einreichung zurück oder lädt sie hoch. Hochgeladene Pakete gelten sofort; ein vorhandenes Lernmodul mit derselben Kennung wird ersetzt, der Lernstand der Azubis bleibt.
- Hochgeladene Pakete liegen im Datenordner unter `lerninhalte/` (beschreibbar und in der Datensicherung). Der Ordner `LERN_DIR` bleibt nur lesend; bei gleicher Kennung gilt das hochgeladene Paket.
- Ausbildungsbeauftragte sehen auf der Seite „Lerninhalte“ den Hinweis, sich für Ergänzungen an einen Ausbilder zu wenden.
- Handbuch: „Lerninhalte für einen Beruf erstellen“ beschreibt das Einreichen; neues Kapitel „Lerninhalte prüfen und hochladen“ für den Super-Admin.

### Geändert

- Konto: Der Abschnitt „Profilbild“ steht jetzt bei allen Konten, die sich über Microsoft anmelden. Sind Profilbilder im Portal nicht eingeschaltet, ist der Haken gesperrt und der Text sagt, warum. Bisher fehlte der Abschnitt dann ganz.

### Behoben

- Urlaub: Die Knöpfe „Antrag ablehnen“ und „Urlaub stornieren“ im Begründungsfeld hatten rote Schrift auf blauem Grund und waren schlecht lesbar. Sie sind jetzt rot mit weißer Schrift.

### Sicherheit

- ZIP-Dateien liest das Portal mit einem eigenen, engen Leser: höchstens 15 MB, 600 Dateien und 40 MB entpackt; keine verschlüsselten Archive; Dateinamen mit „..“ oder absolutem Pfad werden abgelehnt; es wird nie mehr entpackt, als das Archiv ankündigt. Übernommen werden nur die Dateiarten eines Inhaltspakets.

## [0.35.0] – 2026-11-11

### Neu

- **Profilbild aus Microsoft Entra (freiwillig).** Mit `ENTRA_PROFILBILD=true` holt das Portal bei jeder Entra-Anmeldung das Profilbild der Person aus Microsoft 365 (klein, 96 × 96) und zeigt es dort, wo sonst die Anfangsbuchstaben stehen: am Namen oben rechts, auf den Azubi-Karten und beim Abzeichnen.
- **Abschaltbar für jede Person:** Unter „Konto“ steht „Mein Profilbild aus Microsoft 365 anzeigen“. Wer den Haken herausnimmt, dessen Bild wird sofort gelöscht und nicht wieder geholt.
- Sichtbar ist ein Bild für die Person selbst und für Ausbilder und Beauftragte, die diesen Azubi sehen dürfen – nicht für andere Azubis, nicht für den Super-Admin.
- Die Anmeldung hängt nicht am Bild: Antwortet Microsoft Graph nicht oder liefert kein Bild, gelingt sie trotzdem; der Grund steht im Log.
- Handbuch: Kapitel „Profilbild“ für Azubis, Ausbilder und Beauftragte.

### Wichtig für den Betrieb

- Die Funktion ist **aus**, solange `ENTRA_PROFILBILD` nicht gesetzt ist. Vor dem Einschalten braucht die App-Registrierung die delegierte Berechtigung **User.Read** (Microsoft Graph) mit Zustimmung – sonst fragt Microsoft jede Person bei der Anmeldung nach einer Zustimmung oder lehnt die Anmeldung ab. Die Schritte stehen in `docs/entra-einrichtung.md`.

## [0.34.0] – 2026-11-11

### Neu

- **Lerninhalte ansehen (Ausbilder und Ausbildungsbeauftragte).** Unter „Lerninhalte“ lesen sie, was die Azubis im Lernmodul lernen: Themenfelder, Cheatsheets, Zusatzwissen und Kompendium – für alle Lernmodule auf dem Server, auch solche, die noch für keinen Beruf eingeschaltet sind. An jedem Lernmodul steht, für welche Berufe es gilt.
- Die Ansicht ist nur zum Lesen: keine Ampel, keine Notizen, keine Abzeichen. **Den Lernstand einzelner Azubis zeigt sie nicht** – der bleibt privat.
- Ausbilder finden den Punkt im Menü „Planung“, Beauftragte in der Hauptleiste (am Handy unter „Mehr“).
- Handbuch (Ausbilder, Beauftragte): Kapitel „Lerninhalte ansehen“.

## [0.33.0] – 2026-11-11

### Neu

- **Abzeichen im Lernmodul.** In jedem Themenfeld sammeln Azubis ein Schild in sechs Stufen (Holz, Stein, Bronze, Silber, Gold, Meister) – eigene Zeichnung, jede Stufe mit eigenem Material und einem zusätzlichen Zeichen (Winkel, Lorbeer, Krone, Strahlen).
- Jetzt erreichbar: **Holz** (bei einem Unterthema steht die Ampel auf Gelb oder Grün), **Stein** (bei der Hälfte), **Bronze** (bei allen, und das Zusatzwissen ist gelesen). Silber, Gold und Meister sind für bestandene Übungen vorgesehen und stehen grau da, bis das Lernmodul Übungen hat.
- Unter jedem Schild steht, was bis zur nächsten Stufe fehlt. Ein neues Abzeichen zeigt das Portal einmal groß an.
- **Rang** auf der Seite „Lernen“: die Stufe, die in mindestens der Hälfte der Themenfelder erreicht ist. „Alle Stufen“ erklärt die Leiter.
- Ein erreichtes Abzeichen bleibt, auch wenn eine Ampel zurückgestellt wird oder Inhalte dazukommen. Wer schon vorher gelernt hat, bekommt seine Abzeichen beim Öffnen von „Lernen“ gutgeschrieben.
- **Privat:** Abzeichen sieht nur der Azubi selbst – wie den ganzen Lernstand. Es gibt keine Rangliste und keinen Vergleich.
- Handbuch (Azubi): Kapitel „Abzeichen sammeln“.

## [0.32.0] – 2026-11-11

### Neu

- **Mail an die Personalstelle.** Sobald ein Urlaub genehmigt oder ein genehmigter Urlaub storniert wurde, schickt das Portal eine kurze Mail an die Personalstelle: Name, Zeitraum, Arbeitstage, wer bestätigt und entschieden hat. Die Bemerkung des Azubis und die Begründung einer Stornierung gehen nicht mit. Die Personalstelle braucht kein Konto.
- Stammdaten → Betrieb: Feld „Mail-Adresse der Personalstelle“ und Knopf „Testmail an die Personalstelle senden“. Der Knopf ist gesperrt und erklärt, solange kein Mailserver eingerichtet ist oder die Adresse fehlt.
- Versand über den Mailserver des Betriebs (SMTP): neue Einstellungen `SMTP_HOST`, `SMTP_ABSENDER`, `SMTP_PORT`, `SMTP_SICHERHEIT`, `SMTP_BENUTZER`, `SMTP_PASSWORT` in der `.env` (README: „Mail an die Personalstelle“). Ohne `SMTP_HOST` verschickt das Portal nichts. Das Passwort geht nie unverschlüsselt über das Netz, das Zertifikat des Mailservers wird geprüft.
- **Die Genehmigung gilt auch, wenn die Mail nicht rausgeht.** Am Antrag sieht der zuständige Ausbilder, ob die Personalstelle informiert ist – sonst den Grund und den Knopf „Mail an die Personalstelle senden“. Das gilt auch für Urlaub, der vor dieser Version genehmigt wurde.
- Handbuch: Urlaubsanträge und Stammdaten ergänzt.

## [0.31.0] – 2026-11-11

### Neu

- **Urlaub beantragen.** Azubis stellen ihren Urlaubsantrag im Portal (Menüpunkt „Urlaub“, Knopf im Ausbildungsplan). Ablauf in zwei Stufen: Alle, denen der Azubi im Zeitraum zugewiesen ist (Ausbildungsbeauftragte, Ausbilder als Vertretung), **bestätigen** – danach **genehmigt** der zuständige Ausbilder. Ist niemand zugewiesen, liegt der Antrag sofort beim Ausbilder. Steht eine Bestätigung aus, kann der Ausbilder nach einer Rückfrage trotzdem entscheiden; das steht dann im Verlauf.
- Ablehnen (beide Stufen) und Stornieren (Ausbilder, nach der Genehmigung) nur mit Begründung, die der Azubi liest. Der Azubi kann einen offenen Antrag zurückziehen. Jeder Schritt steht mit Name und Zeit im Verlauf des Antrags.
- **Urlaubskonto je Kalenderjahr:** Anspruch, genehmigt, beantragt, noch frei. Den Anspruch trägt der Ausbilder im Profil unter „Urlaubstage im Jahr“ ein. Gezählt werden Arbeitstage: Montag bis Freitag ohne die Feiertage des Bundeslands aus den Stammdaten.
- **Hinweise statt Sperren:** Liegt im Zeitraum Berufsschule oder eine Prüfung oder reichen die freien Tage nicht, warnt das Portal – beim Beantragen und beim Entscheiden. Beantragen und genehmigen lässt sich trotzdem.
- Genehmigter Urlaub steht von selbst im **Jahreskalender**, als Abwesenheit im **Bericht der Woche** und im **Kalender-Abo** des Azubis. Beantragter Urlaub steht im Jahreskalender gestreift („Urlaub?“).
- Für Ausbilder und Beauftragte: Seite „Urlaubsanträge“ (zuerst, was auf sie wartet), Zahl am Menüpunkt, Kachel auf der Startseite, Urlaubskonto und Anträge je Azubi. Die Glocke meldet Anträge, Bestätigungen und Entscheidungen.
- Handbuch: Kapitel „Urlaub beantragen“ (Azubi) und „Urlaubsanträge“ (Ausbilder, Beauftragte); Jahreskalender, Profil und Glocke ergänzt.

### Geändert

- Jahreskalender: Urlaub kommt jetzt aus genehmigten Anträgen und – wie bisher – aus eingereichten Berichten. Damit sehen Ausbilder geplanten Urlaub schon vorher.

### Noch offen

- Die **Mail an die Personalstelle** nach Genehmigung und Storno folgt mit Version 0.32.0.
- Bewusst nicht enthalten: halbe Tage, Resturlaub aus dem Vorjahr, andere Abwesenheiten (Krankheit, Sonderurlaub).

## [0.30.1] – 2026-11-11

### Geändert

- **Berichtsheft am Handy:** Über der Liste stehen zwei klar getrennte Gruppen mit Überschrift – „Wochen anzeigen“ (Filter als gleich breite Knöpfe in zwei Spalten) und „Ganzes Berichtsheft“ („Berichtsheft drucken …“ über die ganze Breite, das PDF-Symbol rechts daneben). Die Knöpfe einer Woche stehen links beieinander.
- **Jahreskalender für Ausbilder und Beauftragte am Handy:** statt der breiten Tabelle je Azubi eine Karte – oben das Jahr als schmale Leiste, darunter „Jetzt und als Nächstes“ als Text (Art, Zeitraum, Titel); „Ganzes Jahr“ klappt alle Einträge der Reihe nach auf. Nichts mehr zum seitlichen Wischen. Am PC bleibt die Tabelle mit Balken.
- Tablet: Die Knöpfe einer Berichtszeile brechen um, statt die Seite breiter als den Bildschirm zu machen.

## [0.30.0] – 2026-11-11

### Geändert

- **Entwürfe gehören dem Azubi allein.** Ausbilder und Ausbildungsbeauftragte sehen einen Bericht erst, wenn er eingereicht ist. Bis dahin steht die Woche bei ihnen als „fehlt“ – in der Liste, in der Einzelansicht, auf der Karte des Azubis, im Ausdruck und im PDF. Zieht der Azubi einen Bericht zurück, ist er wieder nur für ihn sichtbar. Zurückgegebene Berichte bleiben sichtbar. Bisher lieferte das Portal Entwürfe mit aus, obwohl das Handbuch den Azubis „den Entwurf siehst nur du“ zusagte.
- Jahreskalender: Urlaub aus einem Bericht sehen Ausbilder und Beauftragte erst, wenn der Bericht eingereicht ist.
- **Berichtsheft drucken und PDF: Vorgabe ist „Nur abgezeichnete“.** „Auch nicht abgezeichnete“ lässt sich bewusst dazuwählen. Die Abkürzung (Symbol) lädt nur abgezeichnete Berichte und ist gesperrt, solange es keinen gibt.
- **Nicht abgezeichnete Berichte sind unübersehbar gekennzeichnet:** Quer über die Seite steht „Entwurf“ bzw. „Nicht abgezeichnet“ – am Bildschirm, im Ausdruck und im PDF (auch auf Fortsetzungsseiten). Das Deckblatt nennt abgezeichnete und nicht abgezeichnete Berichte getrennt.

## [0.29.4] – 2026-11-11

### Neu

- Handbuch (Ausbilder): Kapitel „Lerninhalte für einen Beruf erstellen“ – Vorgehen, Aufbau des Ordners, Beispiel einer Themen-Datei, Regeln und Hinweise zu Urheberrecht und Kennungen. Es sagt ausdrücklich: Den fertigen Ordner bekommt der Betreiber des Portals, der ihn auf dem Server ablegt. Link dorthin beim Feld „Lernmodul“ in den Stammdaten.

## [0.29.3] – 2026-11-11

### Geändert

- Berichtsheft: Der Knopf heißt jetzt „Berichtsheft drucken …“ statt „Berichtsheft als PDF …“ – er führt zur Seite, auf der man das Heft druckt oder als PDF herunterlädt. Das Symbol daneben bleibt die Abkürzung zum PDF. Seitentitel und Handbuch entsprechend.

## [0.29.2] – 2026-11-11

### Geändert

- Lernmodul: Vor dem Umstellen der Ampel fragt das Portal nach („Ampel umstellen? … steht auf „Offen“ und wechselt auf „Sicher““). Erst nach der Bestätigung wird gespeichert. Die Meldung nach dem Speichern entfällt – die Ampel zeigt den neuen Stand.

## [0.29.1] – 2026-11-11

### Geändert

- Berichtsheft: Der Knopf „Berichtsheft als PDF …“ ist jetzt gefüllt und trägt ein Symbol – er hebt sich von den Filtern daneben ab. Die drei Punkte zeigen: Es folgt die Seite mit der Auswahl.
- **Abkürzungen als Symbol:** Links daneben lädt ein Symbol-Knopf das ganze Berichtsheft sofort als PDF (alle Berichte, mit Deckblatt). In jeder Woche mit Bericht lädt ein Symbol-Knopf den Bericht dieser Woche als PDF. Was der Knopf tut, steht im Tooltip und für Vorleseprogramme.

## [0.29.0] – 2026-11-11

### Neu

- **Berichtsheft als PDF – direkt vom Server.** „PDF herunterladen“ erzeugt die Datei im Portal und der Browser speichert sie, ohne Druckfenster. Im Berichtsheft für das ganze Heft (Deckblatt, Auswahl „alle / nur abgezeichnete“, Ausbildungsjahr), am einzelnen Bericht über „Als PDF herunterladen“.
- Das PDF enthält Kopf, Tätigkeiten, Stunden, Abwesenheit, Summe und die Unterschriften; das Logo des Betriebs steht auf dem Deckblatt und blass hinter den Unterschriften. Lange Berichte laufen auf der nächsten Seite weiter („Fortsetzung“), unten steht „Seite … von …“. Nicht abgezeichnete Berichte tragen einen Vermerk.
- Schnittstelle `GET /api/azubis/:id/berichtsheft.pdf` (`nur=abgezeichnet`, `jahr=`, `deckblatt=0`, `woche=`) – dieselben Rechte wie beim Lesen der Berichte.
- Ohne neue Abhängigkeit: Ein kleiner eigener PDF-Schreiber (`server/pdf.ts`) setzt Text, Linien, Unterschriften und Bilder (PNG, JPEG).

### Geändert

- Das Drucken über das Druckfenster bleibt als zweiter Knopf („Berichtsheft drucken“, „Bericht drucken“).
- Handbuch: Kapitel „Berichte und Berichtsheft: PDF herunterladen oder drucken“ neu gefasst.

### Bekannte Grenzen

- Schrift im PDF ist Helvetica mit dem Zeichensatz Windows-1252: Alle deutschen Zeichen stimmen; Zeichen außerhalb davon (z. B. Emojis) erscheinen als „?“. Die Schrift ist nicht eingebettet – das PDF ist damit kein PDF/A.
- Ein Logo im Format WebP kann das PDF nicht aufnehmen; es entsteht dann ohne Logo. PNG und JPEG gehen.

## [0.28.0] – 2026-11-11

### Entfernt

- **Die „Übersicht“ (26 Wochen) entfällt.** Der Jahreskalender zeigt dasselbe über das ganze Jahr. Weg sind der Menüpunkt, die Seite samt den Karten „Diese Woche“ und „Nächste Woche“, die Schnittstelle `GET /api/uebersicht` und das Handbuch-Kapitel dazu.

### Geändert

- Startseite der Ausbilder und Beauftragten: Die dritte Kachel führt zum Jahreskalender.
- Führung: Der Schritt „Wer ist wann wo?“ zeigt den Jahreskalender.
- Der Jahreskalender steht am Handy wieder in der Leiste unten („Jahr“).
- Bausteine importieren: Die Angabe `abWoche` darf in der Datei fehlen – dann beginnt der Eintrag in der Startwoche (Woche 1), passend zum Formular, das „Beginnt in Woche“ nur bei Bedarf zeigt. Das Handbuch erklärt den Zusammenhang.

## [0.27.0] – 2026-11-11

### Neu

- **Jahreskalender** für Azubis, Ausbilder und Ausbildungsbeauftragte – ein Kalenderjahr auf einer Seite, nur zum Lesen, mit Blättern zwischen den Jahren.
  - **Azubi:** im Ausbildungsplan über „Jahreskalender anzeigen“. Monate als Spalten, Tage 1–31 als Zeilen: Berufsschule, Einsätze, Prüfungen, Urlaub (laut Berichtsheft), Feiertage, Schulferien und die eigenen Termine.
  - **Ausbilder und Beauftragte:** eigener Menüpunkt „Jahreskalender“ (am Handy unter „Mehr“). Monate als Spalten, je Azubi eine Zeile mit Balken für Berufsschule, Einsätze und Urlaub, Markierung für Prüfungen, Schulferien und „heute“; nach Ausbildungsjahr geordnet. Ein Klick auf den Namen zeigt den Kalender dieses Azubis Tag für Tag.
  - Es gelten dieselben Rechte wie überall: Ausbilder sehen ihre Azubis, Beauftragte die zugewiesenen. Private Termine eines Azubis stehen nur in seinem eigenen Kalender.
- Schnittstelle `GET /api/jahreskalender?jahr=&azubi=`.
- Handbuch: Kapitel „Den Jahreskalender lesen“ für Azubis sowie für Ausbilder und Beauftragte.

### Geändert

- Kopfzeile am PC: Die Menüpunkte stehen etwas enger, damit auch sieben Punkte passen. Neben einem Logo des Betriebs entfällt der Schriftzug „Ausbildungsportal“; in schmalen Fenstern (unter 1232 px) stehen nur Zeichen bzw. Logo und am Konto-Knopf nur die Initialen.
- Handy: Menüpunkte, die nicht in die Leiste unten passen, stehen unter „Mehr“ → „Weitere Bereiche“.

## [0.26.0] – 2026-11-11

### Neu

- **Berichtsheft als PDF:** Aus „Alle Berichte drucken“ wird „Berichtsheft als PDF oder drucken“. Die Seite baut aus den gewählten Berichten ein Dokument – mit Deckblatt (Name, Beruf, Betrieb, Ausbilder, Zeitraum, Zahl der Berichte, Logo), Auswahl nach „alle / nur abgezeichnete“ und Ausbildungsjahr. Gespeichert wird über „Als PDF speichern“ im Druckfenster; als Dateiname schlägt der Browser „Berichtsheft <Name> <Zeitraum>“ vor.
- **Logo hinter den Unterschriften:** Im Ausdruck (und im PDF) steht das Logo des Betriebs blass hinter beiden Unterschriften, wenn eines hinterlegt ist. Am Bildschirm bleibt es unsichtbar.
- **Handbuch (Ausbilder): „Bausteine importieren: Aufbau der Datei“** – ausführlich mit Beispiel, allen Angaben, Grenzen, JSON-Regeln und dem Verhalten bei Fehlern. Link dorthin beim Knopf „Importieren“.

### Geändert

- **Führung:** Der Schritt „Deine Azubis“ zeigt jetzt immer auf den Bereich mit den Azubis – auch wenn noch kein Azubi zugeordnet ist (bisher sprang er dann auf die Begrüßung).
- **Führung:** Jede Karte nennt die Seite, auf der der Schritt spielt. Wechselt die Führung die Seite, steht dort hervorgehoben „→ Neue Seite: …“, und der Menüpunkt der neuen Seite ist zusätzlich umrandet.

## [0.25.0] – 2026-11-11

### Neu

- **Lernmodul: Zusatzwissen.** Unten im Themenfeld steht das Zusatzwissen des Inhaltspakets: Texte mit Grafiken, Tabellen und Schritten, Checklisten, Vergleiche als Karten und **Abläufe Schritt für Schritt** (Geräte in einer Reihe, ein Paket wandert; weiter per Knopf oder von selbst mit wählbarem Tempo).
- Zusatzwissen ist freiwillig und zählt nicht zur Ampel. Der Azubi kann es als „Gelesen“ abhaken – privat wie der übrige Lernstand (neue Tabelle `lern_zusatz`, Migration 015).
- Verweise in beide Richtungen: Am Unterthema steht „Vertiefung im Zusatzwissen“, am Zusatzwissen „Vertieft: …“ – auch über Themenfelder hinweg.
- Navigation am Rand nennt das Zusatzwissen des geöffneten Themenfelds; im Kompendium gibt es die Art „Zusatzwissen“, die Suche findet auch im Text.
- Schnittstelle `PATCH /api/lernen/zusatz/:id` (nur Azubi, nur der eigene Haken).
- Handbuch für Azubis: Kapitel „Lernen“ und „Kompendium“ ergänzt.

## [0.24.0] – 2026-11-11

### Neu

- **Lernmodul, Stufe 2: Kompendium.** Unter „Lernen“ gibt es neben „Themenfelder“ den Bereich „Kompendium“: alle Begriffe, Befehle, Tabellen, Merksätze und Prüfungsfragen aus allen Cheatsheets in einer Liste von A bis Z. Mit Suche (mehrere Wörter, Umlaute egal, Fundstellen markiert), Filter nach Themenfeld und Art, Buchstabenleiste und eingeklapptem Lösungsweg bei Prüfungsfragen.
- Von jedem Eintrag führt „Zum Cheatsheet“ zum passenden Unterthema; dessen Cheatsheet ist dann schon aufgeklappt. Suche und Filter bleiben beim Zurückkommen stehen.
- **Cheatsheet mit Navigation am linken Rand:** alle Themenfelder mit Ampelpunkt und Prozentzahl, beim geöffneten Themenfeld darunter seine Unterthemen. Ein Klick springt zum Unterthema; das gerade gelesene ist markiert. Am Handy und Tablet steckt die Liste hinter „Themenfeld wechseln“.
- Wird die Ampel umgestellt, erscheint jetzt eine Bestätigung („… steht jetzt auf „Sicher““); Punkt und Prozentzahl in der Navigation ändern sich sofort mit.
- Handbuch für Azubis: neues Kapitel „Im Kompendium nachschlagen“; Kapitel „Lernen“ um Navigation und Bestätigung ergänzt.
- Schnittstelle `GET /api/lernen/kompendium` (nur Azubis mit eingeschaltetem Lernmodul; enthält nur Inhalte, keinen Lernstand).

### Noch nicht enthalten

- Das „Zusatzwissen“ (Abläufe, Vergleiche) zeigt das Portal noch nicht – weder im Cheatsheet noch im Kompendium.

## [0.23.2] – 2026-11-11

### Geändert

- Stammdaten: Haben die Lerninhalte Fehler, zeigt die Seite sie jetzt im Klartext (die ersten fünf) statt nur ihre Zahl. Ist ein Paket leer, nennt sie die häufigste Ursache: Unterordner beim Kopieren vergessen, Inhalte eine Ebene zu tief (im Unterordner `content`) oder fehlende Leserechte.
- Lassen sich Lerninhalte gar nicht lesen, zeigt das Portal das als Fehler des Pakets; die Stammdaten-Seite funktioniert trotzdem.

## [0.23.1] – 2026-11-11

### Geändert

- Stammdaten: Das Feld „Lernmodul“ steht jetzt immer am Ausbildungsberuf. Liegen auf dem Server noch keine Lerninhalte, ist es gesperrt, und ein Hinweis sagt, was fehlt und wo die Anleitung steht. Sind Inhalte da, nennt die Seite sie mit Umfang und Stand. Vorher fehlte das Feld ohne Erklärung.
- Beim Start schreibt das Portal ins Log, welche Lerninhalte es gefunden hat – oder dass der Ordner leer ist.

## [0.23.0] – 2026-11-11

### Neu

- **Lernen (Lernmodul, Stufe 1):** Azubis bekommen den Menüpunkt „Lernen“, wenn für ihren Ausbildungsberuf Lerninhalte eingeschaltet sind. Dort stehen die Themenfelder ihres Berufs mit je einem Cheatsheet: Kernbegriffe, Tabellen, Befehle, Merksätze, typische Prüfungsfragen mit Lösungsweg und Grafiken zum Vergrößern.
- **Ampel je Unterthema:** „Offen“, „In Arbeit“ oder „Sicher“. Bei „In Arbeit“ lässt sich ein Lernpunkt notieren (was noch schwerfällt), dazu eine freie Notiz. Die Übersicht zeigt den Stand je Themenfeld und insgesamt.
- **Der Lernstand ist privat.** Nur der Azubi selbst sieht ihn. Ausbilder, Ausbildungsbeauftragte und der Super-Admin sehen weder Ampeln noch Lernpunkte oder Notizen – auch keine Zusammenfassung.
- **Einschalten je Beruf:** Unter „Stammdaten“ wählt ein Ausbilder am Ausbildungsberuf das Lernmodul (Inhaltspaket) aus. Ohne Auswahl gibt es für diesen Beruf kein „Lernen“.
- Die Inhalte kommen als Dateien von außen (Ordner `lerninhalte/`). Wie man sie einbindet, steht in `lerninhalte/README.md`. Ändern sich die Inhalte, zeigt das Portal bei schon bewerteten Unterthemen „Inhalt aktualisiert“.
- Noch nicht enthalten: Kompendium, Üben (Karteikarten, Quiz, Prüfungssimulation), Prüfungsseite und Zusatzwissen – sie folgen in den nächsten Stufen.

## [0.22.2] – 2026-11-11

### Geändert

- Eingeklappte Bereiche sehen jetzt überall so aus wie „Was bewirkt was?“ ursprünglich: eine leicht blau getönte Fläche mit Titel und „Anzeigen“ rechts; der ganze Kopf reagiert beim Überfahren. Aufgeklappt wird daraus eine weiße Karte mit größerem Titel und einer Linie unter dem Kopf. Der umrandete Knopf aus 0.22.1 entfällt wieder.

## [0.22.1] – 2026-11-11

### Geändert

- Eingeklappte Bereiche sind jetzt deutlich zu erkennen: Sie sind leicht blau getönt und umrandet, und rechts steht ein richtiger Knopf „Anzeigen“. Aufgeklappt ist der Bereich weiß, der Kopf ist durch eine Linie vom Inhalt getrennt, der Knopf heißt „Einklappen“. Das gilt überall: Anleitung im Berichtsheft, „Was bewirkt was?“, Planbausteine, ältere Versionen, technische Angaben beim Fehler-Melden, erledigte Fehlermeldungen.

## [0.22.0] – 2026-11-11

### Neu

- **Verweise ins Handbuch auf jeder Seite:** Unter der Überschrift der meisten Seiten und in mehreren Fenstern steht jetzt „Im Handbuch: …“. Der Verweis öffnet das Handbuch in einem neuen Fenster direkt beim passenden Kapitel. Neu dabei: Ausbildungsplan, Berichtsheft, Bericht (Abzeichnen), Abzeichnen, Azubis, Profil und Zuweisungen, Übersicht, Sammelplanung, Planbausteine, Stammdaten, Konten, Protokoll, Fehlermeldungen, Erscheinungsbild, Unterschrift, Glocke, Fehler melden und der Druckhinweis.
- **Neue Kapitel im Handbuch:** „Fehler melden“ (alle Rollen), „Berichte drucken oder als PDF speichern“ (Azubis, Ausbildungsbeauftragte, Ausbilder), „Dein Konto und deine Unterschrift“ (Azubis), „Die Übersicht lesen“ (Ausbildungsbeauftragte, Ausbilder), „Das Profil eines Azubis“ und „Stammdaten pflegen“ (Ausbilder).

### Geändert

- Einige lange Erklärungen auf den Seiten sind gekürzt; die Einzelheiten stehen im Handbuch (Sammelplanung, Planbausteine, Fehlermeldungen, Zuweisungen, Druckhinweis).

## [0.21.1] – 2026-11-11

### Geändert

- Alles, was sich ein- und ausklappen lässt, sieht jetzt gleich aus: links der Titel, rechts „Anzeigen“ oder „Einklappen“ mit einem Pfeil. Hilfetexte tragen vorn ein Fragezeichen-Symbol. Das betrifft die Anleitung im Berichtsheft, „Was bewirkt was?“ bei den Konten, Planbausteine, ältere Versionen, die technischen Angaben beim Fehler-Melden und erledigte Fehlermeldungen.
- Erklärungen in Fenstern und Formularen sind jetzt kurz und verweisen einheitlich aufs Handbuch („Im Handbuch: …“, öffnet in neuem Fenster beim passenden Kapitel): im Termin-Fenster, beim Kalender-Abo und beim Bericht („Entwurf oder einreichen?“).
- Handbuch: Das Kapitel zum Kalender heißt jetzt „Kalender abonnieren (Kalender-Abo)“ und enthält die Schritte für iPhone, Outlook und Google Kalender. Für Azubis gibt es ein eigenes Kapitel „Eigene Termine eintragen“.
- Beim Abzeichnen heißt der Knopf zum Schließen eines Berichts jetzt „Einklappen“ statt „Zuklappen“.

## [0.21.0] – 2026-11-11

### Neu

- **Termine für Azubis:** Azubis können einzelne Tage in ihren Plan eintragen – mit Datum und, wenn gewünscht, Beginn und Ende. Gedacht zum Merken einzelner Termine: eine JAV-Sitzung (Jugend- und Auszubildendenvertretung), ein Gespräch mit der Personalabteilung, eine Betriebsversammlung.
- **Termine sind privat.** Nur der Azubi selbst trägt sie ein, sieht, ändert und löscht sie. Ausbilder und Ausbildungsbeauftragte sehen sie nicht – weder im Plan des Azubis noch in ihrer Übersicht, in der Glocke oder in ihrem Kalender. Das Formular sagt das dem Azubi.
- Für den Azubi stehen Termine oben in den Kacheln „Diese Woche“ und „Nächste Woche“ (dort gibt es den Knopf „+ Termin“), in der Wochenliste und in seinem abonnierten Kalender – dort mit Uhrzeit, aber ohne Ort und Anmerkung.

## [0.20.0] – 2026-11-11

### Neu

- **Kalender abonnieren:** Azubis, Ausbildungsbeauftragte und Ausbilder können den Ausbildungsplan in ihr Kalenderprogramm holen (Outlook, iPhone, Google Kalender und andere). Unter „Konto“ erstellt jeder einen persönlichen Link und trägt ihn dort als Kalender-Abo ein.
- Im Kalender stehen Berufsschule, Einsätze und Prüfungstermine als ganztägige Termine, Wochen von Montag bis Sonntag. Aufgaben, Notizen, Freitexte und Berichte stehen nicht darin.
- Ausbilder und Ausbildungsbeauftragte sehen alle ihre Azubis in einem Kalender (mit Namen im Termin) oder beschränken den Link auf einen Azubi. Es gelten bei jedem Abruf dieselben Rechte wie im Portal.
- Der Link ist wie ein Passwort und nur zum Lesen. Er lässt sich erneuern oder abschalten; das Portal zeigt, wann er zuletzt abgerufen wurde. Erstellen, Erneuern und Beenden stehen im Protokoll.
- Änderungen am Plan kommen im Kalender mit Verzögerung an – wie oft abgerufen wird, bestimmt das Kalenderprogramm.

## [0.19.0] – 2026-11-11

### Geändert

- **Ausbilder sehen nur noch ihre eigenen Azubis.** Eigene Azubis sind die, bei denen der Ausbilder im Profil als „Zuständiger Ausbilder“ eingetragen ist. Das gilt überall: Azubi-Liste, Startseite, Übersicht, Abzeichnen, Glocke, Sammelplanung und Kontenliste. **Nach dem Update bitte prüfen, ob bei jedem Azubi der richtige Ausbilder im Profil steht.**
- Azubis ohne zuständigen Ausbilder sehen und bearbeiten weiterhin alle Ausbilder – so bleibt niemand unbetreut. Sie tragen die Marke „ohne Ausbilder“. Das gilt auch, solange das Konto des zuständigen Ausbilders gesperrt ist.
- Wer als Ausbilder ein Azubi-Konto anlegt, ist gleich als zuständiger Ausbilder eingetragen.
- Eine Sammelplanung nimmt nur zurück, wer sie eingetragen hat (oder ein Ausbilder mit Gesamtsicht).
- Wechselt ein Ausbilder die Rolle, haben seine Azubis danach keinen zuständigen Ausbilder mehr.

### Neu

- „Azubi übernehmen“ im Profil eines Azubis ohne Ausbilder. Beim Abgeben an einen anderen Ausbilder fragt das Portal nach, weil der Azubi danach nicht mehr sichtbar ist.
- Vertretung: Im Profil lässt sich neben Ausbildungsbeauftragten auch ein anderer Ausbilder für einen Zeitraum zuweisen. Die Vertretung hat die Rechte von Ausbildungsbeauftragten: Plan und Berichte lesen, Berichte der Wochen im Zeitraum abzeichnen, Aufgaben und Notizen eintragen.
- Gesamtsicht: Der Super-Admin kann bei einem Ausbilder-Konto „sieht alle Azubis“ anhaken, zum Beispiel für die Ausbildungsleitung. Das Ein- und Ausschalten steht im Protokoll.

## [0.18.0] – 2026-11-11

### Neu

- Hinweis auf eine neue Version: Wird das Portal aktualisiert, während es im Browser offen ist, erscheint unten „Das Portal wurde aktualisiert“ mit dem Knopf „Seite neu laden“. Der Hinweis bleibt stehen, bis neu geladen wird; „Später“ blendet ihn für zehn Minuten aus. Bei ungespeicherten Eingaben fragt der Browser vor dem Neuladen nach.
- Einzelnen Bericht drucken: Im Berichtsheft steht an jeder Woche mit Bericht der Knopf „Drucken“. Auf der Seite des Berichts gibt es „Bericht drucken“ jetzt in jedem Stand – auch beim Schreiben; ein Entwurf trägt auf dem Ausdruck den Vermerk „Entwurf – noch nicht eingereicht und nicht unterschrieben“.

### Geändert

- Ausdruck ohne Kopf- und Fußzeile des Browsers: Seiten mit einem Bericht werden ohne Seitenrand gedruckt, der Rand gehört zum Blatt. Chrome und Edge lassen Datum, Titel und Adresse dann weg. In anderen Browsern hilft der Hinweis neben dem Druck-Knopf: im Druckfenster „Kopf- und Fußzeilen“ ausschalten.

## [0.17.0] – 2026-11-11

### Geändert

- Bericht schreiben, neu gegliedert: Jeder der vier Teile (Betriebliche Tätigkeiten, Unterweisungen, Berufsschule, Abwesenheit) ist eine eigene Karte mit Nummer und den Stunden dieses Teils. Teile, in denen diese Woche nichts steht, sind nur eine Zeile mit „Eintragen“ – steht Berufsschule im Ausbildungsplan, ist der Teil gleich offen.
- Neben dem Formular steht „Deine Woche“: Stunden mit Balken, was noch fehlt, die Aufteilung nach Teilen, ob schon gespeichert ist, und die Knöpfe „Einreichen“ und „Als Entwurf speichern“. Am PC bleibt das beim Scrollen stehen; auf Handy und Tablet bleiben Summe und Knöpfe als Leiste am unteren Rand erreichbar.
- Zeilen sind nummeriert; bei der Abwesenheit wird der nächste freie Tag der Woche vorgeschlagen.
- Handbuch: eigenes Kapitel „Die Glocke: Was gibt es Neues?“ für Azubis, Ausbilder und Ausbildungsbeauftragte.

## [0.16.0] – 2026-11-10

Einheitliche Bedienung: Die Anwendung wurde Seite für Seite auf gleiche Abläufe, Beschriftungen und Rückmeldungen durchgesehen (Maßstab: ISO 9241-110).

### Geändert

- Menü: Für Ausbilder gibt es den neuen Punkt „Planung“ mit Sammelplanung und Planbausteinen. „Verwaltung“ enthält nur noch Konten und Stammdaten. Die alten Adressen leiten weiter.
- Rückfragen sehen überall gleich aus: ein eigenes Fenster, das die Folgen nennt und dessen Knopf sagt, was passiert („Konto endgültig löschen“ statt „OK“). Bei Endgültigem ist der Knopf rot und „Abbrechen“ vorausgewählt.
- Bestätigungen erscheinen immer an derselben Stelle unten auf der Seite, bleiben einige Sekunden und lassen sich schließen. Fehlermeldungen stehen weiter direkt an der betroffenen Stelle.
- Ungespeicherte Eingaben: Alle Formulare fragen jetzt nach, bevor Eingaben beim Seitenwechsel verloren gehen (Azubi-Profil, Zuweisungen, Stammdaten, Bausteine, Sammelplanung). „Fehler melden“ fragt nach, bevor ein begonnener Text verworfen wird. Die Rückfrage kommt auch bei der Zurück- und Vor-Taste des Browsers.
- Sammelplanung: Der Knopf „Eintragen“ ist nach dem Eintragen gesperrt, bis sich an Auswahl oder Angaben etwas ändert – so wird nichts doppelt eingetragen. Der einzelne Eintrag hat dieselben Felder wie im Ausbildungsplan, jetzt auch mit Unteraufgaben.
- Knöpfe nennen Tätigkeit und Gegenstand („Eintrag speichern“, „Beruf löschen“, „Konto anlegen“). „Entfernen“ steht für noch nicht Gespeichertes, „Löschen“ für Endgültiges.
- Aufklappbare Bereiche haben überall denselben Kopf mit „Anzeigen“ und „Einklappen“.
- Lässt sich eine Seite nicht laden, bleibt die Überschrift stehen; der Fehler wird vorgelesen und es gibt „Erneut versuchen“.
- Führung und Handbuch kennen jetzt Glocke, „Fehler melden“, Planung und die Fehlermeldungen des Super-Admins. „Erscheinungsbild“ und „Planbausteine“ haben eigene Symbole.

## [0.15.0] – 2026-11-10

### Neu

- Sammelplanung zurücknehmen: Auf der Seite „Sammelplanung“ stehen die letzten Läufe der vergangenen 30 Tage. „Zurücknehmen“ entfernt die dabei angelegten Einträge wieder aus allen Plänen. Einträge, die seitdem jemand geändert oder abgehakt hat, bleiben stehen und werden genannt. Direkt nach dem Eintragen gibt es dafür den Knopf „Das war ein Versehen – zurücknehmen“.

### Geändert

- Planbausteine: Das Feld „Ab Woche“ heißt jetzt „Beginnt in Woche“ und erscheint erst, wenn ein Baustein mehrere Einträge hat – bei einem einzelnen Eintrag genügt die Dauer. Darunter steht in Worten, was die Zahl bedeutet. Weitere Einträge beginnen von sich aus in Woche 1 (als Aufgabe), statt an den vorherigen anzuschließen.

## [0.14.0] – 2026-11-10

### Neu

- Planbausteine statt Planvorlagen: Ein Baustein ist ein Stück Ausbildung, das immer wieder vorkommt, zum Beispiel eine Station mit ihren Aufgaben. Im Ausbildungsplan fügst du ihn ab einer Woche deiner Wahl ein – auch mehrfach und bei jedem Azubi an anderer Stelle. Bisher begann eine Vorlage immer mit dem Ausbildungsbeginn.
- Sammelplanung (Ausbilder, erreichbar über die Übersicht): einen Eintrag oder einen Baustein in die Pläne mehrerer Azubis auf einmal eintragen, etwa einen Schulblock für eine Klasse. Auswahl einzeln oder per Schnellauswahl nach Ausbildungsjahr, Berufsschule oder Beruf. Wer in dem Zeitraum nicht in der Ausbildung ist, wird ausgelassen; das Ergebnis nennt je Azubi, was passiert ist.

### Geändert

- Die bisherigen Planvorlagen sind jetzt Bausteine; es geht nichts verloren. Dateien aus dem bisherigen Export lassen sich weiter importieren.

## [0.13.0] – 2026-11-10

### Neu

- Fehler melden mit Bildschirmfoto: Ein Bild lässt sich auswählen, aus der Zwischenablage einfügen oder am PC direkt aufnehmen. Es ist freiwillig, wird vor dem Senden gezeigt und lässt sich wieder entfernen. Der Browser verkleinert es. Der Super-Admin sieht es erst nach einem Klick auf „Bildschirmfoto anzeigen“; es wird mit der Meldung gelöscht.
- Benachrichtigung in Teams: Ist in der `.env` die Adresse eines Teams-Workflows hinterlegt (`FEHLER_WEBHOOK_URL`), geht bei jeder neuen Fehlermeldung ein Hinweis in den Kanal – mit Nummer, Rolle, Seite und Link ins Portal, ohne Namen und ohne Bild. Den Text der Meldung schickt das Portal nur mit `FEHLER_WEBHOOK_MIT_TEXT=true`. Auf der Seite „Fehlermeldungen“ steht, ob die Benachrichtigung eingerichtet ist, mit einem Knopf für eine Testnachricht.

## [0.12.0] – 2026-11-10

### Neu

- Fehler melden: Im Menü am Namen bzw. unter „Mehr“ kann jede angemeldete Person ein Problem beschreiben. Seite, Version, Browser, Fenstergröße und die letzten Fehlermeldungen des Browsers werden automatisch mitgeschickt; das Formular zeigt vorher genau, was das ist.
- Super-Admin: neue Seite „Fehlermeldungen“ mit offenen und erledigten Meldungen. Meldungen lassen sich als erledigt markieren, als Text ohne Namen kopieren und löschen. Die Zahl der offenen Meldungen steht am Menüpunkt.
- Planvorlagen exportieren und importieren: einzelne oder alle Vorlagen als Datei speichern und in diesem oder einem anderen Ausbildungsportal wieder einlesen. Der Import legt Vorlagen zusätzlich an und überschreibt nichts; der Beruf wird über seinen Namen zugeordnet. Dazu „Duplizieren“.
- Konten: Der Abschnitt „Was bewirkt was?“ erklärt jede Rolle, jede Funktion (anlegen, Rolle ändern, sperren, Verknüpfung lösen, Passwort zurücksetzen, löschen) mit ihren Folgen und wofür sie gedacht ist, dazu die drei Stände eines Kontos.

### Geändert

- Planvorlagen neu gegliedert: drei Schritte als Einstieg, je Vorlage Beruf, Zahl der Einträge und Dauer, ein Zeitstrahl nach Art und der Ablauf als Liste. Einträge im Formular tragen Art, Wochen und Titel in der Überschrift und werden beim Speichern nach Wochen geordnet.
- Glocke: Das Fenster hebt sich deutlich ab – blauer Kopf, blauer Rand, die Seite dahinter wird abgedunkelt; dazu ein Knopf zum Schließen.
- Konten: Nach jeder Aktion steht eine Bestätigung da, was passiert ist. Die Rückfragen vor dem Löschen, dem Rollenwechsel, dem Lösen der Verknüpfung und dem Zurücksetzen des Passworts nennen die Folgen.

## [0.11.0] – 2026-11-10

### Neu

- Glocke in der Kopfzeile mit Aktivitäten. Azubis sehen dort neue Einträge in ihrem Ausbildungsplan und ob ein Bericht abgezeichnet oder zurückgegeben wurde. Ausbilder und Ausbildungsbeauftragte sehen neue Einträge im Plan ihrer Azubis und eingereichte Berichte. Die Zahl an der Glocke zeigt, wie viel neu ist; ein Klick auf eine Zeile führt direkt zum Plan, zum Bericht oder zu „Abzeichnen“.
- Gleiche Aktivitäten eines Tages sind zu einer Zeile zusammengefasst, zum Beispiel „5 neue Einträge im Ausbildungsplan“ oder „3 Berichte warten auf Abzeichnung“.
- Gespeichert wird nur, wer was für welche Woche getan hat – keine Inhalte von Berichten und keine Kommentare. Nach 60 Tagen werden Aktivitäten gelöscht. Eigene Handlungen stehen nicht in der Glocke, der Super-Admin hat keine.

### Geändert

- Ausbildungsplan auf dem Handy: Die Legende zeigt alle Angaben auf einen Blick in höchstens zwei kleinen Zeilen, statt in einer Zeile zum Wischen.

## [0.10.2] – 2026-11-10

### Geändert

- Abzeichnen ist nach Azubi gegliedert. Je Bericht stehen Woche, Stunden im Verhältnis zu den Wochenstunden und der Zeitpunkt des Einreichens. „Lesen“ klappt den Bericht direkt in der Zeile auf; darunter lässt er sich abzeichnen oder mit Kommentar zurückgeben, ohne die Seite zu verlassen. Mehrere Berichte lassen sich anhaken – je Azubi oder alle – und über eine Leiste am unteren Rand gemeinsam abzeichnen.
- Ausbildungsplan: Die Legende bleibt beim Scrollen unter der Kopfzeile stehen; auf dem Handy in einer Zeile zum Wischen.

## [0.10.1] – 2026-11-10

### Geändert

- Die Anmeldung des Super-Admins liegt auf der eigenen Seite `/super`. Die normale Anmeldeseite zeigt nur noch die Microsoft-Anmeldung. Nach dem Abmelden landet der Super-Admin wieder auf `/super`; die Adresse steht beim Start auch im Log.
- Das Protokoll enthält keine Ereignisse zu Berichten mehr (eingereicht, abgezeichnet, zurückgegeben, Abzeichnung aufgehoben). Vorhandene Einträge dieser Art werden beim Update gelöscht. Die Schritte stehen weiterhin im Verlauf des jeweiligen Berichts, den nur Azubi, Ausbilder und zuständige Beauftragte sehen.

### Behoben

- Die Karte der interaktiven Führung war auf manchen Seiten schwer zu finden. Sie hat jetzt einen kräftigen blauen Kopf mit „Führung“ und Schrittzahl, einen gelben Rand wie der Rahmen um die erklärte Stelle, einen Fortschrittsbalken und blendet bei jedem Schritt kurz auf; der Hintergrund ist stärker abgedunkelt.
- Die Übersicht war auf dem Handy nicht nutzbar: Die breite Tabelle ließ sich nur mühsam verschieben. Auf schmalen Bildschirmen stehen die Wochen jetzt untereinander – die laufende und die nächste Woche mit allen Azubis, spätere Wochen mit denen, für die etwas eingetragen ist. Blättern und Zeitraum passen in die Breite.

## [0.10.0] – 2026-11-10

### Neu

- Interaktive Führung für Azubis, Ausbildungsbeauftragte, Ausbilder und Super-Admin: wenige Schritte, jeder hebt eine Stelle im Portal hervor und erklärt sie in ein, zwei Sätzen. Sie wird beim ersten Besuch einmal angeboten, lässt sich mit Escape abbrechen und über „Führung starten“ im Menü oder im Handbuch beliebig oft wiederholen.
- Knopf „Nach oben“ unten rechts, sobald man ein Stück gescrollt hat.
- Übersicht: oben die Karten „Diese Woche“ und „Nächste Woche“ mit allen Azubis und dem, was ansteht. Der Zeitstrahl darunter hat Monate als Überschrift, ist nach Ausbildungsjahr gruppiert und lässt sich auf 13, 26 oder 52 Wochen stellen.

### Geändert

- Der Schriftzug „Ausbildungsportal“ ist klar von der Navigation abgesetzt: kleiner, in Großbuchstaben und durch eine Linie getrennt – er liest sich nicht mehr wie ein Menüpunkt neben „Ausbildungsplan“.
- Neues Favicon und neue App-Symbole (Absolventenhut).

## [0.9.3] – 2026-11-10

### Geändert

- Azubis für Ausbilder und Beauftragte als Karten, auf der Startseite und unter „Azubis“ gleich aufgebaut: oben Name und Beruf, darunter Stand der Ausbildung (Ausbildungsjahr, Ende, Fortschritt) und der Berichte (warten auf Abzeichnung, zurückgegeben, fehlen), unten immer dieselben drei Wege – Profil, Ausbildungsplan, Berichtsheft. Ab fünf Azubis gibt es ein Suchfeld.
- Die Anleitung „So funktioniert das Berichtsheft“ hat einen klaren Schalter („Einklappen“ / „Anzeigen“ mit Pfeil) und ist eingeklappt nur noch eine schmale Zeile.

### Behoben

- Die Anleitung im Berichtsheft blieb offen, obwohl schon Berichte geschrieben waren: Version 0.9.0 hatte im Browser von sich aus „offen“ gespeichert. Dieser alte Merker wird nicht mehr beachtet.

## [0.9.2] – 2026-11-10

### Geändert

- Handbuch für Azubis: Das Kapitel „Erste Schritte“ entfällt – es wiederholte nur die Anmeldung und die folgenden Kapitel. Der einzige eigene Punkt, die Unterschrift, steht jetzt dort, wo man sie braucht: am Anfang von „Einen Bericht schreiben“.

## [0.9.1] – 2026-11-10

### Neu

- Eigenes Logo für die dunkle Darstellung: Unter „Erscheinungsbild“ lassen sich zwei Logos hinterlegen, mit Vorschau auf hellem und dunklem Hintergrund. Fehlt das dunkle, wird das helle auch dort gezeigt.
- Kurzweg „Profil“ in der Azubi-Liste und auf der Startseite der Ausbilder, neben „Plan bearbeiten“ und „Berichtsheft“.

### Geändert

- Stammdaten: deutlicher Hinweis, dass sie für das ganze Portal gelten; die Rückfragen beim Löschen nennen das ebenfalls.
- Berichtsheft: Die Anleitung „So funktioniert das Berichtsheft“ ist nur noch offen, solange der Azubi noch keinen Bericht geschrieben hat; danach ist sie eingeklappt. Wer sie selbst auf- oder zuklappt, behält seine Wahl.
- Das Menü schließt sich nach dem Umschalten zwischen hell und dunkel.

## [0.9.0] – 2026-11-10

### Neu

- Handbuch je Rolle (Azubi, Ausbildungsbeauftragte, Ausbilder, Super-Admin) in der App; Ausbilder und Beauftragte können auch das Handbuch der Azubis lesen. Es lässt sich drucken.
- Logo des Betriebs: Der Super-Admin hinterlegt es unter „Erscheinungsbild“. Es steht in der Kopfzeile und auf der Anmeldeseite; „Ausbildungsportal“ bleibt klein daneben stehen.
- Als App auf Android und iOS (Progressive Web App): installierbar auf den Startbildschirm, mit Hinweisseite ohne Verbindung und einer Anleitung im Handbuch. Auf Android erscheint im Menü „Als App installieren“.
- Kurzwege in der Azubi-Liste und auf der Startseite der Ausbilder: direkt zum Ausbildungsplan und zum Berichtsheft.

### Geändert

- Die Startseite der Azubis ist ihr Ausbildungsplan. Die Angaben „Meine Ausbildung“ stehen jetzt unter „Konto“.
- Berichtsheft für Azubis verständlicher: Anleitung in drei Schritten, an jeder Woche ein Knopf („Schreiben“, „Weiterschreiben“, „Überarbeiten“, „Ansehen“), im Bericht der Ablauf mit Erklärung zum Stand, Hinweise und Beispiele zu jedem Abschnitt. Ein neuer Bericht beginnt mit einer leeren Zeile.
- Das Protokoll sieht nur noch der Super-Admin – vollständig, auch Ereignisse zu Berichten und Stammdaten (ohne Inhalte). Ausbilder sehen es nicht mehr.
- Neues Favicon und neue App-Symbole.

## [0.8.0] – 2026-11-10

### Neu

- Bedienung auf Tablet und Android-Handy: Navigation als Leiste unten, weitere Bereiche unter „Mehr“, Tabellen auf dem Handy als Liste, Dialoge von unten.
- Auf Android lässt sich das Portal über „Zum Startbildschirm hinzufügen“ wie eine App ablegen (Manifest und App-Symbole).
- Seite „Hilfe“ mit einer kurzen Anleitung je Rolle.
- Startseite mit Kacheln: wartende Berichte, fehlende und zurückgegebene Wochen.
- Prüfbericht zur ISO 9241 in `docs/iso-9241.md`.

### Geändert

- Überarbeitetes Erscheinungsbild: einzeilige Kopfzeile mit den Menüs „Verwaltung“ und am eigenen Namen, Karten mit weichem Schatten, klarere Eingabefelder.
- Der Seitentitel im Browser nennt die Seite. Nach einem Seitenwechsel steht der Fokus am Inhalt; „Zum Inhalt springen“ ist der erste Tab-Halt.
- Bedienflächen sind mindestens 40 × 40 px groß; kleinste Schrift 12 px; alle Farbpaare erreichen den Mindestkontrast.
- Durchgehend „Bericht“ statt wechselnd „Bericht“ und „Nachweis“.

### Behoben

- Ungespeicherte Eingaben im Bericht gingen bei einem Klick in die Navigation ohne Rückfrage verloren.
- Im Dialog für Plan-Einträge lief die Tab-Taste aus dem Dialog heraus; ein Klick daneben verwarf die Eingaben.

## [0.7.0] – 2026-11-10

### Neu

- Azubis können im eigenen Ausbildungsplan Aufgaben und Notizen eintragen, ändern und löschen. Was Ausbilder und Beauftragte geplant haben, können sie weiterhin nur abhaken. Einträge des Azubis sind als solche gekennzeichnet.
- Prüfungstermine im Azubi-Profil (Bezeichnung und Datum, bis zu acht). Im Ausbildungsplan stehen sie in ihrer Woche und im Wochenband; die Kachel oben zählt die Wochen bis zur nächsten Prüfung, ohne Termin bis zum Ende der Ausbildung.

### Geändert

- Einträge in den Kalenderwochen sind klarer gegliedert: je Eintrag ein Kästchen mit farbigem Rand, links die Art, daneben der Titel, darunter Zeitraum, Zuständigkeit und Stand der Unteraufgaben. Reihenfolge immer Prüfung, Schule, Einsatz, Aufgabe, Notiz; Ferien und Feiertage stehen als Zeile darunter.
- Bearbeiten über einen eigenen Link am Eintrag statt über den Titel.

## [0.6.1] – 2026-11-10

### Geändert

- Ausbildungsplan neu aufgebaut: oben die Karten „Diese Woche“ und „Nächste Woche“ mit Kennzahlen (Wochen bis zum Ende der Ausbildung, fehlende Berichte, offene Aufgaben), links eine mitlaufende Übersicht („Du bist hier“, Fortschritt, je Ausbildungsjahr ein Band aller Wochen mit Schule und Ferien, Sprung zu Monaten), rechts alle Kalenderwochen nach Ausbildungsjahr und Monat.
- Schulwochen tragen einen violetten Streifen; an jeder Woche steht der Stand des Berichts mit Link dorthin.
- Ansicht umschaltbar: alle Wochen oder nur Wochen mit Einträgen; Ferien und Feiertage lassen sich ausblenden.
- Einträge werden in einem Dialog angelegt und bearbeitet.
- Beginn und Ende der Ausbildung sind in ihrer Woche markiert.

## [0.6.0] – 2026-11-10

### Neu

- Ausbildungsplan (Phase 4): je Azubi ein Plan in Kalenderwochen mit Schulblöcken, Einsätzen, Aufgaben (mit Unteraufgaben) und Notizen; Schulferien und Feiertage stehen an den Wochen.
- Ausbilder planen alles, Ausbildungsbeauftragte legen während ihrer Zuweisung Aufgaben und Notizen an, Azubis haken Aufgaben ab.
- Zuständig für einen Einsatz oder eine Aufgabe können Ausbilder und Ausbildungsbeauftragte sein. Bei einem Beauftragten lässt sich die Zuweisung für den Zeitraum gleich mit anlegen.
- Planvorlagen je Beruf: Abläufe in Wochen ab Ausbildungsbeginn, die sich in den Plan eines Azubis übernehmen lassen.
- Übersicht aller Azubis über 26 Wochen: Schule, Einsätze und Urlaub laut Bericht.
- Im Bericht steht beim Schreiben, was laut Ausbildungsplan in der Woche ansteht.
- Versionshinweise in der App (Link unten auf jeder Seite): die zehn neuesten Versionen einzeln, ältere zusammengefasst.
- Schalter für hell/dunkel oben rechts.

### Behoben

- Mit dunklem Farbschema blitzte die Seite beim Laden kurz hell auf.

## [0.5.0] – 2026-11-10

### Neu

- Berichtsheft (Phase 3): Azubis schreiben je Kalenderwoche einen Ausbildungsnachweis (betriebliche Tätigkeiten, Unterweisungen, Berufsschule, Abwesenheit, jeweils mit Stunden) und reichen ihn ein. Landesweite Feiertage sind vorbelegt.
- Abzeichnen: Ausbilder und zuständige Ausbildungsbeauftragte zeichnen eingereichte Nachweise einzeln oder gesammelt ab oder geben sie mit Kommentar zurück. Ausbilder können eine Abzeichnung mit Begründung aufheben. Jeder Schritt steht im Verlauf des Nachweises und im Protokoll.
- Unterschrift: Unter „Konto“ lässt sich eine gezeichnete Unterschrift hinterlegen; beim Einreichen und Abzeichnen wird eine Kopie am Nachweis gespeichert.
- Druckansicht für einzelne und für alle Nachweise (eine Seite je Woche).
- Startseite: Azubis sehen fehlende und zurückgegebene Wochen, Ausbilder und Beauftragte die Zahl der wartenden Nachweise.

### Geändert

- README: Die Anmeldung über Microsoft ist inzwischen gegen ein echtes Entra-Verzeichnis im Einsatz.

## [0.4.0] – 2026-11-10

### Neu

- Stammdaten (Phase 2): Ausbilder pflegen den Betrieb, beliebige Ausbildungsberufe mit Regeldauer und Berufsschulen mit Bundesland.
- Azubi-Profil: Beruf, Berufsschule, zuständiger Ausbilder, Ausbildungsbeginn, Vertragsende, Verkürzung, vorzeitige Zulassung und Wochenstunden. Daraus berechnet die App Ausbildungsjahr und Ende der Ausbildung.
- Neue Seiten „Azubis“ (Liste und Einzelansicht) und „Stammdaten“; Ausbildungsbeauftragte lassen sich in der Einzelansicht mit Zeitraum zuweisen. Azubis sehen ihre Ausbildung auf der Startseite.
- Kalender: gesetzliche Feiertage aller 16 Bundesländer (berechnet) und Schulferien aus `content/ferien/<Kürzel>.json`. Mitgeliefert sind die Ferien eines Bundeslandes (heute: aller 16).
- Favicon für den Browser-Tab.

## [0.3.1] – 2026-11-10

### Behoben

- Docker: Der Container startete nicht, wenn Docker den Ordner `./data` selbst angelegt hatte („In den Datenordner /app/data kann nicht geschrieben werden“). Er richtet die Rechte jetzt beim Start selbst und wechselt danach zum Benutzer `node`; `sudo chown` von Hand ist nicht mehr nötig. Auch `docker compose exec app npm run backup` und `admin-reset` schreiben als dieser Benutzer.

### Geändert

- Passt `APP_URL` nicht zur Adresse im Browser (z. B. eigener Port oder eigene IP in `docker-compose.override.yml`), nennt die Fehlermeldung jetzt beide Adressen und was einzutragen ist; derselbe Hinweis steht im Log.
- `docker-compose.override.example.yml` und README erklären die Bindung an eine VPN-Adresse und dass `APP_URL` dazu passen muss.
- Die Startmeldung im Log sagt jetzt ausdrücklich, dass der genannte Port mit Docker der Port im Container ist; den Port außen zeigt `docker compose ps`.

## [0.3.0] – 2026-11-10

### Neu

- Docker-Setup: `Dockerfile`, `docker-compose.yml` und Vorlage `docker-compose.override.example.yml` für eigene Ports. Start mit `docker compose up -d --build`; die Daten liegen im Ordner `./data`.

## [0.2.0] – 2026-11-10

### Neu

- Erste veröffentlichte Version (Phase 1 – Fundament): Anmeldung, Konten, Rechte und Protokoll.
- Anmeldung über Microsoft Entra ID für Azubis, Ausbildungsbeauftragte und Ausbilder (OpenID Connect mit PKCE über die Bibliothek `openid-client`, Signaturprüfung des ID-Tokens eingeschaltet); lokale Anmeldung für den Super-Admin mit erzwungenem Passwortwechsel beim ersten Mal.
- Kontenverwaltung: Der Super-Admin legt alle Konten an, sperrt und löscht sie. Ausbilder legen Azubis und Ausbildungsbeauftragte an, sperren und löschen sie und lösen die Verknüpfung mit dem Microsoft-Konto. Konten von Ausbildern und Super-Admins ändert und löscht nur der Super-Admin.
- Zentrale Rechteprüfung im Server, Zuweisung von Azubis an Beauftragte mit optionalem Zeitraum.
- Protokoll über Anmeldungen und Kontenänderungen; der Super-Admin sieht nur Konto-Ereignisse.
- Sicherung (`npm run backup`) und Notfall-Zurücksetzen des Super-Admin-Passworts (`npm run admin-reset`).
