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
4. **Erstes Konto:** Der Super-Admin legt unter „Konten“ eine Ausbilderin an; sie meldet sich mit Microsoft an und richtet Stammdaten, Berufe und Azubis ein.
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
