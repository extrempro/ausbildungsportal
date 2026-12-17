# Inbetriebnahme und Betrieb

Stand: 13.12.2026

Vom leeren Server bis zum laufenden Portal, dazu Updates, Sicherung, Wiederherstellen und Störungen. Einzelheiten stehen in den verlinkten Dateien; diese Seite ist der Fahrplan.

## 1. Voraussetzungen

- Linux-Server (x86-64) mit Docker und Docker Compose ab 2.24. Für den freiwilligen Dienst „import“ zusätzlich AVX2.
- Speicher: 2 GB für die App (einstellbar), dazu bis 8 GB für „import“.
- Ein **Reverse Proxy mit HTTPS** vor der App, am besten nur im VPN erreichbar. Die App selbst lauscht nur auf `127.0.0.1:3000`.
- Ausgehend: `login.microsoftonline.com` und `graph.microsoft.com` (Anmeldung, Teams, Profilbilder, Suche), `ghcr.io` für Updates.
- Eine App-Registrierung in Microsoft Entra: [entra-einrichtung.md](entra-einrichtung.md).

## 2. Einrichten

```bash
git clone https://github.com/extrempro/ausbildungsportal.git
cd ausbildungsportal
cp .env.example .env        # APP_URL, TRUST_PROXY=true, ENTRA_* eintragen
docker compose pull
docker compose up -d
docker compose logs app     # Startpasswort des Super-Admins
```

