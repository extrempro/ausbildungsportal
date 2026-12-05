# Sicherheit nach OWASP Top 10

Stand: 13.11.2026 · Durchsicht an Version 0.64.0, Maßnahmen in 0.65.0

Maßstab sind die [OWASP Top 10:2025](https://owasp.org/Top10/2025/) – die zehn häufigsten Schwachstellen von Webanwendungen. Die ausführlichere Prüfung nach OWASP ASVS 5.0 (Level 2) mit unabhängigem Prüfer steht in [sicherheit.md](sicherheit.md) (zuletzt 05.12.2026). Was beim Betrieb zu beachten ist (HTTPS, VPN, Schutz der Super-Admin-Anmeldung am Reverse Proxy), steht in [SECURITY.md](../SECURITY.md).

## Wie geprüft wurde

- **Wer:** eine Durchsicht durch den Entwickler (hier: Claude), kein Penetrationstest durch Dritte.
- **Code:** Server vollständig auf Datenbankzugriffe, Rechte, Sitzung, Anmeldung, Uploads, Kopfzeilen, Protokoll und Fehlerbehandlung durchgesehen; dazu Docker und CI.
- **Im Test, dauerhaft:** `server/test/owasp.test.ts` ruft jede Route mit Kennung als Fremder auf (anderer Azubi, nicht zugewiesene Beauftragte, nicht zuständiger Ausbilder) – gegen echte Daten eines Azubis: Plan-Eintrag, Urlaubsantrag, Bericht, Anhang, Konto. Und: Kein GET ändert etwas in der Datenbank, für jede Rolle. `server/test/api.test.ts` prüft jede Route mit jeder Rolle.
- **In der CI, dauerhaft:** Job `abhaengigkeiten` (`npm audit` für die Pakete im Betrieb, ab „hoch“); der Docker-Job prüft die Härtung des Containers.
- **Auf GitHub, dauerhaft:** CodeQL durchsucht den Code bei jedem Pull Request und wöchentlich; Secret Scanning mit Push Protection hält Zugangsdaten aus dem Repository; Dependabot meldet Lücken in Paketen und schlägt jeden Montag neue Versionen vor – für npm-Pakete, das Docker-Basisabbild und die GitHub Actions (`.github/dependabot.yml`); Sicherheitslücken lassen sich privat melden (siehe [SECURITY.md](../SECURITY.md)). Die ersten zehn Funde von CodeQL (14.11.2026) sind in 0.70.1 behoben: der SVG-Filter für Lerninhalte (sieben Funde), die Maskierung im Kalender-Abo, der Link „Im Kalenderprogramm öffnen“ und zwei Stellen in Tests.

## Ergebnis je Kategorie

| OWASP | Stand im Portal |
| --- | --- |
| A01 Fehlerhafte Zugriffskontrolle | Rechte zentral in `server/rechte.ts`, jede Route mit `wer`. Fremde Kennung → 404, falsche Rolle → 403; beides für jede Route im Test. Private Daten der Azubis haben keine Route für andere. Seit 0.91.3: Personen einer Abteilung ändert nur, wer alle dort eingesetzten Azubis verwaltet (siehe sicherheit.md, P8). |
| A02 Fehlkonfiguration | Strenge Content-Security-Policy (nur eigene Skripte und Stile), `X-Frame-Options`, `nosniff`, `Referrer-Policy`, HSTS bei HTTPS, keine Quelltext-Karten im Betrieb. Container: App als Benutzer `node`, Port nur an 127.0.0.1, **neu** `no-new-privileges` und nur die nötigen Linux-Rechte. `DEV_ANMELDUNG` wirkt nicht mit `NODE_ENV=production`. |
| A03 Lieferkette | Nur vier Pakete im Betrieb (`openid-client`, `react`, `react-dom`, `tsx`). `package-lock.json` im Repository: Docker und CI bauen mit `npm ci` genau diese Versionen, jede Datei mit Prüfsumme. `npm audit` in der CI; Dependabot meldet Lücken und schlägt Updates vor. |
| A04 Kryptografie | Passwort mit scrypt (OWASP-Werte), Vergleich in konstanter Zeit; Sitzungs-Token mit 256 Bit Zufall, in der Datenbank nur als Hash. Cookie `__Host-`, `HttpOnly`, `Secure`, `SameSite=Lax`. |
| A05 Injection | Datenbank nur mit Platzhaltern (`?`); eingesetzt werden nur feste Spaltenlisten. React maskiert jede Ausgabe. SVG aus Lerninhalten wird bereinigt (Regeln laufen, bis sich nichts mehr ändert; auch `vbscript:` und `data:` in Attributen) und seit 0.91.3 nach Positivliste neu geschrieben – nur das `<svg>` mit erlaubten Elementen und Attributen bleibt; die CSP verhindert Skripte zusätzlich. **Neu:** Links in Lerninhalten nur mit `http(s)://` – `javascript:` wird abgelehnt. |
| A06 Unsicheres Design | Grenzen für Anfragen (256 KB, Uploads 8 bzw. 16 MB), für Anhänge (5 MB, 12 je Bericht) und für ZIP-Dateien (Pfade mit `..`, entpackte Größe). Dateityp der Anhänge am Dateianfang geprüft. Downloads als Anhang mit festem Typ. Seit 0.91.3 entsteht das PDF des Berichtshefts in Schritten, je Konto eins zur selben Zeit. |
| A07 Anmeldung | Microsoft Entra mit PKCE, `state` und `nonce` (über `openid-client`), Mandant geprüft. Super-Admin: mindestens 14 Zeichen, nach fünf Fehlversuchen 15 Minuten Pause, Begrenzung je IP. Abmelden nach 8 Stunden ohne Anfrage, spätestens nach 24. Gegen fremde Seiten: Herkunft (`Origin`) bei jeder schreibenden Anfrage. Keine Weiterleitung an fremde Adressen. |
| A08 Integrität | Lerninhalte gehen erst nach Prüfung durch den Super-Admin ins Portal. Abgezeichnete Berichte sind gesperrt. |
| A09 Protokoll | Anmeldungen, Fehlversuche (mit IP) und Änderungen an Konten, Rechten und Einstellungen stehen im Protokoll; nach 90 Tagen wird gelöscht. Geheimnisse (Webhook, SMTP, Kalender-Link) werden nie ausgegeben. |
| A10 Ausnahmen | Unerwartete Fehler → 500 mit „Interner Fehler“, Einzelheiten nur ins Server-Log. Ausfälle von Teams oder Mail halten nichts auf. |

## Beim Betreiber geprüft

- Reverse Proxy, TLS und Netz (vom Betreiber bestätigt, 18.11.2026).
- Der Entra-Mandant: Zuweisung der Anwendung und bedingter Zugriff (vom Betreiber bestätigt, 18.11.2026).

## Offen

Nichts.

## Bewusst nicht umgesetzt

- **Abgelehnte Zugriffe protokollieren** (403/404 auf fremde Kennungen). Entschieden am 18.11.2026. Gründe: Die Rechte werden zentral in `server/rechte.ts` geprüft, und `server/test/owasp.test.ts` ruft bei jeder Änderung jede Route mit fremden Kennungen auf. Zugang haben nur Konten aus dem eigenen Entra-Mandanten, hinter Reverse Proxy und bedingtem Zugriff. Ein Protokoll verhindert keinen Zugriff, es würde aber viele harmlose Fälle sammeln (gelöschter Bericht, alter Link) und neue Daten über das Verhalten von Beschäftigten erzeugen – das widerspricht dem Grundsatz „keine Leistungs- und Verhaltenskontrolle“. Falls später doch ein Frühwarnzeichen gewünscht ist: nur im Arbeitsspeicher zählen und erst ab einer Schwelle (z. B. zehn Ablehnungen in zehn Minuten) einen Eintrag ohne Pfade anlegen – vorher mit dem Betriebsrat abstimmen.

## Nicht geprüft

- Ein Penetrationstest durch Dritte und automatische Scanner (z. B. OWASP ZAP) gegen eine laufende Installation.
- Die Pakete selbst über `npm audit` hinaus.
