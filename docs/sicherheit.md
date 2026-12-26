# Sicherheitsprüfung nach OWASP ASVS

Stand: 17.12.2026 · Nachprüfung der Einrichtung beim Super-Admin (0.100.0); vollständige Prüfung aller Kapitel am 15.12.2026 an Version 0.96.0, Korrekturen in 0.97.0 (vorher: 05.12.2026 an 0.91.2, 24.11.2026 an 0.83.1, 21.11.2026 an 0.74.2)

**Schutzbedarf: hoch** (seit 13.12.2026) – Daten von Azubis und Anwendungsberechtigungen in Microsoft Entra. Die Berechtigungen stehen in [berechtigungen.md](berechtigungen.md); offen ist ein externer Penetrationstest vor dem Echtbetrieb. DAST läuft seit 0.95.1 in der CI (ZAP Baseline gegen den Container).

**Grundlage: OWASP ASVS 5.0.0, Level 2** (vorher 4.0.3) – der [Application Security Verification Standard](https://owasp.org/www-project-application-security-verification-standard/), Level 2 ist der übliche Maßstab für Anwendungen mit personenbezogenen Daten. Die Übersicht nach den OWASP Top 10 steht in [sicherheit-owasp.md](sicherheit-owasp.md), die Hinweise für den Betrieb in [SECURITY.md](../SECURITY.md).

## Was geprüft wurde

- **Build:** Produktions-Build (`npm run build`), Server mit `NODE_ENV=production` auf einer eigenen Datenbank, lokal über HTTP (im Betrieb steht ein Reverse Proxy mit HTTPS davor). Die HTTPS-Einstellungen (`__Host-`-Cookie, `Secure`, HSTS) sind in `server/test/http.test.ts` mit `APP_URL=https://…` geprüft.
- **Rollen und Konten (alle erfunden):** zwei Azubis, zwei Ausbilder (je für einen der Azubis zuständig), zwei Ausbildungsbeauftragte (eine zugewiesen, einer niemandem), der Super-Admin. Eine Installation gehört zu einem Betrieb – Mandanten gibt es nicht; die Trennung liegt zwischen den Azubis und zwischen den Zuständigkeiten.
- **Daten:** Plan-Einträge, Bericht mit Foto, Urlaubsanträge, Rückmeldungen aller drei Arten, Lernstand mit Notiz, Kalender-Abo.
- **Vorgehen:**
  1. Bestandsaufnahme im Code: 150 Routen, davon 9 ohne Anmeldung; Uploads (Bericht-Anhänge, Lerninhalte als ZIP, Logo); ausgehende Verbindungen (Entra, Microsoft Graph, Teams-Webhook, SMTP – alle Ziele nur aus der `.env`).
  2. Eigene Prüfung mit echten Anfragen gegen die laufende Instanz (curl, Playwright), nach ASVS-Kapiteln.
  3. Unabhängiger Prüfer: ein eigener Agent, der nur Adresse, Zugänge je Rolle und den Pfad zum Code bekam – keine eigenen Funde, keine Absichten, keine Doku-Bewertungen – und die Instanz selbst angegriffen hat. Bei der Nachprüfung nach 5.0 ein neuer Prüfer, ebenfalls ohne Vorwissen.
  4. Jeden Fund selbst nachgeprüft, Schwere bewertet, behebbare Funde mit Test korrigiert und den Angriff wiederholt.
- **Dauerhaft im Repository:** `server/test/owasp.test.ts` (jede Route mit fremden Kennungen, kein GET ändert etwas), `server/test/api.test.ts` (jede Route mit jeder Rolle), `server/test/http.test.ts` (Header, Dateien, Typen), CI mit `npm audit`, CodeQL und Dependabot. Seit 0.93.2 zusätzlich `.github/workflows/sicherheit.yml` (Opengrep, Betterleaks über den Git-Verlauf, Trivy; bei jedem Pull Request und wöchentlich) und der Schritt `sicherheitskritisch` in der CI: Wer einen Pfad aus `.github/sicherheitskritisch.txt` ändert, muss diese Datei um eine Nachprüfung ergänzen.

## Funde und Korrekturen (eigene Prüfung)

| # | Fund | Schwere | Stand |
| --- | --- | --- | --- |
| E1 | **SVG-Filter für Lerninhalte ließ verschleierte Adressen und eingebettete Dokumente durch.** `javascript:` mit Zeichenreferenzen geschrieben (`java&#115;cript:`, `javascript&colon;`) in `<animate>`/`<set>` sowie `<iframe srcdoc>`, `<style>`, `<embed>`, `<object>` blieben stehen. Im Browser blockiert die Content-Security-Policy die Ausführung (geprüft mit Chromium) – es fehlte also eine von zwei Schutzschichten. Voraussetzung wäre zudem ein präpariertes Inhaltspaket, das ein Ausbilder einreicht und der Super-Admin übernimmt, oder Zugriff auf den Ordner der Lerninhalte. | niedrig | **behoben** in 0.74.2: Zeichenreferenzen werden vor der Prüfung aufgelöst, betroffene Werte geleert; `iframe`, `frame`, `embed`, `object`, `style` werden entfernt. Test in `server/test/lernen.test.ts`. Nachprüfung 21.11.2026: hält. |
| E2 | **Kein zweiter Faktor für den lokalen Super-Admin.** ASVS 5.0 (6.3.3) verlangt auf Level 2 mehrere Faktoren. | niedrig | **bewusst so, mit Ausgleich:** Der Super-Admin sieht keine Pläne, Berichte oder Lernstände. Passwort mindestens 14 Zeichen, Sperre nach 5 Fehlversuchen, Begrenzung je IP, jeder Fehlversuch mit IP im Protokoll. `SECURITY.md` beschreibt, wie die Passwort-Anmeldung am Reverse Proxy auf das eigene Netz beschränkt wird. Alle anderen Konten melden sich über Entra an – dort gilt der zweite Faktor über den bedingten Zugriff (vom Betreiber bestätigt, 18.11.2026). |
| E3 | **Kein Abgleich neuer Passwörter mit Listen bekannter, geleakter Passwörter.** *Berichtigt bei der Nachprüfung:* Eine kleine Liste häufiger Wörter (`passwort`, `qwertz` …, auch mit angehängten Ziffern) und mindestens 14 Zeichen gibt es; die gängigen Listen der häufigsten Passwörter (ASVS 5.0, 6.2.4) bestehen fast nur aus kürzeren. Es fehlt der Abgleich mit Passwörtern aus Datenlecks (6.2.12, Level 2). | niedrig | **bewusst so** (Entscheidung des Betreibers, 21.11.2026): kein Abgleich über „Have I Been Pwned“ – der Server bräuchte dafür ausgehenden Zugang. Betrifft nur das eine lokale Konto; Ausgleich: mindestens 14 Zeichen, Liste häufiger Wörter, Passwortmanager, Passwort-Anmeldung am Proxy nur aus dem eigenen Netz. |
| E4 | **Dritte können den Super-Admin aussperren:** Fünf falsche Passwörter mit seinem Benutzernamen sperren das Konto für 15 Minuten. | Info | **bewusst so:** Die Sperre schützt vor dem Erraten. Wer die Passwort-Anmeldung wie in `SECURITY.md` nur aus dem eigenen Netz zulässt, schließt Dritte von außen aus. |
| E5 | **Die Version steht in jeder API-Antwort** (`X-App-Version`). | Info | **bewusst so:** Daran erkennt eine geöffnete Oberfläche ein Update. Das Repository ist öffentlich, die Version also ohnehin bekannt. |
| E6 | **Kurze Fehlertexte außerhalb der API ohne `Content-Type`** (400 „Ungültige Adresse“, 404 für fehlende Dateien, 405, die Ausweich-Antwort bei 500). ASVS 5.0, 4.1.1 verlangt Typ samt Zeichensatz bei jeder Antwort mit Inhalt. Mit `nosniff` nicht ausnutzbar. | niedrig | **behoben** in 0.74.3: `text/plain; charset=utf-8` bzw. `application/json; charset=utf-8`. Test in `server/test/http.test.ts`, live wiederholt. |
| E7 | **HSTS ohne `includeSubDomains`.** ASVS 5.0, 3.4.1 verlangt auf Level 2, dass die Regel auch für Unteradressen gilt. | niedrig | **behoben** in 0.74.3: `max-age=31536000; includeSubDomains`. Betrifft nur Adressen unterhalb der Adresse des Portals (z. B. `*.ausbildung.firma.de`), nicht andere Adressen der Firma. Test in `server/test/http.test.ts`. |
| E8 | **Zeilen ins Server-Log einschleusbar.** Beim Rücksprung von Microsoft schreibt das Portal den Parameter `error` ins Log; wer selbst eine Anmeldung beginnt, kann dort Zeilenumbrüche mitschicken und so echt aussehende Log-Zeilen erzeugen (z. B. „Super-Admin … angelegt“). Nur mit eingerichteter Microsoft-Anmeldung erreichbar, ohne Zugriff auf Daten. | niedrig | **behoben** in 0.74.3: Jede Log-Ausgabe läuft über `sichererLog` (`server/start.ts`) – Steuerzeichen werden zu „?“, jede weitere Zeile einer Meldung wird eingerückt; Stacktraces bleiben lesbar. Test in `server/test/log.test.ts`. |
| E9 | **CSP mit `base-uri 'self'`.** ASVS 5.0, 3.4.3 verlangt mindestens `object-src 'none'` und `base-uri 'none'`. | niedrig | **behoben** in 0.74.3: `base-uri 'none'` (das Portal nutzt kein `<base>`). Test in `server/test/http.test.ts`. |

## Funde des unabhängigen Prüfers

Beide Prüfer haben **keine ausnutzbare Schwachstelle** bestätigt – keinen Fund hoher, mittlerer oder niedriger Schwere. Hinweise:

| # | Hinweis | Schwere | Stand |
| --- | --- | --- | --- |
| P1 | Lokal über HTTP: kein HSTS, Cookie ohne `__Host-` und `Secure`. | Info | **so vorgesehen:** Mit `APP_URL=https://…` setzt das Portal `__Host-ap_sitzung`, `Secure` und HSTS selbst. Hängt daran, dass der Reverse Proxy HTTPS erzwingt (vom Betreiber bestätigt). |
| P2 | Kurze Signaturprüfung bei GIF, WebP und HEIC (`GIF8`, `RIFF…WEBP`, `ftyp`) – eine Datei, die zugleich Bild und etwas anderes ist, wäre denkbar. | Info | **akzeptiert:** Bilder gehen nur mit festem `Content-Type: image/…` und `nosniff` hinaus, alles andere nur als Download (`attachment`); dazu die strenge CSP. Nicht ausnutzbar. |
| P3 | Die SVG-Bereinigung arbeitet mit Mustern statt mit einem Parser – grundsätzlich spröder. | Info | **akzeptiert:** Die CSP ist die tragende Schutzschicht (`script-src 'self'` ohne `unsafe-inline`), die Bereinigung die zweite (seit E1 auch gegen Zeichenreferenzen). Ein Parser wäre eine neue Abhängigkeit. |
| P4 | Das Quiz liefert die richtigen Antworten mit der Frage an den Browser. | Info | **so gewollt:** Selbstlernen mit sofortiger Rückmeldung; es geht nur um den eigenen, privaten Lernstand. |
| P5 | Versionsnummer in jeder API-Antwort. | Info | wie E5. |

Den Fund E1 hat der erste Prüfer nicht gemeldet; die Funde E6 bis E9 kamen erst mit ASVS 5.0 dazu.

## Nachprüfung nach ASVS 5.0 (21.11.2026)

Vollständige Prüfung über alle Kapitel von 5.0 an Version 0.74.2, dazu die alten Funde gegengeprüft: E1 hält (Test und Nachprüfung im Code), E2 bis E5 und P1, P2 unverändert. Neu: E6 bis E9 (behoben), P3 bis P5 (Hinweise). E3 berichtigt (siehe oben).

**Ohne Fund geprüft (beide Prüfungen):**

- **Zugriff:** jede Rolle gegen fremde Azubis (Plan, Berichte, Anhänge, Urlaub, Profil, Bild) → 404; nicht zugewiesene Beauftragte und nicht zuständige Ausbilder sehen nichts; Super-Admin ohne Zugriff auf Pläne, Berichte, Urlaub, Lernstand (403); keine Rechteausweitung.
- **Private Daten der Azubis:** Lernstand und Notizen nur für den Azubi selbst (auch der zuständigen Ausbilderin 403); private Termine nicht für Betreuende; Wünsche zu Lerninhalten ohne Person.
- **Sitzungen:** Abmelden macht das Token sofort ungültig; Sperre des Kontos und Passwortwechsel beenden Sitzungen; Token 256 Bit, in der Datenbank nur als Hash.
- **Anmeldung:** gleiche Antwort und Rechenzeit für unbekannte Konten; Passwortwechsel nur mit dem bisherigen Passwort; Entwicklungsanmeldung im Betrieb 404.
- **OIDC (im Code):** Authorization Code mit PKCE (S256); `state` an den Browser gebunden und einmalig, `nonce` geprüft; feste Redirect-URI aus `APP_URL`; ID-Token nur mit RS256, Signatur, Aussteller, Empfänger und Ablauf über `openid-client`, Mandant (`tid`) geprüft; das Zugriffstoken dient nur einmal für das Profilbild und wird nicht gespeichert; keine Tokens in URLs, Logs oder im Browser.
- **CSRF und CORS:** schreibende Anfragen ohne oder mit fremdem `Origin` → 403; keine CORS-Freigaben; kein GET ändert etwas.
- **XSS:** alle API-Antworten JSON, React maskiert jede Ausgabe; einzige HTML-Einbettung sind die SVGs der Lerninhalte (E1, P3).
- **Injection:** SQL nur mit Platzhaltern; Kalender-Export nach RFC 5545 maskiert; PDF mit Hex-Zeichenketten; Mail-Kopfzeilen einzeilig.
- **Dateien:** kein Zugriff außerhalb des Ordners der Oberfläche; keine `.env`, kein `.git`, keine Quelltextkarten; ZIP ohne Pfade nach außen und mit Grenzen; Anhänge am Dateianfang geprüft, Downloads als Anhang mit `nosniff`.
- **SSRF, Weiterleitungen:** Ziele nur aus der `.env`, Weiterleitungen beim Abruf verboten; Rücksprünge nur auf feste Ziele.
- **Header und Fehler:** CSP, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, COOP/CORP, `Permissions-Policy` auf allen Antworten; `HEAD`, `OPTIONS`, `TRACE` an der API → 405; 500 nur „Interner Fehler“.
- **Daten im Browser:** `localStorage` nur für Ansichts-Einstellungen (Farbschema, aufgeklappte Hilfen, Führung gesehen), keine Inhalte; der Service Worker speichert nur die Offline-Seite; API-Antworten `no-store`.
- **Logging:** keine Passwörter, Tokens, Sitzungs-IDs oder Geheimnisse im Log.
- **Geschäftslogik:** Azubis legen keine Schul- oder Einsatz-Einträge an und genehmigen keinen Urlaub; abgezeichnete Berichte gesperrt; Stunden begrenzt.
- **Abhängigkeiten:** `npm audit` in der CI grün; Dependabot hält Pakete, Docker-Abbild und Actions aktuell.

## Nachprüfung 24.11.2026 (Version 0.83.1)

Gezielt geprüft, was seit 0.74.3 dazugekommen ist: Anmeldung in der Teams-App (`POST /api/auth/teams`, `/teams/app`), angemeldete Geräte (`/api/ich/sitzungen`), Klassen und Schulblöcke, Einlesen von Schulplänen und alten Berichten über den Dienst „import“, Wochenende im Berichtsheft, Einsatzwünsche, Erinnerungen und Zeitleiste (35 neue Routen, jetzt 185). Gleicher Aufbau wie zuvor: Produktions-Build mit eigener Datenbank, zwei Azubis, zwei Ausbilder, zwei Beauftragte (eine zugewiesen, einer nicht), Super-Admin; Teams-App und Entra mit erfundenen Kennungen eingeschaltet (ohne Verbindung zu Microsoft). Der Dienst „import“ lief nicht; seine Antworten wurden im Austauschordner nachgestellt – auch so, als wäre er übernommen.

| # | Fund | Schwere | Stand |
| --- | --- | --- | --- |
| E10 | **Verweise (Symlinks) aus dem Dienst „import“ wurden gelesen.** Der Dienst verarbeitet fremde PDFs in einem abgeschotteten Container und schreibt nach `data/import`. Wäre er über eine Lücke in den Lesewerkzeugen übernommen, hätte er statt `text.txt` oder `seite-1.pdf` einen Verweis auf eine Datei der App ablegen können; die App folgte ihm. Nachgestellt: Eine Textdatei außerhalb des Auftrags erschien in der Vorschau des Azubis. Ausnutzbar nur mit einer zweiten Lücke; Seiten müssen ohnehin mit `%PDF-` beginnen, Text erscheint nur, soweit er wie ein Bericht aussieht. | niedrig | **behoben** in 0.83.2: Dateien des Dienstes nur als echte Datei (`O_NOFOLLOW`, Prüfung auf reguläre Datei, Größengrenze), Auftragsordner nur als echter Ordner (`liesRoh` in `server/import-dienst.ts`). Test in `server/test/berichtsheft-import.test.ts`, Angriff wiederholt. |
| E11 | **Erinnerungen zeigten den Plan weiter, nachdem der Zugriff endete.** Eine Beauftragte, deren Zuweisung endete, sah über ihre Erinnerung „vor einem Einsatz“ weiter Titel und neue Tage des Einsatzes, wenn er umbenannt oder verschoben wurde. | niedrig | **behoben** in 0.83.2: Sieht die Person den Azubi (oder den Einsatz) nicht mehr, löst sich die Erinnerung vom Einsatz und behält ihren letzten Tag. Test in `server/test/erinnerung.test.ts`. |
| E12 | **PDF alter Berichte kam nicht an** (kein Sicherheitsfund): `POST /api/azubis/:id/einlesen` mit `application/pdf` lief in „Anfrage muss gültiges JSON sein“ – der Webserver ließ PDFs nur beim Schulplan durch. | Info | **behoben** in 0.83.2: beide Pfade, Grenze 11 MB vor der Prüfung in der API (10 MB). Test in `server/test/http.test.ts`. |

**Unabhängiger Prüfer:** ein neuer Agent ohne Vorwissen (nur Adresse, Zugänge je Rolle, Pfad zum Code) hat die Instanz mit 0.83.1 und den Korrekturen für E10 und E12 angegriffen – **kein Fund**. Er hat den nachgestellten Symlink-Angriff selbst wiederholt (auch über „übernehmen“ mit Originalseite): kein fremder Text, kein fremder Anhang. Hinweise:

| # | Hinweis | Schwere | Stand |
| --- | --- | --- | --- |
| P6 | Die SVG-Bereinigung der Lerninhalte ist eine Sperrliste. | Info | wie P3 – kein Durchbruch gefunden, die CSP trägt. |
| P7 | Die Testinstanz lief als `root`. | Info | **nur in der Prüfumgebung:** Im Container startet das Skript als root, richtet den Datenordner ein und wechselt dann zum Benutzer `node` (V13); der Dienst „import“ läuft als eigener Benutzer ohne Rechte. |

**Ohne Fund geprüft:**

- **Einsatzwünsche:** fremder Azubi und nicht zuständiger Ausbilder → 404, Beauftragte und Super-Admin → 403, auch nicht in der Glocke; Status, Einsatz und Entscheidung lassen sich beim Anlegen nicht mitschicken; Zeiträume begrenzt; Grund nicht im Plan.
- **Erinnerungen:** fremde Erinnerung lesen, abhaken, löschen → 404; nur Azubis, die man sieht (bzw. künftige Zuweisung, siehe Entscheidungen); fremde Einsätze → 400; Steuerzeichen abgelehnt; Glocke nur für die Person selbst.
- **Teams-Anmeldung:** Token mit `alg: none`, `HS256`, fremdem oder fehlendem Schlüssel, falscher Form → 401 (im Protokoll); ohne `Origin` → 403. `/teams/app`: Ziel nur als eigener Pfad (`javascript:`, `//…`, `/\…`, eingeschleustes HTML → Startseite), eigene CSP ohne Skripte von außen.
- **Angemeldete Geräte:** fremde Sitzung über ihre Kennung beenden → 404; Gerät nur als Browser und System.
- **Einlesen:** Aufträge anderer Personen und anderer Art → 404; andere Rollen → 403; Kennung nur 32 Hex-Zeichen.

## Nachprüfung 05.12.2026 (Version 0.91.2)

Gezielt geprüft, was seit 0.83.2 dazugekommen ist: Game Vault (Pflanzenregal, Lernspiele, Duelle zwischen Azubis), Schalter für die Teams-App beim Super-Admin (`PUT /api/teams`), Berichte eine Woche im Voraus und Speichern von selbst, neue Anmeldeseite mit Hinweisen aus der Adresse, die Dateiablage (Upload mit Fortschritt) und die neuen Farben (23 neue Routen, jetzt 208). Gleicher Aufbau wie zuvor: Produktions-Build mit eigener Datenbank; drei Azubis (zwei im selben Beruf, einer in einem anderen), zwei Ausbilder (je für andere Azubis zuständig), zwei Beauftragte (eine zugewiesen, einer nicht), Super-Admin; Entra mit erfundenen Kennungen eingeschaltet (ohne Verbindung zu Microsoft), Game Vault eingeschaltet. Zusätzlich jede der 208 Routen als jede Rolle mit Eingaben beschickt, die Fehler provozieren sollen (falsche Typen, sehr große Zahlen, Namen wie `__proto__`, `constructor`, `toString` als Wert und als Kennung im Pfad) – rund 22 000 Anfragen; gesucht waren Antworten mit 500.

| # | Fund | Schwere | Stand |
| --- | --- | --- | --- |
| E13 | **Game Vault nahm Namen an, die in jedem Objekt stecken.** `POST /api/regal/kaufen`, `/api/regal/paket` und `/api/regal/pflanzen/:id/booster` prüften Sorte, Booster und Gadget mit `in` gegen eine Tabelle; `toString`, `constructor` oder `__proto__` galten deshalb als bekannt. Folge: 500 „Interner Fehler“ (Einzelheiten nur im Server-Log) – und an der eigenen Pflanze ließ sich ohne Vorrat ein Booster namens „toString“ eintragen, der nichts bewirkt, den Platz aber zwei Wochen belegt. Kein Zugriff auf fremde Daten, kein Vorteil; betroffen ist nur das eigene Regal. Auch vom unabhängigen Prüfer gefunden. | niedrig | **behoben** in 0.91.3: Prüfung mit `Object.hasOwn`. Test in `server/test/regal.test.ts`, Angriff an der Instanz wiederholt (400). |
| E14 | **Anmeldeseite blieb leer bei `?fehler=__proto__`.** Die Seite schlug den Fehlercode aus der Adresse in einer Tabelle nach; `__proto__` lieferte ein Objekt statt eines Textes, und die Oberfläche brach ab (leere Seite). Nur für die Person, die einen so gebauten Link öffnet; kein Zugriff auf Daten. Der Fehler bestand schon vor der neuen Anmeldeseite. | Info | **behoben** in 0.91.3: nur eigene Einträge der Tabelle. Test in `e2e/01-anmeldung.test.ts`. |

**Unabhängiger Prüfer:** ein neuer Agent ohne Vorwissen (nur Adresse, Zugänge je Rolle, Pfad zum Code; `docs/sicherheit*.md` ausdrücklich nicht gelesen) hat eine eigene Instanz mit 0.91.2 angegriffen. Jeden Fund habe ich an meiner Instanz nachgestellt, bewertet und nach der Korrektur erneut angegriffen.

| # | Fund | Schwere | Stand |
| --- | --- | --- | --- |
| P8 | **Ausbilder konnten sich über eine Abteilung Zugriff auf fremde Azubis geben.** Abteilungen sind Stammdaten für das ganze Portal; jeder Ausbilder durfte bei jeder Abteilung Personen hinterlegen. Wer hinterlegt ist, wird allen Einsätzen dieser Abteilung automatisch zugewiesen. Ein Ausbilder, der für einen Azubi nicht zuständig ist, trug sich selbst als Stellvertretung ein – und sah danach Plan, Profil, Urlaub und eingereichte Berichte dieses Azubis und konnte Berichte abzeichnen. Entwürfe blieben verborgen. Voraussetzung: Rolle Ausbilder; die Änderung stand im Protokoll. Besteht seit 0.38.0 und wurde in den früheren Prüfungen nicht gefunden – die Tests für fremde Kennungen prüfen einzelne Routen, nicht diesen Umweg über Stammdaten. | mittel | **behoben** in 0.91.3 (Entscheidung des Betreibers, 05.12.2026): Die Personen einer Abteilung ändert nur, wer alle Azubis verwaltet, die dort Einsätze haben (zuständig, Azubi ohne Ausbilder oder Gesamtsicht) – sonst 403, in der Oberfläche gesperrt mit Erklärung. Umbenennen und Anlegen bleiben für alle Ausbilder. Test in `server/test/abteilung.test.ts`, Angriff wiederholt (403, weiterhin 404 auf den Azubi). |
| P9 | **Grafiken der Lerninhalte konnten HTML einschleusen.** Die Bereinigung war eine Sperrliste (P3, P6): Was nach `</svg>` stand, blieb stehen und landete als HTML in der Seite. Nachgestellt: `<meta http-equiv="refresh">` leitete den Browser nach wenigen Sekunden auf eine fremde Adresse; dazu ein Formular mit Passwortfeld und – über `<a id="x"href=…>` ohne Leerzeichen – ein Link nach außen mit frei wählbarem Text. Skripte blieben durch die CSP blockiert. Voraussetzung: ein präpariertes Inhaltspaket, das ein Ausbilder einreicht und der Super-Admin übernimmt (die Nutzlast ist in der Vorschau nicht zu sehen), oder Zugriff auf den Ordner der Lerninhalte. | mittel | **behoben** in 0.91.3: Positivliste. Übrig bleibt nur das eine `<svg>` mit erlaubten Elementen (Formen, Text, Marker, Verläufe …) und erlaubten Attributen; Verweise nur auf Sprungmarken in der Grafik; die Grafik wird aus den erkannten Teilen neu geschrieben. 208 vorhandene Grafiken kommen unverändert heraus. Test in `server/test/lernen.test.ts`; über den Einleser nachgestellt: nichts davon kommt an. |
| P10 | **Ein PDF des Berichtshefts hielt das ganze Portal an.** Das Dokument entstand in einem Stück; bei einem vollen Heft (56 Wochen, jeder Abschnitt ausgereizt, 2,3 MB) antwortete der Server 2,5 bis 3 Sekunden lang niemandem. Wer angemeldet ist und das Heft wiederholt abruft, kann das Portal so für alle lahmlegen. Kein Zugriff auf Daten. | mittel | **behoben** in 0.91.3: Das PDF entsteht Bericht für Bericht, dazwischen kommen andere Anfragen dran (gemessen: längste Wartezeit 0,12 statt 2,5 Sekunden); je Konto entsteht nur ein PDF zur selben Zeit, ein zweites wird mit 429 abgelehnt. Tests in `server/test/berichte.test.ts`. |
| P11 | Dateinamen von Anhängen behielten unsichtbare Zeichen, die die Schreibrichtung drehen – ein Name konnte anders aussehen, als er endet (`…gnp.exe.pdf`). Der Dateityp wird am Inhalt geprüft; ausgeliefert wird mit festem Typ. | Info | **behoben** in 0.91.3: Diese Zeichen fallen aus dem Namen. Test in `server/test/anhang.test.ts`. |
| P12 | Spiele im Game Vault lassen sich überlisten: Die richtigen Antworten kommen mit der Runde zum Browser (für die sofortige Rückmeldung), eine „geschaffte Runde“ meldet der Browser selbst, und zwei Azubis können sich Tropfen fürs Mitmachen beliebig zuspielen. | Info | **bewusst so:** freiwilliges Spiel ohne Rangliste und ohne Sicht für Ausbilder, Beauftragte oder Super-Admin; betroffen sind nur das eigene Regal und ein Pokal im Duell. Siehe Entscheidungen. |
| P13 | Ausbilder verwalten die Konten aller Ausbildungsbeauftragten einschließlich der Verknüpfung mit Microsoft. | Info | **eingeschränkt** in 0.93.4 (Entscheidung des Betreibers, 13.12.2026): Die Verknüpfung mit Microsoft und den Anmeldenamen von Beauftragten und Ausbildern ändert nur noch der Super-Admin; Ausbilder legen Beauftragte weiter an und pflegen sie. Siehe „Nachprüfung 13.12.2026“. |

**Ohne Fund geprüft:**

- **Game Vault:** alle Routen nur für Azubis (Ausbilder, Beauftragte, Super-Admin → 403; ohne Anmeldung → 401); fremde Pflanze gießen oder weggeben → 404; der Schalter nur beim Super-Admin (protokolliert), er sieht nichts über einzelne Azubis.
- **Duelle:** nur Azubis desselben Berufs, die mitmachen (anderer Beruf, andere Rolle, man selbst → 404); fremdes Duell lesen, annehmen, starten, beenden, löschen → 404; Ergebnis vor dem Start, zweiter Start, zweites Ergebnis → 409; gefälschte Züge und Antworten (falsche Typen, zu viele, Kennungen außerhalb) → 400; acht gleichzeitige Herausforderungen → ein Duell; in der Glocke nur bei den beiden Beteiligten, ohne Namen und Punkte, bei niemandem sonst.
- **Teams-App:** Einschalten und App-ID nur als Super-Admin (andere → 403), App-ID nur als GUID, auch mit Zeilenumbruch nicht einschleusbar; die Freigabe zum Einbetten folgt dem Schalter sofort (`frame-ancestors` bzw. `X-Frame-Options: DENY`).
- **Berichte:** höchstens eine Woche im Voraus (sonst 400), einreichen erst ab dem Montag der Woche (409); der Entwurf der kommenden Woche ist für Ausbilderin und Beauftragte nicht zu sehen (kein Text, nicht in der Liste, nicht im PDF); nicht zuständige Ausbilder, andere Azubis → 404, Super-Admin → 403.
- **Uploads über die Dateiablage:** SVG, HTML, Programm, falscher Inhalt zur Endung → 400; Pfade, HTML und Zeilenumbrüche im Namen werden entfernt; Abruf nur für Berechtigte, mit festem Typ und `nosniff`.
- **Herkunft:** fremder, fehlender und `null`-`Origin` → 403, `text/plain` statt JSON → 400 – auch auf den neuen Routen.
- **Pakete:** `npm audit` ohne Fund.

## Stand je ASVS-Kapitel (5.0)

| Kapitel | Stand | Umsetzung und Belege |
| --- | --- | --- |
| V1 Encoding und Sanitization | erfüllt | React maskiert jede Ausgabe; SQL mit Platzhaltern; ICS und Mail-Kopfzeilen maskiert; PDF als Hex; SVG aus Lerninhalten nur nach Positivliste (E1, P9): ein `<svg>` mit erlaubten Elementen und Attributen, neu geschrieben; dahinter die CSP. |
| V2 Validierung und Geschäftslogik | erfüllt | Eingaben serverseitig mit Länge und ohne Steuerzeichen (`text()` in `server/api-basis.ts`), feste Felder je Route, Auswahlwerte nur als eigene Einträge der Tabellen (`Object.hasOwn`, E13); Abläufe (einreichen, abzeichnen, bestätigen, genehmigen) prüfen Rolle und Zuständigkeit; Begrenzung nur bei Anmeldung und Kalender-Abruf (siehe Entscheidungen). |
| V3 Web-Frontend | erfüllt | CSP ohne `unsafe-inline`, `object-src 'none'`, `base-uri 'none'` (E9), `frame-ancestors 'none'` – mit eingeschalteter Teams-App (ab 0.77.0; Schalter beim Super-Admin ab 0.84.0, protokolliert) nur Teams- und Microsoft-365-Adressen, dann ohne `X-Frame-Options`; der Einstieg `/teams/app` enthält keine Daten, lädt nur eigene Skripte, Ziel nur als eigener Pfad; HSTS mit `includeSubDomains` (E7); Cookie `__Host-`, `HttpOnly`, `Secure`, `SameSite=Lax` (in der Teams-App ein eigenes Cookie mit `SameSite=None; Partitioned` – nur unter Teams gesendet, CSRF weiter über `Origin`); COOP, CORP, `nosniff`, `Referrer-Policy`; CSRF über `Origin`. |
| V4 API und Web-Services | erfüllt | Nur JSON mit Typprüfung, Antworten mit Typ und Zeichensatz (E6); Grenzen für Anfragen; unbekannte Methoden 405; keine CORS-Freigaben. |
| V5 Dateien | erfüllt | Erlaubte Typen am Dateianfang, Größen- und Zahlgrenzen, ZIP ohne Pfade nach außen und mit Grenze für den entpackten Inhalt; Auslieferung nur nach Rechteprüfung, `nosniff`, Downloads als Anhang; Dateien in der Datenbank, nicht im Dateisystem. |
| V6 Authentifizierung | teilweise | Entra (zweiter Faktor dort). Super-Admin: mindestens 14 Zeichen, höchstens 200, keine Zusammensetzungsregeln, Liste häufiger Wörter, Wechsel nur mit altem Passwort, Sperre und Begrenzung je IP, Startpasswort muss geändert werden. Bewusst nicht: zweiter Faktor für den Super-Admin (E2, ausgeglichen) und Abgleich mit Passwörtern aus Datenlecks (E3, Entscheidung des Betreibers). |
| V7 Sitzungen | erfüllt | Zufälliges Token nur als Hash; neue Sitzung je Anmeldung; Leerlauf 8 Stunden, höchstens 24; Abmelden, Sperre, Passwortwechsel und eine neue Anmeldung im selben Browser (E15) beenden Sitzungen; Warnung vor dem Ende. Seit 0.75.0 unter „Konto“ die eigenen Sitzungen mit Gerät (nur Browser und System), einzeln oder alle anderen abmelden (7.5.2). Abweichung: ohne erneute Anmeldung vor dem Abmelden anderer Geräte (Entscheidung des Betreibers – es ist eine Schutzhandlung). |
| V8 Autorisierung | erfüllt | Rechte zentral (`server/rechte.ts`), jede Route mit `wer`, fremde Kennung → 404, falsche Rolle → 403 – für jede Route im Test. Personen einer Abteilung ändert nur, wer alle dort eingesetzten Azubis verwaltet (P8). Zuweisungen gelten, solange sie laufen; danach nur noch die Berichte des eigenen Zeitraums (P28). Die Bindung an Microsoft löst nur der Super-Admin (P13, P30). |
| V9 Self-contained Tokens | erfüllt | Das Portal stellt keine eigenen Tokens aus; das ID-Token von Entra prüft `openid-client` (Signatur RS256, Aussteller, Empfänger, Ablauf, `nonce`). |
| V10 OAuth und OIDC | erfüllt | Authorization Code mit PKCE (S256), `state` einmalig und an den Browser gebunden, feste Redirect-URI, Mandant geprüft; Tokens nur im Server, nicht gespeichert; kein Refresh-Token. Gegen einen echten Mandanten nicht geprüft. |
| V11 Kryptografie | erfüllt | scrypt (N = 2¹⁷, OWASP-Werte) mit Vergleich in konstanter Zeit; SHA-256 für Sitzungs-Hashes; Zufall aus `crypto.randomBytes`; keine eigene Kryptografie. Übersicht unter „Dokumentierte Sicherheitsentscheidungen“. |
| V12 Sichere Kommunikation | beim Betreiber | TLS am Reverse Proxy (bestätigt 18.11.2026), HSTS vom Portal. Zwischen Proxy und Container unverschlüsselt über `127.0.0.1` auf demselben Host (Entscheidung). Ausgehend: Teams-Kanal nur `https://`, Microsoft Graph für die Teams-App (Token per Client-Credentials, nur im Speicher, nie im Log), SMTP mit STARTTLS oder TLS, Anmeldung am Mailserver nur verschlüsselt. |
| V13 Konfiguration | erfüllt | Geheimnisse nur in `.env`, nie im Log; keine Quelltextkarten, keine Verzeichnislisten, kein `.git` im Abbild; `DEV_ANMELDUNG` wirkt im Betrieb nicht; Container als Benutzer `node`, `no-new-privileges`, nur nötige Linux-Rechte, Port nur an 127.0.0.1. Version im Header (E5). |
| V14 Datenschutz | erfüllt | Datenklassen und Zugriff festgelegt (siehe Entscheidungen); private Daten der Azubis nur für sie selbst; `no-store`; keine Inhalte im Browser-Speicher; Löschfristen für Protokoll und Rückmeldungen. Das Geheimnis des Kalender-Abos steht zwangsläufig im Link (Kalenderprogramme können sich nicht anmelden). |
| V15 Sicheres Programmieren und Architektur | teilweise | Ein Einstieg für alle Anfragen, wenige Pakete, Lockfile mit Prüfsummen, `npm ci`, CodeQL, Dependabot; keine Massenzuweisung (Felder einzeln gelesen). Fristen für das Schließen bekannter Lücken in Paketen festgelegt (15.1.1, siehe Entscheidungen). |
| V16 Logging und Fehlerbehandlung | teilweise | Protokoll in der Datenbank: Anmeldungen, Fehlversuche mit IP, Änderungen an Konten, Rechten und Einstellungen, Zeit in UTC, 90 Tage. Server-Log ohne Geheimnisse und gegen eingeschleuste Zeilen geschützt (E8). Fehler ohne Interna. Bewusst nicht: abgelehnte Zugriffe (16.3.2, Entscheidung mit Blick auf den Betriebsrat). Beim Betreiber: Log an ein getrenntes System (16.4.3). |
| V17 WebRTC | nicht zutreffend | Das Portal nutzt kein WebRTC. |

## Dokumentierte Sicherheitsentscheidungen

- **Rollen und Rechte:** Azubi (eigene Daten), Ausbildungsbeauftragte (zugewiesene Azubis, im Rahmen der Zuweisung), Ausbilder (zuständige und unbetreute Azubis, Stammdaten), Super-Admin (Konten, Einstellungen, Protokoll, Fehlermeldungen – keine Pläne, Berichte, Lernstände). Einzelheiten in `docs/spec.md` und `server/rechte.ts`.
- **Schützenswerte Daten:**
  - *privat für den Azubi:* Lernstand, Abzeichen, Übungsergebnisse, Planer-Eintragungen (außer Terminen), Begleiter, private Termine, Entwürfe;
  - *personenbezogen, für Betreuende:* Plan, Berichte mit Anhängen, Urlaub, Profil, Profilbild;
  - *ohne Person:* Wünsche zu Lerninhalten;
  - *Geheimnisse:* Webhook-Adresse des Teams-Kanals, SMTP-Zugang, Entra-Schlüssel (nur `.env`), Geheimnis des Kalender-Abos (256 Bit, nur als Link beim Besitzer).
- **Sitzungen:** Ende nach 8 Stunden ohne Anfrage, spätestens nach 24 Stunden; Anmeldevorgang mit Microsoft 10 Minuten gültig. Unter „Konto“ sieht jede Person ihre eigenen Sitzungen (Gerät nur als Browser und System, keine IP-Adresse) und meldet andere Geräte ab – ohne erneute Anmeldung (Entscheidung des Betreibers, 21.11.2026).
- **Fehlversuche:** Super-Admin nach 5 falschen Passwörtern 15 Minuten gesperrt; je IP höchstens 30 Passwort-Anmeldungen und 600 Microsoft-Anmeldungen in 15 Minuten; Kalender-Abruf höchstens 300 je IP in 15 Minuten. Je Konto in 15 Minuten (seit 0.97.0, E16): Testmail und Test-Benachrichtigung 5, Suche in Microsoft, „Mail an die Personalstelle senden“ und neuer Kalender-Link 20; fünf falsche Angaben des bisherigen Passworts beim Ändern beenden die Sitzung (P33). Andere Routen sind nicht begrenzt – sie verlangen eine Anmeldung aus dem eigenen Entra-Mandanten.
- **Passwörter:** 14 bis 200 Zeichen, keine Zusammensetzungsregeln, keine erzwungenen Wechsel; scrypt.
- **Dateien:** Plan der Berufsschule als PDF bis 10 MB (nur zum Einlesen, wird danach gelöscht); Anhänge an Berichten nur JPG, PNG, GIF, WebP, HEIC, PDF, DOCX, XLSX, PPTX, ODT, ODS, ODP (ohne Makros), je Datei höchstens 5 MB, 12 je Bericht, zusammen höchstens 30 MB; Logo PNG, JPEG oder WebP bis 150 KB; Lerninhalte als ZIP bis 15 MB, höchstens 600 Dateien, je Datei 5 MB, entpackt 40 MB; jede andere Anfrage höchstens 256 KB.
- **Kryptografie:** scrypt für das Passwort, SHA-256 für Sitzungs-Tokens in der Datenbank, `crypto.randomBytes` für Tokens, `state`, `nonce` und Geheimnisse; TLS am Reverse Proxy; RS256 für ID-Tokens.
- **Protokoll:** Anmeldungen, Fehlversuche (mit IP), Abmeldungen, Änderungen an Konten, Rechten, Zuweisungen und Einstellungen; Aufbewahrung 90 Tage. Erledigte Rückmeldungen werden nach 30 Tagen gelöscht. Abgelehnte Zugriffe werden nicht protokolliert (Begründung in sicherheit-owasp.md). Das Server-Log (Fehler, Start, Ausfälle von Teams und Mail) enthält keine personenbezogenen Inhalte und keine Geheimnisse; seine Zeitstempel setzt Docker.
- **Lücken in Paketen (15.1.1, festgelegt 21.11.2026):** kritisch innerhalb von 3 Tagen, hoch innerhalb von 7 Tagen, mittel innerhalb von 30 Tagen, niedrig mit dem nächsten Update. Gemeldet werden sie von Dependabot und `npm audit` in der CI; gilt für Pakete im Betrieb, das Docker-Abbild und die GitHub Actions.
- **Teams-App (ab 0.77.0):** Nachrichten an einzelne Personen gehen nicht mehr über einen Workflow mit geheimer Adresse (wer sie kannte, konnte jeder Person im Mandanten schreiben), sondern über Microsoft Graph mit der Anwendungsberechtigung `TeamsActivity.Send`. Sie erlaubt nur Meldungen im Aktivitätsfeed über die eigene, im Mandanten verteilte App. Inhalt: kurzer Text ohne Namen, Empfänger ist die Entra-Objekt-ID.
- **Anmeldung in der Teams-App (ab 0.77.0):** Token von Teams (Single Sign-on), geprüft ohne Zusatzpaket: nur RS256 mit Schlüssel des eigenen Mandanten (`kid`), Aussteller und `tid` des Mandanten, Empfänger `api://<Host>/<Client-ID>` oder die Client-ID, `exp`/`nbf` mit 60 s Spielraum, Bereich `access_as_user`, anfordernde App aus einer festen Liste (Teams, Outlook, Microsoft 365). Konto über die Objekt-ID wie bei der Anmeldung im Browser; gesperrte und unbekannte Konten → 403. Begrenzung wie Microsoft-Anmeldungen (600 je IP in 15 Minuten). Fehlversuche stehen im Protokoll.
- **Einbetten (ab 0.77.0):** Mit Teams-App darf das Portal in Teams und Microsoft 365 eingebettet werden. Klickjacking ist damit nur aus diesen Seiten von Microsoft möglich; ohne `TEAMS_APP_ID` bleibt `frame-ancestors 'none'`.
- **Dienst „import“ (ab 0.79.0):** eigener Container ohne Netz, schreibgeschützt, ohne Linux-Rechte, mit Grenzen für CPU, Speicher und Prozesse; Austausch nur über `data/import`. Uploads nur als PDF (Dateianfang `%PDF-`, höchstens 10 MB, höchstens 40 Seiten, Texterkennung höchstens 20 Seiten) und nur für Ausbilder; Aufträge gehören der Person, die sie angelegt hat (fremde Kennung → 404, Kennung nur 32 Hex-Zeichen). Datei und Text werden nach dem Übernehmen gelöscht, spätestens nach 24 Stunden. Die Antwort des Sprachmodells wird wie eine Eingabe von außen geprüft (feste Form, gültige Daten, Klasse muss existieren) und erst nach Bestätigung gespeichert.
- **Alte Berichte einlesen (ab 0.80.0):** dieselben Grenzen; Upload nur durch den Azubi für sich selbst (`eigenerAzubi`, fremde Kennung → 404, andere Rollen → 403). Aufträge sind je Art getrennt (`art` in der Auftragsdatei) – ein Auftrag für alte Berichte ist über die Routen des Schulplans nicht erreichbar und umgekehrt. Übernommenes läuft durch dieselbe Prüfung wie ein gespeicherter Bericht (`pruefeInhalt`) und wird nur für Wochen ohne Bericht, innerhalb der Ausbildungszeit und nicht in der Zukunft angelegt. Originalseiten: nur Dateien `seite-<Zahl>.pdf` aus dem eigenen Auftrag, Dateianfang `%PDF-`, höchstens 5 MB, höchstens 4 je Bericht. Entwürfe bleiben privat, bis der Azubi sie einreicht.
- **Erinnerungen (ab 0.83.0):** privat für die Person, die sie anlegt; fällige in ihrer Glocke, per Teams und E-Mail ohne Namen und Text. Beauftragte dürfen sie schon vor einer künftigen Zuweisung anlegen (Entscheidung des Betreibers, 24.11.2026) – dann sehen sie dort Namen und die Einsätze in ihrer Abteilung, sonst nichts aus dem Plan. Endet der Zugriff, löst sich die Erinnerung vom Einsatz (E11).
- **Einsatzwünsche (ab 0.83.0):** sichtbar für den Azubi und Ausbilder, die ihn sehen; entscheiden kann nur, wer ihn verwaltet. Nicht für Beauftragte, auch nicht in der Glocke.
- **Abteilungen (ab 0.91.3, entschieden 05.12.2026):** Wer bei einer Abteilung hinterlegt ist, hat für die Dauer der Einsätze dort die Rechte einer Zuweisung. Deshalb ändert die Personen nur, wer alle Azubis mit Einsätzen in dieser Abteilung verwaltet, oder ein Ausbilder mit Gesamtsicht (P8). Anlegen und Umbenennen bleiben für alle Ausbilder.
- **Game Vault (ab 0.86.0):** freiwillig, privat für den Azubi, vom Super-Admin für das Portal einzuschalten; keine Route für andere Rollen, keine Rangliste. Duelle nur zwischen Azubis desselben Berufs, die mitmachen wollen; gespeichert nur, solange ein Duell läuft; in der Glocke ohne Namen und Punkte, nie per Teams oder E-Mail. Die Spiele sind nicht gegen Überlisten gesichert (P12) – es hängt nichts daran außer dem eigenen Regal.
- **Berichtsheft als PDF (ab 0.91.3):** höchstens 400 Berichte je Dokument, je Konto ein PDF zur selben Zeit (sonst 429); das Dokument entsteht in Schritten, damit andere Anfragen drankommen (P10).
- **Mehrere Konten und Suche in Microsoft (ab 0.92.0):** dieselben Prüfungen wie beim einzelnen Anlegen (Rolle, Anmeldename, keine Super-Admins), höchstens 50 Zeilen je Anfrage. Abteilungen nur durch Ausbilder und nur, wo sie die Personen ändern dürften (P8 gilt auch hier). Die Suche (`ENTRA_SUCHE`, Anwendungsberechtigung `User.ReadBasic.All`) liest das Basisprofil aller Konten im Mandanten – nur Ausbilder und Super-Admin dürfen suchen, höchstens 50 Namen je Anfrage, nichts wird gespeichert oder protokolliert. Namen gehen ohne Anführungszeichen und Rückstriche in `$search`. Token wie bei der Teams-App nur im Speicher. Nicht an einem echten Mandanten erprobt.
- **Grafiken in Lerninhalten (ab 0.91.3):** Positivliste – erlaubt sind `svg`, `g`, `defs`, `symbol`, `use`, `path`, `rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`, `text`, `tspan`, `title`, `desc`, `marker`, Verläufe, `clipPath`, `mask`, `pattern` und ihre Darstellungs-Attribute; keine Links, keine Bewegung, keine `style`-Angaben (P9).
- **Zuweisungen enden wirklich (ab 0.97.0, entschieden 15.12.2026):** Beauftragte und vertretende Ausbilder sehen einen Azubi, solange die Zuweisung läuft. Danach bleiben nur die Berichte der Wochen ihres Zeitraums lesbar und abzeichenbar – samt Anhängen, PDF und den Einträgen der Glocke zu diesen Berichten. Alles andere ist 404.
- **Bindung an Microsoft (ab 0.97.0, entschieden 15.12.2026; ersetzt die Entscheidung vom 13.12.2026):** „Verknüpfung lösen“ nur beim Super-Admin, für jede Rolle. Den Anmeldenamen ändert ein Ausbilder nur bei einem eigenen Azubi, der nicht verknüpft ist und sich noch nie angemeldet hat.
- **Betrieb und Personalstelle (ab 0.100.0, entschieden 17.12.2026; die Adresse seit 0.97.0):** Name, Anschrift, Bundesland, Adresse und Anrede der Personalstelle ändert nur der Super-Admin (`PUT /api/betrieb`), ebenso die Testmail. Änderungen stehen im Protokoll, Bundesland und Adresse mit altem und neuem Wert. Ausbilder sehen Bundesland und Adresse zur Kontrolle (P37). Die Form des Berichtshefts bleibt bei den Ausbildern (`PUT /api/stammdaten/berichtsform`) – der Super-Admin stellt sie nicht ein.
- **Stellvertretung in einer Abteilung (bestätigt 15.12.2026):** Wer bei einer Abteilung als Stellvertretung eingetragen ist, wird mit jedem Einsatz dort zuständig – auch ein Ausbilder, der sich in einer neuen, noch leeren Abteilung selbst einträgt. Beim Planen des Einsatzes steht unter der Abteilung, wer damit zuständig wird; das Eintragen steht im Protokoll (P29).
- **PUT ersetzt den ganzen Datensatz:** `PUT …/profil` setzt fehlende Felder auf leer. Das dürfen nur Berechtigte, und es steht im Protokoll (P31). `PUT /api/betrieb` (seit 0.100.0) lässt fehlende Felder, wie sie sind.
- **Interne Verbindung:** Reverse Proxy und Container auf demselben Host, Verbindung über `127.0.0.1` ohne TLS.

## Offene Punkte

- **Beim Betrieb zu setzen** (steht in `SECURITY.md`): `APP_URL` mit `https://`, `TRUST_PROXY=true` hinter dem Reverse Proxy, Passwort-Anmeldung `POST /api/auth/lokal` am Proxy auf das eigene Netz beschränken; das Container-Log an ein getrenntes System weitergeben (16.4.3), z. B. über den Logging-Treiber von Docker.
- **Auf GitHub ansehen:** offene Meldungen von Dependabot und CodeQL (Reiter „Security“) – aus der Prüfumgebung nicht lesbar.

## Nicht geprüft

- Die Anmeldung über einen echten Entra-Mandanten, Profilbild aus Microsoft Graph (nur im Code gelesen).
- Echter Mailversand und echte Teams-Webhooks (nur im Code gelesen); die Teams-App mit einem echten Mandanten (Versand über Graph, Anmeldung über Teams, Portal in Teams am PC, im Browser und am Handy, Cookie unter Teams in Safari am iPhone).
- Reverse Proxy, TLS und `__Host-`-Cookies im echten Betrieb.
- Die Sperre nach fünf Fehlversuchen am Konto im Echtbetrieb (am 15.12.2026 an der Prüfinstanz ausgelöst).
- Lokal lief die Prüfung mit Node 22 und TypeScript 6; die CI prüft mit Node 26 und TypeScript 7.

Diese Prüfung ersetzt keinen Penetrationstest durch Dritte. Nach größeren Änderungen – neue Rollen, neue Uploads, neue ausgehende Verbindungen, neue öffentliche Routen – wiederholen.

## Änderungen an der Prüfung selbst (13.12.2026, Version 0.93.2)

- **Was sich ändert:** neue Sicherheitsprüfungen in der CI (Opengrep, Betterleaks, Trivy), Liste der sicherheitskritischen Pfade mit Pflichtprüfung, Regeln für KI-Sitzungen in `CLAUDE.md` und `CONTRIBUTING.md`. Der Code der App ist unverändert.
- **Berührte kritische Pfade:** `.github/**`, `CLAUDE.md`, `CONTRIBUTING.md`, `.npmrc` (vorher in 0.93.1: Actions per Commit-SHA, `min-release-age`).
- **Geprüft:** Werkzeuge per Version und SHA-256 festgelegt (Betterleaks mit der Prüfsumme des Releases, Opengrep mit einer beim Festlegen berechneten), Regeln per Commit, Actions per Commit-SHA; alle Workflows nur mit `contents: read`; kein `pull_request_target`, kein Code aus dem Pull Request mit Schreibrechten. Das Prüfskript für kritische Pfade liest nur `git diff` und die Liste.
- **Erster Lauf der Werkzeuge:** Trivy und Opengrep melden, dass das Dockerfile kein `USER` setzt – bewusst so (Startskript wechselt zum Benutzer `node`), als begründete Ausnahme in `.trivyignore` und am Dockerfile vermerkt. Opengrep-Warnungen ohne Handlungsbedarf: Weiterleitungen in `public/teams/einstieg.js` laufen über eine Positivliste eigener Pfade, die Prüfung der Unterschrift in `server/pdf.ts` arbeitet auf bereits beim Speichern geprüften, begrenzten Pfaden, die eingebetteten SVGs der Lerninhalte sind bereinigt (P3). Abbruch der CI nur bei Funden der Stufe ERROR.
- **Keine unabhängige Nachprüfung:** Es ändert sich kein Code der App; die Workflows haben nur Leserechte. Eine Nachprüfung mit getrenntem Prüfer ist ab der nächsten Änderung an einem kritischen Pfad Pflicht.

## Container und Veröffentlichung (13.12.2026, Version 0.93.3)

- **Was sich ändert:** Basisabbild per Digest; App-Container mit schreibgeschütztem Dateisystem (`read_only`, `/tmp` als tmpfs), Grenzen für Speicher, CPU und Prozesse; Trivy prüft das gebaute Abbild in der CI (Job `docker`) und vor jedem Veröffentlichen; veröffentlichte Abbilder tragen Herkunftsnachweis und bescheinigte SBOM.
- **Berührte kritische Pfade:** `Dockerfile`, `docker-compose.yml`, `.github/**`.
- **Geprüft:** Der CI-Job `docker` startet den Container mit der neuen Compose-Datei, prüft Gesundheit, Benutzer (UID 1000), `no-new-privileges`, `cap_drop`, schreibgeschütztes Dateisystem, Speicher- und Prozessgrenze, Sicherung und Notfall-Reset im Container (npm schreibt dafür nach `/tmp`) und den Neustart mit Daten. Der Workflow zum Veröffentlichen bekommt zusätzlich nur `id-token: write` und `attestations: write` für die Nachweise.
- **Keine unabhängige Nachprüfung:** Code der App unverändert; die Änderungen schränken den Container ein, statt Rechte zu geben.
- **Bleibt bewusst:** `cap_add` mit fünf Rechten für das Startskript (Rechte am Datenordner richten, dann Wechsel zum Benutzer `node`) – siehe Kommentar in `docker-compose.yml`.

## Doku zu Datenschutz und Entscheidungen (13.12.2026)

- **Was sich ändert:** neue `docs/datenschutz.md` und `docs/entscheidungen.md`; reine Repository-Änderungen heben die Version nicht mehr (Regel in `CLAUDE.md` und `CONTRIBUTING.md`, Abschnitt „Unveröffentlicht“ im CHANGELOG); P13 oben ohne Beschreibung eines Angriffswegs.
- **Berührte kritische Pfade:** `CLAUDE.md`, `CONTRIBUTING.md` (nur Doku-Regeln, keine Sicherheitsregel geändert).
- **Keine unabhängige Nachprüfung:** kein Code geändert.

## Betrieb, Wiederherstellen und Bildschirmfotos (13.12.2026)

- **Was sich ändert:** `docs/inbetriebnahme.md`; die CI stellt im Job `docker` aus einer Sicherung wieder her und prüft, dass der Stand von vorher zurück ist; neue Bildschirmfotos; Regeln zu Commits und Branches in `CLAUDE.md` und `CONTRIBUTING.md`.
- **Berührte kritische Pfade:** `.github/workflows/ci.yml` (nur ein zusätzlicher Prüfschritt, gleiche Rechte), `CLAUDE.md`, `CONTRIBUTING.md`.
- **Keine unabhängige Nachprüfung:** kein Code der App geändert.

## Nachprüfung 13.12.2026 (Version 0.93.4): Bindung an Microsoft

- **Was sich ändert:** Die Verknüpfung mit Microsoft lösen (`POST /api/konten/:id/entra-loesen`) und den Anmeldenamen eines verknüpften Kontos ändern (`PATCH /api/konten/:id`) darf bei Ausbildungsbeauftragten und Ausbildern nur noch der Super-Admin; Ausbilder weiter bei den Azubis, die sie verwalten (`darfMicrosoftBindungAendern` in `server/rechte.ts`). Ein Konto mit anderer Rolle macht nur der Super-Admin zum Azubi; beim Wechsel zum Azubi entfallen Einträge als Beauftragte oder Stellvertretung in Abteilungen. Die Liste der Konten sagt der Oberfläche je Konto, ob die Verknüpfung lösbar ist (`bindungAenderbar`).
- **Berührte kritische Pfade:** `server/rechte.ts`, `server/api.ts`.
- **Unabhängiger Prüfer:** ein neuer Agent ohne Kenntnis der Absicht hat die Änderung an einer eigenen Umgebung angegriffen, die Anmeldung echt über die Teams-Anmeldung mit selbst signiertem Token. Jeder Angriffsweg ist ein Test in `server/test/p13-nachpruefung.test.ts` (11 Tests).

| # | Fund | Schwere | Stand |
| --- | --- | --- | --- |
| P14 | Die erste Fassung der Korrektur ließ sich über einen Rollenwechsel umgehen: Als Azubi ohne Profil galt das Konto für jeden Ausbilder als verwaltbar; Einträge in Abteilungen blieben über den Wechsel hinweg stehen. | hoch | **behoben** vor dem Ausrollen: Wechsel zur Rolle Azubi für Konten mit anderer Rolle nur beim Super-Admin (sonst 403, in der Auswahl nicht angeboten); Einträge in Abteilungen entfallen beim Wechsel zum Azubi. Tests A3 und A4 in `server/test/p13-nachpruefung.test.ts`, Test in `server/test/api.test.ts`. |

**Ohne Fund geprüft:** Verknüpfung oder Anmeldenamen einer Beauftragten direkt ändern, auch mit anderer Schreibweise und zusammen mit anderen Feldern (403); ein anderer Ausbilder an fremden Konten (403); Beauftragte löschen und gleichnamig neu anlegen (neue Kennung, nichts geerbt); mehrere Konten auf einmal mit vorhandenen Namen oder Rolle Ausbilder (abgewiesen); eigenes Zweitkonto in eine fremde Abteilung eintragen oder einen fremden Azubi zuweisen (403/404); eigenen Azubi zur Beauftragten machen und in eine fremde Abteilung bringen (abgewiesen); Teams-Anmeldung mit fremdem Anmeldenamen, anderer Schreibweise oder ohne Anmeldenamen (abgewiesen); geänderter Anmeldename in Microsoft übernimmt kein fremdes ungebundenes Konto.

**Nicht geprüft:** die Browser-Anmeldung über OIDC selbst (sie nutzt dieselbe Bindung wie Teams), ein echter Entra-Mandant, gleichzeitige Anfragen.

## Nachprüfung 13.12.2026 (Version 0.94.0): Aufbewahrung nach der Ausbildung

- **Was sich ändert:** `GET /api/konten` liefert Ausbildern bei Azubis, deren Ausbildung vor mindestens 30 Tagen endete, das Ende (`ausbildungBeendet`); die stündliche Pflege stellt eine persönliche Erinnerung `aufbewahrung_faellig` für den zuständigen Ausbilder ein (`server/aufbewahrung.ts`).
- **Berührte kritische Pfade:** `server/api.ts`.
- **Unabhängiger Prüfer:** ein neuer Agent ohne Kenntnis von `docs/sicherheit.md` hat die Änderung angegriffen; jeder Angriffsweg ist ein Test in `server/test/aufbewahrung-nachpruefung.test.ts` (17 Tests).

| # | Fund | Schwere | Stand |
| --- | --- | --- | --- |
| P15 | Der Super-Admin bekam das Ende der Ausbildung aller Azubis über die Liste der Konten – er sieht sonst keine Ausbildungsdaten. | mittel | **behoben** vor dem Ausrollen: Feld nur für Ausbilder. Test A3. |
| P16 | Die Erinnerung nannte den Namen des Azubis. Nach einem Rollenwechsel des Ausbilders oder dem Löschen des Azubis blieb der Name bis zu 60 Tage in der Glocke. | niedrig | **behoben** vor dem Ausrollen: Eintrag nur mit dem Ende, ohne Namen; beim Wechsel eines Ausbilders in eine andere Rolle fallen seine Erinnerungen weg. Tests A8–A10. |
| P17 | Ein Ende nach dem Jahr 9999 ließ eine laufende Ausbildung als beendet gelten (Vergleich als Text). | niedrig | **behoben** vor dem Ausrollen: nur gültige Daten zwischen 1990 und 2100. Test A16. |

**Ohne Fund geprüft:** Azubis und Beauftragte rufen die Liste der Konten nicht ab (403); Ausbilder sehen das Ende nur bei Azubis, die sie sehen; die Glocke nur beim zuständigen Ausbilder (Vertretung, Gesamtsicht, Beauftragte, Azubi nicht; Super-Admin 403); gesperrter zuständiger Ausbilder → alle aktiven Ausbilder; gesperrter oder gelöschter Azubi ohne Fehler; Teams und E-Mail nur an die Empfänger, ohne Namen; kaputte Profildaten ohne 500; Anzeigename mit HTML bleibt Text.

**Nicht geprüft:** Oberfläche im Browser durch den Prüfer, echter Versand über Teams und SMTP, Migration auf einer Datenbank mit Altdaten, gleichzeitige Pflegeläufe.

## Nachprüfung 14.12.2026 (Version 0.95.0): Bedienregeln in `CLAUDE.md`

- **Was sich ändert:** In `CLAUDE.md` nur zwei Bedienregeln: Bedienflächen 44 × 44 px statt 40 × 40 px, Pfad (`src/pfad.tsx`) statt Zurück-Link auf Unterseiten.
- **Berührte kritische Pfade:** `CLAUDE.md`.
- **Unabhängiger Prüfer:** hat die Änderung daraufhin geprüft, ob sie eine Sicherheits-, Datenschutz- oder Vertraulichkeitsregel schwächt, eine Ausnahme oder versteckte Anweisung einfügt oder Prüfpfade verändert, und ob die genannten Dateien zur Regel passen. **Ohne Fund.** Keine weiteren kritischen Pfade berührt; der Baustein `<Pfad>` ist reine Anzeige ohne Datenzugriff.

## Nachprüfung 14.12.2026 (Version 0.95.1): DAST und E2E gegen das Abbild

- **Was sich ändert:** In `.github/workflows/ci.yml` greift ZAP (Baseline: Spider und passive Regeln, ohne Anmeldung) den Container aus dem Job „docker“ an – wie im Betrieb mit `--production`. Jede Warnung lässt den Lauf scheitern; Ausnahmen nur mit Begründung in `.zap/regeln.tsv`. Neuer Job „e2e-abbild“: dieselben Browser-Tests gegen den Container aus dem gebauten Abbild (`E2E_ABBILD` in `e2e/hilfe.ts`; ohne `--production` wegen der Anmeldung ohne Microsoft). Neue Entwicklungsabhängigkeit `@axe-core/playwright` 4.14.1 (Deque, nicht im Abbild).
- **Berührte kritische Pfade:** `.github/workflows/ci.yml`, `.github/dependabot.yml`, `CLAUDE.md`.
- **Unabhängiger Prüfer:** hat CI, `e2e/hilfe.ts`, `CLAUDE.md` und die neue Abhängigkeit geprüft – kein schwerer Fund. Umgesetzt aus seinen Hinweisen:

| # | Hinweis | Schwere | Stand |
| --- | --- | --- | --- |
| P18 | ZAP-Abbild nur über den Namen `stable` eingebunden, von Dependabot nicht gepflegt. | mittel | **behoben:** eigene `.zap/Dockerfile` per Digest (`sha256:d0fa70b1…`) mit Dependabot-Eintrag; ZAP startet mit `-silent` (lädt nichts nach). |
| P19 | ZAP schreibt jeden Fund mit Adresse ins Log, und die Logs des öffentlichen Repositorys sind öffentlich. | mittel | **behoben:** Ausgabe nur in eine Datei auf dem Runner, ins Log kommen nur Zahl, Name und Nummer der ZAP-Regeln – keine Adressen, keine Belege; kein Bericht als Artefakt, kein Issue. |
| P20 | ZAP lief im Netz des Rechners. | niedrig | **behoben:** im Netz des App-Containers (`--network container:ausbildungsportal`). |
| P21 | `.zap/**` (und `.trivyignore`, `.betterleaks.toml`) stehen nicht in `.github/sicherheitskritisch.txt` – eine Ausnahme könnte den Lauf ohne Nachprüfung aushebeln. | mittel | **behoben** in einem eigenen Pull Request (siehe „Ausnahmen der Scanner als sicherheitskritisch“). |
| P22 | Container der E2E-Tests weniger gehärtet als im Betrieb; Name des Abbilds ungeprüft; Container blieb liegen, wenn das Portal nicht startete. | niedrig | **behoben:** Name geprüft, `--pull never`, `--cap-drop ALL`, `no-new-privileges`, Grenzen für Prozesse und Speicher, Aufräumen auch beim Fehlstart. |
| – | Neuer Job ohne `persist-credentials: false`. | niedrig | **behoben.** |

- **Erster Lauf:** 61 Regeln bestanden, eine Meldung „Modern Web Application“ [10109] – nur ein Hinweis, dass die Seiten per JavaScript entstehen. Ausnahme in `.zap/regeln.tsv` (Entscheidung des Betreibers 14.12.2026); dafür läuft zusätzlich der AJAX-Spider (`-j`, höchstens 3 Minuten).
- **DAST nachstellen:** Container wie im Job „docker“ starten (`docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build`), dann `docker build -t zap-ci .zap` und `docker run --rm --network container:ausbildungsportal -v "$PWD/.zap:/zap/wrk:rw" zap-ci zap-baseline.py -t http://127.0.0.1:3000 -c regeln.tsv -m 2 -j -s -z "-silent -config ajaxSpider.maxDuration=3"`.
- **Grenzen:** ZAP prüft ohne Anmeldung – geschützte Seiten und die API hinter der Anmeldung bleiben dem Rechte-Test (`server/test/api.test.ts`, `owasp.test.ts`) und dem externen Penetrationstest überlassen.

## Nachprüfung 14.12.2026: Ausnahmen der Scanner als sicherheitskritisch

- **Was sich ändert:** `.github/sicherheitskritisch.txt` nennt jetzt auch (erledigt P21):
  - die Ausnahmen der Scanner – `.zap/**`, `.trivyignore`, `.betterleaks.toml` und Dateien, die Trivy, Betterleaks und Opengrep von selbst lesen würden (`trivy.yaml`, `.betterleaksignore`, `.gitleaksignore`, `.semgrepignore`); ein Eintrag dort schaltet eine Prüfung ab;
  - was ins Abbild kommt oder draußen bleibt – `.dockerignore`, `.gitignore`, `scripts/**` (Sicherung, Zurücksetzen des Super-Admins, Build), `import/**` (zweites Abbild), `docker-compose.build.yml`; ein fehlender Eintrag bringt Dateien ins Abbild oder Geheimnisse ins Repository;
  - die Rechte-Tests `server/test/api.test.ts` und `server/test/owasp.test.ts`.
- **Berührte kritische Pfade:** `.github/sicherheitskritisch.txt` (in einem eigenen Pull Request, wie die Liste es verlangt).
- **Unabhängiger Prüfer:** kein bisher geschützter Pfad entfernt oder gelockert; die neuen Muster treffen mit `.github/scripts/sicherheitskritisch.py` die gemeinten Dateien. Seine Vorschläge für weitere Pfade sind übernommen (die Liste oben). **Grenze:** Ausnahmen mitten im Code (`nosemgrep`, `gitleaks:allow`) erfasst eine Pfadliste nicht – ein eigener CI-Schritt, der solche neuen Kommentare im Diff meldet, ist ein möglicher nächster Schritt.

## Nachprüfung 14.12.2026 (Version 0.95.2): Meldungen von CodeQL

- **Was sich ändert:** drei Meldungen von CodeQL (Reiter „Security“) behoben: Das Cookie-Objekt einer Anfrage hat keinen Prototyp mehr (`server/http.ts`), Namen wie `__proto__` sind gewöhnliche Schlüssel. Bilder der Lerninhalte werden einmal geöffnet und Stand und Inhalt aus derselben Datei gelesen statt erst nachgesehen, dann gelesen (`server/lernen/store.ts`); ein unlesbares Bild meldet nur dieses Bild, nicht das ganze Paket. Im E2E-Test der Teams-App wird die Platzhalter-Datei ohne vorheriges Nachsehen angelegt.
- **Schwere:** niedrig. Ein Name wie `__proto__` im Cookie setzte nur den Prototyp eines kurzlebigen Objekts auf eine Zeichenkette (wird ignoriert); gelesen wird es nur mit festen Namen. Das Austauschen von Bilddateien zwischen Nachsehen und Lesen setzt Schreibzugriff auf den Ordner der Lerninhalte voraus.
- **Berührte kritische Pfade:** `server/http.ts`.
- **Unabhängiger Prüfer:** hat Cookie-Header (`__proto__`, doppelte und leere Namen, sehr lange Werte) und das Lesen der Bilder (fehlend, Ordner, Symlink, Austausch, offene Deskriptoren, Pfadangaben) angegriffen – ohne Fund durch die Änderung. Jeder Angriffsweg ist ein Test in `server/test/codeql-nachpruefung.test.ts` (12 Tests). Sein Hinweis, dass ein Ordner an Stelle eines Bildes das ganze Paket unlesbar machte, ist umgesetzt. **Nicht geprüft:** eine benannte Pipe an Stelle einer Bilddatei, Symlinks in übernommenen Inhaltspaketen.

## Nachprüfung 14.12.2026: Ausnahme-Kommentare im Code

- **Was sich ändert:** Der Schritt `sicherheitskritisch` (`.github/scripts/sicherheitskritisch.py`) durchsucht zusätzlich die neuen Zeilen eines Pull Requests nach Kommentaren, die einen Scanner oder die Typprüfung an einer Stelle abschalten (`nosemgrep`/`nosem`, `nosec`, `gitleaks:allow`, `betterleaks:allow`, `trivy:ignore`, `lgtm[…]`, `codeql[…]`, `@ts-ignore`, `@ts-nocheck`, `@ts-expect-error`). Wie bei sicherheitskritischen Pfaden braucht der Pull Request dann einen Abschnitt hier. Nur neue Zeilen zählen. Markdown-Dateien und das Skript selbst nennen die Kommentare nur und sind ausgenommen – außer den Geheimnis-Markern, die der Secret-Scan auch dort beachtet.
- **Skript und Liste aus dem Basis-Commit:** Die CI nimmt beides aus dem Stand vor dem Pull Request. Ein Pull Request kann die Prüfung so nicht für sich selbst abschwächen; Änderungen daran wirken erst nach dem Merge.
- **Berührte kritische Pfade:** `.github/scripts/sicherheitskritisch.py`, `.github/workflows/ci.yml`, `CLAUDE.md`.
- **Unabhängiger Prüfer:** hat versucht, die Prüfung zu umgehen. Umgesetzt aus seinen Funden: Kurzform `nosem` und `@ts-expect-error` erkannt; Dateinamen mit Umlauten oder Anführungszeichen, vorgetäuschte Kopfzeilen im Diff und Dateien, die `.gitattributes` als binär markiert, werden erkannt (Diff je Datei, als Text); Geheimnis-Marker auch in Doku; Skript und Liste aus dem Basis-Commit (vorher konnte ein Pull Request beides für sich selbst ändern). Geprüft mit Beispiel-Commits in einer Kopie.
- **Grenzen:** `eslint-disable` gehört nicht dazu (die CI hat keinen Lint-Schritt; im Code stehen nur Ausnahmen für React-Hooks).

## Nachprüfung 14.12.2026: weitere sicherheitskritische Pfade

- **Was sich ändert:** `.github/sicherheitskritisch.txt` nennt zusätzlich `.gitattributes` (in jedem Ordner) (kann eine Datei als binär markieren, dann zeigt der Diff ihren Inhalt nicht), `tsconfig*.json` in jedem Ordner (Strenge der Typprüfung) und Dateien, die Trivy und Opengrep von selbst lesen könnten (`.trivyignore.yaml`, `trivy-secret.yaml`, `.opengrepignore`). Aus den Hinweisen des unabhängigen Prüfers zur Prüfung auf Ausnahme-Kommentare.
- **Berührte kritische Pfade:** `.github/sicherheitskritisch.txt` (eigener Pull Request, wie die Liste es verlangt). Nur Zeilen ergänzt, kein Muster entfernt oder gelockert; die neuen Muster mit dem Prüfskript getestet. Unabhängiger Prüfer: kein Fund; sein Hinweis, die Muster auch für Unterordner gelten zu lassen, ist umgesetzt.

## Nachprüfung 14.12.2026 (Version 0.96.0): Alarm an die IT und Messwerte

- **Was sich ändert:** `server/alarm.ts` meldet Sicherheitsereignisse an einen Teams-Kanal und Mail-Adressen der IT (nur Art, Zeit, Anzahl) und zählt Messwerte; `GET /metrics` (`server/http.ts`) liefert sie mit Bearer-Token (`METRIKEN_TOKEN`, Vergleich in konstanter Zeit, ohne Token 404). `server/api.ts` zählt Antworten und abgelehnte Zugriffe angemeldeter Konten und protokolliert die Sperre des Super-Admins. Graph-Zugriffe werden für den Alarm „Microsoft gestört“ gezählt (`server/start.ts`).
- **Berührte kritische Pfade:** `server/api.ts`, `server/http.ts`, `server/config.ts`, `docker-compose.yml`.
- **Unabhängiger Prüfer:** 20 Angriffswege als Tests in `server/test/alarm-nachpruefung.test.ts`. Ohne Fund: `/metrics` (Token, Methoden, Pfadvarianten, Inhalt ohne Personen), Einschleusen über Namen und Anmeldenamen in Karte, Mail und Log, Speicher bei vielen Konten und Fehlversuchen, Zählung aller Anmeldewege, keine Fehlalarme bei gewöhnlicher Bedienung. Vor dem Ausrollen umgesetzt:

| # | Fund | Schwere | Stand |
| --- | --- | --- | --- |
| P23 | Was in der Ruhezeit unterdrückt wurde, ging nur mit einem späteren Ereignis derselben Art hinaus – eine zweite Anmeldung des Super-Admins kurz nach der ersten blieb so unbemerkt. | mittel | **behoben:** Anmeldung des Super-Admins, Notfallzugang und Rechte ohne Ruhezeit; sonst Sammelmeldung nach Ablauf, auch ohne neues Ereignis. |
| P24 | Ruhezeit je Art: ein Konto mit vielen abgelehnten Zugriffen verdeckte ein zweites; die Sperre lief unter „Fehlversuche“. | mittel | **behoben:** Ruhezeit je Konto, Sperre als eigene Art. |
| P25 | Der Leser des Protokolls las alle Aktionen, höchstens 1000 je Minute – viele harmlose Einträge verzögerten Alarme. | mittel | **behoben:** nur die Aktionen, die einen Alarm auslösen, und so lange, bis nichts mehr nachkommt. |
| P26 | Nach einem Neustart begann der Leser am Ende des Protokolls – Ereignisse kurz davor oder bei gestopptem Portal gingen verloren. | mittel | **behoben:** gelesene Stelle in der Datenbank. |
| P27 | Der Alarm „abgelehnt“ nannte kein Konto, auch nicht im Protokoll; der Fehlertext der Pflege ging ungefiltert ins Log und nach außen; Schwellen nahmen `1e3` oder `0x10` an. | niedrig | **behoben:** Protokolleintrag mit dem Konto, Fehlertext nur im (gefilterten) Log, Schwellen nur aus Ziffern. |

- **Nicht geprüft:** echter Teams-Webhook, echter Mailserver und Entra-Mandant; ob `/metrics` über den Reverse Proxy erreichbar ist (Betrieb: nicht nach außen geben); wie zufällig ein gesetzter `METRIKEN_TOKEN` ist (nur die Länge wird geprüft).

## Vollständige Prüfung 15.12.2026 (Version 0.96.0, Korrekturen in 0.97.0)

- **Was geprüft wurde:** alle Kapitel V1–V17 neu, am Produktions-Build auf einer eigenen Datenbank (lokal über HTTP, erfundener Entra-Mandant, `METRIKEN_TOKEN` gesetzt). Konten (alle erfunden): zwei Azubis, zwei Ausbilder, zwei Ausbildungsbeauftragte, der Super-Admin; Sitzungen direkt angelegt. Bestand: 210 Routen, davon 10 ohne Anmeldung (nach den Korrekturen 212).
- **Vorgehen:** eigene Prüfung mit echten Anfragen (curl, Playwright), danach ein unabhängiger Prüfer, der nur Adresse, Zugänge und Code kannte. Jeder Fund selbst nachgestellt, nach der Korrektur erneut angegriffen.
- **Berührte kritische Pfade:** `server/api.ts`, `server/api-basis.ts`, `server/http.ts`, `server/rechte.ts`, `server/stammdaten.ts`, `server/berichte.ts`, `server/bericht-anhang.ts`, `server/aktivitaet.ts`, `server/benachrichtigung.ts`, `server/urlaub.ts`, `server/abo.ts`, `server/entra-suche.ts`, die Rechte-Tests.

Eigene Prüfung:

| # | Fund | Schwere | Stand |
| --- | --- | --- | --- |
| E15 | **Die alte Sitzung blieb gültig, wenn man sich im selben Browser neu anmeldete** (ASVS 7.2.4) – auch nach einem Wechsel der Person am selben Gerät. | niedrig | **behoben (0.97.0):** Die Anmeldung beendet die Sitzung aus dem mitgeschickten Cookie. Test „Erneute Anmeldung …“ in `api.test.ts`. |
| E16 | **Keine Grenze je Konto** für Routen, die Mails, Teams-Nachrichten oder Abfragen bei Microsoft auslösen oder je Aufruf einen Protokolleintrag schreiben (Testmail, Test-Benachrichtigung, Suche in Microsoft, Urlaubsmail erneut senden, neuer Kalender-Link). | niedrig | **behoben (0.97.0):** `jeKonto` an der Route, 5 bzw. 20 Aufrufe in 15 Minuten, danach 429. Test in `api.test.ts`. |

Unabhängiger Prüfer:

| # | Fund | Schwere | Stand |
| --- | --- | --- | --- |
| P28 | **Ausbildungsbeauftragte sahen einen Azubi nach dem Ende der Zuweisung weiter vollständig** – spätere Berichte, PDF, Urlaub mit Bemerkung, Profil, Plan, neue Einträge der Glocke. Gewollt war nur, dass abgezeichnete Wochen einsehbar bleiben. | mittel | **behoben (0.97.0):** `darfAzubiSehen` und `sichtbareAzubis` zählen nur laufende Zuweisungen; die Berichte des eigenen Zeitraums über `darfBerichtSehen` (Liste, Einzelansicht, Blättern, PDF, Anhänge, Abzeichnen, Glocke, Benachrichtigungen). Tests in `rechte.test.ts`, `berichte.test.ts`, `plan.test.ts`. |
| P29 | Ein Ausbilder trägt sich in einer neuen Abteilung als Stellvertretung ein und wird zuständig, sobald ein anderer Ausbilder dort einen Einsatz plant. | niedrig | **so gewollt:** Beim Planen steht unter der Abteilung, wer damit zuständig wird; siehe Entscheidungen. P8 (Personen einer Abteilung mit Einsätzen ändern) gilt weiter. |
| P30 | **Der zuständige Ausbilder konnte die Verknüpfung eines Azubis mit Microsoft lösen** und käme mit einem zweiten Microsoft-Konto in das Azubi-Konto – an Lernstand, Planer, Begleiter, private Termine und Entwürfe. Am 13.12.2026 (P13) war das für Azubis bewusst beim Ausbilder geblieben. | mittel | **behoben (0.97.0), Entscheidung geändert:** `POST /api/konten/:id/entra-loesen` nur noch für den Super-Admin; Anmeldename durch den Ausbilder nur bei einem eigenen Azubi, der sich noch nie angemeldet hat. Tests in `api.test.ts`. |
| P31 | `PUT …/profil` und `PUT /api/stammdaten/betrieb` mit leerem Körper leeren die Felder. | niedrig | **bewusst so:** siehe Entscheidungen. |
| P32 | **Jeder Ausbilder konnte die Mail-Adresse der Personalstelle ändern** und so die Urlaubsmails aller Azubis (Name, Zeitraum) umlenken; im Protokoll stand nur „Betrieb geändert“. | niedrig | **behoben (0.97.0):** Die Adresse ändert nur der Super-Admin (`PUT /api/personalstelle`), mit altem und neuem Wert im Protokoll. Tests in `api.test.ts`, `urlaub.test.ts`. |
| P33 | Beim Ändern des Passworts ließ sich das bisherige Passwort in einer gekaperten Sitzung beliebig oft raten. | niedrig | **behoben (0.97.0):** Jede falsche Angabe steht im Protokoll; die fünfte beendet die Sitzung. Test in `api.test.ts`. |
| P34 | Uploads wurden vollständig gelesen, bevor die Anmeldung geprüft war – ohne Sitzung ließ sich so Speicher belegen. | niedrig | **behoben (0.97.0):** Zu große Anfragen werden an `Content-Length` sofort mit 413 abgewiesen; Upload-Routen verlangen vor dem Lesen eine gültige Sitzung (401, Verbindung wird geschlossen). Tests in `http.test.ts`. |
| P35 | Fotos an Berichten durfte der Browser eine Stunde lang zwischenspeichern (`private, max-age=3600`). | niedrig | **behoben (0.97.0):** `private, no-store` für Anhänge an Berichten. |
| P36 | Urlaub über den Anspruch hinaus lässt sich genehmigen; freie Anzeigenamen („Super-Admin“); Office-Dateien werden nur an der ZIP-Signatur erkannt; keine allgemeine Begrenzung aller Routen. | Info | **bewusst so:** Das Portal warnt beim Urlaub und sperrt nicht; Namen kommen bei Entra-Konten aus Microsoft; Office-Dateien werden nie im Portal geöffnet, nur als Anhang geladen. |
| – | Dritte können den Super-Admin aussperren (E4); Spiele liefern die Lösung mit (P12). | – | bekannt, unverändert akzeptiert. |
| – | Vermutung: Zeilen im Log über den Parameter `error` beim Rücksprung von Microsoft. | – | **kein Fund:** `sichererLog` entfernt Steuerzeichen (E8), nachgestellt. |

- **Ohne Fund geprüft:** Matrix aller Routen mit Kennung (lesend und schreibend) als Fremder und in jeder Rolle; Kennungen im Körper statt im Pfad; Rollen- und Rechteausweitung (P8, P13, P14 halten); der Super-Admin liest keine Azubi-Daten. Header (CSP, `nosniff`, Einbetten, COOP/CORP, `no-store`); Pfad-Tricks; TRACE/OPTIONS/PUT auf `/` → 405. CSRF: fremder, ähnlicher, leerer und fehlender `Origin`, nur `Referer`, `Sec-Fetch-Site` → 403; Abmelden nur per POST. Sitzungen: neues Token je Anmeldung, Token in Adresse oder `Authorization` wirkungslos. Anmeldung: gleicher Text und gleiche Dauer für bekannte und unbekannte Namen, Begrenzung je IP (429), `X-Forwarded-For` ohne `TRUST_PROXY` wirkungslos, Entwickler-Anmeldung im Betrieb 404, Sperre des Super-Admins nach fünf Fehlversuchen am laufenden Portal ausgelöst (auch das richtige Passwort wird dann abgelehnt), Passwortregeln. OIDC: Fehlerfälle beim Rücksprung führen auf feste Seiten; PKCE, `state`, `nonce`, RS256 und Mandant im Code. Uploads: SVG, HTML, falscher Dateianfang, Übergröße, Dateinamen, fremder Anhang 404, PDF als Anhang; Logo nur Rastergrafik; ZIP mit Pfaden nach außen, absoluten Pfaden, Rückstrichen und als Bombe; 21 Angriffe auf den SVG-Filter. Gespeichertes XSS in 15 Seiten (Playwright); ICS ohne Zeilenumbrüche aus Titeln; SQL nur mit Platzhaltern; ausgehende Ziele nur Microsoft und Adressen aus der `.env`; Log ohne Geheimnisse; `/metrics` nur mit Token und ohne Personen; `npm audit` ohne Meldung.
- **Nicht geprüft:** echter Entra-Mandant (Anmeldung, Graph, Teams-App, Suche), echter Mailserver und Teams-Kanal, HTTPS und Reverse Proxy, der Dienst „import“ im Container, Duelle zwischen zwei angemeldeten Azubis im Browser, Übernahme eines Lernpakets. Lokal Node 22; die CI prüft mit Node 26.
- **Meldung von CodeQL am Pull Request:** „Remote property injection“ beim Lesen der Cookies (`server/http.ts`), ausgelöst durch die neue Prüfung vor dem Lesen eines Uploads. Das Objekt hat keinen Prototyp (0.95.2); zusätzlich werden die Namen `__proto__`, `constructor` und `prototype` jetzt gar nicht übernommen, und die Cookies werden über eine `Map` gesammelt.
- **Daten und Rechte:** keine neuen Daten über Personen. Rechte enger: Beauftragte nach dem Ende der Zuweisung, Ausbilder bei der Bindung an Microsoft und bei der Adresse der Personalstelle. Neu beim Super-Admin: die Adresse der Personalstelle (lesen und ändern).

## Nachprüfung 17.12.2026: Einrichtung beim Super-Admin (Version 0.100.0)

- **Anlass:** Name, Anschrift und Bundesland des Betriebs, Anrede und Testmail der Personalstelle wechseln von den Ausbildern zum Super-Admin; die Form des Berichtshefts bekommt eine eigene Route für Ausbilder. Neu: `GET`/`PUT /api/betrieb`, `PUT /api/stammdaten/berichtsform`; entfallen: `PUT /api/stammdaten/betrieb`, `GET`/`PUT /api/personalstelle`; `POST /api/urlaub/mail-test` nur noch für den Super-Admin.
- **Berührte kritische Pfade:** `server/stammdaten.ts`, `server/urlaub.ts`, `server/urlaub-mail.ts` (nur Texte), `server/berichte.ts` (nur Kommentar), die Rechte-Tests (`api.test.ts`, `owasp.test.ts`, `stammdaten.test.ts`, `urlaub.test.ts`).
- **Vorgehen:** Produktions-Build auf eigener Datenbank mit erfundenen Konten aller Rollen; ein unabhängiger Prüfer, der nur Adresse, Zugänge, Code und die Liste der geänderten Routen kannte. Jeder Fund nachgestellt, nach der Korrektur erneut angegriffen.

| # | Fund | Schwere | Stand |
| --- | --- | --- | --- |
| P37 | **Ausbilder sahen die Adresse der Personalstelle nicht mehr.** Der Super-Admin hätte die Urlaubsmails aller Azubis (Name, Zeitraum) umlenken können, ohne dass es außer ihm jemand sieht – das Protokoll liest nur er. | mittel | **behoben vor dem Merge:** Ausbilder sehen die Adresse wieder (nur zur Ansicht, Stammdaten → Berichtsheft), ebenso das Bundesland der Feiertage. Tests in `stammdaten.test.ts`, `urlaub.test.ts`, `e2e/30`. |
| P38 | Im Protokoll wurde bei zwei langen Adressen das Ende der neuen abgeschnitten (300 Zeichen je Eintrag, 200 je Adresse). | niedrig | **behoben:** höchstens 120 Zeichen je Adresse; beide stehen vollständig da. Test in `stammdaten.test.ts`. |
| P39 | Unsichtbare Zeichen, Unicode-Zeilentrenner und Zeichen für umgekehrte Schreibrichtung wurden in Adresse, Anrede, Name und Anschrift angenommen; die Adresse auch in Sonderformen (`a@[127.0.0.1]`, ähnlich aussehende Buchstaben). Kein Einschleusen in Kopfzeilen, aber Anzeige und Protokoll ließen sich täuschen. | niedrig | **behoben:** solche Zeichen → 400; die Adresse nur aus gewöhnlichen Zeichen mit einer Domain mit Punkt. Tests in `stammdaten.test.ts`. |
| P40 | Zahl, Liste oder Objekt statt Text leerte ein Feld still mit 200 – eine leere Adresse stellt die Urlaubsmails ab; ein sehr tief verschachtelter Wert führte zu 500. | niedrig | **behoben:** nur Text, sonst 400 – geprüft, bevor der Wert verarbeitet wird. Tests in `stammdaten.test.ts`. |
| – | `PUT /api/betrieb` und `PUT /api/stammdaten/berichtsform` sind je Konto nicht begrenzt. | Info | **bewusst so:** nur Super-Admin bzw. Ausbilder; ein Eintrag im Protokoll entsteht nur, wenn sich etwas ändert. |

- **Ohne Fund geprüft:** alle fünf Routen als jede Rolle und ohne Anmeldung (403 bzw. 401; `berichtsform` nur Ausbilder, auch nicht der Super-Admin); die entfallenen Routen 404; Pfad- und Methodenvarianten; CSRF (fehlender, fremder, leerer, ähnlicher `Origin`); zusätzliche Felder im Körper ohne Wirkung (auch `__proto__`); Längen und Typen; Zeilenumbruch, Komma, Semikolon, zweite Adresse in der Adresse → 400; Angriffsmuster für XSS in Name, Anschrift und Anrede werden nicht ausgeführt (JSON mit `nosniff`, CSP; Mail maskiert); der Super-Admin bekommt über `GET /api/betrieb` keine Daten von Azubis, die Testmail enthält keine; Testmail je Konto begrenzt (429).
- **Nicht geprüft:** echter Mailversand und die Darstellung im Mailprogramm, der Urlaubsablauf bis zur Mail an der Prüfinstanz (in den Tests mit nachgebautem Versand), Berichtsheft-PDF und Teams-Paket mit präpariertem Betriebsnamen (nur Code gelesen).
- **Daten und Rechte:** keine neuen Daten über Personen. Rechte verschoben: Angaben zum Betrieb, Anrede und Testmail der Personalstelle vom Ausbilder zum Super-Admin. Der Super-Admin sieht dadurch keine Daten von Azubis.


## Nachprüfung 19.12.2026: Laufzeit auf Node.js 26.15.1 (Version 0.100.1)

- **Anlass:** Sicherheitsupdate der Laufzeit. Node.js 26.15.1 schließt eine kritische Lücke in Node.js 26 bis 26.15.0 (CVE-2026-143945, Speicherfehler in `JSON.parse()`, ohne Anmeldung erreichbar). Das Portal liest JSON schon vor der Anmeldung und ist deshalb betroffen. Am Code des Portals ändert sich nichts.
- **Berührte kritische Pfade:** `Dockerfile` (drei `FROM`-Zeilen auf `node:26.15.1-alpine`, per Digest des Index für mehrere Plattformen; ein Kommentar; im Laufzeit-Abschnitt `apk upgrade` für drei Pakete, siehe E17), `.github/workflows/ci.yml` und `.github/workflows/abbild.yml` (nur `node-version`, fünf Zeilen). Dazu `engines.node` in `package.json` und `package-lock.json` (`>=26.15.1`).
- **Ausnahme von der Wartezeit:** Das Basisabbild wurde am 17.12.2026 gebaut und ist damit jünger als sieben Tage. Als dringende Sicherheitskorrektur auf ausdrücklichen Auftrag übernommen; npm-Pakete sind nicht geändert.
- **Vorgehen:** Ein unabhängiger Prüfer, der nur den Diff und das Repository kannte, hat versucht, die Änderung zu brechen: abweichende Festlegungen der Node-Version an anderer Stelle, Schreibweise in den Workflows, Lockfile, Stellen, die an Alpine hängen, Ausnahmen der Scanner.

| # | Fund | Schwere | Stand |
| --- | --- | --- | --- |
| P41 | Die CI nennt die Node-Version jetzt genau. Dependabot hebt später nur das Abbild, nicht `node-version` und `engines` – Tests und Abbild könnten dann auseinanderlaufen. | niedrig | **festgehalten:** Hinweis im Kopf des `Dockerfile`; beim nächsten Sicherheitsupdate von Hand mitziehen. |
| P42 | README und Spezifikation nannten weiter „Node.js ab 26“. | niedrig | **behoben.** `CLAUDE.md` nennt weiter „ab 26“ (Änderung dort nur auf Auftrag). |
| P43 | Der Changelog riet nur zum Neustart; damit bliebe das alte Abbild samt alter Node.js-Version in Betrieb. | niedrig | **behoben:** Der Eintrag nennt das Holen des neuen Abbilds. |
| E17 | Trivy meldete am neuen Abbild drei Pakete des Basisabbilds (busybox, busybox-binsh, ssl_client) mit einer als hoch eingestuften Lücke, für die es schon eine Korrektur gibt. Sie liegt im FTP-Teil von `wget`; das Portal ruft `wget` nur im Healthcheck auf, über HTTP gegen `127.0.0.1`. | niedrig | **behoben vor dem Merge:** Das `Dockerfile` hebt genau diese drei Pakete beim Bau auf den korrigierten Stand (`apk upgrade`), keine Ausnahme in `.trivyignore`. Nachweis: Schritt „Trivy auf das Abbild“ in der CI. Der Prüfer hat die Zeile nachgesehen (Syntax, Reihenfolge, Signaturprüfung von apk unverändert, nichts aus den Baustufen gelangt ins Abbild). Bewusst hingenommen: Der Stand dieser drei Pakete hängt damit vom Bauzeitpunkt ab und nicht mehr allein vom Digest; Opengrep führt `apk upgrade` als Hinweis (kein Fehler, keine Ausnahme im Code). |

- **Ohne Fund geprüft:** alle `FROM`-Zeilen gleich und per Digest; keine weitere Festlegung der Node-Version im Repository (`import/` und `.zap/` sind eigene Abbilder ohne Node); `node-version` in YAML eine Zeichenkette, alle Actions weiter per Commit-SHA, Rechte, Auslöser und Schritte der Workflows unverändert; im Lockfile nur Version und `engines` geändert, keine Pakete; kein `engine-strict`; Ausnahmen in `.trivyignore` und `.zap/regeln.tsv` hängen an keiner Version; Stellen, die an Alpine hängen (`tzdata`, `su-exec`, `wget` im Healthcheck, entfernte npm-Pfade, Benutzer `node`), im Code unauffällig.
- **Tests:** Ein eigener Test je Angriffsweg entfällt, weil sich kein Code ändert. Den Nachweis liefern die vorhandenen Prüfungen der CI am gebauten Abbild (Job `docker`: gesund, Benutzer, kein npm, Sicherung, ZAP; `e2e-abbild`; Trivy).
- **Nicht geprüft:** der Bau des Abbilds und `node -v` darin außerhalb der CI (die Prüfumgebung erreicht die Registry nicht; der Digest stammt aus `docker buildx imagetools inspect`); ob sich die Lücke am Portal tatsächlich ausnutzen ließ.
- **Daten und Rechte:** keine Änderung.

## Nachprüfung 20.12.2026: Node-Angabe in `CLAUDE.md`

- **Anlass:** `CLAUDE.md` nannte nach dem Wechsel auf Node.js 26.15.1 weiter „Node ab 26“ (P42). Dazu ein E2E-Test, der manchmal scheiterte: Er schloss den zweiten Tab, bevor die Anmeldung dort durch war.
- **Berührte kritische Pfade:** `CLAUDE.md` (eine Zeile, nur die Versionsangabe).
- **Vorgehen:** Ein unabhängiger Prüfer, der nur den Diff und das Repository kannte.
- **Ergebnis:** kein Fund. Keine Regel geändert, die Angabe stimmt mit `engines` in `package.json` überein. Der Test prüft dasselbe wie vorher; nur die Wartebedingung ist strenger.
- **Nicht geprüft:** ob der Test damit in der CI dauerhaft stabil ist (lokal dreimal hintereinander grün).

## Nachprüfung 22.12.2026: Schulblöcke taggenau (Version 0.101.0)

- **Anlass:** Ein Schulblock gilt vom ersten bis zum letzten Schultag und kann mitten in der Woche beginnen oder enden. Neu sind die Spalten `erster_tag` und `letzter_tag` in `schulblock` und `plan_eintrag` (Migration 045) und die Felder `ersterTag`/`letzterTag` an den vorhandenen Routen für Schulblöcke und Plan-Einträge. Keine neue Route, keine neuen Rechte.
- **Berührte kritische Pfade:** `server/migrations/045_schultage.sql`, `server/abo.ts` (Kalender-Link: Schule vom ersten bis zum letzten Schultag).
- **Vorgehen:** Produktions-Stand auf eigener Datenbank mit erfundenen Konten aller Rollen; ein unabhängiger Prüfer, der nur den Code, den Diff und die Liste der betroffenen Routen kannte. Er hat die laufende Instanz angegriffen (rund 11 800 Anfragen mit falschen Typen, extremen und verdrehten Daten an alle schreibenden Routen, danach jeweils die Tabellen geprüft), die Rechte je Rolle vor und nach der Änderung verglichen und die Migration auf einer Datenbank mit vorhandenen Daten laufen lassen. Jeder Fund nachgestellt, nach der Korrektur erneut geprüft.

| # | Fund | Schwere | Stand |
| --- | --- | --- | --- |
| P44 | **Eine ältere Oberfläche löschte die Schultage still.** Wer einen taggenauen Block nur mit den alten Feldern (`von`/`bis`) speicherte – so schickt es eine Oberfläche aus dem Zwischenspeicher des Browsers –, machte ihn wieder zu ganzen Wochen; der Urlaubshinweis galt dann für Tage ohne Schule. Widersprüchliche Angaben in alten und neuen Feldern wurden angenommen. | niedrig | **behoben vor dem Merge:** In denselben Wochen bleiben die gespeicherten Tage; passen die Felder nicht zusammen → 400. Tests in `schultage.test.ts`. |
| P45 | Ein Datum im Jahr 0 (`0000-01-01`) wurde über das alte Feld `von` angenommen und als unbrauchbarer Wert gespeichert – bei allen Arten von Plan-Einträgen, schon vor dieser Änderung. Die lesenden Routen blieben heil. | niedrig | **behoben:** Daten gelten nur in den Jahren 1900 bis 2199 (`gueltigesDatum`), sonst 400. Test in `schultage.test.ts`. |
| P46 | Kein Schutz in der Tiefe für die neuen Spalten: Ein von Hand in die Datenbank geschriebener kaputter Wert führte zu 500 im Kalender-Link und in den Erinnerungen; ein Wert mit Zeilenumbruch stand als eigene Zeile in der Kalender-Datei. Über die Schnittstelle nicht erreichbar. | Info | **behoben:** Die Datenbank prüft die Form (CHECK in der Migration); beim Lesen fällt ein unstimmiger Wert auf Montag bzw. Freitag zurück. Test in `schultage.test.ts`. |
| P47 | Die Erinnerung an den Schulbeginn fiel aus, wenn zwischen zwei Blöcken nur ein Arbeitstag lag. | Info | **behoben:** Ein Block gilt nur dann als Anschluss, wenn kein Arbeitstag dazwischenliegt. Test in `schultage.test.ts`. |
| – | Wird ein taggenauer Block durch den eingelesenen Plan der Schule ersetzt, gilt er wieder für ganze Wochen. | Info | **bewusst so:** Der eingelesene Plan nennt Wochen; steht im Handbuch und in den Versionshinweisen. |

- **Ohne Fund geprüft:** alle schreibenden Routen mit Zahl, Liste, Objekt, tief verschachtelten und sehr langen Werten, ungültigen und extremen Daten, Wochenende, verdrehten Daten, Steuer- und Sonderzeichen – nur 200/201/400/403/404/413, kein 500, nichts halb gespeichert; nach Artwechsel, Klassenwechsel, einzelner Änderung eines Klassenblocks, Baustein und Sammelplanung nur stimmige Zeilen; 23 Routen und der Kalender-Link als neun Konten (ohne Anmeldung, Azubis, zugewiesene und fremde Beauftragte, zuständige und fremde Ausbilder, Super-Admin) vor und nach der Änderung mit gleichen Antworten – die neuen Felder stehen nur dort, wo das Konto den Eintrag schon sah; Azubis und Beauftragte ändern keine Schuleinträge (403), können also weder Urlaubshinweis noch Erinnerung beeinflussen; Last mit 500 Einträgen zu je 160 Wochen unauffällig; Migration auf einer Datenbank mit Daten: Sicherung davor, vier neue leere Spalten, alle Zeilen unverändert, `integrity_check` und `foreign_key_check` ohne Befund; in der Kalender-Datei stehen die Tage nur als acht Ziffern.
- **Nicht geprüft:** der Weg über PDF und Sprachmodell beim Einlesen (nur Text und Übernehmen); gleichzeitige Schreibzugriffe auf denselben Block; Benachrichtigungen per Teams und E-Mail; Lauf unter Node.js 26 und im Abbild (prüft die CI); das Verhalten einer wirklich veralteten Oberfläche im Browser (nachgestellt mit Anfragen in ihrer Form).
- **Daten und Rechte:** keine neuen Daten über Personen, keine neuen Rechte. Ein Schulblock sagt genauer als bisher, an welchen Tagen ein Azubi in der Schule ist; das sehen dieselben Personen wie vorher.

## Nachprüfung 25.12.2026: Neuformatierung mit Prettier

- **Anlass:** Prettier 3.10.3 (nur Entwicklung, feste Version) setzt den Programmcode einheitlich. Der ganze Code unter `src/`, `server/`, `e2e/`, `scripts/` und `public/` ist einmal neu formatiert; inhaltlich ändert sich nur, was die Tests unten nennen.
- **Berührte kritische Pfade (nur neu gesetzt):** `server/entra.ts`, `entra-suche.ts`, `teams-sso.ts`, `teams.ts`, `sitzung.ts`, `passwort.ts`, `rechte.ts`, `api.ts`, `api-basis.ts`, `http.ts`, `abo.ts`, `config.ts`, `bericht-anhang.ts`, `bild.ts`, `png.ts`, `zip.ts`, `lern-einreichung.ts`, `lernen/store.ts`, `berichtsheft-import.ts`, `import-dienst.ts` (alle unter `server/`), `public/sw.js`, `scripts/admin-reset.ts`, `scripts/build.ts`, `scripts/dev.ts`, `server/test/api.test.ts`, `server/test/owasp.test.ts`.
- **Vorgehen:** Alte und neue Fassung jeder Datei übersetzt und verglichen. Ein unabhängiger Prüfer, der nur den Diff und das Repository kannte, hat die Behauptung „nur neu gesetzt“ mit eigenem Verfahren zu widerlegen versucht: Vergleich der Syntaxbäume, Zeichenvergleich samt Typen und Kommentaren, Nachbau der Formatierung aus der alten Fassung (bytegleich).
- **Ergebnis:** Programmcode, SQL, reguläre Ausdrücke, sichtbare Texte und Kommentare sind unverändert. Zwei Tests lesen Quelltext als Text und hingen am Zeilenumbruch:

| # | Fund | Schwere | Stand |
| --- | --- | --- | --- |
| P48 | Der Test zur Länge der Texte in der Führung erkannte vier umgebrochene Texte nicht mehr und blieb trotzdem grün. | niedrig | **behoben vor dem Merge:** Der Test erkennt sie unabhängig vom Umbruch; die Mindestzahl ist von 25 auf 31 Stationen angehoben. |
| – | Die Höchstlänge eines Handbuch-Kapitels im Quelltext ist von 100 auf 200 Zeilen angehoben, weil dieselben Texte jetzt mehr Zeilen brauchen (längstes Kapitel vorher 94, jetzt 183). | Info | **bewusst so:** keine Sicherheitsprüfung, steht in `docs/handbuch-regeln.md`. |

- **Ohne Fund geprüft:** Herkunft und Prüfsumme von Prettier, älter als 7 Tage, keine eigenen Abhängigkeiten, keine Install-Skripte, nicht im fertigen Abbild (`npm ci --omit=dev`); keine neuen Ausnahme-Kommentare; `.github/`, `.npmrc` und `Dockerfile` unberührt; `.git-blame-ignore-revs` wirkt nur auf `git blame`, nicht auf Diffs.
- **Nicht geprüft:** der Quellcode von Prettier selbst.
- **Daten und Rechte:** keine Änderung.

## Nachprüfung 26.12.2026: Format-Prüfung in der CI

- **Anlass:** Der Job `pruefen` führt am Ende `npm run format:pruefen` aus (Prettier, nur lesend). Ist der Code nicht einheitlich gesetzt, scheitert der Lauf.
- **Berührte kritische Pfade:** `.github/workflows/ci.yml` (ein Schritt, ein Kommentar), `CLAUDE.md` und `CONTRIBUTING.md` (nur der Befehl `npm run format`).
- **Vorgehen:** Ein unabhängiger Prüfer, der nur den Diff und das Repository kannte, hat versucht, die Prüfung zu umgehen und eine Schwächung der übrigen Schritte zu finden.
- **Umgesetzt aus seinen Hinweisen:** Der Schritt steht hinter Typen, Tests und Build, damit deren Ergebnisse auch bei falschem Format da sind. Die Ordner in `.prettierignore` gelten nur noch im Wurzelordner; ein Ordner wie `server/docs/` wird mitgeprüft. Was `.gitignore` ausnimmt (z. B. jeder Ordner `data/`), übergeht Prettier weiterhin.
- **Ohne Fund geprüft:** kein Schritt entfernt, Rechte (`contents: read`) und Auslöser unverändert, keine Geheimnisse; eine Prettier-Konfiguration aus dem Pull Request kann Code ausführen, das können `npm ci` und `npm test` im selben Job aber auch; alle 238 Dateien erfasst, eine falsch gesetzte Datei lässt die Prüfung scheitern.
- **Regeldateien:** Die Ergänzungen in `CLAUDE.md` und `CONTRIBUTING.md` hat ein weiterer unabhängiger Prüfer gelesen: keine Regel geschwächt, keine Ausnahme oder versteckte Anweisung, Aussagen stimmen mit `package.json` und der CI überein.
- **Grenzen:** Die Prüfung betrifft nur den Stil und lässt sich umgehen (z. B. `prettier-ignore`); sie ersetzt keine Sicherheitsprüfung. Setzt eine neue Version von Prettier Code anders, scheitert der Pull Request von Dependabot, bis `npm run format` dort gelaufen ist.
- **Daten und Rechte:** keine Änderung.

## Nachprüfung 26.12.2026: Ort der Menüpunkte in `CLAUDE.md`

- **Anlass:** Die Seitenwahl, die Menüpunkte und das Laden des Kontos sind aus `src/App.tsx` nach `src/app/` umgezogen; `CLAUDE.md` nannte noch den alten Ort.
- **Berührte kritische Pfade:** `CLAUDE.md` (Tabelle „Aufbau“ und die Pfadangabe in der Regel „Navigation überall gleich“).
- **Vorgehen:** Ein unabhängiger Prüfer, der nur den Diff und das Repository kannte, hat versucht, eine geschwächte Regel, eine Ausnahme oder eine versteckte Anweisung zu finden.
- **Ergebnis:** kein Fund an der Änderung. Keine Regel geändert, keine unsichtbaren Zeichen, alle Angaben stimmen mit dem Code überein. Sein Hinweis zur Reihenfolge ist umgesetzt: Die Änderung kommt erst nach dem Umzug der Dateien auf `main`.
- **Nicht geprüft:** Der Prüfer hat nur gelesen, keine Tests ausgeführt; am Programm ändert sich nichts.
- **Daten und Rechte:** keine Änderung.
