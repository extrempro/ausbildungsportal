# Datenschutz

Stand: 17.12.2026

Diese Datei beschreibt, welche Daten über Personen das Portal verarbeitet, wozu, wer sie sieht und wann sie gelöscht werden. Sie ist die Grundlage für das Verzeichnis der Verarbeitungstätigkeiten und für die Leistungsbeschreibung an die Mitbestimmung. Sie ersetzt keine Prüfung durch den Datenschutz des Betreibers. Offene Punkte sind mit **[OFFEN]** markiert.

Einzelheiten zu Tabellen und Seiten stehen in [spec.md](spec.md), zur Sicherheit in [sicherheit.md](sicherheit.md), zu den Berechtigungen bei Microsoft in [berechtigungen.md](berechtigungen.md).

## Zweck

Das Portal unterstützt die betriebliche Ausbildung: Ausbildungsplan, Ausbildungsnachweis (Berichtsheft nach § 13 BBiG), Urlaub der Azubis und ein freiwilliges Lernmodul. Eine Installation gehört zu einem Betrieb.

**Nicht** Zweck: Leistungs- oder Verhaltenskontrolle über das vorgeschriebene Abzeichnen der Berichte hinaus. Deshalb gibt es keine Auswertung über Personen, keine Ranglisten, keine Statistik über Anmeldungen für Ausbilder, und das Protokoll enthält keine Ereignisse zu einzelnen Berichten.

## Betroffene und Rollen

| Rolle | Wer | sieht |
| --- | --- | --- |
| Azubi | Auszubildende (16 bis etwa 30 Jahre, auch Minderjährige) | nur die eigenen Daten |
| Ausbildungsbeauftragte | Beschäftigte in Abteilungen | zugewiesene Azubis, solange die Zuweisung läuft: Plan, Berichte, Urlaub. Nach dem Ende nur noch die Berichte der Wochen des eigenen Zeitraums (lesen, abzeichnen) |
| Ausbilder | Ausbildungsleitung | zuständige Azubis (alle mit Schalter „alle Azubis“), Stammdaten, Konten |
| Super-Admin | Betrieb des Portals (lokales Konto) | Konten, Protokoll, Fehlermeldungen – **keine** Pläne, Berichte, Urlaub oder Lernstände |

Wer den Server betreibt, kann technisch alles in der Datenbank und in den Sicherungen lesen.

## Daten, Herkunft, Speicherdauer

