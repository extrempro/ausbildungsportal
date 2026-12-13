# Technische Entscheidungen

Neueste oben. Je Eintrag: Entscheidung, Grund, ab Version („–“: nicht mehr genau nachvollziehbar oder von Anfang an). Fachliche Festlegungen stehen in [spec.md](spec.md), Sicherheitsentscheidungen mit Funden in [sicherheit.md](sicherheit.md).

| Datum | Entscheidung | Grund | ab |
| --- | --- | --- | --- |
| 13.12.2026 | **Änderungen nur am Repository** (CI, Werkzeuge, Doku, Tests) heben die Version nicht, sondern kommen in `CHANGELOG.md` unter „Unveröffentlicht“. | Versionen sollen etwas bedeuten, das man in der App oder im Betrieb bemerkt. | – |
| 13.12.2026 | **Abbild ohne npm**, eigene Befehle `backup` und `admin-reset` im Container; Dateisystem schreibgeschützt, Grenzen für Speicher, CPU und Prozesse; Basisabbild per Digest; Herkunftsnachweis und SBOM. | Kleinere Angriffsfläche; das mitgelieferte npm brachte bekannte Lücken in eigenen Paketen mit. | 0.93.3 |
| – | **Startskript als root, App als `node`** (kein `USER` im Dockerfile, fünf Linux-Rechte für das Startskript). | Docker legt einen fehlenden `./data` als root an; das Startskript richtet die Rechte und wechselt dann. Seit 13.12.2026 als begründete Ausnahme in Trivy und Opengrep. | – |
| 13.12.2026 | **Sicherheitsprüfungen in der CI** (Opengrep, Betterleaks, Trivy) und Pflichtprüfung für sicherheitskritische Pfade. | Code und Tests entstehen mit KI; eine getrennte Prüfung fängt ab, was die eigenen Tests nicht sehen. | 0.93.2 |
| 13.12.2026 | **Schutzbedarf hoch**; Berechtigungen in [berechtigungen.md](berechtigungen.md). | Daten von Azubis (auch Minderjähriger) und Anwendungsberechtigungen in Microsoft Entra. | 0.93.1 |
| 13.12.2026 | **Lieferkette:** Pakete und Actions erst nach 7 Tagen, Actions per Commit-SHA. | Schutz vor kompromittierten Releases und umgebogenen Tags. | 0.93.1 |
| 11.12.2026 | **Anzeigename aus Entra** bei jeder Anmeldung; keine eigenen Felder für Vor- und Nachname. | Entra ist die Quelle für Namen; der Vorname für die Anrede lässt sich aus dem Anzeigenamen lesen. | 0.93.0 |
| 11.12.2026 | **Suche nach Personen** in Entra nur als App mit `User.ReadBasic.All`, abschaltbar (`ENTRA_SUCHE`). | Delegiert ginge nur mit aufbewahrten Tokens der Ausbilder. | 0.92.0 |
| 05.12.2026 | **Abgelehnte Zugriffe nicht protokollieren.** | Mit Blick auf die Mitbestimmung: keine Protokollierung, die als Verhaltenskontrolle gelesen werden kann. Siehe sicherheit.md, V16. | 0.91.3 |
| 21.11.2026 | **Kein Abgleich mit Passwörtern aus Datenlecks** für den lokalen Super-Admin. | Der Server bräuchte ausgehenden Zugang; betrifft nur ein Konto (E3). | – |
| 18.11.2026 | **Kein zweiter Faktor für den lokalen Super-Admin**, Passwort-Anmeldung am Proxy auf das eigene Netz begrenzbar. | Der Super-Admin sieht keine Pläne, Berichte oder Lernstände; alle anderen melden sich über Entra mit bedingtem Zugriff an (E2). | – |
| 11.2026 | **Stack: Node.js mit `node:http` und `node:sqlite` ohne Server-Framework, React 19 mit eigenem Router, reines CSS, esbuild.** Einzige Bibliothek im Server: `openid-client`. | Eine Installation je Betrieb, wenige Nutzer, keine Mandanten: SQLite genügt und macht Sicherung und Betrieb einfach. Wenige Abhängigkeiten = kleine Angriffsfläche und wenig Pflege. Abweichung vom Standard-Stack der eigenen Projekte (SvelteKit, PostgreSQL) – bewusst. | – |
| 11.2026 | **Passwort-Hash mit scrypt** (Node.js eingebaut) statt Argon2id. | Keine zusätzliche Abhängigkeit für ein einziges lokales Konto; scrypt ist speicherhart und anerkannt. | – |
| 11.2026 | **Bezeichner, Kommentare und Oberfläche deutsch.** | Das Projekt wird auf Deutsch gepflegt; Fachbegriffe der Ausbildung (Berichtsheft, Abzeichnen) haben keine guten englischen Entsprechungen. Abweichung vom Standard der eigenen Projekte (Bezeichner englisch) – bewusst. | – |
| 11.2026 | **Bedienflächen mindestens 40 × 40 px** und **Zurück-Link** auf Unterseiten ohne gleichrangige Reiter; Gestaltung in [gestaltung.md](gestaltung.md). | Festgelegt in [bedienregeln.md](bedienregeln.md). Der Standard der eigenen Projekte sieht 44 px und eine Pfad-Navigation vor – Umstellung offen, nur nach Entscheidung. | – |
