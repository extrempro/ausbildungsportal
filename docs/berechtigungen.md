# Berechtigungen bei anderen Systemen

Stand: 13.12.2026

Das Portal hat **Schutzbedarf hoch**: Es verarbeitet Daten von Azubis (Berichtsheft, Urlaub, Ausbildungsplan) und kann – je nach Einrichtung – Anwendungsberechtigungen in Microsoft Entra halten. Diese Datei nennt jede Berechtigung, die das Portal bei anderen Systemen bekommen kann, mit Zweck, Stelle im Code und Begründung, warum keine kleinere reicht.

**Regeln**

- Jede neue Anbindung oder Berechtigung kommt im selben Pull Request hierher.
- So klein wie möglich, nur lesend, wenn nur gelesen wird. Freiwillige Berechtigungen sind per Umgebungsvariable abgeschaltet, bis der Betreiber sie einschaltet.
- **Einmal je Halbjahr** gleicht der Betreiber diese Liste mit den tatsächlich vergebenen Rechten der App-Registrierung ab und entzieht, was nicht (mehr) gebraucht wird.
- Die Einrichtung Schritt für Schritt steht in [entra-einrichtung.md](entra-einrichtung.md).

## Microsoft Entra / Microsoft Graph

Eine App-Registrierung je Installation. Geheimnis (`ENTRA_CLIENT_SECRET`) nur in der `.env`, Token nur im Speicher des Servers.

| Berechtigung | Art | Pflicht? | Zweck | Stelle im Code | Warum nicht kleiner |
| --- | --- | --- | --- | --- | --- |
| `openid`, `profile`, `email` | delegiert | ja | Anmeldung (OpenID Connect mit PKCE); Objekt-ID, Anmeldename und Anzeigename der Person, die sich anmeldet | `server/entra.ts` | kleinster Umfang für eine Anmeldung |
| `User.Read` | delegiert | nur mit `ENTRA_PROFILBILD=true` | eigenes Profilbild bei der Anmeldung holen (`/me/photos/96x96`) | `server/entra.ts` | liest nur das eigene Profil der angemeldeten Person |
| `access_as_user` (eigener Bereich der App) | delegiert | nur mit Teams-App | Anmeldung in Teams (Single Sign-on); das Token wird nur geprüft, nicht weitergegeben | `server/teams-sso.ts` | eigener Bereich, gibt keinen Zugriff auf Microsoft Graph |
| `TeamsActivity.Send` | Anwendung | nur mit Teams-App (`TEAMS_APP_ID`) | Benachrichtigungen im Aktivitätsfeed von Teams (ohne Inhalte, nur Anrede und Link) | `server/teams.ts` (`sendActivityNotification`) | Microsoft bietet für diesen Versand keine delegierte oder engere Berechtigung; nur schreibend in den Feed, kein Lesen |
| `User.ReadBasic.All` | Anwendung | nur mit `ENTRA_SUCHE=true` | beim Anlegen mehrerer Konten Personen nach Namen suchen (`/users?$search=…`) | `server/entra-suche.ts` | kleinste Berechtigung, mit der eine App ohne angemeldete Person Konten finden kann; liest nur das Basisprofil, nichts wird gespeichert. Delegiert ginge nur mit aufbewahrten Tokens der Ausbilder (bewusst nicht) |

Was die Anwendungsberechtigungen bedeuten:

- **`User.ReadBasic.All`** gilt für **alle Konten im Mandanten**, nicht nur für Azubis. Suchen dürfen im Portal nur Ausbilder und Super-Admin; die Treffer gehen nur an die suchende Person und werden weder gespeichert noch protokolliert.
- **`TeamsActivity.Send`** erlaubt dem Portal, jeder Person im Mandanten eine Benachrichtigung zu schicken. Das Portal schickt nur an Konten, die es kennt, und nur zu eigenen Ereignissen.

## Andere Systeme

| System | Zugang | Zweck | Stelle im Code |
| --- | --- | --- | --- |
| SMTP-Server (freiwillig) | Benutzer und Passwort in `.env` (`SMTP_*`) | Benachrichtigungen per E-Mail, Mails an die Personalstelle | `server/smtp.ts` |
| Teams-Webhook (freiwillig) | geheime Adresse in `.env` (`FEHLER_WEBHOOK_*`) | Fehler und Meldungen an einen Kanal, ohne Namen | `server/meldungen.ts` |

Für diese Zugänge ein eigenes Konto bzw. einen eigenen Webhook nur für das Portal nehmen, nie einen geteilten.

## Weitere Prüfungen wegen hohen Schutzbedarfs

- **Externer Penetrationstest:** vor dem ersten Echtbetrieb geplant – noch offen. Die eigene Prüfung nach ASVS ([sicherheit.md](sicherheit.md)) ersetzt ihn nicht.
- **DAST** (automatischer Scan gegen die laufende App in der CI): geplant – noch offen.