| Daten | Tabellen | Herkunft | wer sieht | Speicherdauer |
| --- | --- | --- | --- | --- |
| Konto: Anmeldename, Objekt-ID aus Entra, Anzeigename, Rolle | `benutzer` | Anlage durch Ausbilder oder Super-Admin; Name bei jeder Anmeldung aus Microsoft Entra | Verwaltung; Name für alle, die mit der Person arbeiten | bis das Konto gelöscht wird |
| Profilbild (freiwillig, `ENTRA_PROFILBILD`) | `benutzer_bild` | Microsoft 365 bei der Anmeldung | alle, die die Person im Portal sehen | bis zur Abschaltung oder Löschung des Kontos |
| Sitzungen: Beginn, letzte Anfrage, Gerät (nur Browser und System) | `sitzung` | Anmeldung | die Person selbst („Angemeldete Geräte“) | Ende nach 8 Stunden ohne Aktivität, spätestens 24 Stunden |
| Unterschrift (gezeichnet) | `unterschrift`, Kopie in `bericht_signatur` | die Person | auf Berichten und im PDF | aktuelle bis zur Änderung; Kopien mit dem Bericht |
| Ausbildungsdaten: Beruf, Schule, Klasse, Beginn, Ende, Prüfungen, Urlaubstage, Wochenstunden | `azubi_profil` | Ausbilder | Azubi, Ausbilder, Beauftragte im Zeitraum | bis das Konto gelöscht wird |
| Plan: Einsätze, Schulblöcke, Aufgaben, Notizen | `plan_eintrag`, `zuweisung` | Ausbilder, Beauftragte, Import | Azubi, Ausbilder, Beauftragte im Zeitraum | bis das Konto gelöscht wird |
| Private Termine des Azubis | `plan_eintrag` (Art privat) | Azubi | **nur der Azubi** | bis das Konto gelöscht wird |
| Berichtsheft: Inhalte, Stunden, Abwesenheit (ohne Grund), Anhänge, Verlauf | `bericht`, `bericht_anhang`, `bericht_signatur`, `bericht_verlauf` | Azubi; Abzeichnen und Kommentare durch Ausbilder oder Beauftragte | Azubi, Ausbilder, Beauftragte im Zeitraum; Entwürfe nur der Azubi | bis das Konto gelöscht wird; 30 Tage nach dem Ende der Ausbildung erinnert das Portal den Ausbilder ans Löschen (siehe unten) |
| Urlaub: Zeitraum, Bemerkung, Status, Verlauf | `urlaub_antrag`, `urlaub_bestaetigung`, `urlaub_verlauf` | Azubi; Bestätigung und Genehmigung | Azubi, Ausbilder, Beauftragte im Zeitraum; Mail an die Personalstelle ohne Bemerkung | bis das Konto gelöscht wird |
| Einsatzwünsche | `planungswunsch` | Azubi | Azubi, Ausbilder | Entscheidungen sichtbar 90 Tage |
| Erinnerungen von Ausbildern und Beauftragten zu Azubis | `erinnerung` | die Person, die sie anlegt | **nur diese Person** | erledigte nach 90 Tagen gelöscht |
| Lernmodul: Lernstand, Abzeichen, Karteikarten, Quiz, Planer für die Prüfung, Begleiter, Game Vault | `lern_*`, `planer`, `begleiter`, `regal*`, `duell` | Azubi | **nur der Azubi** (Termine aus dem Planer im Plan; Duelle nur die zwei Beteiligten) | bis das Konto gelöscht wird; Duelle nach dem Ansehen, spätestens nach 14 Tagen |
| Glocke (Aktivitäten) | `aktivitaet` | Ereignisse im Portal | die Berechtigten des jeweiligen Azubis | 60 Tage |
| Benachrichtigungen per Teams und E-Mail (freiwillig) | `benachrichtigung_*` | Einstellung der Person | – | Warteschlange bis zum Versand |
| Kalender-Abo (geheimer Link) | `kalender_abo` | die Person | wer den Link hat | bis zur Erneuerung oder Löschung des Kontos |
| Rückmeldungen: Fehler, Ideen (mit Person), Wünsche zu Lerninhalten (**ohne Person**) | `fehlermeldung`, `fehlermeldung_nachricht` | die Person | Fehler: Super-Admin; Ideen: Super-Admin und Ausbilder; Wünsche: nur Ausbilder | 30 Tage nach „erledigt“ |
| Protokoll: Anmeldungen, Fehlversuche (mit IP), Sperren nach Fehlversuchen, Alarme wegen vieler abgelehnter Zugriffe (mit Konto), Änderungen an Konten, Rechten, Stammdaten | `protokoll` | Portal | nur Super-Admin | 90 Tage |
| Importaufträge (PDF, gelesener Text) | `data/import/` | Azubi oder Ausbilder | die Person, die einliest | nach dem Übernehmen, spätestens nach 24 Stunden gelöscht |
| Sicherungen der Datenbank | `data/backups/` | Portal | Serverbetrieb | 7 Tagesstände, je 10 vor Migrationen und auf Befehl |

Wird ein Konto gelöscht, löscht die Datenbank alle zugehörigen Daten mit (Plan, Berichte, Urlaub, Lernmodul). Das Protokoll behält den Namen bis zum Ablauf seiner 90 Tage; Sicherungen enthalten die Daten, bis sie ersetzt sind.

## Weitergabe