1. **`.env` ausfüllen:** mindestens `APP_URL` (die Adresse, die im Browser steht), `TRUST_PROXY=true`, `ENTRA_TENANT_ID`, `ENTRA_CLIENT_ID`, `ENTRA_CLIENT_SECRET`. Alle Variablen erklärt die [README](../README.md#konfiguration).
2. **Reverse Proxy** auf `127.0.0.1:3000` zeigen lassen. Die Passwort-Anmeldung des Super-Admins (`/super`, `POST /api/auth/lokal`) am Proxy auf das eigene Netz begrenzen: [SECURITY.md](../SECURITY.md#anmeldung-des-super-admins-am-reverse-proxy-schützen).
3. **Erster Start:** Im Log steht das Startpasswort des Super-Admins. Unter `/super` anmelden und das Passwort ändern (mindestens 14 Zeichen).
4. **Erstes Konto:** Der Super-Admin legt unter „Konten“ eine Ausbilderin an; sie meldet sich mit Microsoft an und richtet Stammdaten, Berufe und Azubis ein. Vorher trägt der Super-Admin unter „Einrichtung“ Name, Anschrift und Bundesland des Betriebs (für die Feiertage) und – für die Urlaubsmails – die Personalstelle ein.
5. **Freiwillig:** Teams-App, Profilbilder, Suche nach Personen ([entra-einrichtung.md](entra-einrichtung.md)), E-Mail (`SMTP_*`), Meldungen an einen Kanal (`FEHLER_WEBHOOK_*`), Dienst „import“ (`docker compose --profile import up -d`).
6. **Herkunft des Abbilds prüfen** (empfohlen): `gh attestation verify oci://ghcr.io/extrempro/ausbildungsportal:<Version> --owner extrempro`.

## 3. Updates

```bash
git pull                    # Compose-Datei und Inhalte (z. B. Ferien)
docker compose pull
docker compose up -d
```

- Eine feste Version statt `latest`: `PORTAL_VERSION=<Version>` in der `.env`. Was sich geändert hat, steht im Portal unter „Versionshinweise“ und in [CHANGELOG.md](../CHANGELOG.md).
- Vor jeder Datenbank-Änderung legt die App selbst eine Sicherung an.
- Nach dem Update lädt eine geöffnete Oberfläche die neue Version auf Nachfrage neu.

## 4. Sicherung

- Die App sichert die Datenbank **täglich** nach `data/backups/` (7 Tagesstände), vor jeder Migration und auf Befehl (je 10 Stände): `docker compose exec app backup`.
- Die Sicherungen liegen auf demselben Server. Den Ordner `data/` zusätzlich auf ein anderes System kopieren und dort genauso schützen wie die Datenbank (er enthält alle Daten, auch Fotos und Unterschriften).
- Nicht in der Datenbank-Sicherung: hochgeladene Lerninhalte (`data/lerninhalte/`) – wer `data/` als Ganzes kopiert, hat sie mit.

## 5. Wiederherstellen

```bash
docker compose stop app
ls -t data/backups/                                  # passende Sicherung wählen
sudo cp data/backups/<Datei>.db data/ausbildungsportal.db
sudo rm -f data/ausbildungsportal.db-wal data/ausbildungsportal.db-shm
sudo chown 1000:1000 data/ausbildungsportal.db
docker compose start app
```

Alles nach dem Zeitpunkt der Sicherung ist danach weg. Die CI spielt diesen Ablauf bei jedem Pull Request durch (Job `docker`). Empfehlung: einmal im Vierteljahr auf einem Testsystem mit einer echten Sicherung ausprobieren.

## 6. Überwachung

- **Gesundheit:** `GET /api/health` antwortet mit `{"ok":true}`; der Container meldet `healthy`.
- **Logs:** `docker compose logs app`. Die Logs enthalten keine Geheimnisse und keine Inhalte. Empfehlung: Rotation in der Docker-Konfiguration des Servers (z. B. `max-size 10m`, `max-file 3`) und Weitergabe an ein zentrales System, damit ein Angreifer in der App keine Spuren löschen kann.
- **Protokoll im Portal** (nur Super-Admin): Anmeldungen, Fehlversuche mit IP, Änderungen an Konten und Rechten; 90 Tage.
- **Fehler an einen Kanal:** mit `FEHLER_WEBHOOK_URL` schickt das Portal Fehlermeldungen in einen Teams-Kanal (ohne Namen).

### Alarm an die IT

Mit `ALARM_WEBHOOK_URL` (eigener Teams-Kanal der IT) und/oder `ALARM_MAIL` (Adressen mit Komma, braucht `SMTP_*`) meldet das Portal Sicherheitsereignisse – nur Art, Zeit und Anzahl, keine Namen, keine IP-Adressen. Wer und von wo steht im Protokoll des Super-Admins. Ohne beides stehen die Alarme nur im Log (`ALARM [art] …`). Anmeldung des Super-Admins, Notfallzugang und erweiterte Rechte gehen jedes Mal einzeln hinaus. Die übrigen Arten höchstens einmal in 15 Minuten (abgelehnte Zugriffe je Konto); was in der Zeit dazukommt, geht nach Ablauf als Sammelmeldung hinaus („noch N weitere Male“).

| Alarm | Wann | Woher |
| --- | --- | --- |
| Super-Admin angemeldet | jede Anmeldung | Protokoll |
| Notfallzugang benutzt | `admin-reset` auf der Kommandozeile | Protokoll (gelesen wird jede Minute; die gelesene Stelle steht in der Datenbank, nach einem Neustart wird nachgeholt) |
| Rechte erweitert | Rolle Ausbilder vergeben (neues Konto oder Wechsel), Gesamtsicht eingeschaltet | Protokoll |
| Viele fehlgeschlagene Anmeldungen | `ALARM_FEHLVERSUCHE` (Standard 20) in 15 Minuten, alle Konten und Wege zusammen | Protokoll |
| Super-Admin gesperrt | nach fünf Fehlversuchen für 15 Minuten | Protokoll |
| Viele abgelehnte Zugriffe eines Kontos | `ALARM_ABGELEHNT` (Standard 30) Antworten 403/404 an ein angemeldetes Konto in 5 Minuten; welches Konto, steht im Protokoll („Alarm: viele abgelehnte Zugriffe“) | API |
| Tägliche Sicherung fehlgeschlagen | jedes Mal | Pflege |
| Stündliche Pflege fehlgeschlagen | jedes Mal (Einzelheiten nur im Log) | Pflege |
| Zugriff auf Microsoft gestört | Graph scheitert seit 3 Stunden (nur mit Teams-App oder Suche in Microsoft) | Teams-App, Suche |

Die Schwellen sind geschätzt; nach zwei Wochen Betrieb mit dem Protokoll abgleichen. Der Alarm ersetzt nicht die Weitergabe des Logs an ein getrenntes System: Wer den Server übernimmt, kann auch den Alarm abschalten.

### Messwerte für Zabbix

Mit `METRIKEN_TOKEN` (mindestens 32 Zeichen, zufällig erzeugen: `openssl rand -hex 32`) liefert `GET /metrics` Messwerte im Textformat von Prometheus; ohne Token gibt es den Pfad nicht. Die Zähler beginnen bei jedem Start bei 0.

| Messwert | Bedeutung |
| --- | --- |
| `ausbildungsportal_info{version="…"}` | laufende Version |
| `ausbildungsportal_ereignisse_total{art="…"}` | Ereignisse je Art: die Alarme oben, `anmeldung_fehlgeschlagen`, `microsoft_ok`, `microsoft_fehler` |
| `ausbildungsportal_anfragen_total{status="2xx"…"5xx"}` | Antworten der API |
| `ausbildungsportal_sicherung_alter_sekunden` | Alter der letzten täglichen Sicherung (−1 bis zur ersten Pflege) |
| `ausbildungsportal_pflege_dauer_sekunden` | Dauer der letzten stündlichen Pflege |
| `ausbildungsportal_microsoft_gestoert` | 1, wenn der letzte Zugriff auf Microsoft scheiterte |

Einrichtung in Zabbix (ab 6.0):

1. **Hauptwert:** Item vom Typ „HTTP-Agent“, URL `http://<Server>:<Port>/metrics` (intern, nicht über den Reverse Proxy), Kopfzeile `Authorization: Bearer <Token>`, Intervall z. B. 1 Minute, Typ „Text“, Verlauf 0 (nur Weitergabe).
2. **Abhängige Items** je Messwert mit der Vorverarbeitung „Prometheus pattern“, z. B. `ausbildungsportal_ereignisse_total{art="admin_anmeldung"}`; für Zähler dazu „Change per second“ oder „Simple change“.
3. **Trigger** z. B. `last(/Portal/sicherung_alter) > 90000` (älter als 25 Stunden), `last(/Portal/anfragen_5xx,#1) - last(/Portal/anfragen_5xx,#2) > 10`, `nodata(/Portal/metrics,5m) = 1` (Portal antwortet nicht).

Den Pfad `/metrics` im Reverse Proxy nicht nach außen geben; der Token schützt ihn zusätzlich.

## 7. Störungen

| Was passiert | Ursache | Abhilfe |
| --- | --- | --- |
| Seite lädt, Anmelden oder Speichern wird abgelehnt | `APP_URL` passt nicht zur Adresse im Browser | `APP_URL` korrigieren, `docker compose up -d` |
| Microsoft meldet einen Fehler bei der Umleitung | Umleitungs-URI in Entra passt nicht | [entra-einrichtung.md](entra-einrichtung.md), Abschnitt „Fehlersuche“ |
| Microsoft-Anmeldung geht plötzlich nicht mehr | Client-Geheimnis abgelaufen | neues Geheimnis anlegen, in `.env` eintragen |
| Container startet nicht, Log: Rechte am Datenordner | `./data` gehört nicht der UID 1000 und lässt sich nicht richten (z. B. Netzlaufwerk) | `sudo chown -R 1000:1000 ./data` |
| Container wird beendet, Log leer oder „Killed“ | Speichergrenze erreicht (z. B. großer PDF-Export) | `PORTAL_SPEICHER` erhöhen, `docker compose up -d` |
| Super-Admin ausgesperrt | Passwort vergessen oder 5 Fehlversuche | `docker compose exec app admin-reset`, neues Startpasswort im Ausdruck; Anmeldung aus dem eigenen Netz |
| Dienst „import“ meldet `can't create /arbeit/.bereit` | `data/import` gehört root | `sudo chown -R 1000:1000 data/import` |

## 8. Regelmäßig

- **Client-Geheimnis** in Entra vor Ablauf erneuern (spätestens alle 24 Monate).
- **Berechtigungen** der App-Registrierung einmal je Halbjahr mit [berechtigungen.md](berechtigungen.md) abgleichen.
- **Sicherung** außer Haus prüfen und das Wiederherstellen ausprobieren.
- **Updates** einspielen; Sicherheitskorrekturen zeitnah.