- **Microsoft (Entra ID, Microsoft 365, Teams):** Anmeldung, freiwillig Profilbild, Benachrichtigungen im Aktivitätsfeed (ohne Inhalte, nur Anrede und Link), freiwillig Suche nach Personen beim Anlegen von Konten (nichts wird gespeichert). Berechtigungen in [berechtigungen.md](berechtigungen.md).
- **Mailserver des Betriebs (freiwillig):** Benachrichtigungen ohne Inhalte; Mail an die Personalstelle zu genehmigtem Urlaub (Name, Zeitraum, Arbeitstage – ohne Bemerkung und Begründung).
- **Kalenderdienste:** Wer seinen Abo-Link in Outlook oder Google Kalender einträgt, gibt die Termine an diesen Dienst weiter.
- **Alarm an die IT (freiwillig, ab 0.96.0):** Teams-Kanal und Mail-Adressen der IT bekommen bei Sicherheitsereignissen Art, Zeit und Anzahl – keine Namen, keine IP-Adressen, keine Inhalte. Mittelbar personenbezogen ist „Super-Admin angemeldet“: Gibt es nur einen Super-Admin, zeigt der Alarm, wann diese Person im Portal gearbeitet hat (IT-Personal, keine Azubis). Zweck ist allein die Sicherheit des Portals. Löst ein Konto den Alarm „viele abgelehnte Zugriffe“ aus, steht im Protokoll, welches – nur der Super-Admin sieht das. Anlässe in [inbetriebnahme.md](inbetriebnahme.md).
- **Messwerte (freiwillig, ab 0.96.0):** `GET /metrics` für das Monitoring (z. B. Zabbix) enthält nur Zähler je Art und Statusklasse – keine Personen, keine Kennungen.
- **Dienst „import“ (freiwillig):** läuft im selben Server ohne Netz; das Sprachmodell arbeitet lokal.
- Keine weitere Weitergabe, keine Analyse- oder Werbedienste, keine externen Schriften.

## Maßnahmen

- Rechte nur im Server, an zentraler Stelle; Tests rufen jede Route mit jeder Rolle und als Fremder auf.
- Private Daten (Lernmodul, Entwürfe, private Termine, eigene Erinnerungen) haben keine Route für andere Rollen.
- Die Verknüpfung eines Kontos mit Microsoft löst nur der Super-Admin; den Anmeldenamen ändert ein Ausbilder nur bei einem eigenen Azubi, der sich noch nie angemeldet hat. So kommt niemand über ein zweites Microsoft-Konto in ein fremdes Portal-Konto und an dessen private Daten.
- Name, Anschrift und Bundesland des Betriebs und die Personalstelle (Adresse und Anrede der Urlaubsmails) trägt nur der Super-Admin ein; Ausbilder sehen die Adresse zur Kontrolle, die Anrede nicht. Jede Änderung steht im Protokoll, die Adresse mit altem und neuem Wert. Der Super-Admin sieht dadurch keine Daten von Azubis; die Testmail enthält keine.
- Wünsche zu Lerninhalten ohne Konto, Namen, Uhrzeit und technische Angaben.
- Benachrichtigungen ohne Inhalte und ohne Namen anderer Personen.
- Anmeldung über Microsoft mit bedingtem Zugriff (zweiter Faktor) des Betriebs; Sitzungen nur als Hash gespeichert.
- HTTPS über Reverse Proxy, empfohlen nur im VPN; Container gehärtet (siehe README).
- Sicherheitsprüfung nach OWASP ASVS 5.0 Level 2 ([sicherheit.md](sicherheit.md)).

## Offene Punkte

- **Aufbewahrung nach dem Ende der Ausbildung** (festgelegt am 13.12.2026, ab 0.94.0): 30 Tage nach dem Ende laut Profil (Vertragsende oder errechnetes Ende) erinnert das Portal den zuständigen Ausbilder – ohne zuständigen Ausbilder alle Ausbilder – in der Glocke, per Teams und E-Mail, das Konto zu löschen – überall ohne Namen, nur mit dem Ende; wer gemeint ist, zeigt die Liste der Konten nur Ausbildern; vorher bei Bedarf das Berichtsheft als PDF für die Personalakte sichern. In der Liste der Konten steht der Hinweis, bis das Konto gelöscht ist. Das Portal löscht **nicht von selbst**; gelöscht wird mit dem Konto (Konto, Berichte, Plan, Urlaub). Gespeichert wird dafür nur, für welches Ende schon erinnert wurde (`azubi_profil.aufbewahrung_gemeldet_fuer`).
- **[OFFEN]** Rechtsgrundlage und Eintrag im Verzeichnis der Verarbeitungstätigkeiten – beim Betreiber.
- **[OFFEN]** Betriebsvereinbarung oder Zustimmung der Mitbestimmung – beim Betreiber; neue Daten und Rechte nennt jeder Pull Request.
- **[OFFEN]** Informationen für Minderjährige und ggf. Erziehungsberechtigte – beim Betreiber.
