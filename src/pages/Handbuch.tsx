import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ROLLE_TEXT } from '../api';
import type { Rolle } from '../api';
import { Link } from '../router';
import { AnsichtKnoepfe, NaviKnopf, setzeNaviZu, useAnsicht } from '../ansicht';
import { Icon } from '../icons';

/**
 * Handbuch je Rolle. Für Azubis bewusst in kurzen Sätzen und mit erklärten Begriffen –
 * die Leser sind zwischen 16 und 30 Jahre alt und kennen die Abläufe einer Ausbildung oft noch nicht.
 */
/**
 * Gruppen des Inhaltsverzeichnisses, in dieser Reihenfolge. Jedes Kapitel gehört zu genau einer.
 * Aufbau und Regeln stehen in docs/handbuch-regeln.md; server/test/handbuch.test.ts prüft sie.
 */
const GRUPPEN = [
  'Erste Schritte',
  'Ausbildungsplan',
  'Berichtsheft',
  'Urlaub',
  'Lernen und Prüfung',
  'Azubis betreuen',
  'Verwaltung',
  'Dateien und Formate',
  'Konto und Nachrichten',
  'Hilfe',
] as const;
type Gruppe = (typeof GRUPPEN)[number];

interface Kapitel {
  id: string;
  titel: string;
  /** unter welcher Überschrift das Kapitel im Inhaltsverzeichnis steht – siehe docs/handbuch-regeln.md */
  gruppe: Gruppe;
  inhalt: ReactNode;
}

const LERN_ORDNER = `industriekaufleute/
  paket.json            Titel, Quelle, Lizenz
  meta.json             Stand der Inhalte
  themenfelder.json     Liste und Reihenfolge der Themenfelder
  planer.md             Planer für die Prüfung, freiwillig
  themen/
    buchfuehrung.md     je Themenfeld eine Datei
    beschaffung.md
  bilder/               Grafiken (nur SVG), freiwillig
  zusatz/               Abläufe Schritt für Schritt, freiwillig`;

const LERN_THEMA = `---
titel: Buchführung
---

Wie Geschäftsvorfälle erfasst werden: Konten, Buchungssätze und der Weg zum Jahresabschluss.

## Buchungssätze {#buchungssaetze}

### Kernbegriffe
- **Soll:** linke Seite eines Kontos.
- **Haben:** rechte Seite eines Kontos.

### Tabelle: Kontenarten
| Kontenart | Zugang | Abgang |
| --- | --- | --- |
| Aktivkonto | im Soll | im Haben |
| Passivkonto | im Haben | im Soll |

### Merksatz
Jeder Buchungssatz lautet: Soll an Haben.

### Prüfungsfrage
Ein Kunde bezahlt eine Rechnung über 1.190 € per Überweisung. Bilde den Buchungssatz.

1. Bank nimmt zu – Aktivkonto, also im Soll.
2. Forderungen nehmen ab – Aktivkonto, also im Haben.
3. Bank 1.190 € an Forderungen 1.190 €.

## Inventur {#inventur}

## Häufige Fehler
- Soll und Haben vertauscht.

## Links
- [Beispiel-Seite](https://www.example.org/) – Erklärungen zum Nachlesen`;

const PLANER_BEISPIEL = `---
titel: Gesellenstück
untertitel: Gesellenprüfung Teil 2
name-feld: Titel des Gesellenstücks
name-beispiel: z. B. Sideboard in Eiche
auftraggeber-feld: Auftraggeber
---

Dein Gesellenstück von der Idee bis zur Abgabe.

## Termine

Die Fristen nennt dir der Prüfungsausschuss.

- Entwurf einreichen bis {#entwurf} – Erst nach der Genehmigung anfangen.
- Abgabe am {#abgabe}

## Checkliste: Entwurf {#entwurf}

### Unterlagen
- Zeichnung mit Maßen {#zeichnung} – Maßstab und Material angeben.
- Stückliste {#stueckliste}

### Abgabe
- Vom Betrieb unterschrieben {#unterschrift}

## Zeitplanung

hoechststunden: 80

Die Zeit für die Mappe zählt nicht mit.

- Planung: 10
- Fertigung: 60
- Oberfläche: 10

## Fragen: Fachgespräch {#gespraech}

timer: 10

Notier dir Stichworte und übe laut.

- Warum hast du dieses Material gewählt? {#material}
- Was würdest du heute anders machen? {#anders}

## Links

- [Merkblatt der Innung](https://www.example.org/merkblatt.pdf) – Fristen und Form`;

const PLANER_UMBENENNEN = `## Umbenennungen

- entwurf.stueckliste → entwurf.materialliste
- termine.abgabe → termine.uebergabe`;

const IMPORT_BEISPIEL = `{
  "format": "ausbildungsportal-planvorlagen",
  "version": 1,
  "vorlagen": [
    {
      "titel": "Station IT-Support",
      "beruf": "Fachinformatiker/-in – Systemintegration",
      "eintraege": [
        {
          "art": "einsatz",
          "abWoche": 1,
          "wochen": 8,
          "titel": "IT-Support",
          "text": "Tickets annehmen und bearbeiten, Arbeitsplätze einrichten.",
          "unteraufgaben": []
        },
        {
          "art": "aufgabe",
          "abWoche": 2,
          "wochen": 1,
          "titel": "Drucker einrichten",
          "text": "",
          "unteraufgaben": ["Treiber installieren", "Testseite drucken"]
        },
        {
          "art": "notiz",
          "abWoche": 8,
          "wochen": 1,
          "titel": "Abschlussgespräch mit dem Teamleiter",
          "text": "",
          "unteraufgaben": []
        }
      ]
    }
  ]
}`;

function Begriff({ wort, children }: { wort: string; children: ReactNode }) {
  return (
    <>
      <dt>{wort}</dt>
      <dd>{children}</dd>
    </>
  );
}

const BEDIENUNG: Kapitel = {
  id: 'bedienung',
  titel: 'Bedienung auf PC, Tablet und Handy',
  gruppe: 'Erste Schritte',
  inhalt: (
    <>
      <p>
        Das Portal läuft im Browser – am PC, auf dem Tablet und auf dem Handy. Hier steht, was
        überall gleich funktioniert.
      </p>
      <h3>Gut zu wissen</h3>
      <ul className="punkte">
        <li>
          Am PC steht das Menü oben. Auf Tablet und Handy steht es unten; weitere Punkte findest du
          unter „Mehr“.
        </li>
        <li>
          Auf Seiten weiter innen steht über der Überschrift der Pfad, zum Beispiel „Lernen › Game
          Vault“. Tippe auf einen Teil, um dorthin zurückzugehen.
        </li>
        <li>
          Dieses Handbuch hat links ein Inhaltsverzeichnis mit Suchfeld (am Handy oben unter „Inhalt
          und Suche“ – die Zeile bleibt beim Rollen stehen). Jedes Kapitel ist gleich aufgebaut:
          erst wozu es da ist, dann „So geht's“, „Begriffe“ und „Gut zu wissen“.
        </li>
        <li className="nur-mit-glocke">
          Die Glocke oben rechts zeigt, was es Neues gibt. Mehr dazu im Kapitel „Die Glocke“.
        </li>
        <li>
          Etwas funktioniert nicht, oder dir fehlt etwas? Das Symbol mit den zwei Daumen oben in der
          Leiste öffnet „Rückmeldung geben“. Dort meldest du einen Fehler – wenn du magst, mit
          Bildschirmfoto – oder schickst eine Idee fürs Portal. Mehr dazu im Kapitel „Rückmeldung
          geben“.
        </li>
        <li>
          Wird das Portal aktualisiert, während du es offen hast, erscheint unten der Hinweis „Das
          Portal wurde aktualisiert“ – spätestens, sobald du in die App zurückkehrst. Speichere, was
          du gerade eingibst, und wähle „Seite neu laden“. Hat dein Gerät die neue Version schon von
          selbst geladen (am Handy häufig), steht einmal „Das Portal wurde auf Version …
          aktualisiert“ da; „Was ist neu?“ führt zu den Versionshinweisen. Abschalten kannst du
          beide Hinweise unter „Konto“ → „Darstellung“.
        </li>
        <li>
          Leicht blau getönte Kästen mit „Anzeigen“ rechts lassen sich aufklappen – dahinter steht
          mehr, zum Beispiel eine Anleitung. Mit „Einklappen“ schließt du sie wieder.
        </li>
        <li>
          <strong>Anmelden und abmelden:</strong> Du meldest dich mit deinem Microsoft-Firmenkonto
          an; das Portal sieht dein Passwort nie. Abmelden geht im Menü an deinem Namen bzw. unter
          „Mehr“. Danach steht auf der Anmeldeseite „Du bist abgemeldet“ – bei Microsoft bist du
          dann noch angemeldet, an einem gemeinsam genutzten Gerät meldest du dich dort auch ab. Ist
          deine Sitzung abgelaufen, während das Portal offen war, sagt es die Anmeldeseite dazu.
        </li>
        <li>
          <strong>Dateien hochladen:</strong> Wo das Portal eine Datei annimmt, steht ein Feld mit
          gestricheltem Rahmen. Am PC ziehst du die Datei hinein, sonst wählst du sie über den
          Knopf. Darunter steht, welche Dateien erlaubt sind und wie groß sie sein dürfen. Passt
          eine nicht, sagt das Feld sofort, warum. Ist es gesperrt, steht dort, was fehlt.
        </li>
        <li>
          Hell oder dunkel: im Menü an deinem Namen bzw. unter „Mehr“. „Automatisch“ stellst du
          unter „Konto“ ein.
        </li>
        <li>
          <strong>Volle Breite:</strong> Auf einem großen Bildschirm nutzt das Portal sonst nur die
          Mitte. Mit dem Knopf „Volle Breite“ oben in der Leiste (zwei Pfeile nach außen, neben
          „Rückmeldung geben“) geht jede Seite über das ganze Fenster; ein zweiter Klick schaltet
          zurück. Dasselbe findest du im Menü an deinem Namen. Dein Browser merkt sich die
          Einstellung. Bei kleinen Fenstern gibt es den Knopf nicht, da ist die Seite ohnehin voll.
        </li>
        <li>
          <strong>Navigation einklappen:</strong> Am PC steht im Lernmodul und hier im Handbuch
          links eine Navigation. Mit dem kleinen Knopf oben rechts neben „Inhalt“ klappst du sie zu
          einer schmalen Leiste ein, dann hat der Text mehr Platz. Im Lernmodul stehen in der Leiste
          die Themenfelder als Nummern (mit dem Punkt der Ampel); zeigst du mit der Maus darauf,
          erscheint der Name. Im Handbuch bringt dich die Lupe direkt zur Suche. Derselbe Knopf
          klappt die Navigation wieder aus; dein Browser merkt sich, wie du es eingestellt hast.
        </li>
        <li>
          <strong>Lesemodus:</strong> Auf Lernseiten, bei den Anleitungen und hier im Handbuch
          blendet „Lesemodus“ (oben neben der Überschrift) alles aus, was beim Lesen stört – Menü,
          Inhaltsverzeichnis, Fußzeile. Die Schrift wird etwas größer. Zurück geht es mit „Lesemodus
          beenden“ oben rechts oder mit Escape. Wechselst du auf eine andere Seite, endet er von
          selbst.
        </li>
        <li>
          Alles geht auch mit der Tastatur: Tab wechselt das Feld, Enter löst aus, Escape schließt
          Menüs und Fenster. Mehr im Kapitel „Barrierefreiheit“.
        </li>
        <li>
          <strong>Abmelden:</strong> Nach acht Stunden ohne Eingabe meldet dich das Portal aus
          Sicherheitsgründen ab, spätestens nach 24 Stunden. Fünf Minuten vorher erscheint ein
          Hinweis mit der verbleibenden Zeit; mit „Angemeldet bleiben“ geht es weiter (nach 24
          Stunden nicht – dann speichere und melde dich neu an). Wirst du abgemeldet, während du
          etwas eingibst, bleibt es auf der Seite stehen: Melde dich in einem neuen Tab an, komm
          zurück, wähle „Ich bin wieder angemeldet“ und speichere.
        </li>
      </ul>
    </>
  ),
};

const BARRIEREFREIHEIT: Kapitel = {
  id: 'barrierefreiheit',
  titel: 'Barrierefreiheit: Was das Portal kann und was noch fehlt',
  gruppe: 'Hilfe',
  inhalt: (
    <>
      <p>
        Jeder soll Bericht, Plan und Urlaub selbst erledigen können – auch ohne Maus, mit
        Vorleseprogramm oder stark vergrößerter Schrift. Das Portal richtet sich deshalb nach der
        WCAG 2.2, Stufe AA. Hier steht, was das heißt, was erfüllt ist und was noch nicht geprüft
        wurde.
      </p>
      <h3>So geht's</h3>
      <ol className="schritte">
        <li>
          Stößt du auf eine Hürde, öffne oben in der Leiste „Rückmeldung geben“ (die zwei Daumen).
        </li>
        <li>
          Wähle „Fehler melden“ und beschreibe, was nicht geht – zum Beispiel: „Mit der Tastatur
          komme ich im Urlaubsantrag nicht zum Knopf Absenden.“
        </li>
        <li>
          Schreib dazu, womit du arbeitest, wenn es eine Rolle spielt: Tastatur, Vorleseprogramm,
          Vergrößerung, Handy.
        </li>
        <li>„Rückmeldung senden“. Die Meldung geht an den Betreiber des Portals.</li>
      </ol>
      <h3>Begriffe</h3>
      <dl className="begriffe">
        <Begriff wort="WCAG 2.2 AA">
          Die „Web Content Accessibility Guidelines“ des W3C – weltweit die Regeln für barrierefreie
          Webseiten. Stufe AA ist das übliche Ziel, auch in der europäischen Norm EN 301 549.
        </Begriff>
        <Begriff wort="Vorleseprogramm">
          Liest vor, was auf dem Bildschirm steht, und sagt, welcher Knopf gerade gewählt ist – zum
          Beispiel NVDA oder JAWS am PC, VoiceOver am iPhone, TalkBack unter Android. Englisch:
          Screenreader.
        </Begriff>
      </dl>
      <h3>Gut zu wissen</h3>
      <ul className="punkte">
        <li>
          <strong>Alles geht mit der Tastatur:</strong> Tab wechselt, Enter löst aus, Escape
          schließt Fenster und Menüs. „Zum Inhalt springen“ ist das Erste, was Tab erreicht. Fenster
          halten den Fokus, und angeheftete Leisten verdecken das gewählte Feld nicht.
        </li>
        <li>
          <strong>Unterschrift ohne Zeichnen:</strong> Unter „Konto“ erzeugst du die Unterschrift
          mit „Unterschrift aus meinem Namen erzeugen“ – ganz ohne Maus, Finger oder Stift.
        </li>
        <li>
          <strong>Lesen und Vergrößern:</strong> Kontraste reichen hell und dunkel. Bis 400 %
          Vergrößerung (wie ein Handy mit 320 px Breite) läuft keine Seite aus dem Bild. Im
          Lernmodul und hier im Handbuch blendet der „Lesemodus“ alles Störende aus.
        </li>
        <li>
          <strong>Keine Hektik:</strong> Bevor dich das Portal nach langer Pause abmeldet, warnt es
          fünf Minuten vorher. Was du gerade eingibst, geht nicht verloren – mehr im Kapitel
          „Bedienung auf PC, Tablet und Handy“.
        </li>
        <li>
          <strong>Vorleseprogramme:</strong> Knöpfe, Felder und Symbole haben Namen, die mit dem
          sichtbaren Text beginnen – so findet auch die Sprachsteuerung sie. „Gespeichert“ und
          Fehler werden angesagt. Ein Prüfprogramm (axe-core) und eigene Tests prüfen das bei jeder
          Änderung. Mit einem echten Vorleseprogramm ist das Portal aber noch nicht getestet – deine
          Rückmeldung hilft hier besonders.
        </li>
        <li>
          <strong>Noch nicht geprüft:</strong> Safari und Firefox, echte Handys und Tablets, der
          Kontrastmodus von Windows; Karteikarten, Quiz, Planer, Begleiter und Jahreskalender im
          Einzelnen mit der Tastatur. Bilder und Tabellen in den Lerninhalten kommen aus den
          Lernmodulen und werden dort gepflegt.
        </li>
        <li>
          Die Anmeldung über Microsoft gehört nicht zum Portal; für ihre Barrierefreiheit ist
          Microsoft zuständig.
        </li>
      </ul>
    </>
  ),
};

const FEHLER = (rolle: Rolle): Kapitel => ({
  id: 'fehler',
  titel: 'Rückmeldung geben',
  gruppe: 'Hilfe',
  inhalt: (
    <>
      <p>
        Etwas funktioniert nicht, dir fehlt etwas
        {rolle === 'azubi' ? ', oder du möchtest etwas im Lernmodul besser erklärt haben' : ''}?
        Dafür gibt es „Rückmeldung geben“ – das Symbol mit den zwei Daumen oben in der Leiste
        {rolle === 'admin' ? '' : ', neben der Glocke'}.
      </p>
      <h3>So geht's</h3>
      <ol className="schritte">
        <li>Oben in der Leiste auf die zwei Daumen tippen. Das geht von jeder Seite aus.</li>
        <li>
          Wählen, worum es geht: „Fehler melden“
          {rolle === 'azubi'
            ? ', „Idee fürs Portal“ oder „Lerninhalt besser erklären“'
            : ' oder „Idee fürs Portal“'}
          .
        </li>
        <li>
          Kurz beschreiben. Bei einem Fehler: Was wolltest du tun? Was ist stattdessen passiert?
        </li>
        <li>
          Bei einem Fehler kannst du ein Bildschirmfoto anhängen: auswählen, einfügen (Strg + V)
          oder am PC direkt aufnehmen. Du siehst das Bild vor dem Senden und kannst es wieder
          entfernen.
        </li>
        <li>„Rückmeldung senden“.</li>
      </ol>
      <h3>Rückfragen beantworten</h3>
      <ol className="schritte">
        <li>
          Hat jemand eine Frage zu deinem Fehler oder deiner Idee,{' '}
          {rolle === 'admin'
            ? 'steht unter „Meine Meldungen“ eine Zahl'
            : 'zeigt es die Glocke: „Rückfrage zu deiner Rückmeldung“'}
          .
        </li>
        <li>
          <Link zu="/meine-meldungen">Meine Meldungen</Link> öffnen –{' '}
          {rolle === 'admin'
            ? 'im Menü mit deinem Namen'
            : 'über die Glocke oder im Menü mit deinem Namen (am Handy unter „Mehr“)'}
          . Der Punkt erscheint dort, sobald du etwas gemeldet hast.
        </li>
        <li>
          Unter der Meldung steht das Gespräch. Deine Antwort ins Feld schreiben und „Antwort
          senden“.
        </li>
      </ol>
      <h3>Begriffe</h3>
      <dl className="begriffe">
        <Begriff wort="Meine Meldungen">
          Deine Fehlermeldungen und Ideen mit dem Stand (offen oder erledigt) und dem Gespräch dazu.
          Nur du siehst diese Seite
          {rolle === 'azubi'
            ? '; Wünsche zu Lerninhalten stehen dort nicht, weil sie ohne Namen gespeichert sind'
            : ''}
          .
        </Begriff>
        <Begriff wort="Fehler melden">
          Etwas funktioniert nicht oder sieht falsch aus. Liest der Betreiber des Portals
          (Super-Admin).
        </Begriff>
        <Begriff wort="Idee fürs Portal">
          Dir fehlt etwas, oder etwas ginge einfacher. Lesen der Betreiber des Portals und die
          Ausbilder.
        </Begriff>
        {rolle !== 'admin' && (
          <Begriff wort="Lerninhalt besser erklären">
            {rolle === 'azubi'
              ? 'Etwas im Lernmodul ist unklar, zu knapp oder fehlt. Lesen nur die Ausbilder – ohne deinen Namen. Bist du gerade im Lernmodul, sind diese Art und das Thema schon ausgewählt; du kannst beides ändern.'
              : 'Das können nur Azubis wählen: Sie schreiben, was sie im Lernmodul besser erklärt haben möchten. Diese Wünsche gehen ohne Namen an die Ausbilder.'}
          </Begriff>
        )}
      </dl>
      <h3>Gut zu wissen</h3>
      <ul className="punkte">
        <li>
          <strong>Das wird bei einem Fehler mitgeschickt:</strong> dein Name und deine Rolle, die
          Seite, auf der du warst, die Version des Portals, dein Browser, die Größe des Fensters und
          die letzten Fehlermeldungen des Browsers. Im Fenster steht das unter „Das wird automatisch
          mitgeschickt“. Der Betreiber sieht auch alles, was auf einem Bildschirmfoto steht – zum
          Beispiel Texte aus einem Bericht. Entferne das Bild, wenn etwas darauf nicht für ihn
          gedacht ist.
        </li>
        <li>
          <strong>Bei einer Idee</strong> gehen nur dein Name, deine Rolle und die Seite mit – kein
          Bild, nichts Technisches.
        </li>
        {rolle === 'azubi' && (
          <li>
            <strong>Bei einem Wunsch zu den Lerninhalten</strong> wird dein Name nicht gespeichert –
            auch nicht für den Betreiber des Portals. Deshalb kann dazu auch niemand nachfragen. Die
            Ausbilder sehen deinen Text, das Thema und den Tag. Gibt es in deinem Beruf nur wenige
            Azubis, lässt sich trotzdem manchmal erraten, von wem ein Wunsch kommt. Schreib nichts
            hinein, woran man dich erkennt, wenn du das nicht möchtest.
          </li>
        )}
        <li>
          <strong>Rückfragen:</strong> Zu einem Fehler kann der Betreiber des Portals nachfragen, zu
          einer Idee auch die Ausbilder. Ist deine Meldung schon erledigt und du antwortest, ist sie
          wieder offen. Erledigte Meldungen werden 30 Tage danach gelöscht, samt Gespräch.
          {rolle !== 'admin'
            ? ' Per Teams oder E-Mail erfährst du davon, wenn du den Bereich „Rückmeldungen“ unter „Benachrichtigungen“ einschaltest.'
            : ''}
        </li>
        <li>
          Nicht jede Idee lässt sich umsetzen. Wenn es eilt, sprich zusätzlich deinen Ausbilder oder
          die IT an.
        </li>
        <li>
          Fragen zur Ausbildung oder zu einem Bericht gehören nicht hierher – die klärst du mit
          deinem Ausbilder.
        </li>
        <li>Am Tag gehen höchstens zehn Rückmeldungen je Art.</li>
      </ul>
    </>
  ),
});

const DRUCKEN = (rolle: Rolle): Kapitel => ({
  id: 'drucken',
  titel: 'Berichte und Berichtsheft: PDF herunterladen oder drucken',
  gruppe: 'Berichtsheft',
  inhalt: (
    <>
      <p>
        Berichte gibt es auf Papier oder als PDF – einzeln oder als ganzes Berichtsheft, zum
        Beispiel für die Anmeldung zur Prüfung.
      </p>
      <h3>Begriffe</h3>
      <dl className="begriffe">
        <Begriff wort="Ein einzelner Bericht">
          Den Bericht öffnen und „Als PDF herunterladen“ wählen. Das Portal erzeugt die Datei und
          der Browser speichert sie bei deinen Downloads. „Bericht drucken“ öffnet stattdessen das
          Druckfenster.
        </Begriff>
        <Begriff wort="Das ganze Berichtsheft">
          Im Berichtsheft „Berichtsheft drucken …“. Auf der Seite dahinter wählst du aus, was hinein
          soll, und druckst es oder lädst es als PDF herunter. Daraus wird ein Dokument: ein
          Deckblatt, dann jeder Bericht auf einer eigenen Seite.
        </Begriff>
        <Begriff wort="Abkürzung">
          Die kleinen Knöpfe mit dem Pfeil nach unten laden sofort ein PDF, ohne weitere Fragen:
          oben neben „Berichtsheft drucken …“ das Heft mit Deckblatt und allen abgezeichneten
          Berichten, in jeder Woche den Bericht dieser Woche.
        </Begriff>
      </dl>
      <h3>Das ganze Berichtsheft drucken oder als PDF herunterladen</h3>
      <ol className="schritte">
        <li>Im Berichtsheft „Berichtsheft drucken …“ wählen.</li>
        <li>
          Auswählen, was hinein soll. Vorgegeben ist „Nur abgezeichnete“ – das ist das Heft, das du
          aus der Hand gibst. Mit „Auch nicht abgezeichnete“ kommen die übrigen dazu, zum Beispiel
          zum Durchsehen. Außerdem: alle Ausbildungsjahre oder eines; mit oder ohne Deckblatt.
          Darunter steht, wie viele Berichte es sind und welcher Zeitraum.
        </li>
        <li>
          „Berichtsheft drucken“ öffnet das Druckfenster. Oder „PDF herunterladen“: Die Datei heißt
          „Berichtsheft“, dein Name und der Zeitraum – du findest sie bei den Downloads deines
          Browsers.
        </li>
      </ol>
      <ul className="punkte">
        <li>
          Auf dem Deckblatt stehen Name, Beruf, Betrieb, Ausbilder, Zeitraum und die Zahl der
          Berichte – und das Logo des Betriebs, wenn eines hinterlegt ist.
        </li>
        <li>
          Im PDF stehen Kopf, Tätigkeiten, Stunden und die Unterschriften. Ist ein Logo hinterlegt,
          steht es blass hinter den Unterschriften. Unten steht auf jeder Seite „Seite … von …“.
        </li>
        <li>Ein langer Bericht läuft auf der nächsten Seite weiter; dort steht „Fortsetzung“.</li>
        <li>
          Für die Kammer zählen nur abgezeichnete Berichte – deshalb ist das die Vorgabe. Das
          Deckblatt nennt, wie viele Berichte abgezeichnet sind und wie viele nicht.
        </li>
        <li>
          Nicht abgezeichnete Berichte sind unübersehbar gekennzeichnet: Quer über die Seite steht
          „Entwurf“ bzw. „Nicht abgezeichnet“ – am Bildschirm, im Ausdruck und im PDF.{' '}
          {rolle === 'azubi'
            ? 'Hast du gerade etwas geändert: erst speichern, dann herunterladen.'
            : 'Entwürfe der Azubis siehst du nicht und bekommst sie auch nicht ins PDF: Bis zum Einreichen steht die Woche bei dir als „fehlt“.'}
        </li>
        <li>
          Zeichen, die es in der Schrift des PDF nicht gibt (zum Beispiel Emojis), erscheinen als
          „?“.
        </li>
        <li>
          Lieber auf Papier? „Berichtsheft drucken“ bzw. „Bericht drucken“ öffnet das Druckfenster.
          Chrome und Edge lassen Datum, Titel und Adresse am Rand von selbst weg; in anderen
          Browsern schaltest du dort unter „Weitere Einstellungen“ die „Kopf- und Fußzeilen“ aus.
        </li>
        {rolle === 'ausbilder' && (
          <li>
            Bevor du das Konto eines Azubis löschst: das Berichtsheft als PDF herunterladen. Mit dem
            Konto werden die Berichte gelöscht.
          </li>
        )}
      </ul>
    </>
  ),
});

const KALENDER = (rolle: Rolle): Kapitel => ({
  id: 'kalender',
  titel: 'Kalender abonnieren (Kalender-Abo)',
  gruppe: 'Ausbildungsplan',
  inhalt: (
    <>
      <p>
        {rolle === 'azubi'
          ? 'Du kannst deinen Ausbildungsplan'
          : 'Du kannst die Pläne deiner Azubis'}{' '}
        in dein Kalenderprogramm holen – zum Beispiel auf dem Handy oder in Outlook. Das nennt man{' '}
        <strong>abonnieren</strong>: Der Kalender holt sich die Termine von selbst immer wieder neu.
      </p>
      <h3>So geht's</h3>
      <ol className="schritte">
        <li>
          Unter <Link zu="/konto">Konto</Link> bei „Kalender abonnieren“ auf „Kalender-Link
          erstellen“ gehen.
        </li>
        <li>
          Den Link kopieren und im Kalenderprogramm als Kalender-Abo eintragen – so geht es je
          Programm:
        </li>
      </ol>
      <h3>Begriffe</h3>
      <dl className="begriffe">
        <Begriff wort="iPhone, iPad, Mac">
          Im Portal „Im Kalenderprogramm öffnen“ antippen und „Abonnieren“ bestätigen. Oder:
          Einstellungen → Kalender → Accounts → Account hinzufügen → Andere → Kalenderabo
          hinzufügen, dort den Link einfügen.
        </Begriff>
        <Begriff wort="Outlook">
          Im Kalender „Kalender hinzufügen“ → „Aus dem Internet abonnieren“ wählen und den Link
          einfügen. Der Kalender erscheint danach auch in der Outlook-App auf dem Handy.
        </Begriff>
        <Begriff wort="Google Kalender (Android)">
          Am PC calendar.google.com öffnen: links bei „Weitere Kalender“ auf „+“ → „Per URL“, den
          Link einfügen. Danach erscheint der Kalender auch auf dem Handy.
        </Begriff>
      </dl>
      <h3>Gut zu wissen</h3>
      <ul className="punkte">
        <li>
          Im Kalender stehen Berufsschule, Einsätze, genehmigter Urlaub und Prüfungstermine als
          ganztägige Termine – auch die Termine aus dem Planer für die Prüfung.{' '}
          {rolle === 'azubi'
            ? 'Dazu kommen deine eigenen Termine, mit Uhrzeit, wenn du eine angegeben hast. '
            : 'Private Termine der Azubis stehen nicht in deinem Kalender. '}
          Aufgaben, Notizen, Firmentermine und Berichte stehen dort nicht.
        </li>
        {rolle !== 'azubi' && (
          <li>
            Vor jedem Termin steht der Name des Azubis. Du kannst den Link auch auf einen einzelnen
            Azubi beschränken. Du siehst nur Azubis, die du auch im Portal siehst.
          </li>
        )}
        <li>
          Änderungen kommen mit Verzögerung an – je nach Programm nach einigen Stunden oder am
          nächsten Tag. Verbindlich ist der Plan im Portal.
        </li>
        <li>
          Der Kalender ist nur zum Lesen. Termine änderst du im Portal, nicht im Kalenderprogramm.
          Wochen gehen im Kalender von Montag bis Sonntag.
        </li>
        <li>
          <strong>Der Link ist wie ein Passwort:</strong> Wer ihn kennt, kann die Termine lesen. Gib
          ihn nicht weiter. Mit „Link erneuern“ wird der alte ungültig, mit „Abo beenden“ schaltest
          du es ganz ab.
        </li>
      </ul>
    </>
  ),
});

const BENACHRICHTIGUNGEN = (rolle: Rolle): Kapitel => ({
  id: 'benachrichtigungen',
  titel: 'Benachrichtigungen per Teams und E-Mail',
  gruppe: 'Konto und Nachrichten',
  inhalt: (
    <>
      <p>
        Die Glocke zeigt dir immer, was es Neues gibt. Zusätzlich kann dir das Portal eine Nachricht
        schicken – per Teams, per E-Mail oder beides. Das ist freiwillig und am Anfang
        ausgeschaltet. Du stellst es unter <Link zu="/konto">Konto</Link> bei „Benachrichtigungen“
        ein.
      </p>
      <h3>Begriffe</h3>
      <dl className="begriffe">
        <Begriff wort="Berichtsheft">
          {rolle === 'azubi'
            ? 'Dein Bericht wurde abgezeichnet, zurückgegeben oder wieder geöffnet.'
            : 'Ein Azubi hat einen Bericht eingereicht – oder an einem Bericht hat sich etwas getan.'}
        </Begriff>
        <Begriff wort="Urlaub">
          {rolle === 'azubi'
            ? 'Dein Urlaubsantrag wurde bestätigt, genehmigt, abgelehnt oder storniert.'
            : 'Ein Azubi hat Urlaub beantragt – oder an einem Antrag hat sich etwas getan.'}
        </Begriff>
        <Begriff wort="Ausbildungsplan">
          {rolle === 'azubi'
            ? 'In deinem Plan gibt es neue Einträge – oder für dich wurde der Planer für deine Prüfung freigeschaltet.'
            : 'Im Plan eines deiner Azubis gibt es neue Einträge von jemand anderem – oder ein Azubi hat Termine für seine Prüfung eingetragen oder geändert.'}
        </Begriff>
        <Begriff wort="Rückmeldungen">
          Zu einem Fehler oder einer Idee, die du geschickt hast, gibt es eine Rückfrage – oder sie
          wurde als erledigt markiert.
        </Begriff>
      </dl>
      <h3>Gut zu wissen</h3>
      <ul className="punkte">
        <li>
          Für jeden der vier Bereiche wählst du getrennt: per Teams, per E-Mail, beides oder gar
          nicht. Ein Haken wird sofort gespeichert.
        </li>
        <li>
          Du bekommst nur Nachrichten zu dem, was du auch in der Glocke siehst. Was du selbst
          gemacht hast, wird dir nicht gemeldet.
        </li>
        <li>
          <strong>In der Nachricht stehen keine anderen Namen und keine Inhalte.</strong> Sie sagt
          nur, was passiert ist – zum Beispiel „Ein Bericht für KW 46 wurde eingereicht“. Eine
          E-Mail spricht dich mit deinem Vornamen an. Alles Weitere siehst du im Portal.
        </li>
        <li>
          Passiert mehreres kurz nacheinander, kommt es nach wenigen Minuten als eine Nachricht. Es
          dauert also etwas, bis sie da ist.
        </li>
        <li>
          <strong>In Teams</strong> kommt die Nachricht von der App „Ausbildungsportal“ und steht
          unter „Aktivität“ (die Glocke in Teams). Ein Klick darauf zeigt „In der App öffnen“: Dann
          läuft das Portal direkt in Teams, du bist mit deinem Microsoft-Konto schon angemeldet.
          Oder du wählst „Im Browser öffnen“. Die App richtet eure IT ein – fehlt sie bei dir, kommt
          in Teams nichts an.
        </li>
        <li>
          <strong>Die E-Mail</strong> trägt oben „Ausbildungsportal“, den Namen und das Logo eures
          Betriebs. Ein farbiger Punkt vor jeder Zeile hilft beim Überfliegen: grün für erledigt,
          gelb für „wartet auf dich“, rot für „bitte ansehen“. Der Knopf „Im Portal öffnen“ führt
          zur passenden Seite. E-Mails gehen an die Adresse, mit der du dich anmeldest.
        </li>
        <li>
          Mit „Testnachricht senden“ probierst du aus, ob und wie die Nachricht bei dir ankommt.
        </li>
        <li>
          Ist ein Haken grau, ist dieser Weg in eurem Portal nicht eingerichtet. Darunter steht der
          Grund. Einrichten kann das nur, wer das Portal betreibt.
        </li>
        <li>
          Verlass dich nicht allein darauf: Kommt eine Nachricht einmal nicht an, steht es trotzdem
          in der Glocke.
        </li>
        <li>
          Gespeichert wird nur deine Auswahl. Welche Nachrichten du bekommen hast, merkt sich das
          Portal nicht.
        </li>
      </ul>
    </>
  ),
});

const GLOCKE = (rolle: Rolle): Kapitel => ({
  id: 'glocke',
  titel: 'Die Glocke: Was gibt es Neues?',
  gruppe: 'Konto und Nachrichten',
  inhalt: (
    <>
      <p>
        Oben rechts steht eine Glocke. Eine rote Zahl daran sagt dir, wie viel seit deinem letzten
        Blick neu ist.
      </p>
      <h3>Begriffe</h3>
      <dl className="begriffe">
        {rolle === 'azubi' ? (
          <>
            <Begriff wort="Neuer Eintrag im Ausbildungsplan">
              Dein Ausbilder oder ein Ausbildungsbeauftragter hat etwas in deinen Plan eingetragen.
            </Begriff>
            <Begriff wort="Bericht abgezeichnet">
              Der Bericht ist unterschrieben und damit fertig.
            </Begriff>
            <Begriff wort="Bericht zurückgegeben">
              Du sollst etwas ändern. Ein Tipp auf die Zeile öffnet den Bericht, dort steht der
              Grund.
            </Begriff>
            <Begriff wort="Abzeichnung aufgehoben">
              Ein schon abgezeichneter Bericht wurde wieder geöffnet, weil noch etwas zu ändern ist.
              Der Grund steht am Bericht. Danach reichst du ihn neu ein.
            </Begriff>
            <Begriff wort="Lerninhalte aktualisiert">
              In deinen Lerninhalten (oder in den Anleitungen für alle Berufe) wurden Abschnitte
              geändert oder ergänzt. Ein Tipp führt zu „Lernen“; dort steht am Themenfeld „Inhalt
              aktualisiert“. Diese Zeile gibt es nur in der Glocke, nicht per Teams oder E-Mail.
            </Begriff>
            <Begriff wort="Urlaub bestätigt, genehmigt, abgelehnt, storniert">
              Es hat sich etwas an deinem Urlaubsantrag getan. Die Zeile führt zu „Urlaub“.
            </Begriff>
            <Begriff wort="Neu für dich: Planer für deine Prüfung">
              Dein Ausbilder hat für dich den Planer freigeschaltet, zum Beispiel für dein
              Abschlussprojekt. Die Zeile führt dorthin. Mehr im Kapitel „Planer für deine Prüfung“.
            </Begriff>
            <Begriff wort="Rückfrage zu deiner Rückmeldung, Rückmeldung erledigt">
              Zu einem Fehler oder einer Idee, die du geschickt hast, gibt es eine Frage – oder sie
              ist erledigt. Die Zeile führt zu „Meine Meldungen“; dort steht das Gespräch.
            </Begriff>
          </>
        ) : (
          <>
            <Begriff wort="Bericht wartet auf Abzeichnung">
              Ein Azubi hat einen Bericht eingereicht. Die Zeile führt zu „Abzeichnen“.
            </Begriff>
            <Begriff wort="Neuer Eintrag im Ausbildungsplan">
              Ein Azubi hat eine eigene Aufgabe oder Notiz eingetragen – oder eine andere betreuende
              Person hat etwas geplant.
            </Begriff>
            <Begriff wort="Urlaub beantragt, bestätigt, zurückgezogen">
              Ein Azubi hat Urlaub beantragt oder an einem Antrag hat sich etwas getan. Die Zeile
              führt zu „Urlaub“.
            </Begriff>
            <Begriff wort="Termine für die Prüfung eingetragen oder geändert">
              Ein Azubi hat in seinem Planer (zum Beispiel für das Abschlussprojekt) Termine
              eingetragen oder geändert. Die Zeile führt zu seinem Ausbildungsplan – dort stehen die
              Termine. Was er sonst im Planer einträgt, siehst du nicht.
            </Begriff>
            <Begriff wort="Rückfrage zu deiner Rückmeldung, Rückmeldung erledigt">
              Zu einem Fehler oder einer Idee, die du selbst geschickt hast, gibt es eine Frage –
              oder sie ist erledigt. Die Zeile führt zu „Meine Meldungen“.
            </Begriff>
          </>
        )}
      </dl>
      <h3>Gut zu wissen</h3>
      <ul className="punkte">
        <li>Ein Tipp auf eine Zeile führt direkt zum Plan oder zum Bericht.</li>
        <li>
          Sobald du die Glocke öffnest, verschwindet die Zahl. Die Zeilen bleiben stehen, damit du
          später noch einmal nachsehen kannst.
        </li>
        <li>
          Mehrere gleiche Dinge an einem Tag stehen in einer Zeile, zum Beispiel „3 Berichte
          abgezeichnet“.
        </li>
        <li>
          Was du selbst gemacht hast, steht nicht in der Glocke. Nach 60 Tagen werden die Zeilen
          gelöscht.
        </li>
        <li>
          Wer mag, bekommt zusätzlich eine Nachricht per Teams oder E-Mail. Das stellst du selbst
          ein – siehe Kapitel „Benachrichtigungen per Teams und E-Mail“. Ohne das schickt das Portal
          nichts; sieh dann regelmäßig hinein.
        </li>
      </ul>
    </>
  ),
});

const MEHRERE_KONTEN = (rolle: Rolle): Kapitel => ({
  id: 'mehrere-konten',
  titel: 'Mehrere Konten auf einmal anlegen',
  gruppe: 'Verwaltung',
  inhalt: (
    <>
      <p>
        Kommen mehrere neue Azubis oder Ausbildungsbeauftragte auf einmal, legst du ihre Konten in
        einem Rutsch an – statt jede Person einzeln. Das geht unter{' '}
        <Link zu="/verwaltung/konten">Konten</Link> mit „Mehrere Personen“.
      </p>
      <h3>So geht's</h3>
      <ol className="schritte">
        <li>Unter „Neues Konto“ auf „Mehrere Personen“ umschalten.</li>
        <li>
          Oben die Vorgabe für alle wählen: die Rolle
          {rolle === 'ausbilder'
            ? ' und bei Ausbildungsbeauftragten auf Wunsch eine Abteilung – als Beauftragte oder als Stellvertretung'
            : ''}
          .
        </li>
        <li>
          Die Personen einfügen, eine je Zeile: Name und Microsoft-Anmeldename, getrennt mit
          Semikolon, Komma oder Tabulator. Zwei oder drei Spalten aus Excel (Vorname, Nachname,
          Adresse) lassen sich direkt hineinkopieren. Ist die Suche in Microsoft eingerichtet,
          genügt der Name.
        </li>
        <li>
          In der Vorschau jede Zeile ansehen. Rolle{rolle === 'ausbilder' ? ' und Abteilung' : ''}{' '}
          lassen sich dort je Person ändern. Gelb hinterlegte Zeilen brauchen dich: ein Konto
          auswählen oder die Adresse eintragen.
        </li>
        <li>
          „… Konten anlegen“ drücken. Danach steht da, wer angelegt wurde und was übersprungen
          wurde.
        </li>
      </ol>
      <h3>Begriffe</h3>
      <dl className="begriffe">
        <dt>gibt es schon</dt>
        <dd>Für diesen Anmeldenamen gibt es schon ein Konto. Die Zeile wird übersprungen.</dd>
        <dt>doppelt</dt>
        <dd>Dieselbe Person steht zweimal in der Liste. Angelegt wird sie nur einmal.</dd>
        <dt>nicht möglich</dt>
        <dd>
          In der Zeile stimmt etwas nicht, zum Beispiel ein unvollständiger Anmeldename. Daneben
          steht, was.
        </dd>
        <dt>Suche in Microsoft</dt>
        <dd>
          Das Portal sucht den Namen im Verzeichnis von Microsoft (Entra) und trägt den Anmeldenamen
          ein. Gibt es den Namen mehrmals, wählst du das richtige Konto aus – nie das Portal. Der
          Name des Kontos kommt dann aus Microsoft, nicht aus deiner Eingabe. Gastkonten erscheinen
          nicht. Einschalten kann die Suche nur der Betreiber des Portals; bis dahin steht ein
          Hinweis über dem Eingabefeld.
        </dd>
      </dl>
      <h3>Gut zu wissen</h3>
      <ul className="punkte">
        <li>
          Höchstens 50 Personen auf einmal. Es wird keine E-Mail verschickt – gib den Personen
          selbst Bescheid.
        </li>
        <li>
          Fehlerhafte, doppelte und schon vorhandene Zeilen werden übersprungen, die übrigen
          trotzdem angelegt. Die übersprungenen bleiben im Eingabefeld stehen, damit du sie
          korrigieren kannst.
        </li>
        {rolle === 'ausbilder' && (
          <>
            <li>
              Für Azubis, die du anlegst, bist du gleich als Ausbilder zuständig – wie beim
              einzelnen Anlegen.
            </li>
            <li>
              Konto und Abteilung werden zusammen gespeichert: entweder beides oder nichts. Eine
              Abteilung ist <strong>gesperrt</strong>, wenn dort Azubis Einsätze haben, für die du
              nicht zuständig bist. Wer in einer Abteilung steht, bekommt Zugriff auf diese Azubis –
              deshalb ändert die Personen dort nur, wer alle diese Azubis verwaltet.
            </li>
          </>
        )}
        {rolle === 'admin' && (
          <li>
            Super-Admins legst du weiter einzeln an (wegen des Startpassworts). Abteilungen pflegen
            die Ausbilder in den Stammdaten – du trägst hier keine ein.
          </li>
        )}
        <li>Jedes angelegte Konto steht wie gewohnt im Protokoll.</li>
      </ul>
    </>
  ),
});

const PROFILBILD = (rolle: Rolle): Kapitel => ({
  id: 'profilbild',
  titel: 'Dein Profilbild',
  gruppe: 'Konto und Nachrichten',
  inhalt: (
    <>
      <p>
        Hat der Betreiber des Portals es eingeschaltet, zeigt das Portal dein Profilbild aus
        Microsoft 365 – dort, wo sonst deine Anfangsbuchstaben stehen. Unter{' '}
        <Link zu="/konto">Konto</Link> steht der Abschnitt „Profilbild“. Ist der Haken dort
        gesperrt, ist die Funktion nicht eingeschaltet – dann gibt es im Portal kein Bild von dir.
      </p>
      <h3>Gut zu wissen</h3>
      <ul className="punkte">
        <li>
          Das Portal holt das Bild bei jeder Anmeldung. Ein neues Bild in Microsoft 365 erscheint
          also nach deiner nächsten Anmeldung.
        </li>
        <li>Ändern kannst du das Bild nur in Microsoft 365, nicht im Portal.</li>
        <li>
          {rolle === 'azubi'
            ? 'Dein Bild sehen du selbst, dein Ausbilder und deine Ausbildungsbeauftragten. Andere Azubis sehen es nicht.'
            : 'Dein eigenes Bild siehst nur du. Die Bilder der Azubis siehst du bei den Azubis, die du auch sonst siehst – auf den Karten und beim Abzeichnen.'}
        </li>
        <li>
          <strong>Du willst kein Bild?</strong> Nimm unter „Konto“ den Haken bei „Mein Profilbild
          aus Microsoft 365 anzeigen“ heraus. Das Portal löscht dein Bild dann sofort und holt es
          nicht wieder.
        </li>
      </ul>
    </>
  ),
});

const GERAETE = (rolle: Rolle): Kapitel => ({
  id: 'geraete',
  titel: 'Angemeldete Geräte',
  gruppe: 'Konto und Nachrichten',
  inhalt: (
    <>
      <p>
        Unter <Link zu="/konto">Konto</Link> steht im Abschnitt „Angemeldete Geräte“, wo du gerade
        im Portal angemeldet bist. Kennst du ein Gerät nicht, oder hast du dich an einem fremden
        Rechner nicht abgemeldet, meldest du es hier ab.
      </p>
      <h3>So geht's</h3>
      <ol className="schritte">
        <li>Öffne „Konto“ und rolle zu „Angemeldete Geräte“.</li>
        <li>Wähle beim Gerät „Abmelden“ – oder „Überall sonst abmelden“, wenn es mehrere sind.</li>
        <li>
          Auf dem abgemeldeten Gerät muss man sich danach neu anmelden. Auf dem Gerät, an dem du
          gerade bist, bleibst du angemeldet.
        </li>
      </ol>
      <h3>Begriffe</h3>
      <dl className="begriffe">
        <Begriff wort="dieses Gerät">
          Das Gerät, an dem du gerade bist. Hier meldest du dich wie gewohnt über „Abmelden“ im Menü
          ab.
        </Begriff>
        <Begriff wort="Browser und System">
          Zum Gerät steht nur, mit welchem Browser und welchem System du angemeldet bist, zum
          Beispiel „Safari · iPhone“. Steht dort „Unbekanntes Gerät“, hat der Browser das nicht
          verraten.
        </Begriff>
      </dl>
      <h3>Gut zu wissen</h3>
      <ul className="punkte">
        <li>
          Jede Anmeldung endet von selbst: nach 8 Stunden ohne Nutzung, spätestens nach 24 Stunden.
          Danach steht das Gerät nicht mehr in der Liste.
        </li>
        <li>
          {rolle === 'admin'
            ? 'Deine Geräte siehst nur du.'
            : 'Deine Geräte siehst nur du – auch der Super-Admin sieht sie nicht.'}{' '}
          Gespeichert werden keine IP-Adresse und keine Gerätenummer.
        </li>
        <li>
          Fremdes Gerät in der Liste, das du nicht kennst? Melde es ab und{' '}
          {rolle === 'admin'
            ? 'ändere dein Passwort.'
            : 'sag der IT Bescheid – dein Microsoft-Konto könnte betroffen sein.'}
        </li>
      </ul>
    </>
  ),
});

const APP: Kapitel = {
  id: 'app',
  titel: 'Als App auf Handy oder Tablet einrichten',
  gruppe: 'Erste Schritte',
  inhalt: (
    <>
      <p>
        Du kannst das Portal wie eine App auf den Startbildschirm legen. Dann öffnest du es mit
        einem Tipp, ohne die Adresse einzugeben. Es wird nichts aus einem App-Store geladen.
      </p>
      <h3>Android (Chrome)</h3>
      <ol className="schritte">
        <li>Öffne das Portal in Chrome und melde dich an.</li>
        <li>Tippe oben rechts auf die drei Punkte.</li>
        <li>Wähle „App installieren“ oder „Zum Startbildschirm hinzufügen“ und bestätige.</li>
      </ol>
      <p className="leise klein">
        Oft geht es noch schneller: Im Portal unter „Mehr“ steht dann der Punkt „Als App
        installieren“.
      </p>
      <h3>iPhone und iPad (Safari)</h3>
      <ol className="schritte">
        <li>Öffne das Portal in Safari und melde dich an.</li>
        <li>Tippe auf das Teilen-Symbol (Viereck mit Pfeil nach oben).</li>
        <li>Wähle „Zum Home-Bildschirm“ und dann „Hinzufügen“.</li>
      </ol>
      <h3>Gut zu wissen</h3>
      <ul className="punkte">
        <li>Beim ersten Öffnen der App meldest du dich einmal neu an.</li>
        <li>
          Die App braucht eine Verbindung zum Portal. Ohne Verbindung erscheint ein Hinweis;
          schreiben kannst du dann nicht.
        </li>
        <li>
          Fehlt der Menüpunkt zum Installieren, ist das Portal bei euch nicht über eine sichere
          Adresse (https) erreichbar. Sag deinem Ausbilder Bescheid.
        </li>
        <li>
          Entfernen geht wie bei jeder App: Symbol gedrückt halten und löschen. Deine Berichte
          bleiben im Portal erhalten.
        </li>
      </ul>
    </>
  ),
};

const AZUBI: Kapitel[] = [
  {
    id: 'ueberblick',
    titel: 'Worum geht es?',
    gruppe: 'Erste Schritte',
    inhalt: (
      <>
        <p>Im Portal steht alles zu deiner Ausbildung an einem Ort. Die zwei wichtigsten Teile:</p>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>
            <strong>Ausbildungsplan</strong> – hier siehst du, was in welcher Woche ansteht:
            Berufsschule, Abteilung, Aufgaben, Prüfungen. Das ist deine Startseite.
          </li>
          <li>
            <strong>Berichtsheft</strong> – hier schreibst du jede Woche auf, was du gemacht hast.
            Dein Ausbilder liest es und bestätigt es.
          </li>
          <li>
            Dazu kommen <strong>Urlaub</strong> (beantragen und den Stand sehen) und der{' '}
            <strong>Jahreskalender</strong>. Je nachdem, was dein Betrieb eingerichtet hat, gibt es
            außerdem <strong>Lernen</strong>, einen <strong>Planer für deine Prüfung</strong> und
            einen <strong>Begleiter</strong>. Zu jedem steht hier ein eigenes Kapitel.
          </li>
        </ul>
        <p>
          Das Berichtsheft ist Pflicht. Ohne vollständige Berichte wirst du nicht zur
          Abschlussprüfung zugelassen. Es lohnt sich also, jede Woche dranzubleiben.
        </p>
      </>
    ),
  },
  {
    id: 'plan',
    titel: 'Den Ausbildungsplan lesen',
    gruppe: 'Ausbildungsplan',
    inhalt: (
      <>
        <p>
          Jede Zeile ist eine Kalenderwoche (KW). Die laufende Woche ist blau hinterlegt. In einer
          Woche können stehen:
        </p>
        <h3>Begriffe</h3>
        <dl className="begriffe">
          <Begriff wort="Berufsschule">
            Du bist in der Schule. Die Woche hat links einen violetten Streifen. Beginnt oder endet
            die Schule mitten in der Woche, steht dabei, ab oder bis zu welchem Tag – an den übrigen
            Tagen bist du im Betrieb.
          </Begriff>
          <Begriff wort="Einsatz">
            In dieser Abteilung oder an diesem Ort arbeitest du. Dabei steht oft, wer für dich
            zuständig ist.
          </Begriff>
          <Begriff wort="Neue Abteilung">
            Beginnt ein Einsatz in einer Abteilung, steht darüber ein gelber Streifen. Die Karte
            zeigt deine Ansprechpersonen dort – die Stellvertretung hat einen hellen Kreis – und in
            welcher Woche des Einsatzes du bist. Unter „Inhalt“ (am PC links, am Handy in der Zeile
            oben) siehst du alle Abteilungen der Reihe nach.
          </Begriff>
          <Begriff wort="Aufgabe">
            Etwas, das du erledigen sollst. Wenn du fertig bist, setzt du den Haken.
          </Begriff>
          <Begriff wort="Notiz">Ein Hinweis ohne Haken.</Begriff>
          <Begriff wort="Termin">
            Ein einzelner Tag, den du selbst eingetragen hast – mit Datum und, wenn du willst,
            Uhrzeit.
          </Begriff>
          <Begriff wort="Prüfung">
            Ein Prüfungstermin. Oben auf der Seite siehst du, wie viele Wochen es noch sind.
          </Begriff>
          <Begriff wort="Schulferien, Feiertag">
            Zur Info. In den Schulferien ist keine Berufsschule – im Betrieb arbeitest du normal
            weiter, außer du hast Urlaub.
          </Begriff>
          <Begriff wort="Firmentermin">
            Ein Termin deines Betriebs, der für alle gilt – zum Beispiel „Betrieb geschlossen“ oder
            eine Betriebsversammlung. Er steht als gelbe Zeile in der Woche. Das ist nur eine Info:
            In deinem Bericht steht er nicht von selbst, und Urlaub musst du trotzdem beantragen,
            wenn dein Betrieb das so regelt. Frag im Zweifel deinen Ausbilder.
          </Begriff>
        </dl>
        <p>
          <strong>Selbst etwas eintragen:</strong> Mit dem „+“ an einer Woche legst du eigene
          Aufgaben und Notizen an, zum Beispiel „Für die Klassenarbeit lernen“. Diese kannst du auch
          wieder ändern oder löschen.
        </p>
        <p>
          <strong>Termine:</strong> Einzelne Tage wie eine JAV-Sitzung trägst du als Termin ein.
          Mehr dazu im Kapitel „Eigene Termine eintragen“.
        </p>
        <p>
          Was dein Ausbilder oder deine Ausbildungsbeauftragten eingetragen haben, kannst du nicht
          ändern – nur abhaken.
        </p>
        <p>
          <strong>Inhalt:</strong> Am PC steht links, wo du gerade liest, wie weit deine Ausbildung
          ist und je Ausbildungsjahr ein Band aller Wochen – ein Klick springt hin. Mit dem kleinen
          Knopf neben „Inhalt“ klappst du die Leiste ein; dann bleiben nur die Jahre als Nummern. Am
          Handy steht oben die Zeile „Inhalt“: Sie bleibt beim Rollen stehen und zeigt Jahr und KW.
          Aufgeklappt springst du zu einem Jahr oder zu „Diese Woche“, siehst die Abteilungen und
          unter „Farben“, was die Farben bedeuten.
        </p>
      </>
    ),
  },
  {
    id: 'termine',
    titel: 'Eigene Termine eintragen',
    gruppe: 'Ausbildungsplan',
    inhalt: (
      <>
        <p>
          Mit „+ Termin“ bei „Diese Woche“ oder „Nächste Woche“ – oder über „+“ an einer Woche und
          die Art „Termin“ – trägst du einzelne Tage ein, die du dir merken willst. Zum Beispiel
          eine Sitzung der JAV (Jugend- und Auszubildendenvertretung), ein Gespräch mit der
          Personalabteilung oder eine Betriebsversammlung. Du gibst den Tag an und, wenn du willst,
          Beginn und Ende.
        </p>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>
            Du siehst zuerst das laufende Ausbildungsjahr ab dieser Woche. Andere Jahre klappst du
            mit „Anzeigen“ auf, vergangene Wochen über „… vergangene Wochen anzeigen“. Fehlt ein
            Bericht oder kam einer zurück, steht das ganz oben – ein Klick führt in genau diesen
            Bericht.
          </li>
          <li>
            <strong>Termine siehst nur du.</strong> Dein Ausbilder und deine Ausbildungsbeauftragten
            sehen sie nicht – nicht in deinem Plan, nicht in ihrem Jahreskalender, nicht in der
            Glocke und nicht in ihrem Kalender. Wenn sie von einem Termin wissen sollen, sag es
            ihnen selbst.
          </li>
          <li>
            Termine stehen oben bei „Diese Woche“ und „Nächste Woche“ und, wenn du deinen Kalender
            abonniert hast, auch dort.
          </li>
          <li>Du kannst jeden Termin ändern oder löschen.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'bericht',
    titel: 'Einen Bericht schreiben – Schritt für Schritt',
    gruppe: 'Berichtsheft',
    inhalt: (
      <>
        <p>
          <strong>Einmal vorab:</strong> Unterschreibe unter <Link zu="/konto">Konto</Link> im Feld
          „Unterschrift“ – mit dem Finger, einem Stift oder der Maus. Diese Unterschrift kommt unter
          jeden Bericht, den du einreichst. Ohne sie kannst du nicht einreichen.
        </p>
        <h3>So geht's</h3>
        <ol className="schritte">
          <li>
            Öffne das <Link zu="/berichtsheft">Berichtsheft</Link> und wähle bei der Woche
            „Schreiben“.
          </li>
          <li>
            Trag ein, was du gemacht hast, und wie viele Stunden es waren. Die Seite hat vier Teile.
            „Betriebliche Tätigkeiten“ ist offen; die anderen öffnest du mit „Eintragen“, wenn du
            sie brauchst:
            <ul className="punkte">
              <li>
                <strong>Betriebliche Tätigkeiten</strong> – deine Arbeit im Betrieb.
              </li>
              <li>
                <strong>Unterweisungen und Schulungen</strong> – wenn dir etwas erklärt wurde, zum
                Beispiel Arbeitssicherheit oder ein Lehrgang.
              </li>
              <li>
                <strong>Berufsschule</strong> – die Themen aus dem Unterricht.
              </li>
              <li>
                <strong>Abwesenheit</strong> – Urlaub, Feiertag oder einfach „Abwesend“, zum
                Beispiel wenn du krank warst.
              </li>
            </ul>
          </li>
          <li>
            Unter „Deine Woche“ (am Handy in der Leiste unten) siehst du beim Schreiben, wie viele
            Stunden schon drinstehen und wie viele noch fehlen. Die Summe sollte ungefähr zu deinen
            Wochenstunden passen.
          </li>
          <li>
            Noch nicht fertig? Kein Problem: <strong>Das Portal speichert von selbst</strong>, kurz
            nachdem du aufhörst zu tippen, und bevor du in eine andere Woche wechselst. Unter „Deine
            Woche“ steht „Alles gespeichert“ mit der Uhrzeit. Du schreibst später weiter; den
            Entwurf siehst nur du.
          </li>
          <li>
            Fertig? <strong>„Einreichen“</strong>. Damit unterschreibst du den Bericht und gibst ihn
            an deinen Ausbilder. Bis er unterschrieben hat, kannst du den Bericht noch zurückholen.
          </li>
        </ol>
        <p>
          <strong>Drucken:</strong> Mehr dazu im Kapitel „Berichte und Berichtsheft: PDF
          herunterladen oder drucken“.
        </p>
        <h3>Fotos und Dateien anhängen</h3>
        <p>
          Manchmal sagt ein Foto mehr als ein Satz: der fertig verkabelte Schrank, das Werkstück,
          die Skizze. Solche Dinge kannst du an den Bericht hängen.
        </p>
        <ul className="punkte">
          <li>
            Am PC ziehst du Fotos und Dateien einfach auf den Bereich mit den Anhängen – auch
            mehrere auf einmal. Oder du wählst <strong>„Foto oder Datei auswählen“</strong>. Am
            Handy und Tablet gibt es zusätzlich <strong>„Foto aufnehmen“</strong> – das öffnet die
            Kamera.
          </li>
          <li>
            Jede Datei bekommt eine eigene Zeile: Sie wartet, wird verkleinert oder hochgeladen (mit
            Prozent) – oder sagt, warum sie nicht angehängt wurde. Eine Datei mit Fehler hält die
            anderen nicht auf. Mit dem Kreuz brichst du das Hochladen ab.
          </li>
          <li>
            Schreibst du Tag für Tag, hängt der Anhang am jeweiligen Tag. Sonst gehört er zum ganzen
            Bericht (Teil „Fotos und Dateien“).
          </li>
          <li>
            Erlaubt sind Bilder (JPG, PNG, GIF, WebP, HEIC), PDF und Office-Dateien (DOCX, XLSX,
            PPTX, ODT, ODS, ODP). Je Datei höchstens 5 MB, je Bericht höchstens 12 Anhänge. Große
            Fotos macht das Portal vor dem Hochladen kleiner.
          </li>
          <li>
            Alte Office-Formate (DOC, XLS, PPT) und Dateien mit Makros nimmt das Portal nicht an.
            Speichere sie als DOCX, XLSX, PPTX oder PDF.
          </li>
          <li>
            <strong>Ein Anhang wird sofort gespeichert</strong> – du musst nicht extra speichern.
            Ist der Bericht noch nicht gespeichert, legt das Portal dabei einen Entwurf an. Auch
            „Löschen“ wirkt sofort.
          </li>
          <li>
            <strong>Achte darauf, was zu sehen ist:</strong> keine anderen Personen – auch nicht,
            wenn sie einverstanden sind –, keine Bildschirme oder Unterlagen mit Namen, Passwörtern
            oder Kundendaten. Im Zweifel frag deinen Ausbilder.
          </li>
          <li>
            Anhänge sehen dieselben Personen wie den Bericht – bei einem Entwurf also nur du. Nach
            dem Einreichen kannst du sie nicht mehr ändern, außer du ziehst den Bericht zurück.
          </li>
          <li>Im Ausdruck und im PDF des Berichtshefts stehen Anhänge nicht.</li>
        </ul>
        <h3>Speichern und andere Wochen</h3>
        <ul className="punkte">
          <li>
            <strong>Du musst nicht speichern.</strong> Das Portal speichert zwei Sekunden, nachdem
            du aufhörst zu tippen – und bevor du in eine andere Woche wechselst oder einreichst.
            Unter „Deine Woche“ (am Handy in der Leiste unten) steht, ob alles gespeichert ist.
          </li>
          <li>
            Steht dort „Nicht gespeichert“, hat das Portal gerade keine Verbindung. Es versucht es
            von selbst weiter; mit „Erneut speichern“ geht es sofort. Schließ die Seite so lange
            nicht.
          </li>
          <li>
            Mit den Knöpfen über der Woche (<strong>← KW</strong> und <strong>KW →</strong>)
            blätterst du zur vorherigen oder nächsten Woche. Darunter steht, wie weit die Woche ist.
          </li>
          <li>
            Du kannst bis eine Woche im Voraus schreiben, zum Beispiel vor dem Urlaub. Einreichen
            geht erst ab dem Montag dieser Woche.
          </li>
        </ul>
        <h3>Wenn dein Betrieb Einträge je Tag möchte</h3>
        <p>
          Dein Betrieb legt fest, ob du die Woche im Ganzen beschreibst oder Tag für Tag – das kann
          für jeden Azubi anders sein. Was für dich gilt, steht unter „Konto“ bei „Meine
          Ausbildung“. Bei „je Tag“ sieht die Seite etwas anders aus:
        </p>
        <ul className="punkte">
          <li>
            Statt der drei Teile steht für jeden Tag von Montag bis Freitag ein eigener Kasten. Oben
            rechts im Kasten siehst du die Stunden dieses Tages.
          </li>
          <li>
            In jedem Kasten wählst du, was du einträgst:{' '}
            <strong>„Tätigkeit im Betrieb eintragen“</strong>,{' '}
            <strong>„Unterweisung eintragen“</strong> oder <strong>„Berufsschule eintragen“</strong>
            . Über dem Textfeld steht dann, wozu die Zeile gehört.
          </li>
          <li>
            Stunden trägst du als Kommazahl ein: 0,25 ist eine Viertelstunde, 1,5 sind anderthalb
            Stunden, 7,8 sind 7 Stunden und 48 Minuten. Komma und Punkt gehen beide; mit den
            Pfeiltasten hoch und runter änderst du um eine Viertelstunde. Genauer als auf 3 Minuten
            (0,05) rundet das Portal beim Verlassen des Felds.
          </li>
          <li>
            Arbeitest du auch am Wochenende, kann dein Ausbilder Samstag und Sonntag in deinem
            Profil freischalten. Dann stehen sie in jedem Bericht. Ohne Freischaltung gibt es nur
            Montag bis Freitag.
          </li>
          <li>
            Urlaub, Feiertage und andere Abwesenheit trägst du weiter unten bei „Abwesenheit“ ein.
            Im Kasten des Tages steht dann ein gelber Hinweis.
          </li>
          <li>
            Unter „Deine Woche“ siehst du zusätzlich die Stunden je Tag – und welche Tage noch leer
            sind.
          </li>
          <li>
            Es bleibt ein Bericht für die ganze Woche: Du reichst ihn einmal ein, und er wird einmal
            abgezeichnet.
          </li>
          <li>
            Berichte, die du schon gespeichert hast, behalten ihre alte Form – auch wenn dein
            Betrieb umstellt.
          </li>
        </ul>
        <h3>So schreibst du gute Einträge</h3>
        <p>Schreib kurz und genau: Was hast du gemacht, womit und wozu?</p>
        <dl className="begriffe">
          <Begriff wort="Zu ungenau">„Im Lager geholfen“</Begriff>
          <Begriff wort="Besser">
            „Wareneingang geprüft: Lieferscheine mit der Bestellung verglichen und 40 Artikel
            eingelagert“
          </Begriff>
        </dl>
        <p>
          Am einfachsten ist es, wenn du dir jeden Tag ein paar Stichworte notierst und am Freitag
          den Bericht fertig machst.
        </p>
      </>
    ),
  },
  {
    id: 'berichte-einlesen',
    titel: 'Alte Berichte einlesen',
    gruppe: 'Berichtsheft',
    inhalt: (
      <>
        <p>
          Hast du dein Berichtsheft vor dem Portal auf Papier oder in einer Datei geführt, musst du
          nichts abtippen: Das Portal liest die alten Berichte ein und macht daraus Entwürfe. Du
          findest es im Berichtsheft unter „Alte Berichte einlesen“.
        </p>
        <h3>So geht's</h3>
        <ol className="schritte">
          <li>
            <Link zu="/berichtsheft/einlesen">Berichtsheft → „Alte Berichte einlesen“</Link> öffnen.
          </li>
          <li>
            Die PDF hochladen – auch eingescannte Seiten gehen. Oder den Text der Berichte kopieren,
            einfügen und „Text einlesen“ wählen.
          </li>
          <li>
            Warten, bis alles gelesen ist. Bei einer PDF kann das ein paar Minuten dauern; du kannst
            die Seite so lange verlassen.
          </li>
          <li>
            Die Vorschau prüfen: je Woche die Kalenderwoche, die Stunden und unter „Einträge
            ansehen“ den Text. Dann „Wochen als Entwurf übernehmen“.
          </li>
          <li>
            Jeden Entwurf einmal öffnen und verbessern, wo nötig – zum Beispiel fehlende Stunden
            oder schlecht gelesene Wörter.
          </li>
          <li>
            Unten auf der Seite bei „Eingelesene Entwürfe einreichen“ die Wochen anhaken und
            einreichen. Dein Ausbilder zeichnet sie ab.
          </li>
        </ol>
        <h3>Begriffe</h3>
        <dl className="begriffe">
          <Begriff wort="Vorschau">
            Was das Portal erkannt hat. Angehakt ist, was sich übernehmen lässt. „prüfen“ steht bei
            allem, was unsicher ist – zum Beispiel bei einem Scan oder wenn Stunden fehlen.
          </Begriff>
          <Begriff wort="Eingelesen">
            So steht es im Verlauf des Berichts. Auch dein Ausbilder sieht es beim Abzeichnen und
            kann den Bericht mit der Originalseite vergleichen.
          </Begriff>
          <Begriff wort="Original Seite">
            Bei einer PDF hängt an jedem Bericht die Seite, aus der er stammt – unter „Fotos und
            Dateien“.
          </Begriff>
        </dl>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>
            Im Berichtsheft steht zuerst „Offen“: alle Wochen, an denen noch etwas zu tun ist.
            Abgezeichnete Berichte findest du darunter je Ausbildungsjahr – „Anzeigen“ klappt sie
            auf. „Alle“ zeigt jede Woche in einer Liste.
          </li>
          <li>
            <strong>Bis zum Einreichen siehst nur du die Entwürfe.</strong> Die hochgeladene Datei
            und der gelesene Text werden nach dem Übernehmen gelöscht, spätestens nach 24 Stunden.
          </li>
          <li>
            Das Portal braucht bei jedem Bericht einen Zeitraum („Woche vom 07.09.2026 bis
            11.09.2026“) oder die Kalenderwoche mit Jahr („KW 38/2026“). Daran erkennt es die
            Wochen.
          </li>
          <li>
            <strong>Exporte aus einem anderen digitalen Berichtsheft</strong> mit einem Kasten je
            Tag („Mo | 05.01.2026 | Betrieb“ oder „MO 05.01.2026“ und darunter „Betrieb“): Jeder Tag
            wird ein Eintrag mit den Stunden des Tages. Stehen im Text Stunden je Abschnitt in
            eckigen Klammern („[2:30]“), wird jeder Abschnitt ein eigener Eintrag. Tag, Ort und
            Stunden stehen dann nicht mehr im Text – Uhrzeiten wie „14:00 - 16:00 Uhr“ bleiben.
            Deckblatt, Übersicht und Inhaltsverzeichnis lässt das Portal weg.
          </li>
          <li>
            Wochen, für die es schon einen Bericht gibt, bleiben, wie sie sind. Nur einen leeren
            Entwurf – gespeichert, aber noch ohne Einträge und ohne Anhänge – ersetzt das Einlesen;
            dann steht „Ersetzt deinen leeren Entwurf“ dabei. Wochen vor deiner Ausbildung oder in
            der Zukunft lassen sich nicht übernehmen.
          </li>
          <li>
            Handschrift liest die Texterkennung oft nur teilweise. Dann hilft die Originalseite am
            Bericht: Du verbesserst den Text im Entwurf.
          </li>
          <li>
            Zeilen über Krankheit übernimmt das Portal nicht. Trag den Tag im Bericht unter
            „Abwesenheit“ als „abwesend“ ein.
          </li>
          <li>
            Eine PDF darf höchstens 10 MB und 40 Seiten haben. Ein dickeres Heft liest du in Teilen
            ein. PDFs gehen nur, wenn der Betreiber den Dienst „import“ eingerichtet hat – Text
            einfügen geht immer.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'urlaub',
    titel: 'Urlaub beantragen',
    gruppe: 'Urlaub',
    inhalt: (
      <>
        <p>
          Unter <Link zu="/urlaub">Urlaub</Link> beantragst du deinen Urlaub. Du kommst auch aus dem
          Ausbildungsplan über „Urlaub beantragen“ dorthin.
        </p>
        <h3>So geht's</h3>
        <ol className="schritte">
          <li>
            Trag den ersten und den letzten Urlaubstag ein. Für einen einzelnen Tag ist beides
            derselbe Tag.
          </li>
          <li>
            Das Portal zählt die Arbeitstage: Montag bis Freitag, ohne Feiertage. Es sagt dir auch,
            wer zustimmen muss.
          </li>
          <li>
            Lies die Hinweise, falls welche erscheinen – zum Beispiel, wenn in der Zeit Berufsschule
            ist. Du kannst den Antrag trotzdem stellen, klär das aber vorher.
          </li>
          <li>Tipp auf „Urlaub beantragen“.</li>
        </ol>
        <p>So geht es weiter:</p>
        <h3>Begriffe</h3>
        <dl className="begriffe">
          <Begriff wort="Wartet auf Bestätigung">
            Deine Ausbildungsbeauftragten müssen zustimmen. Bist du in einer Abteilung eingesetzt,
            genügt die Zustimmung einer Person aus dieser Abteilung.
          </Begriff>
          <Begriff wort="Wartet auf Genehmigung">
            Jetzt entscheidet dein Ausbilder. Ist dir niemand zugewiesen, liegt der Antrag sofort
            bei ihm.
          </Begriff>
          <Begriff wort="Genehmigt">
            Der Urlaub steht fest. Er erscheint von selbst im Jahreskalender, im Bericht der Woche
            und im abonnierten Kalender. Die Personalstelle bekommt vom Portal eine Mail mit deinem
            Namen und dem Zeitraum – deine Bemerkung steht nicht darin.
          </Begriff>
          <Begriff wort="Abgelehnt">
            Der Grund steht am Antrag. Du kannst einen neuen Antrag für eine andere Zeit stellen.
          </Begriff>
          <Begriff wort="Storniert">
            Dein Ausbilder hat einen genehmigten Urlaub wieder aufgehoben. Der Grund steht am
            Antrag.
          </Begriff>
        </dl>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>Was sich an deinem Antrag tut, siehst du auch in der Glocke.</li>
          <li>
            Solange noch nicht entschieden ist, kannst du den Antrag zurückziehen. Danach nicht mehr
            – sprich dann mit deinem Ausbilder.
          </li>
          <li>Ändern lässt sich ein Antrag nicht. Zieh ihn zurück und stell einen neuen.</li>
          <li>
            Das Urlaubskonto oben zeigt Anspruch, genehmigte und beantragte Tage und was noch frei
            ist. Resturlaub aus dem Vorjahr kennt das Portal nicht – frag im Zweifel nach.
          </li>
          <li>Halbe Tage gibt es im Portal nicht.</li>
          <li>Die Bemerkung ist freiwillig. Schreib nichts zu Gesundheit oder Privatem hinein.</li>
          <li>Krank melden kannst du dich hier nicht – das läuft wie bisher im Betrieb.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'einsatzwunsch',
    titel: 'Einen Einsatz wünschen',
    gruppe: 'Ausbildungsplan',
    inhalt: (
      <>
        <p>
          Du möchtest eine Abteilung kennenlernen? Unter{' '}
          <Link zu="/einsatzwuensche">Einsatz wünschen</Link> wünschst du dir einen Einsatz dort. Du
          kommst aus dem Ausbildungsplan über „Einsatz wünschen“ dorthin.
        </p>
        <h3>So geht's</h3>
        <ol className="schritte">
          <li>
            Wähl die Abteilung. Zur Auswahl stehen die Abteilungen, die dein Ausbilder im Portal
            angelegt hat.
          </li>
          <li>
            Trag ein, ab welcher Woche und bis zu welcher Woche. Ein Tag in der Woche genügt –
            gewünscht wird immer in ganzen Wochen. Ohne Ende ist es eine Woche.
          </li>
          <li>Wenn du magst, schreib dazu, warum. Das hilft deinem Ausbilder beim Entscheiden.</li>
          <li>Tipp auf „Wunsch absenden“.</li>
        </ol>
        <h3>Begriffe</h3>
        <dl className="begriffe">
          <Begriff wort="Wartet auf Entscheidung">
            Dein Ausbilder hat noch nicht entschieden. So lange kannst du den Wunsch zurückziehen.
          </Begriff>
          <Begriff wort="Genehmigt">
            Der Einsatz steht in deinem Ausbildungsplan. Dein Ausbilder kann den Zeitraum dabei
            etwas angepasst haben – maßgeblich ist, was im Plan steht.
          </Begriff>
          <Begriff wort="Abgelehnt">
            Der Grund steht am Wunsch. Du kannst dir einen anderen Zeitraum wünschen.
          </Begriff>
        </dl>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>
            <strong>Deinen Wunsch sieht nur dein Ausbilder</strong> – die Ausbildungsbeauftragten
            nicht. Wird er genehmigt, sehen sie den Einsatz im Plan, aber nicht deinen Grund.
          </li>
          <li>Was aus deinem Wunsch wird, steht auch in der Glocke.</li>
          <li>
            Ein Wunsch ist keine Zusage. Ob es klappt, hängt von der Abteilung, der Berufsschule und
            deinem Ausbildungsplan ab.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'jahreskalender',
    titel: 'Den Jahreskalender lesen',
    gruppe: 'Ausbildungsplan',
    inhalt: (
      <>
        <p>
          Der <Link zu="/jahreskalender">Jahreskalender</Link> zeigt dein ganzes Jahr auf einer
          Seite. Du findest ihn im Ausbildungsplan über „Jahreskalender anzeigen“. Die Monate stehen
          nebeneinander, die Tage 1 bis 31 untereinander – wie bei einem Wandkalender.
        </p>
        <h3>Begriffe</h3>
        <dl className="begriffe">
          <Begriff wort="Violett">Berufsschule.</Begriff>
          <Begriff wort="Grün">
            Einsatz in einer Abteilung. Der Name steht am ersten Tag und an jedem Montag.
          </Begriff>
          <Begriff wort="Gelb">
            Urlaub – genehmigter Urlaub und Urlaub, den du im Berichtsheft als Abwesenheit
            eingetragen hast.
          </Begriff>
          <Begriff wort="Gelb gestreift, „Urlaub?“">
            Beantragter Urlaub, über den noch nicht entschieden ist.
          </Begriff>
          <Begriff wort="Rot">Prüfung.</Begriff>
          <Begriff wort="Blau">
            Feiertag. Ein blauer Punkt mit Text ist ein eigener Termin von dir – den siehst nur du.
          </Begriff>
          <Begriff wort="Gelber Rand">
            Firmentermin: ein Termin deines Betriebs für alle, zum Beispiel „Betrieb geschlossen“.
          </Begriff>
          <Begriff wort="Türkiser Strich unten">Schulferien.</Begriff>
          <Begriff wort="Grau">
            Wochenende oder Tage vor Beginn und nach Ende deiner Ausbildung.
          </Begriff>
        </dl>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>Der heutige Tag ist blau umrandet.</li>
          <li>
            Mit „←“ und „→“ blätterst du ein Jahr zurück oder vor. „Dieses Jahr“ bringt dich zurück.
          </li>
          <li>
            Fahr mit der Maus über einen Tag (oder tipp ihn lange an): Dann steht dort alles zu
            diesem Tag.
          </li>
          <li>
            Am Handy ist der Kalender breiter als der Bildschirm – wisch nach links und rechts. Die
            Spalte mit den Tagen bleibt stehen.
          </li>
          <li>
            Ändern kannst du hier nichts. Einträge machst du im Ausbildungsplan, Urlaub beantragst
            du unter „Urlaub“.
          </li>
          <li>
            „Lesemodus“ neben der Überschrift blendet Leisten und Menüs aus, damit der Kalender den
            ganzen Bildschirm hat – zusammen mit „Volle Breite“ oben in der Leiste auch in der
            Breite. Escape oder „Lesemodus beenden“ holt alles zurück.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'lernen',
    titel: 'Lernen mit Cheatsheets und Ampel',
    gruppe: 'Lernen und Prüfung',
    inhalt: (
      <>
        <p>
          Den Menüpunkt <Link zu="/lernen">Lernen</Link> gibt es, wenn für deinen Ausbildungsberuf
          Lerninhalte eingeschaltet sind. Fehlt er, gibt es für deinen Beruf noch keine – frag
          deinen Ausbilder. Zeigt „Lernen“ bei dir nur Anleitungen ohne Ampel, gibt es für deinen
          Beruf noch kein Lernmodul, aber Anleitungen für alle Berufe – siehe Kapitel „Anleitungen
          für alle Berufe lesen“.
        </p>
        <h3>So geht's</h3>
        <ol className="schritte">
          <li>
            Unter „Lernen“ ein Themenfeld öffnen. Links stehen dann alle Themenfelder und die
            Unterthemen des geöffneten – damit springst du direkt hin. Am Handy steckt diese Liste
            in der Zeile „Inhalt“ oben: Sie bleibt beim Rollen stehen, zeigt, wo du gerade liest,
            und klappt nach deiner Auswahl wieder zu.
          </li>
          <li>
            Das Cheatsheet des Unterthemas lesen. Es steht gleich offen da. Jedes Unterthema hat
            einen eigenen Kasten mit Nummer und Titel im farbigen Kopf – so siehst du, wo eins
            aufhört und das nächste anfängt.
          </li>
          <li>
            Die Ampel einstellen. Das Portal fragt nach, ob du wirklich umstellen willst – so ändert
            ein versehentlicher Klick nichts. Nach „Auf … stellen“ ist der neue Stand gespeichert.
            Sei ehrlich zu dir – die Ampel ist nur für dich.
          </li>
          <li>Bei „In Arbeit“ den Lernpunkt eintragen und „Lernpunkt speichern“ wählen.</li>
        </ol>
        <h3>Begriffe</h3>
        <dl className="begriffe">
          <Begriff wort="Themenfeld">
            Ein großes Thema deines Berufs, zum Beispiel „Netzwerkgrundlagen“. Jedes Themenfeld hat
            mehrere Unterthemen.
          </Begriff>
          <Begriff wort="Cheatsheet">
            Ein Spickzettel zu einem Unterthema: die wichtigsten Begriffe, Tabellen, Befehle, ein
            Merksatz und oft eine typische Prüfungsfrage mit Lösungsweg. Grafiken werden groß, wenn
            du sie anklickst.
          </Begriff>
          <Begriff wort="Ampel">
            Damit schätzt du dich selbst ein: „Offen“ (noch nichts gemacht), „In Arbeit“ (kenne ich,
            brauche aber noch das Cheatsheet), „Sicher“ (kann ich ohne Hilfe erklären und anwenden).
          </Begriff>
          <Begriff wort="Lernpunkt">
            Steht ein Unterthema auf „In Arbeit“, kannst du notieren, was dir noch schwerfällt. Der
            Text bleibt, auch wenn du später auf „Sicher“ stellst.
          </Begriff>
          <Begriff wort="Notiz">
            Eine freie Notiz zu jedem Unterthema, zum Beispiel „in der Berufsschule nachfragen“.
          </Begriff>
          <Begriff wort="neu / geändert">
            Marken an einem Kernbegriff, einer Tabellenzeile, einem Befehl, dem Merksatz, der
            Prüfungsfrage oder einer Abbildung: Diese Stelle ist neu oder hat sich geändert, seit du
            das Unterthema zuletzt bewertet oder als gesehen gemerkt hast.
          </Begriff>
          <Begriff wort="Zusatzwissen">
            Vertiefungen zu einem Themenfeld, zum Beispiel ein Ablauf Schritt für Schritt oder ein
            Vergleich. Zusatzwissen ist freiwillig und zählt nicht zur Ampel. Du findest es unten im
            Themenfeld im gestrichelten Rahmen.
          </Begriff>
        </dl>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>
            <strong>Deinen Lernstand siehst nur du.</strong> Dein Ausbilder und deine
            Ausbildungsbeauftragten sehen weder deine Ampeln noch deine Lernpunkte oder Notizen. Es
            gibt auch keine Auswertung für sie.
          </li>
          <li>
            Die Ampel eines Themenfelds ergibt sich aus den Unterthemen: „Sicher“, wenn mindestens
            80 von 100 Unterthemen sicher sind und keines offen ist. „Offen“, wenn alle offen sind.
            Sonst „In Arbeit“.
          </li>
          <li>Die Prozentzahl: sicher zählt ganz, in Arbeit halb, offen gar nicht.</li>
          <li>
            Steht bei einem Unterthema „Inhalt aktualisiert“, wurde das Cheatsheet geändert, seit du
            es bewertet hast. Was neu ist oder sich geändert hat, ist markiert: mit einem Strich am
            Rand und der Marke „neu“ oder „geändert“. Der Hinweis sagt auch, ob Stellen weggefallen
            sind. Lies die markierten Stellen und wähle „Als gesehen merken“ – dann verschwinden die
            Markierungen. Stellst du die Ampel um, gilt das ebenfalls als gesehen. Dass sich etwas
            geändert hat, zeigt dir auch die Glocke.
          </li>
          <li>
            Steht an einem Unterthema „Vertiefung“, gibt es dazu Zusatzwissen. Der Link darunter
            bringt dich hin – manchmal in ein anderes Themenfeld. Beim Zusatzwissen steht umgekehrt
            unter „Vertieft:“, zu welchen Unterthemen es gehört.
          </li>
          <li>
            Bei einem Ablauf gehst du mit „Nächster Schritt“ weiter oder lässt ihn mit „Ablauf
            abspielen“ von selbst laufen; das Tempo kannst du wählen. Die Tabellen daneben zeigen,
            was sich in diesem Schritt ändert.
          </li>
          <li>
            Hast du ein Zusatzwissen durch, setz den Haken bei „Gelesen“. Auch diesen Haken siehst
            nur du.
          </li>
          <li>
            Die Cheatsheets ersetzen nicht die Berufsschule. Sie helfen dir, den Stoff zu sortieren
            und Lücken zu finden.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'ueben',
    titel: 'Üben mit Karteikarten und Quiz',
    gruppe: 'Lernen und Prüfung',
    inhalt: (
      <>
        <p>
          Unter <Link zu="/lernen/ueben">Lernen → Üben</Link> wiederholst du den Stoff. Die Karten
          und Fragen entstehen aus den Kernbegriffen und Prüfungsfragen der Cheatsheets.
        </p>
        <h3>Karteikarten</h3>
        <ol className="schritte">
          <li>
            Wähl ein Themenfeld oder „Karteikarten aus allen Themenfeldern“. Eine Runde hat
            höchstens 20 Karten.
          </li>
          <li>Lies die Vorderseite und überleg dir die Antwort.</li>
          <li>Tipp auf „Karte umdrehen“ und vergleiche.</li>
          <li>Sag ehrlich „Gewusst“ oder „Nicht gewusst“.</li>
        </ol>
        <ul className="punkte">
          <li>
            Das Portal arbeitet wie ein Karteikasten mit fünf Fächern. Eine gewusste Karte wandert
            ein Fach weiter und kommt später wieder: nach 1, 3, 7, 14 und 30 Tagen. Eine nicht
            gewusste Karte geht zurück in Fach 1 und ist sofort wieder dran.
          </li>
          <li>
            „Heute dran“ sind neue Karten und alle, deren Pause vorbei ist. Ist keine dran, kannst
            du mit „Trotzdem üben“ weitermachen.
          </li>
          <li>Karteikarten zählen nicht für die Abzeichen. Sie sind zum Lernen da.</li>
        </ul>
        <h3>Quiz</h3>
        <ul className="punkte">
          <li>
            Zu jedem Unterthema mit mindestens drei Kernbegriffen gibt es ein Quiz. Du liest eine
            Erklärung und wählst den passenden Begriff aus vier Vorschlägen.
          </li>
          <li>Nach jeder Antwort siehst du, ob sie stimmt. Am Ende wertet das Portal aus.</li>
          <li>
            <strong>Bestanden</strong> hast du ab 80 Prozent richtigen Antworten. Du kannst ein Quiz
            so oft wiederholen, wie du willst; bestanden bleibt bestanden.
          </li>
          <li>
            <strong>Meister:</strong> Frühestens eine Woche nach dem Bestehen zählt eine fehlerfreie
            Runde. Am Quiz steht, ab wann.
          </li>
          <li>
            Bestandene Quiz bringen dir die Abzeichen Silber, Gold und Meister – mehr im Kapitel
            „Abzeichen sammeln“.
          </li>
          <li>Verlässt du ein Quiz mittendrin, zählt die Runde nicht.</li>
          <li>Deine Ergebnisse siehst nur du.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'abzeichen',
    titel: 'Abzeichen sammeln',
    gruppe: 'Lernen und Prüfung',
    inhalt: (
      <>
        <p>
          Unter <Link zu="/lernen">Lernen</Link> sammelst du Abzeichen: in jedem Themenfeld ein
          Schild, das mit deinem Lernstand wächst. Es gibt sechs Stufen. Die ersten drei hängen an
          Ampel und Zusatzwissen, die oberen drei am Quiz unter „Üben“:
        </p>
        <h3>Begriffe</h3>
        <dl className="begriffe">
          <Begriff wort="Holz">Bei einem Unterthema steht die Ampel auf Gelb oder Grün.</Begriff>
          <Begriff wort="Stein">
            Bei der Hälfte der Unterthemen steht die Ampel auf Gelb oder Grün.
          </Begriff>
          <Begriff wort="Bronze">
            Bei allen Unterthemen steht die Ampel auf Gelb oder Grün und du hast das Zusatzwissen
            des Themenfelds als gelesen abgehakt.
          </Begriff>
          <Begriff wort="Silber">
            Wie Bronze – und du hast das Quiz zur Hälfte der Unterthemen bestanden.
          </Begriff>
          <Begriff wort="Gold">Du hast das Quiz zu allen Unterthemen bestanden.</Begriff>
          <Begriff wort="Meister">
            Du hast alle Quiz noch einmal ohne Fehler geschafft – frühestens eine Woche nach dem
            Bestehen. So zeigt sich, was wirklich sitzt.
          </Begriff>
        </dl>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>
            Hast du im Game Vault ein Pflanzenregal, steht nach der Runde, wie viele Tropfen sie
            gebracht hat: +1 für jede fällige Karteikarte, +3 für ein Quiz, das du zum ersten Mal
            bestehst.
          </li>
          <li>Unter jedem Schild steht, was bis zur nächsten Stufe fehlt.</li>
          <li>
            Gezählt werden nur Unterthemen, für die es ein Quiz gibt. Hat ein Themenfeld gar kein
            Quiz, ist dort Bronze die höchste Stufe.
          </li>
          <li>Ein neues Abzeichen zeigt dir das Portal einmal groß an.</li>
          <li>
            Ein Abzeichen bleibt. Stellst du eine Ampel später zurück auf Rot oder kommen neue
            Inhalte dazu, verlierst du es nicht.
          </li>
          <li>
            <strong>Dein Rang</strong> steht oben auf der Seite „Lernen“. Er ist die Stufe, die du
            in mindestens der Hälfte der Themenfelder erreicht hast.
          </li>
          <li>
            Abzeichen siehst nur du – wie deinen ganzen Lernstand. Ausbilder und
            Ausbildungsbeauftragte sehen sie nicht, und es gibt keine Rangliste.
          </li>
          <li>
            Sei ehrlich mit der Ampel: Die Abzeichen sollen dir Spaß machen. Für die Prüfung zählt,
            was du wirklich kannst.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'game-vault',
    titel: 'Game Vault: Dein Pflanzenregal pflegen',
    gruppe: 'Lernen und Prüfung',
    inhalt: (
      <>
        <p>
          Im Game Vault unter <Link zu="/lernen/vault">Lernen → „Game Vault“</Link> steht dein
          Pflanzenregal: Du gießt Pflanzen mit Tropfen, die du für Berichte und fürs Lernen
          bekommst. Freiwillig und nur für dich – niemand sieht, ob oder wie viel du spielst.
        </p>
        <h3>So geht's</h3>
        <ol className="schritte">
          <li>Öffne „Game Vault“ und tippe auf „Regal anlegen“.</li>
          <li>
            Tippe auf „Samenpaket öffnen“ und such dir eine Sorte aus: Grün-, Blüh- oder
            Hängepflanzen. Die Pflanze steht danach als Keimling im Regal.
          </li>
          <li>
            Wähl eine Pflanze aus. Ist die Erde unter 70 % feucht, tippe auf „Pflanze gießen“ – das
            kostet 2 Tropfen und lässt sie wachsen.
          </li>
          <li>
            In der „Gärtnerei“ kaufst du mit Funken Booster (Pflanzenlampe, Luftbefeuchter, Dünger).
            Im Regal gibst du sie unter „Booster geben“ einer Pflanze.
          </li>
        </ol>
        <h3>Begriffe</h3>
        <dl className="begriffe">
          <Begriff wort="Tropfen">
            Zum Gießen. Es gibt sie für jeden eingereichten Bericht (+5, egal wann), für Unterthemen
            auf Gelb (+2) und Grün (+5), für ein bestandenes Quiz (+3), für jede fällige
            Karteikarte, die du wiederholst (+1), und einmal je Lernspiel und Themenfeld (+2) und
            fürs Mitspielen bei einem Duell (+3).
          </Begriff>
          <Begriff wort="Funken">
            Für Booster. Es gibt sie für gelesenes Zusatzwissen (+1) und für jede Abzeichen-Stufe
            (+3).
          </Begriff>
          <Begriff wort="Berichtsheft-Gewächs">
            Eins je Ausbildungsjahr. Es bekommt ein Blatt für jeden eingereichten Bericht. Lücken
            sind vergangene Wochen ohne Bericht – holst du sie nach, wächst das Blatt nach. Es
            braucht kein Wasser.
          </Begriff>
          <Begriff wort="Meilenstein">
            Ein Abschnitt deiner Ausbildungszeit: Probezeit (nach 4 Monaten), jedes Ausbildungsjahr,
            Halbzeit, Abschluss. Bei jedem gibt es ein Samenpaket. Leistung spielt keine Rolle.
          </Begriff>
          <Begriff wort="Seltenes Paket">
            Kostet 150 Tropfen extra. Darin ist eine seltene, besondere oder mit Glück eine
            legendäre Pflanze.
          </Begriff>
          <Begriff wort="Gadgets">
            Bleiben für immer: Bewässerungsdocht (Erde trocknet halb so schnell), Pflanzenkalender
            (dein Begleiter sagt dir, wenn eine Pflanze Durst hat), viertes Regalbrett. Sie kommen
            mit Meilensteinen – oder für 200 Tropfen.
          </Begriff>
        </dl>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>
            <strong>Nur für dich:</strong> Ausbilder, Beauftragte und Admin sehen weder Regal noch
            Tropfen. Es gibt keine Rangliste.
          </li>
          <li>
            <strong>Nichts wird mitgeschrieben:</strong> Das Portal rechnet dein Guthaben jedes Mal
            neu aus deinem Berichtsheft und deinem Lernstand aus. Stellst du ein Thema zurück auf
            Rot, bleiben die Tropfen.
          </li>
          <li>
            Pflanzen trocknen nur an Arbeitstagen im Betrieb – nicht am Wochenende, an Feiertagen,
            im Urlaub, in Berufsschulwochen und an Tagen, die im Bericht als abwesend stehen.
          </li>
          <li>
            Nach etwa drei Arbeitstagen im Betrieb kannst du wieder gießen. Nach einer Woche hat
            eine Pflanze Durst, nach anderthalb Wochen lässt sie die Blätter hängen – eingehen kann
            sie nicht. Nach dem Gießen erholt sie sich.
          </li>
          <li>
            Ist das Regal voll, gibst du unter „Pflanze weggeben“ eine Pflanze ab. Unten im Regal
            kannst du es ausblenden (bleibt gespeichert) oder ganz löschen.
          </li>
          <li>
            Den Game Vault gibt es, wenn dein Beruf ein Lernmodul hat und der Super-Admin ihn
            eingeschaltet hat.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'lernspiele',
    titel: 'Lernspiele: Begriffe-Memory und Zeit-Sprint',
    gruppe: 'Lernen und Prüfung',
    inhalt: (
      <>
        <p>
          Im <Link zu="/lernen/vault">Game Vault</Link> übst du die Begriffe aus deinem Lernpaket
          auf eine zweite Art: als Memory oder im Sprint gegen die Uhr. Karteikarten und Quiz unter
          „Üben“ bleiben, wie sie sind.
        </p>
        <h3>So geht's</h3>
        <ol className="schritte">
          <li>Öffne „Game Vault“ und wähl „Memory spielen“ oder „Sprint starten“.</li>
          <li>
            Such dir oben ein Themenfeld aus – oder „Heute dran“ für die Karteikarten, die heute
            fällig sind.
          </li>
          <li>
            Memory: Dreh zwei Karten um. Passen Begriff und Erklärung zusammen, bleiben sie offen.
            Sonst bleiben sie so lange offen, dass du beide lesen kannst – oder du tippst gleich auf
            die nächste Karte.
          </li>
          <li>
            Zeit-Sprint: Tipp in 60 Sekunden zu jeder Erklärung den passenden Begriff. Am Ende
            steht, was du dir noch einmal ansehen solltest.
          </li>
        </ol>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>
            <strong>Nichts wird gespeichert:</strong> kein Ergebnis, keine Zeit. Die Spiele zählen
            nicht für Lernstand, Quiz oder Abzeichen.
          </li>
          <li>
            Deine beste Sprint-Runde merkt sich nur dein Browser – auf einem anderen Gerät fängst du
            bei null an.
          </li>
          <li>
            Hast du ein Pflanzenregal, bringt die erste geschaffte Runde je Spiel und Themenfeld
            einmal 2 Tropfen. Dafür merkt sich das Regal nur, welche Kombination schon gezählt hat.
          </li>
          <li>Hat ein Themenfeld zu wenige Begriffe, wähl ein anderes oder „Alle Themenfelder“.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'duelle',
    titel: 'Duelle: Andere Azubis zu einem Lernspiel herausfordern',
    gruppe: 'Lernen und Prüfung',
    inhalt: (
      <>
        <p>
          Unter <Link zu="/lernen/vault/duelle">Game Vault → „Duelle“</Link> forderst du andere
          Azubis aus deinem Ausbildungsberuf zu einem Zeit-Sprint oder Memory heraus. Ihr bekommt
          dieselbe Runde und spielt, wann ihr wollt. Freiwillig – nur wer selbst mitmacht, sieht
          andere.
        </p>
        <h3>So geht's</h3>
        <ol className="schritte">
          <li>Leg im Game Vault dein Pflanzenregal an – dorthin kommen die Pokale.</li>
          <li>Öffne „Duelle“ und setze den Haken bei „Ich mache bei Duellen mit“.</li>
          <li>
            Wähl unter „Jemanden herausfordern“ das Spiel und das Themenfeld und tippe bei einer
            Person auf „… herausfordern“.
          </li>
          <li>
            Spiel deine Runde gleich oder später: In der Liste „Deine Duelle“ steht „Runde spielen“.
          </li>
          <li>
            Wirst du herausgefordert, sagt es die Glocke. Tippe auf „Duell annehmen“ oder auf „Duell
            ablehnen“ – einen Grund brauchst du nicht. Solange niemand angenommen hat, kannst du
            deine eigene Herausforderung mit „Herausforderung zurückziehen“ zurücknehmen.
          </li>
          <li>
            Haben beide gespielt, steht bei dem Duell „Ergebnis ansehen“. Von dort kannst du gleich
            eine „Revanche anbieten“.
          </li>
        </ol>
        <h3>Begriffe</h3>
        <dl className="begriffe">
          <Begriff wort="Zeit-Sprint">
            Dieselben Fragen für beide. Wer in 60 Sekunden mehr richtig hat, gewinnt.
          </Begriff>
          <Begriff wort="Memory">
            Dasselbe Feld mit 6 Paaren für beide. Wer weniger Züge braucht, gewinnt – bei gleich
            vielen Zügen, wer schneller war.
          </Begriff>
          <Begriff wort="Pokal">
            Bekommt, wer gewinnt – bei Gleichstand beide. Er steht in deinem Pflanzenregal: ein
            Sprint-Pokal oder ein Memory-Pokal.
          </Begriff>
        </dl>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>
            <strong>Nur ihr zwei:</strong> Das Ergebnis sehen nur die beiden, die gespielt haben.
            Haben beide es angesehen, ist das Duell gelöscht. Ausbilder, Beauftragte und Admin sehen
            nichts davon – es gibt keine Liste vergangener Duelle und keine Rangliste.
          </li>
          <li>
            Fürs Mitmachen bekommt ihr beide 3 Tropfen, sobald beide gespielt haben – egal, wie es
            ausgeht.
          </li>
          <li>
            Ihr habt 3 Tage Zeit. Spielt jemand nicht, verfällt das Duell einfach – niemand verliert
            etwas.
          </li>
          <li>
            Einmal gestartet, zählt die Runde. Lässt du sie liegen, zählt sie als nicht beendet.
          </li>
          <li>Höchstens 3 Duelle gleichzeitig und mit derselben Person nur eins.</li>
          <li>
            Nimmst du den Haken bei „Ich mache bei Duellen mit“ heraus, sind deine laufenden Duelle
            sofort gelöscht, und niemand sieht dich mehr.
          </li>
          <li>
            Solange ein Duell läuft, speichert das Portal, wer gegen wen spielt, das Spiel und die
            Ergebnisse. Im Regal bleiben nur die Zahl der Pokale und die Tropfen – ohne Gegner und
            ohne Datum.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'kompendium',
    titel: 'Im Kompendium nachschlagen',
    gruppe: 'Lernen und Prüfung',
    inhalt: (
      <>
        <p>
          Das <Link zu="/lernen/kompendium">Kompendium</Link> ist ein Nachschlagewerk: Es sammelt
          alles aus allen Cheatsheets in einer Liste von A bis Z – Begriffe, Befehle, Tabellen,
          Merksätze, Prüfungsfragen und das Zusatzwissen. Praktisch, wenn du im Betrieb schnell
          etwas wissen willst und nicht weißt, in welchem Themenfeld es steht. Du findest es unter
          „Lernen“ oben neben „Themenfelder“.
        </p>
        <h3>So geht's</h3>
        <ol className="schritte">
          <li>
            Bei „Suchen“ ein Wort eintippen, zum Beispiel „DHCP“. Die Liste zeigt sofort nur noch
            passende Einträge. Die Fundstellen sind gelb markiert.
          </li>
          <li>
            Wenn du willst: ein Themenfeld wählen oder nur eine Art anzeigen, zum Beispiel
            „Befehle“.
          </li>
          <li>
            Unter jedem Eintrag steht „Zum Cheatsheet“ (beim Zusatzwissen „Zum Zusatzwissen“). Damit
            springst du zur passenden Stelle.
          </li>
        </ol>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>Mehrere Suchwörter: Es erscheinen nur Einträge, in denen alle vorkommen.</li>
          <li>Umlaute musst du nicht genau treffen: „Schluessel“ findet auch „Schlüssel“.</li>
          <li>
            Bei Prüfungsfragen ist der Lösungsweg eingeklappt. Überleg erst selbst, dann klapp ihn
            auf.
          </li>
          <li>
            Mit den Buchstaben springst du in der Liste weiter. „Filter zurücksetzen“ zeigt wieder
            alles.
          </li>
          <li>
            Suche und Filter bleiben stehen, wenn du zu einem Cheatsheet springst und zurückkommst.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'planer',
    titel: 'Planer für deine Prüfung (zum Beispiel Abschlussprojekt)',
    gruppe: 'Lernen und Prüfung',
    inhalt: (
      <>
        <p>
          Viele Berufe haben in der Prüfung etwas, das du über Wochen selbst planst: ein
          Abschlussprojekt, ein Gesellenstück, eine Fachaufgabe. Der Planer hilft dir, dabei nichts
          zu vergessen. Er steht im Menü unter dem Namen deines Vorhabens, zum Beispiel
          „Abschlussprojekt“ (am Handy unter „Mehr“) – aber erst, wenn dein Ausbilder ihn für dich
          freigeschaltet hat.
        </p>
        <h3>So geht's</h3>
        <ol className="schritte">
          <li>Trag oben ein, wie dein Vorhaben heißt, und wähle „Angaben speichern“.</li>
          <li>
            Trag unter „Termine“ die Fristen ein, die dir die Kammer oder der Prüfungsausschuss
            nennt, und wähle „Termine speichern“.
          </li>
          <li>
            Geh die Checklisten durch und setz einen Haken, wenn ein Punkt erledigt ist. Ein Haken
            wird sofort gespeichert.
          </li>
          <li>
            Plane unter „Zeitplanung“ deine Stunden je Phase. Später trägst du daneben ein, wie
            lange du wirklich gebraucht hast.
          </li>
          <li>Übe mit den Fragen und der Uhr für deinen Vortrag und das Gespräch.</li>
        </ol>
        <h3>Begriffe</h3>
        <dl className="begriffe">
          <Begriff wort="Als Nächstes">
            Der nächste Termin, den du eingetragen hast, und wie viele Tage es noch sind.
          </Begriff>
          <Begriff wort="Termine">
            Sie stehen auch in deinem Ausbildungsplan, im Jahreskalender und im abonnierten
            Kalender. Liegt ein Urlaubsantrag auf einem Termin, weist dich das Portal darauf hin.
          </Begriff>
          <Begriff wort="Checkliste">
            Die Punkte kommen von deinen Ausbildern. Unter einem Punkt steht oft ein Tipp. „1 von 16
            erledigt“ zeigt, wie weit du bist.
          </Begriff>
          <Begriff wort="Zeitplanung">
            Am Anfang steht dort ein Vorschlag. Ändere Namen und Stunden, füge Phasen hinzu oder
            entferne sie, und wähle „Zeitplanung speichern“. Gibt es eine Höchstzahl an Stunden,
            warnt dich der Planer, wenn du darüber liegst.
          </Begriff>
          <Begriff wort="Fragen">
            Typische Fragen aus dem Prüfungsgespräch. Klapp eine Frage auf und notier dir
            Stichworte. „Zufällige Frage öffnen“ sucht eine für dich aus.
          </Begriff>
          <Begriff wort="Uhr">
            Zählt die Zeit für deinen Vortrag herunter. In den letzten zwei Minuten wird sie gelb,
            danach rot und zeigt, wie lange du überzogen hast.
          </Begriff>
          <Begriff wort="Notizen">Platz für alles andere: Ideen, offene Fragen, Links.</Begriff>
        </dl>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>
            <strong>Was du einträgst, siehst nur du.</strong> Dein Ausbilder, die
            Ausbildungsbeauftragten und der Betreiber des Portals sehen weder Titel noch Haken,
            Stunden, Stichworte oder Notizen.
          </li>
          <li>
            <strong>Die Ausnahme sind die Termine.</strong> Sie stehen in deinem Ausbildungsplan,
            und den sehen auch deine Ausbilder und Ausbildungsbeauftragten. Änderst du Termine,
            bekommen sie eine Nachricht – darin steht nur, dass sich Termine geändert haben.
          </li>
          <li>
            Texte und Termine speicherst du mit dem Knopf im jeweiligen Abschnitt. Verlässt du die
            Seite vorher, fragt das Portal nach.
          </li>
          <li>
            Der Planer ersetzt nicht das Merkblatt deiner Kammer. Dort stehen die Regeln, die für
            deine Prüfung gelten. Den Link findest du oben rechts im Planer, wenn deine Ausbilder
            einen hinterlegt haben.
          </li>
          <li>
            Deine Ausbilder können den Planer ergänzen. Dann kommt zum Beispiel ein Punkt in einer
            Checkliste dazu, und „16 von 16“ wird zu „16 von 17“. Oben im Planer steht dann „Dein
            Planer wurde ergänzt“ mit den neuen Punkten; sie tragen die Marke „neu“, bis du „Als
            gesehen merken“ wählst. Deine Haken und Texte bleiben.
          </li>
          <li>
            Nimmt dein Ausbilder die Freischaltung zurück, verschwindet der Planer aus dem Menü.
            Deine Eintragungen bleiben gespeichert und sind wieder da, wenn er ihn erneut
            freischaltet.
          </li>
          <li>
            Dein Beruf hat keinen Planer im Menü? Dann gibt es für ihn noch keinen, oder er ist für
            dich nicht freigeschaltet. Frag deinen Ausbilder.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'anleitungen',
    titel: 'Anleitungen für alle Berufe lesen',
    gruppe: 'Lernen und Prüfung',
    inhalt: (
      <>
        <p>
          Unter <Link zu="/anleitungen">Lernen</Link> kann es einen Bereich geben, der für alle
          Berufe gleich ist – zum Beispiel „Arbeiten und Prüfung“ mit Anleitungen zum strukturierten
          Arbeiten, zur Vorbereitung auf eine Prüfung und zum Prüfungstag. Du liest dort nur. Es
          gibt ihn, wenn dein Ausbilder ihn eingeschaltet hat.
        </p>
        <h3>So geht's</h3>
        <ol className="schritte">
          <li>
            Öffne „Lernen“. Hast du ein Lernmodul für deinen Beruf, steht der Bereich oben in der
            Auswahl an letzter Stelle – neben „Themenfelder“, „Kompendium“ und „Üben“. Hast du
            keins, landest du direkt dort.
          </li>
          <li>
            Wähle eine Anleitung. Sie ist in Abschnitte geteilt; jeder Abschnitt hat kurze
            Stichpunkte und einen Merksatz.
          </li>
          <li>
            Unter „Zum Vertiefen“ stehen längere Stücke – zum Beispiel ein Vorgehen in Schritten
            oder eine Checkliste. Mit „Anzeigen“ klappst du sie auf.
          </li>
          <li>
            Am PC wechselst du links zwischen den Anleitungen und springst zu einem Abschnitt. Am
            Handy geht das über die Zeile „Inhalt“ oben; sie bleibt beim Rollen stehen.
          </li>
        </ol>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>
            Hier gibt es keine Ampel, keine Notizen, kein Üben und keine Abzeichen. Es wird nichts
            über dich gespeichert – auch nicht, was du gelesen hast.
          </li>
          <li>Die Checklisten sind zum Lesen gedacht. Abhaken kannst du sie nicht.</li>
          <li>
            Die Anleitungen gelten für alle Berufe und sind deshalb allgemein gehalten. Was in
            deiner Prüfung genau gilt – Termine, Hilfsmittel, Regeln –, steht in deiner Einladung.
            Frag im Zweifel deinen Ausbilder oder die zuständige Stelle.
          </li>
          <li>Woher die Texte stammen und von wann sie sind, steht unten auf jeder Seite.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'stand',
    titel: 'Was bedeutet der Stand eines Berichts?',
    gruppe: 'Berichtsheft',
    inhalt: (
      <>
        <p>
          Jeder Bericht hat einen Stand. Er steht als farbige Marke am Bericht und sagt dir, wer
          gerade am Zug ist.
        </p>
        <h3>Begriffe</h3>
        <dl className="begriffe">
          <Begriff wort="fehlt">Für diese Woche hast du noch nichts geschrieben.</Begriff>
          <Begriff wort="Entwurf">
            Du hast angefangen und gespeichert. Nur du siehst den Bericht. Er ist noch nicht
            abgegeben.
          </Begriff>
          <Begriff wort="eingereicht">
            Du hast den Bericht abgegeben. Jetzt ist dein Ausbilder dran. Solange er nicht
            unterschrieben hat, kannst du den Bericht zurückziehen und ändern.
          </Begriff>
          <Begriff wort="zurückgegeben">
            Dein Ausbilder möchte, dass du etwas änderst. Der Grund steht oben im Bericht. Ändere
            ihn und reiche ihn noch einmal ein. Das ist normal und kein Drama.
          </Begriff>
          <Begriff wort="abgezeichnet">
            Dein Ausbilder hat unterschrieben. Der Bericht ist fertig und lässt sich nicht mehr
            ändern.
          </Begriff>
        </dl>
      </>
    ),
  },
  DRUCKEN('azubi'),
  {
    id: 'konto',
    titel: 'Dein Konto und deine Unterschrift',
    gruppe: 'Konto und Nachrichten',
    inhalt: (
      <>
        <p>
          Unter <Link zu="/konto">Konto</Link> (im Menü an deinem Namen, am Handy unter „Mehr“)
          steht alles, was nur dich betrifft:
        </p>
        <h3>Begriffe</h3>
        <dl className="begriffe">
          <Begriff wort="Meine Ausbildung">
            Beruf, Berufsschule, Ausbildungszeit, Wochenstunden, die Form deines Berichtshefts und
            Prüfungstermine. Das trägt dein Ausbilder ein. Stimmt etwas nicht, sag ihm Bescheid.
          </Begriff>
          <Begriff wort="Unterschrift">
            Du unterschreibst einmal unter „Konto“ mit dem Finger, einem Stift oder der Maus – oder
            wählst „Unterschrift aus meinem Namen erzeugen“, dann schreibt das Portal deinen Namen
            als Unterschrift (das geht auch nur mit der Tastatur). Diese Unterschrift kommt unter
            jeden Bericht, den du einreichst. Ohne sie kannst du nicht einreichen. Änderst du sie
            später, behalten alte Berichte die alte Unterschrift.
          </Begriff>
          <Begriff wort="Kalender abonnieren">
            Dein Plan im eigenen Kalender. Mehr dazu im Kapitel „Kalender abonnieren“.
          </Begriff>
          <Begriff wort="Benachrichtigungen">
            Ob du zusätzlich zur Glocke eine Nachricht per Teams oder E-Mail bekommst. Mehr dazu im
            Kapitel „Benachrichtigungen per Teams und E-Mail“.
          </Begriff>
          <Begriff wort="Darstellung">Hell, dunkel oder automatisch wie dein Gerät.</Begriff>
          <Begriff wort="Begleiter">
            Eine kleine Figur, die dich durch die Ausbildung begleitet – freiwillig. Hier stellst du
            auch ein, woran sie dich erinnert. Mehr dazu im Kapitel „Dein Begleiter“.
          </Begriff>
        </dl>
        <p>
          Angemeldet wirst du mit deinem Microsoft-Konto. Ein eigenes Passwort für das Portal gibt
          es nicht.
        </p>
      </>
    ),
  },
  {
    id: 'begleiter',
    titel: 'Dein Begleiter',
    gruppe: 'Konto und Nachrichten',
    inhalt: (
      <>
        <p>
          Der Begleiter ist eine kleine Figur, die dich durch die Ausbildung begleitet – einfach zum
          Spaß. Du suchst dir eine von fünf Figuren aus und gibst ihr einen Namen. Er ist
          freiwillig: Du kannst ihn jederzeit aus- und wieder einschalten.
        </p>
        <h3>So geht's</h3>
        <ol className="schritte">
          <li>
            Nach der Führung fragt dich das Portal einmal, ob du einen Begleiter willst. Wähle
            „Begleiter aussuchen“. Später geht das unter <Link zu="/konto">Konto</Link> bei
            „Begleiter“.
          </li>
          <li>
            Wähle Eule, Fuchs, Roboter, Biber oder Pinguin und gib der Figur einen Namen (höchstens
            20 Zeichen).
          </li>
          <li>Wähle „Begleiter einschalten“. Ab jetzt ist er da.</li>
          <li>
            Tippe auf die Figur: Es öffnet sich „Mein Begleiter“ mit allem, was er schon hat. Dort
            änderst du auch Figur und Namen oder schaltest ihn aus.
          </li>
        </ol>
        <h3>Wo du ihn findest</h3>
        <ul className="punkte">
          <li>
            Am PC und am Tablet im Querformat sitzt er unten rechts in der Ecke. An der Figur ist
            ein kleiner runder Knopf (am PC erscheint er, wenn du mit der Maus darüberfährst). Damit
            klappst du den Begleiter ein, bis nur noch der Kopf zu sehen ist.
          </li>
          <li>
            Am Handy und am Tablet im Hochformat steht sein Kopf oben in der Kopfzeile neben der
            Glocke. Was er sagt, erscheint darunter.
          </li>
        </ul>
        <h3>Woran er dich erinnert</h3>
        <p>
          Dein Begleiter erinnert dich an Dinge, die anstehen. Die Erinnerung bleibt als Sprechblase
          stehen, bis du sie schließt. Ein Knopf daran führt dich gleich zur passenden Seite.
        </p>
        <ul className="punkte">
          <li>Der Bericht dieser Woche ist noch nicht eingereicht (ab Donnerstag).</li>
          <li>Berichte aus vergangenen Wochen fehlen, oder ein Bericht kam zurück.</li>
          <li>Deine Unterschrift fehlt – ohne sie kannst du keinen Bericht einreichen.</li>
          <li>Die Berufsschule beginnt (am letzten Arbeitstag davor und am Wochenende davor).</li>
          <li>Ein Firmentermin steht in zwei Tagen an.</li>
          <li>
            Ein Termin für deine Prüfung steht an: eine Woche und einen Tag vorher. Dazu zählen auch
            die Termine aus deinem Planer.
          </li>
          <li>Dein genehmigter Urlaub beginnt am nächsten Arbeitstag.</li>
          <li>
            Pflanzen in deinem Regal haben Durst – nur, wenn du im Game Vault den Pflanzenkalender
            hast (einmal in der Woche).
          </li>
        </ul>
        <p>
          Unter <Link zu="/konto">Konto</Link> bei „Begleiter“ schaltest du jede dieser Erinnerungen
          einzeln aus.
        </p>
        <h3>Begriffe</h3>
        <dl className="begriffe">
          <Begriff wort="Zubehör">
            Dein Begleiter bekommt mit der Zeit neun Teile – zum Beispiel einen Ausweis, eine Mütze
            oder ein Werkzeug. Er behält alles. Welche Teile noch kommen, bleibt eine Überraschung.
          </Begriff>
          <Begriff wort="Neues Teil">
            Kommt ein Teil dazu, zeigt es dir der Begleiter einmal mit einer kurzen Animation. Mit
            „Weiter geht’s“ oder Escape schließt du sie. Unter „Mein Begleiter“ kannst du jedes Teil
            mit „Ansehen“ noch einmal abspielen.
          </Begriff>
          <Begriff wort="Sprechblase">
            Manchmal sagt der Begleiter etwas: einen Gruß am Tag oder einen Satz, wenn du einen
            Bericht eingereicht oder Urlaub beantragt hast. Die Blase verschwindet von selbst.
          </Begriff>
          <Begriff wort="Erinnerung">
            Ein Hinweis auf etwas, das ansteht – zum Beispiel „Der Bericht für diese Woche ist noch
            nicht eingereicht“. Sie ersetzt an dem Tag den Gruß.
          </Begriff>
        </dl>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>
            <strong>Deinen Begleiter siehst nur du.</strong> Weder dein Ausbilder noch deine
            Ausbildungsbeauftragten noch der Super-Admin sehen, ob du einen hast, welche Figur es
            ist oder wie er heißt.
          </li>
          <li>
            Das Zubehör hängt nur an der Zeit: Die neun Teile verteilen sich gleichmäßig über deine
            Ausbildungszeit – bei drei Jahren kommt alle vier Monate eines. Das letzte, der
            Abschlusshut, kommt zum Ende deiner Ausbildung.
          </li>
          <li>
            Wie viel du im Portal machst, spielt keine Rolle. Es gibt keine Punkte, keine Serien und
            keinen Vergleich mit anderen.
          </li>
          <li>
            Du bekommst höchstens eine Erinnerung am Tag, und jede nur einmal. Stehen mehrere Dinge
            an, kommt das Wichtigste zuerst, das Nächste am Tag darauf. Ans Lernen erinnert er dich
            nie.
          </li>
          <li>
            Die Erinnerungen entstehen aus dem, was du im Portal ohnehin siehst. Niemand sonst
            erfährt davon. Welche du schon gesehen hast, merkt sich nur dein Browser – an einem
            anderen Gerät kann dieselbe Erinnerung deshalb noch einmal kommen.
          </li>
          <li>
            Verlass dich nicht allein darauf: Die Erinnerung kommt nur, wenn du das Portal öffnest.
            Was ansteht, steht immer auch im Ausbildungsplan und im Berichtsheft.
          </li>
          <li>
            Schaltest du ihn erst später ein, bekommt er alle Teile, die bis dahin fällig waren, auf
            einmal.
          </li>
          <li>
            Sind Beginn und Ende deiner Ausbildung noch nicht eingetragen, gibt es noch kein
            Zubehör. Das trägt dein Ausbilder ein.
          </li>
          <li>
            Hast du an deinem Gerät „Bewegung reduzieren“ eingestellt, bewegt sich der Begleiter
            nicht. Neue Teile siehst du dann als ruhiges Bild. Töne macht er nie.
          </li>
          <li>
            Ist der Abschnitt „Dein Begleiter“ unter „Konto“ gesperrt, ist der Begleiter für euer
            ganzes Portal ausgeschaltet. Das entscheidet, wer das Portal betreibt.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'fragen',
    titel: 'Häufige Fragen',
    gruppe: 'Hilfe',
    inhalt: (
      <>
        <p>Kurze Antworten auf das, was am häufigsten gefragt wird.</p>
        <dl className="begriffe breit">
          <Begriff wort="Ich habe Wochen vergessen. Was jetzt?">
            Schreib sie nach – die fehlenden Wochen stehen im Berichtsheft unter „Fehlt“. Je früher,
            desto leichter erinnerst du dich.
          </Begriff>
          <Begriff wort="Ich habe einen Fehler eingereicht.">
            Öffne den Bericht und wähle „Zurückziehen“. Das geht, solange er nicht abgezeichnet ist.
            Danach bitte deinen Ausbilder, die Abzeichnung aufzuheben.
          </Begriff>
          <Begriff wort="Ich war die ganze Woche krank oder im Urlaub.">
            Schreib trotzdem einen Bericht: Trag die Tage unter „Abwesenheit“ ein und reiche ihn
            ein. Genehmigter Urlaub steht dort schon. Warst du krank, wählst du „Abwesend“ – einen
            Grund musst du nicht nennen, und in den Hinweis gehört nichts zu deiner Gesundheit.
          </Begriff>
          <Begriff wort="„Einreichen“ geht nicht.">
            Meist fehlt die Unterschrift. Hinterlege sie unter „Konto“. Außerdem müssen Stunden
            eingetragen sein.
          </Begriff>
          <Begriff wort="Kann ich meine Unterschrift ändern?">
            Ja, unter „Konto“. Schon unterschriebene Berichte behalten die alte Unterschrift.
          </Begriff>
          <Begriff wort="Wer sieht meine Berichte?">
            Du, deine Ausbilder und die Ausbildungsbeauftragten, denen du zugeteilt bist. Andere
            Azubis sehen sie nicht.
          </Begriff>
          <Begriff wort="Ich brauche das Berichtsheft auf Papier.">
            Im Berichtsheft „Berichtsheft drucken …“ wählen: Dort druckst du es oder lädst es als
            PDF herunter.
          </Begriff>
          <Begriff wort="Ich komme nicht weiter.">
            Frag deinen Ausbilder oder deine Ausbildungsbeauftragten. Wenn die Anmeldung nicht
            klappt, hilft die IT deines Betriebs.
          </Begriff>
        </dl>
      </>
    ),
  },
  KALENDER('azubi'),
  GLOCKE('azubi'),
  BENACHRICHTIGUNGEN('azubi'),
  PROFILBILD('azubi'),
  GERAETE('azubi'),
  FEHLER('azubi'),
  BARRIEREFREIHEIT,
  APP,
  BEDIENUNG,
];

const BETREUUNG = (rolle: 'ausbilder' | 'beauftragter'): Kapitel[] => [
  {
    id: 'aufgabe',
    titel:
      rolle === 'ausbilder'
        ? 'Deine Aufgaben im Portal'
        : 'Deine Aufgaben als Ausbildungsbeauftragte/r',
    gruppe: 'Erste Schritte',
    inhalt:
      rolle === 'ausbilder' ? (
        <>
          <p>
            Du richtest Azubis ein, planst ihre Ausbildung, liest ihre Berichte und zeichnest sie
            ab.
          </p>
          <p>
            <strong>Du siehst deine Azubis</strong> – also die, bei denen du im Profil als
            zuständiger Ausbilder eingetragen bist. Dazu kommen Azubis ohne Ausbilder und Azubis,
            die du für einen Zeitraum vertrittst. Mehr dazu im Kapitel „Meine Azubis, Übernehmen,
            Vertretung“.
          </p>
        </>
      ) : (
        <>
          <p>
            Du betreust Azubis, solange sie in deinem Bereich sind. Du liest ihre Berichte,
            zeichnest sie ab oder gibst sie zurück und kannst ihnen Aufgaben und Notizen in den Plan
            schreiben.
          </p>
          <p>
            Du siehst nur Azubis, die dir der Ausbilder zugewiesen hat – solange die Zuweisung
            läuft. Abzeichnen kannst du Berichte der Wochen, in denen die Zuweisung gilt. Ist sie
            beendet, steht der Azubi unter <Link zu="/azubis">Azubis</Link> bei „Frühere Azubis“: Du
            liest dann noch die Berichte der Wochen aus deiner Zeit und zeichnest sie ab. Profil,
            Plan, Urlaub und spätere Berichte siehst du nicht mehr.
          </p>
        </>
      ),
  },
  {
    id: 'unterschrift',
    titel: 'Einmalig: Unterschrift hinterlegen',
    gruppe: 'Erste Schritte',
    inhalt: (
      <p>
        Unter <Link zu="/konto">Konto</Link> im Feld „Unterschrift“ unterschreiben – oder
        „Unterschrift aus meinem Namen erzeugen“ wählen (geht auch nur mit der Tastatur). Ohne
        hinterlegte Unterschrift lässt sich nichts abzeichnen. Beim Abzeichnen wird eine Kopie am
        Bericht gespeichert; eine spätere Änderung verändert alte Berichte nicht.
      </p>
    ),
  },
  {
    id: 'abzeichnen',
    titel: 'Berichte lesen, abzeichnen, zurückgeben',
    gruppe: 'Berichtsheft',
    inhalt: (
      <>
        <p>
          Azubis reichen ihre Berichte ein. Du liest sie und zeichnest sie ab – oder gibst sie mit
          einem Hinweis zurück.
        </p>
        <h3>So geht's</h3>
        <ol className="schritte">
          <li>
            Unter <Link zu="/abzeichnen">Abzeichnen</Link> stehen alle eingereichten Berichte, die
            auf dich warten. Die Startseite zeigt die Anzahl.
          </li>
          <li>
            Zum Lesen die Woche öffnen. Hat der Azubi Fotos oder Dateien angehängt, stehen sie unter
            dem Bericht bei „Fotos und Dateien“: Bilder öffnen sich mit einem Klick in einem neuen
            Fenster, andere Dateien lädst du herunter. Im Ausdruck und im PDF stehen sie nicht.
          </li>
          <li>
            <strong>Abzeichnen</strong> bestätigt den Bericht mit deiner Unterschrift. Mehrere
            Berichte lassen sich in der Liste anhaken und gemeinsam abzeichnen.
          </li>
          <li>
            <strong>Zurückgeben</strong> braucht einen Kommentar. Schreib konkret, was fehlt – der
            Azubi sieht den Text oben im Bericht und reicht danach erneut ein.
          </li>
          <li>
            Mit <strong>← KW</strong> und <strong>KW →</strong> über dem Bericht blätterst du zur
            Woche davor oder danach. Oben wechselst du zu einem anderen Azubi – du landest in
            derselben Woche.
          </li>
        </ol>
        <p>
          Ein abgezeichneter Bericht ist gesperrt.{' '}
          {rolle === 'ausbilder'
            ? 'Du kannst die Abzeichnung mit Begründung aufheben; der Bericht geht dann zurück an den Azubi.'
            : 'Aufheben kann die Abzeichnung nur ein Ausbilder.'}
        </p>
        <p>
          <strong>Eingelesen:</strong> So markiert sind alte Berichte, die der Azubi aus einer PDF
          oder einem Text eingelesen hat. Bei einer PDF hängt die Originalseite unter „Fotos und
          Dateien“ – vergleich den Bericht damit, bevor du abzeichnest.
        </p>
        <p className="leise klein">
          Hinweis für Rückmeldungen: Viele Azubis schreiben zum ersten Mal Berichte. Ein Beispiel
          („Schreib dazu, womit du gearbeitet hast“) hilft mehr als „zu ungenau“.
        </p>
      </>
    ),
  },
  {
    id: 'plan',
    titel: 'Den Ausbildungsplan eines Azubis bearbeiten',
    gruppe: 'Ausbildungsplan',
    inhalt: (
      <>
        <p>
          Über <Link zu="/azubis">Azubis</Link> den Azubi öffnen, dann den Reiter „Ausbildungsplan“.
          Oben stehen diese und die nächste Woche, links unter „Inhalt“ die Übersicht über die
          Ausbildungsjahre (am Handy die Zeile „Inhalt“ oben), rechts alle Kalenderwochen.
        </p>
        <h3>Gut zu wissen</h3>
        {rolle === 'ausbilder' ? (
          <ul className="punkte">
            <li>
              Die Seite zeigt von sich aus das laufende Ausbildungsjahr ab dieser Woche. Andere
              Jahre klappst du mit „Anzeigen“ auf, vergangene Wochen über „… vergangene Wochen
              anzeigen“. Ein Sprung aus der Übersicht oder der Zeitleiste klappt die Stelle von
              selbst auf; beim Drucken steht der ganze Plan da.
            </li>
            <li>
              Mit „+“ an einer Woche oder „Eintrag hinzufügen“ legst du Schulblöcke, Einsätze,
              Aufgaben und Notizen an. Ein Eintrag kann über mehrere Wochen gehen. Schulblöcke
              gelten taggenau vom ersten bis zum letzten Schultag, alles andere für ganze Wochen.
            </li>
            <li>
              Bei Einsätzen und Aufgaben kannst du eine zuständige Person wählen. Ist es ein
              Ausbildungsbeauftragter, lässt er sich beim Speichern gleich für den Zeitraum
              zuweisen.
            </li>
            <li>
              Was immer wieder vorkommt, fügst du als{' '}
              <Link zu="/planung/bausteine">Planbaustein</Link> ein; was für mehrere Azubis gleich
              ist, trägst du in der <Link zu="/planung/sammelplanung">Sammelplanung</Link> ein. Mehr
              dazu im Kapitel „Planung“.
            </li>
            <li>
              Azubis können eigene Aufgaben und Notizen eintragen. Diese sind mit „vom Azubi
              eingetragen“ gekennzeichnet; du kannst sie ändern.
            </li>
            <li>
              Azubis können sich außerdem private <strong>Termine</strong> eintragen (zum Beispiel
              eine JAV-Sitzung). Diese sieht nur der Azubi selbst – du siehst sie nicht, auch nicht
              in Jahreskalender, Glocke oder Kalender-Abo.
            </li>
          </ul>
        ) : (
          <ul className="punkte">
            <li>
              Während deiner Zuweisung kannst du Aufgaben (mit Unteraufgaben) und Notizen eintragen,
              ändern und löschen.
            </li>
            <li>Schulblöcke und Einsätze plant der Ausbilder.</li>
          </ul>
        )}
        <p>
          Der <Link zu="/jahreskalender">Jahreskalender</Link> zeigt{' '}
          {rolle === 'ausbilder' ? 'deine' : 'alle dir zugewiesenen'} Azubis untereinander über ein
          ganzes Jahr: Schule, Einsätze und Urlaub.
        </p>
      </>
    ),
  },
  {
    id: 'urlaub',
    titel: 'Urlaubsanträge bestätigen und genehmigen',
    gruppe: 'Urlaub',
    inhalt: (
      <>
        <p>
          Azubis beantragen ihren Urlaub im Portal. Unter <Link zu="/urlaub">Urlaub</Link> (am Handy
          unter „Mehr“) stehen alle Anträge{' '}
          {rolle === 'ausbilder' ? 'deiner' : 'der dir zugewiesenen'} Azubis. Eine Zahl am Menüpunkt
          und eine Kachel auf der Startseite zeigen, wie viele auf dich warten.
        </p>
        <p>Der Ablauf hat zwei Stufen:</p>
        <h3>So geht's</h3>
        <ol className="schritte">
          <li>
            <strong>Bestätigen:</strong> Alle, denen der Azubi im Urlaubszeitraum zugewiesen ist,
            bestätigen den Antrag – Ausbildungsbeauftragte und Ausbilder als Vertretung. Sind
            mehrere von Hand zugewiesen, müssen alle bestätigen. Ist der Azubi in einer Abteilung
            eingesetzt, genügt aus dieser Abteilung eine Bestätigung – von einem Beauftragten oder
            der Stellvertretung.
          </li>
          <li>
            <strong>Genehmigen:</strong> Danach entscheidet der zuständige Ausbilder endgültig. Ist
            im Zeitraum niemand zugewiesen, liegt der Antrag sofort bei ihm.
          </li>
        </ol>
        <h3>Begriffe</h3>
        <dl className="begriffe">
          <Begriff wort="Urlaub bestätigen">
            {rolle === 'ausbilder'
              ? 'Nur, wenn du dem Azubi als Vertretung zugewiesen bist.'
              : 'Deine Zustimmung.'}{' '}
            Sie lässt sich nicht zurücknehmen.
          </Begriff>
          {rolle === 'ausbilder' && (
            <Begriff wort="Urlaub genehmigen">
              Die endgültige Entscheidung. Steht noch eine Bestätigung aus, fragt das Portal nach,
              ob du trotzdem genehmigen willst – so bleibt kein Antrag liegen, wenn jemand fehlt. Im
              Verlauf steht dann, dass ohne diese Bestätigung entschieden wurde.
            </Begriff>
          )}
          <Begriff wort="Antrag ablehnen …">
            Geht in beiden Stufen, immer mit Begründung. Der Azubi liest sie.
          </Begriff>
          {rolle === 'ausbilder' && (
            <Begriff wort="Urlaub stornieren …">
              Hebt einen genehmigten Urlaub wieder auf, mit Begründung. Der Zeitraum ist danach
              wieder frei.
            </Begriff>
          )}
          <Begriff wort="Hinweise am Antrag">
            Das Portal warnt, wenn im Zeitraum Berufsschule oder eine Prüfung liegt oder die Tage
            laut Urlaubskonto nicht reichen. Es sperrt nichts – die Entscheidung liegt bei euch.
          </Begriff>
          <Begriff wort="Verlauf">Wer wann was getan hat, klappt an jedem Antrag auf.</Begriff>
        </dl>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>
            Gezählt werden Arbeitstage: Montag bis Freitag ohne die Feiertage des Bundeslands, das
            der Super-Admin für den Betrieb eingetragen hat. Halbe Tage gibt es nicht.
          </li>
          <li>
            Ein Klick auf den Namen zeigt das Urlaubskonto des Azubis: Anspruch, genehmigt,
            beantragt, frei.
            {rolle === 'ausbilder'
              ? ' Den Anspruch trägst du im Profil des Azubis unter „Urlaubstage im Jahr“ ein.'
              : ' Den Anspruch trägt der Ausbilder im Profil ein.'}{' '}
            Resturlaub aus dem Vorjahr kennt das Portal nicht.
          </li>
          <li>
            Genehmigter Urlaub steht von selbst im Jahreskalender, im Bericht der Woche (als
            Abwesenheit) und im abonnierten Kalender des Azubis. Beantragter Urlaub steht im
            Jahreskalender gestreift.
          </li>
          <li>
            In der Glocke steht, wenn ein Antrag gestellt, bestätigt oder zurückgezogen wurde.
          </li>
          <li>
            <strong>Mail an die Personalstelle:</strong> Nach der Genehmigung und nach einer
            Stornierung schickt das Portal von selbst eine kurze Mail an die Personalstelle – mit
            Name, Zeitraum, Arbeitstagen und wer bestätigt und entschieden hat. Sie trägt oben
            „Ausbildungsportal“, den Namen und das Logo eures Betriebs. Die Mail beginnt mit „Guten
            Tag“ – oder mit der Anrede, die ein Ausbilder in den Stammdaten eingetragen hat, zum
            Beispiel „Hallo Kim“. Die Bemerkung des Azubis und die Begründung einer Stornierung
            stehen nicht darin.{' '}
            {rolle === 'ausbilder'
              ? 'Adresse und Anrede trägt der Super-Admin ein; die Adresse siehst du in den Stammdaten. Kommt die Mail nicht raus, gilt die Genehmigung trotzdem: Am Antrag steht dann der Grund und der Knopf „Mail an die Personalstelle senden“.'
              : 'Darum kümmert sich der Ausbilder.'}
          </li>
          <li>
            Die Bemerkung des Azubis ist freiwillig. Bitte keine Gründe verlangen – erst recht keine
            zur Gesundheit.
          </li>
          <li>Krankmeldungen laufen nicht über das Portal.</li>
        </ul>
      </>
    ),
  },
  ...(rolle === 'ausbilder'
    ? ([
        {
          id: 'einsatzwuensche',
          titel: 'Einsatzwünsche entscheiden',
          gruppe: 'Ausbildungsplan',
          inhalt: (
            <>
              <p>
                Azubis können sich einen Einsatz in einer Abteilung wünschen. Unter{' '}
                <Link zu="/planung/einsatzwuensche">Planung → Einsatzwünsche</Link> (am Handy unter
                „Mehr“) stehen die offenen Wünsche deiner Azubis. Die Zahl am Menüpunkt zeigt, wie
                viele auf dich warten.
              </p>
              <h3>So geht's</h3>
              <ol className="schritte">
                <li>Lies Abteilung, Zeitraum und – falls angegeben – den Grund.</li>
                <li>
                  Achte auf die Hinweise: Das Portal warnt, wenn sich der Wunsch mit einem
                  Schulblock, einem anderen Einsatz oder Urlaub überschneidet.
                </li>
                <li>Pass bei Bedarf den Zeitraum an.</li>
                <li>„Einsatz genehmigen“ – oder „Wunsch ablehnen“ mit einer Begründung.</li>
              </ol>
              <h3>Begriffe</h3>
              <dl className="begriffe">
                <Begriff wort="Einsatz genehmigen">
                  Legt einen Einsatz in der Abteilung im Ausbildungsplan an. Die Beauftragten der
                  Abteilung sind dann wie bei jedem Einsatz für diese Zeit zugewiesen.
                </Begriff>
                <Begriff wort="Wunsch ablehnen">
                  Geht nur mit Begründung. Der Azubi liest sie.
                </Begriff>
              </dl>
              <h3>Gut zu wissen</h3>
              <ul className="punkte">
                <li>
                  <strong>Entscheiden kann nur, wer den Azubi betreut</strong> – als zuständiger
                  Ausbilder, bei Azubis ohne Ausbilder oder mit Gesamtsicht. Ausbildungsbeauftragte
                  sehen Wünsche nicht, auch nicht in der Glocke.
                </li>
                <li>Der Grund des Azubis bleibt beim Wunsch. Im Plan steht nur der Einsatz.</li>
                <li>
                  Den genehmigten Einsatz änderst oder löschst du wie jeden anderen im
                  Ausbildungsplan.
                </li>
                <li>Entscheidungen der letzten 90 Tage stehen unten zum Aufklappen.</li>
              </ul>
            </>
          ),
        },
        {
          id: 'zeitleiste',
          titel: 'Die Zeitleiste eines Azubis',
          gruppe: 'Azubis betreuen',
          inhalt: (
            <>
              <p>
                Die Zeitleiste zeigt die ganze Ausbildung eines Azubis als Wasserfall: je Zeile ein
                Einsatz, ein Schulblock, ein Urlaub oder eine Prüfung, der Reihe nach. Du findest
                sie bei jedem Azubi als Reiter „Zeitleiste“ neben Profil, Ausbildungsplan,
                Berichtsheft und Urlaub.
              </p>
              <h3>So geht's</h3>
              <ol className="schritte">
                <li>
                  Tippe auf der Karte des Azubis (Startseite oder „Azubis“) auf „Zeitleiste“ – oder
                  wähle bei einem Azubi den Reiter „Zeitleiste“.
                </li>
                <li>Mit „Zeigen“ blendest du Einsätze, Schulblöcke oder Urlaub aus und ein.</li>
                <li>
                  Mit „Zoom“ siehst du einen kürzeren Zeitraum genauer: ganze Ausbildung, ein Jahr,
                  ein Halbjahr oder ein Quartal. Danach steht „heute“ in der Mitte; seitlich
                  schiebst du weiter.
                </li>
                <li>Ein Klick auf eine Zeile öffnet die Woche im Ausbildungsplan.</li>
              </ol>
              <h3>Begriffe</h3>
              <dl className="begriffe">
                <Begriff wort="Grün">Einsatz.</Begriff>
                <Begriff wort="Violett">Schulblock.</Begriff>
                <Begriff wort="Gelb">Genehmigter Urlaub.</Begriff>
                <Begriff wort="Rote Raute">Prüfung aus dem Profil.</Begriff>
                <Begriff wort="Rote Linie">Heute.</Begriff>
              </dl>
              <h3>Gut zu wissen</h3>
              <ul className="punkte">
                <li>
                  Die Zeitleiste ist nur zum Lesen und nur für Ausbilder. Geplant wird im
                  Ausbildungsplan.
                </li>
                <li>
                  Einsatzwünsche stehen hier nicht. Ein genehmigter Wunsch ist ein Einsatz wie jeder
                  andere.
                </li>
                <li>
                  Gestrichelte Linien trennen die Ausbildungsjahre. Die Namen links bleiben stehen,
                  wenn du seitlich schiebst.
                </li>
              </ul>
            </>
          ),
        },
      ] satisfies Kapitel[])
    : []),
  {
    id: 'erinnerungen',
    titel: 'Erinnerungen an Azubis setzen',
    gruppe: 'Azubis betreuen',
    inhalt: (
      <>
        <p>
          Mit Erinnerungen merkst du dir, was du für einen Azubi vorbereiten willst – zum Beispiel
          Arbeitsplatz und Zugang eine Woche, bevor er{' '}
          {rolle === 'beauftragter' ? 'in deine Abteilung kommt' : 'in eine Abteilung wechselt'}. Du
          findest sie unter <Link zu="/erinnerungen">Erinnerungen</Link> (
          {rolle === 'beauftragter'
            ? 'am Handy unter „Mehr“'
            : 'unter „Planung“, am Handy unter „Mehr“'}
          ).
        </p>
        <h3>So geht's</h3>
        <ol className="schritte">
          <li>Wähl den Azubi.</li>
          <li>
            Wähl „Vor einem Einsatz“ und dann den Einsatz und wie viele Tage vorher – oder „An einem
            Tag“ und ein Datum.
          </li>
          <li>
            Schreib dazu, woran du erinnert werden willst, und tippe auf „Erinnerung anlegen“.
          </li>
          <li>
            Ist die Erinnerung fällig, steht sie oben unter „Fällig“ und in der Glocke. Hak sie ab,
            wenn du fertig bist.
          </li>
        </ol>
        <h3>Begriffe</h3>
        <dl className="begriffe">
          <Begriff wort="Vor einem Einsatz">
            Die Erinnerung hängt am Beginn des Einsatzes. Wird der Einsatz verschoben, wandert sie
            mit.
          </Begriff>
          <Begriff wort="Fällig">
            Der Tag ist erreicht und die Erinnerung noch nicht abgehakt. Die Zahl am Menüpunkt
            zeigt, wie viele fällig sind.
          </Begriff>
          <Begriff wort="Erledigt">
            Abgehakt. Ein zweiter Haken öffnet sie wieder. Nach 90 Tagen löscht das Portal erledigte
            Erinnerungen.
          </Begriff>
        </dl>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>
            <strong>Nur du siehst deine Erinnerungen</strong> – weder der Azubi noch{' '}
            {rolle === 'beauftragter' ? 'die Ausbilder' : 'andere Ausbilder oder Beauftragte'} noch
            der Super-Admin.
          </li>
          <li>
            Wählen kannst du die Azubis, die du gerade siehst
            {rolle === 'beauftragter'
              ? ' – und schon vorher die, die über einen Einsatz in deiner Abteilung zu dir kommen. Dann stehen zur Auswahl nur diese Einsätze.'
              : '.'}
          </li>
          <li>
            Hast du Benachrichtigungen für den Ausbildungsplan per Teams oder E-Mail gewählt, kommt
            dort nur „Eine deiner Erinnerungen ist fällig“ – ohne Namen und ohne Text.
          </li>
          <li>
            Wird der Einsatz gelöscht oder siehst du den Azubi nicht mehr, bleibt die Erinnerung mit
            dem zuletzt errechneten Tag stehen.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'abteilungen',
    titel: 'Abteilungen und Einsätze',
    gruppe: 'Azubis betreuen',
    inhalt: (
      <>
        <p>
          Azubis durchlaufen Abteilungen. Im Portal ist eine Abteilung ein Name mit den Menschen,
          die dort für Azubis da sind: den <strong>Beauftragten</strong> und – freiwillig – einer{' '}
          <strong>Stellvertretung</strong>. Hinterlegen lassen sich Ausbildungsbeauftragte und
          Ausbilder.
        </p>
        {rolle === 'ausbilder' ? (
          <>
            <h3>Abteilung anlegen</h3>
            <ol className="schritte">
              <li>
                Unter <Link zu="/verwaltung/stammdaten/abteilungen">Stammdaten</Link> im Reiter
                „Abteilungen“ auf „Abteilung anlegen“.
              </li>
              <li>Namen eintragen, Beauftragte ankreuzen, auf Wunsch eine Stellvertretung.</li>
              <li>„Abteilung anlegen“.</li>
            </ol>
            <h3>Azubi einer Abteilung zuweisen</h3>
            <ol className="schritte">
              <li>
                Im Ausbildungsplan des Azubis einen Eintrag der Art „Einsatz“ anlegen (oder in der
                Sammelplanung für mehrere Azubis).
              </li>
              <li>
                Im Feld „Abteilung“ die Abteilung wählen. Der Titel wird vorgeschlagen und lässt
                sich ändern. Das Feld „Zuständig“ verschwindet – zuständig sind die Beauftragten der
                Abteilung, sie stehen unter dem Titel.
              </li>
              <li>Zeitraum eintragen und speichern.</li>
            </ol>
          </>
        ) : (
          <p>
            Abteilungen legen die Ausbilder in den Stammdaten an. Sie tragen auch die Einsätze in
            den Ausbildungsplan ein.
          </p>
        )}
        <h3>So sieht es im Plan aus</h3>
        <ul className="punkte">
          <li>
            In der ersten Woche steht über dem Einsatz ein gelber Streifen „Neue Abteilung“ mit der
            Dauer. Die Karte darunter zeigt die Marke „Abteilung“, die Beauftragten und die
            Stellvertretung (heller Kreis) sowie den Fortschritt, zum Beispiel „Woche 1 von 4“.
          </li>
          <li>
            In den folgenden Wochen steht der Einsatz nur noch als eine Zeile mit Fortschritt und
            den Beauftragten.
          </li>
          <li>
            Links im Jahresband sind Wochen in einer Abteilung grün. Darunter steht beim
            aufgeklappten Ausbildungsjahr die Liste „Abteilungen“ in zeitlicher Reihenfolge; ein
            Klick springt zur ersten Woche. Wochen ab heute, in denen weder Abteilung noch Einsatz
            noch Berufsschule steht, erscheinen als „Noch nicht geplant“.
          </li>
          <li>Am Handy und Tablet steht dieselbe Liste zum Aufklappen über den Wochen.</li>
        </ul>
        <h3>Was dann gilt</h3>
        <ul className="punkte">
          <li>
            Für die Dauer des Einsatzes sind die Beauftragten und die Stellvertretung der Abteilung{' '}
            <strong>automatisch zuständig</strong>: Sie sehen den Azubi mit Plan und Berichtsheft,
            zeichnen die Berichte dieser Wochen ab und bestätigen Urlaub. Niemand muss sie eigens
            zuweisen.
          </li>
          <li>Die Stellvertretung ist immer mit zuständig – nicht erst, wenn jemand ausfällt.</li>
          <li>
            Die Zuständigkeit reicht vom Montag der ersten bis zum Sonntag der letzten Woche des
            Einsatzes. Danach bleiben nur die Berichte aus dieser Zeit einsehbar und lassen sich
            noch abzeichnen – Profil, Plan, Urlaub und spätere Berichte nicht mehr.
          </li>
          <li>
            Beim Urlaub genügt aus einer Abteilung eine Bestätigung – von einem Beauftragten oder
            der Stellvertretung.
          </li>
          {rolle === 'ausbilder' && (
            <>
              <li>
                Änderst du den Zeitraum des Einsatzes, die Abteilung oder die Personen der
                Abteilung, ändern sich die Zuweisungen sofort mit. Löschst du den Einsatz, enden
                sie.
              </li>
              <li>
                Im Profil des Azubis stehen diese Zuweisungen unter „Aus Einsätzen in Abteilungen
                (automatisch)“. Zuweisungen von Hand gibt es weiterhin – für alles, was nicht an
                einer Abteilung hängt.
              </li>
              <li>
                Die Personen einer Abteilung ändern kann nur, wer für <strong>alle</strong> Azubis
                zuständig ist, die dort Einsätze haben – oder ein Ausbilder mit Gesamtsicht. Der
                Grund: Wer hinterlegt ist, bekommt Zugriff auf diese Azubis. Sonst sind die Kästchen
                gesperrt, und ein Hinweis erklärt es. Den Namen der Abteilung kann jeder Ausbilder
                ändern.
              </li>
              <li>Eine Abteilung lässt sich erst löschen, wenn kein Einsatz sie mehr verwendet.</li>
              <li>Ein Einsatz ohne Abteilung bleibt möglich, zum Beispiel für einen Lehrgang.</li>
            </>
          )}
        </ul>
      </>
    ),
  },
  {
    id: 'lernansicht',
    titel: 'Lerninhalte ansehen',
    gruppe: 'Lernen und Prüfung',
    inhalt: (
      <>
        <p>
          Unter <Link zu="/lerninhalte">Lerninhalte</Link> (
          {rolle === 'ausbilder' ? 'im Menü „Planung“' : 'am Handy unter „Mehr“'}) liest du, was die
          Azubis im Lernmodul lernen. Du siehst alle Lernmodule, die auf dem Server liegen – auch
          solche, die noch für keinen Beruf eingeschaltet sind.
        </p>
        <h3>Begriffe</h3>
        <dl className="begriffe">
          <Begriff wort="Themenfelder">
            Die Gliederung des Stoffs. Ein Klick öffnet das Themenfeld mit seinen Unterthemen.
          </Begriff>
          <Begriff wort="Cheatsheet">
            Steht an jedem Unterthema offen da: Begriffe, Tabellen, Befehle, Merksatz,
            Prüfungsfrage. Die Unterthemen sind nummeriert und haben je einen eigenen Kasten.
          </Begriff>
          <Begriff wort="Zusatzwissen">Vertiefungen am Ende eines Themenfelds.</Begriff>
          <Begriff wort="Kompendium">
            Alle Bausteine aus allen Cheatsheets zum Suchen und Nachschlagen.
          </Begriff>
        </dl>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>
            Die Ansicht ist nur zum Lesen. Ampel, Notizen und Abzeichen gibt es nur bei den Azubis.
          </li>
          <li>
            <strong>Den Lernstand einzelner Azubis siehst du nicht</strong> – auch nicht, welche
            Abzeichen jemand hat. Er gehört den Azubis allein; so ist es ihnen im Portal zugesagt.
          </li>
          <li>
            {rolle === 'ausbilder'
              ? 'Fällt dir ein Fehler im Stoff auf oder willst du Inhalte ergänzen: Ändere die Dateien und reiche das Paket auf dieser Seite neu ein. Wie das geht, steht im Kapitel „Lerninhalte für einen Beruf erstellen“.'
              : 'Fällt dir ein Fehler im Stoff auf oder willst du Inhalte ergänzen: Wende dich an den zuständigen Ausbilder. Ausbilder können Lerninhalte im Portal einreichen.'}
          </li>
          {rolle === 'ausbilder' && (
            <li>
              Für welchen Beruf ein Lernmodul gilt, stellst du in den Stammdaten am Beruf ein.
            </li>
          )}
        </ul>
      </>
    ),
  },
  {
    id: 'planer-freischalten',
    titel: 'Planer für die Prüfung freischalten',
    gruppe: 'Lernen und Prüfung',
    inhalt: (
      <>
        <p>
          Mit dem Planer plant ein Azubi sein Prüfungsvorhaben selbst – zum Beispiel das
          Abschlussprojekt oder das Gesellenstück: Termine, Checklisten, Zeitplanung, Fragen für das
          Prüfungsgespräch. Den Planer gibt es je Beruf; was er enthält, steht im Inhaltspaket des
          Berufs.{' '}
          {rolle === 'ausbilder'
            ? 'Du schaltest ihn je Azubi frei.'
            : 'Freischalten kann ihn nur ein Ausbilder.'}
        </p>
        {rolle === 'ausbilder' && (
          <>
            <h3>So geht's</h3>
            <ol className="schritte">
              <li>
                Öffne über <Link zu="/azubis">Azubis</Link> das Profil des Azubis.
              </li>
              <li>
                Setz unter „Profil bearbeiten“ bei „Planer für die Prüfung“ den Haken „Planer …
                freischalten“.
              </li>
              <li>
                Wähle „Profil speichern“. Der Azubi bekommt eine Nachricht in der Glocke und findet
                den Planer im Menü.
              </li>
            </ol>
          </>
        )}
        <h3>Begriffe</h3>
        <dl className="begriffe">
          <Begriff wort="Gesperrter Haken">
            Für den Beruf des Azubis gibt es noch keinen Planer. Er gehört als Datei{' '}
            <code>planer.md</code> ins Inhaltspaket des Berufs
            {rolle === 'ausbilder'
              ? ' – wie, steht im Kapitel „Planer für einen Beruf erstellen“'
              : ''}
            . Außerdem muss am Beruf in den Stammdaten ein Lernmodul eingeschaltet sein.
          </Begriff>
          <Begriff wort="Prüfungstermin im Plan">
            Termine, die der Azubi im Planer einträgt, stehen in seinem Ausbildungsplan, im
            Jahreskalender und im abonnierten Kalender – zum Beispiel „Abschlussprojekt:
            Projektantrag abgeben bis“. Ändern kann sie nur der Azubi.
          </Begriff>
        </dl>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>
            <strong>Der Inhalt ist privat für den Azubi.</strong> Du siehst nicht, was er einträgt –
            keinen Titel, keine Haken, keine Stunden, keine Notizen. Auch eine Zusammenfassung gibt
            es nicht. Sichtbar sind für dich nur die Termine im Plan.
          </li>
          <li>
            Trägt der Azubi Termine ein oder ändert sie, steht das in deiner Glocke (und kommt per
            Teams oder E-Mail, wenn du das für „Ausbildungsplan“ eingeschaltet hast). Die Nachricht
            nennt weder Datum noch Inhalt.
          </li>
          {rolle === 'ausbilder' && (
            <li>
              Nimmst du den Haken wieder heraus, verschwindet der Planer beim Azubi aus dem Menü und
              seine Termine aus dem Plan. Seine Eintragungen bleiben gespeichert und sind nach
              erneutem Freischalten wieder da.
            </li>
          )}
          {rolle === 'ausbilder' && (
            <li>
              Wechselt der Azubi den Beruf, gilt der Planer des neuen Berufs. Die Eintragungen zum
              alten bleiben gespeichert, werden aber nicht mehr gezeigt.
            </li>
          )}
          <li>
            Wann der richtige Zeitpunkt ist, entscheidet ihr: Der Planer nützt, sobald der Azubi
            anfängt, über sein Vorhaben nachzudenken – nicht erst zur Anmeldung.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'jahreskalender',
    titel: 'Den Jahreskalender lesen',
    gruppe: 'Ausbildungsplan',
    inhalt: (
      <>
        <p>
          Der <Link zu="/jahreskalender">Jahreskalender</Link> (eigener Menüpunkt, am Handy „Jahr“)
          beantwortet: Wer ist wann wo? Er zeigt ein ganzes Kalenderjahr für alle{' '}
          {rolle === 'ausbilder' ? 'deine' : 'dir zugewiesenen'} Azubis: Die Monate stehen
          nebeneinander, jeder Azubi hat eine Zeile.
        </p>
        <h3>Begriffe</h3>
        <dl className="begriffe">
          <Begriff wort="Obere Balken (violett)">Berufsschule.</Begriff>
          <Begriff wort="Mittlere Balken (grün)">
            Einsätze, mit Namen. Ist der Balken zu kurz für den Namen: mit der Maus darauf zeigen.
          </Begriff>
          <Begriff wort="Schmale Balken unten (gelb)">
            Urlaub: genehmigte Urlaubsanträge und Urlaub, den der Azubi in einem eingereichten
            Bericht unter „Abwesenheit“ eingetragen hat. Gestreift mit gestricheltem Rand ist
            beantragter Urlaub, über den noch nicht entschieden ist. Andere Abwesenheit erscheint im
            Jahreskalender nicht.
          </Begriff>
          <Begriff wort="Rote Linie mit Raute">Prüfungstermin.</Begriff>
          <Begriff wort="Türkiser Strich ganz unten">
            Schulferien (nach dem Bundesland der Berufsschule).
          </Begriff>
          <Begriff wort="Schraffiert">
            Der Azubi ist in dieser Zeit nicht in der Ausbildung.
          </Begriff>
          <Begriff wort="Blaue senkrechte Linie">Heute.</Begriff>
        </dl>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>Die Azubis sind nach Ausbildungsjahr geordnet.</li>
          <li>
            Ein Klick auf den Namen öffnet den Kalender dieses Azubis Tag für Tag: Monate als
            Spalten, Tage als Zeilen, dazu die Feiertage und – mit gelbem Rand – die Firmentermine.
            In der Übersicht aller Azubis haben Firmentermine oben eine eigene Zeile und ziehen sich
            als gelbes Band durch jede Zeile. Dorthin kommst du auch aus dem Ausbildungsplan eines
            Azubis über „Jahreskalender anzeigen“.
          </li>
          <li>Mit „←“ und „→“ blätterst du ein Jahr zurück oder vor.</li>
          <li>Private Termine der Azubis stehen nicht im Kalender.</li>
          <li>
            „Lesemodus“ neben der Überschrift blendet Leisten und Menüs aus, damit der Kalender den
            ganzen Bildschirm hat – zusammen mit „Volle Breite“ oben in der Leiste auch in der
            Breite. Escape oder „Lesemodus beenden“ holt alles zurück.
          </li>
          <li>
            Der Kalender ist nur zum Lesen. Geplant wird im Ausbildungsplan
            {rolle === 'ausbilder' ? ' oder in der Sammelplanung' : ''}.
          </li>
          <li>
            Am Handy steht statt der breiten Tabelle je Azubi eine Karte: oben das Jahr als schmale
            Leiste, darunter „Jetzt und als Nächstes“ als Text. „Ganzes Jahr“ klappt alle Einträge
            der Reihe nach auf.
          </li>
        </ul>
      </>
    ),
  },
  ...(rolle === 'ausbilder'
    ? ([
        {
          id: 'planung',
          titel: 'Planung: Sammelplanung und Bausteine',
          gruppe: 'Ausbildungsplan',
          inhalt: (
            <>
              <p>
                Unter „Planung“ (auf dem Handy unter „Mehr“) steht, was über den Plan eines
                einzelnen Azubis hinausgeht.
              </p>
              <h3>Sammelplanung</h3>
              <ol className="schritte">
                <li>
                  <Link zu="/planung/sammelplanung">Sammelplanung</Link> öffnen und die Azubis
                  anhaken – einzeln oder per Schnellauswahl nach Ausbildungsjahr, Berufsschule oder
                  Beruf.
                </li>
                <li>
                  Einen einzelnen Eintrag ausfüllen (zum Beispiel eine gemeinsame Unterweisung) oder
                  einen Baustein mit Startwoche wählen. Schulblöcke trägst du besser an der Klasse
                  ein – siehe „Schulblöcke der Klassen pflegen“.
                </li>
                <li>
                  „Eintragen“. Danach steht bei jedem Azubi, ob es geklappt hat. Wer in dem Zeitraum
                  nicht in der Ausbildung ist, wird ausgelassen.
                </li>
              </ol>
              <p>
                <strong>Versehen?</strong> Unter „Zuletzt eingetragen“ nimmst du eine Sammelplanung
                der letzten 30 Tage wieder zurück. Einträge, die seitdem jemand geändert oder
                abgehakt hat, bleiben stehen.
              </p>
              <h3>Planbausteine</h3>
              <ul className="punkte">
                <li>
                  Ein <Link zu="/planung/bausteine">Baustein</Link> ist ein Stück Ausbildung, das
                  immer wieder vorkommt – etwa die Station „IT-Support“ mit 8 Wochen Einsatz und den
                  Aufgaben dazu.
                </li>
                <li>
                  Im Ausbildungsplan eines Azubis wählst du den Baustein und die Woche, ab der er
                  gelten soll. So bleibt jeder Plan individuell.
                </li>
                <li>
                  Bausteine lassen sich als Datei exportieren und wieder importieren – zur Sicherung
                  oder für ein anderes Portal. Wie die Datei aussehen muss, steht im Kapitel
                  „Bausteine importieren: Aufbau der Datei“ gleich darunter.
                </li>
              </ul>
            </>
          ),
        },
        {
          id: 'schulbloecke',
          titel: 'Schulblöcke der Klassen pflegen',
          gruppe: 'Ausbildungsplan',
          inhalt: (
            <>
              <p>
                Schulblöcke trägst du einmal an der Klasse ein. Sie stehen dann im Ausbildungsplan
                jedes Azubis der Klasse – und ändern sich bei allen, wenn du sie änderst.
              </p>
              <h3>So geht's</h3>
              <ol className="schritte">
                <li>
                  Einmalig: Unter <Link zu="/verwaltung/stammdaten/schulen">Stammdaten</Link> im
                  Reiter „Berufsschulen“ bei der Schule die Klassen anlegen (z. B. „FI-25a“) und im
                  Profil jedes Azubis seine Klasse wählen.
                </li>
                <li>
                  <Link zu="/planung/schulbloecke">Planung → Schulblöcke</Link> öffnen und die
                  Klasse aufklappen.
                </li>
                <li>
                  Unter „Schulblock hinzufügen“ Titel, ersten und letzten Tag eintragen und
                  „Schulblock eintragen“ wählen.
                </li>
                <li>
                  Verschiebt die Schule einen Block: „Schulblock ändern“ – die Änderung gilt für
                  alle Azubis der Klasse.
                </li>
              </ol>
              <h3>Begriffe</h3>
              <dl className="begriffe">
                <Begriff wort="Klasse">
                  Die Klasse an der Berufsschule. Ein Azubi gehört die ganze Ausbildung zu einer
                  Klasse; eingetragen wird sie im Profil.
                </Begriff>
                <Begriff wort="Schulblock">
                  Ein Zeitraum Berufsschule vom ersten bis zum letzten Schultag. Er kann mitten in
                  der Woche beginnen oder enden – anders als Einsätze, die für ganze Wochen gelten.
                </Begriff>
                <Begriff wort="Erster und letzter Schultag">
                  Montag bis Freitag. Ohne letzten Schultag endet der Block am Freitag derselben
                  Woche.
                </Begriff>
                <Begriff wort="Abweichend">
                  Wurde ein Block im Plan eines Azubis einzeln geändert oder gelöscht, folgt er für
                  diesen Azubi der Klasse nicht mehr. Die Seite zeigt, bei wie vielen das so ist.
                </Begriff>
              </dl>
              <h3>Gut zu wissen</h3>
              <ul className="punkte">
                <li>
                  Den ganzen Plan der Schule kannst du auch einlesen lassen – siehe „Den Plan der
                  Berufsschule einlesen“.
                </li>
                <li>
                  Kommt ein Azubi neu in die Klasse, hat er sofort alle ihre Blöcke im Plan.
                  Wechselt er die Klasse, bekommt er die Blöcke der neuen.
                </li>
                <li>
                  Die Azubis und ihre Betreuenden erfahren neue und geänderte Blöcke über die Glocke
                  – auf Wunsch auch per Teams oder E-Mail.
                </li>
                <li>
                  Ein Block erscheint auch im Jahreskalender, im abonnierten Kalender und als
                  Hinweis im Berichtsheft.
                </li>
                <li>
                  Im Plan steht in einer angebrochenen Woche dabei, ab oder bis zu welchem Tag
                  Schule ist. Für die übrigen Tage kannst du in derselben Woche einen Einsatz
                  eintragen. Der Hinweis beim Urlaubsantrag und die Erinnerung des Begleiters
                  richten sich nach den echten Schultagen.
                </li>
                <li>
                  Blöcke, die es schon gab, und Blöcke aus dem eingelesenen Plan der Schule gelten
                  für ganze Wochen (Montag bis Freitag), bis du die Tage änderst.
                </li>
                <li>Das Anlegen, Ändern und Löschen steht im Protokoll.</li>
              </ul>
            </>
          ),
        },
        {
          id: 'schulplan-einlesen',
          titel: 'Den Plan der Berufsschule einlesen',
          gruppe: 'Ausbildungsplan',
          inhalt: (
            <>
              <p>
                Statt jeden Schulblock abzutippen, liest das Portal den Plan der Schule ein und
                schlägt die Blöcke je Klasse vor. Du prüfst den Vorschlag und übernimmst, was
                stimmt.
              </p>
              <h3>So geht's</h3>
              <ol className="schritte">
                <li>
                  <Link zu="/planung/schulbloecke">Planung → Schulblöcke</Link> → „Plan der Schule
                  einlesen“ öffnen und die Berufsschule wählen.
                </li>
                <li>
                  Die PDF der Schule hochladen – oder den Text aus PDF, Excel, Mail oder Webseite
                  kopieren, einfügen und „Text einlesen“ wählen.
                </li>
                <li>
                  Warten, bis der Plan gelesen ist. Bei einer PDF kann das ein paar Minuten dauern;
                  du kannst die Seite so lange verlassen.
                </li>
                <li>Die Vorschau prüfen: Klasse, Zeitraum und Titel je Zeile.</li>
                <li>
                  Mit „Schulblöcke übernehmen“ stehen die angehakten Blöcke an den Klassen und im
                  Plan der Azubis.
                </li>
              </ol>
              <h3>Begriffe</h3>
              <dl className="begriffe">
                <Begriff wort="Vorschau">
                  Was das Portal im Plan gefunden hat. Angehakt ist, was sich ohne Weiteres
                  übernehmen lässt; „prüfen“ steht bei allem, was unsicher ist – zum Beispiel ein
                  ergänztes Jahr, Ferien im Zeitraum oder ein gescannter Plan.
                </Begriff>
                <Begriff wort="Dienst „import“">
                  Ein eigener Teil des Portals, der PDFs liest – auch gescannte, per Texterkennung –
                  und mit einem Sprachmodell auf dem eigenen Server ordnet. Er hat keinen Zugang zum
                  Internet. Ob er läuft, richtet der Betreiber des Portals ein.
                </Begriff>
              </dl>
              <h3>Gut zu wissen</h3>
              <ul className="punkte">
                <li>
                  <strong>Nur angelegte Klassen:</strong> Das Portal ordnet Zeiträume nur den
                  Klassen zu, die unter <Link zu="/verwaltung/stammdaten/schulen">Stammdaten</Link>{' '}
                  bei der Schule angelegt sind. Lege fehlende Klassen also vorher an. Andere Klassen
                  im Plan und Bezeichnungen wie „Block 2“ übergeht es.
                </li>
                <li>
                  Es versteht die üblichen Aufbauten: eine Zeile je Klasse mit ihren Zeiträumen,
                  Blöcke mit ihren Zeiträumen und darunter die Klassen – und Pläne als Tabelle mit
                  einer Spalte je Block, in der die Klassen stehen. Dann heißt jeder Schulblock nach
                  seiner Spalte und dem Thema, das unter der Klasse steht – zum Beispiel „Block A1 –
                  Studioprojekt“. Klasse und Titel kannst du in jeder Zeile ändern.
                </li>
                <li>
                  Die Vorschau hat eine Zeile je Klasse und Zeitraum. Haben drei Klassen denselben
                  Block, stehen dort drei Zeilen; ein Block mit zwei Zeiträumen hat zwei.
                </li>
                <li>
                  Gespeichert wird erst, was du übernimmst. Die hochgeladene Datei und der gelesene
                  Text werden danach gelöscht, spätestens nach 24 Stunden.
                </li>
                <li>
                  Läuft der Dienst nicht, lässt sich keine PDF hochladen – der eingefügte Text geht
                  trotzdem. Dann sucht das Portal selbst nach Zeiträumen wie „31.08.–18.09.2026“
                  oder „KW 5–7 2027“.
                </li>
                <li>
                  Ferien, Feiertage und Prüfungen im Plan werden nicht als Schulblock übernommen.
                  Was schon da ist, steht als „schon vorhanden“ und ist nicht angehakt.
                </li>
                <li>
                  <strong>Verschobene Blöcke:</strong> Überschneidet sich ein Zeitraum mit einem
                  Block, der schon an der Klasse liegt, steht das in der Zeile, und sie ist nicht
                  angehakt. Mit „Vorhandenen Block ersetzen“ bekommt der alte Block den neuen
                  Zeitraum – bei allen Azubis der Klasse, mit Hinweis in der Glocke. Ohne Haken
                  stünden beide Blöcke im Plan.
                </li>
                <li>
                  <strong>Eigene Einträge:</strong> Hat ein Azubi in diesen Wochen schon einen
                  eigenen Eintrag „Berufsschule“ (von Hand oder über die Sammelplanung, ohne
                  Klasse), steht das in der Zeile. Mit „Eigene Einträge „Berufsschule“ der Azubis in
                  diesen Wochen entfernen“ bleibt nur der Block der Klasse; ohne Haken bleiben sie
                  stehen.
                </li>
                <li>
                  Das Portal liest die Zeiträume zuerst selbst; das Sprachmodell ergänzt nur. Was
                  allein das Modell gefunden hat, steht als „nur vom Sprachmodell gefunden“ und ist
                  nicht angehakt – Daten, die so gar nicht im Plan stehen, zeigt das Portal nicht
                  an.
                </li>
                <li>
                  Handschrift erkennt die Texterkennung oft nicht – dann den Plan lieber abtippen
                  oder als Text einfügen.
                </li>
              </ul>
            </>
          ),
        },
        {
          id: 'import',
          titel: 'Bausteine importieren: Aufbau der Datei',
          gruppe: 'Dateien und Formate',
          inhalt: (
            <>
              <p>
                Unter <Link zu="/planung/bausteine">Planung → Planbausteine</Link> klappst du
                „Exportieren und importieren“ auf. Dort liest „Bausteine importieren“ eine Datei mit
                Bausteinen ein – oder du ziehst die Datei auf das gestrichelte Feld.{' '}
                <strong>Am einfachsten:</strong> Einen vorhandenen Baustein mit „Exportieren“
                speichern, die Datei in einem Texteditor ändern und wieder importieren. So stimmt
                der Aufbau von selbst.
              </p>
              <h3>Die Datei</h3>
              <ul className="punkte">
                <li>
                  Eine Textdatei im Format <strong>JSON</strong>, Endung <code>.json</code>,
                  Zeichensatz UTF-8 (damit Umlaute stimmen). Höchstens 1 MB.
                </li>
                <li>
                  Bearbeiten mit einem Texteditor (Editor, Notepad++, VS Code) – nicht mit Word oder
                  Excel.
                </li>
                <li>Die Datei enthält nur Bausteine, keine Daten von Azubis.</li>
              </ul>
              <h3>Beispiel</h3>
              <pre
                className="datei-beispiel"
                tabIndex={0}
                aria-label="Beispiel einer Datei mit einem Baustein"
              >
                {IMPORT_BEISPIEL}
              </pre>
              <h3>Der Rahmen</h3>
              <dl className="begriffe">
                <Begriff wort="format">
                  Immer genau <code>"ausbildungsportal-planvorlagen"</code>. Daran erkennt das
                  Portal die Datei. Fehlt die Angabe oder ist sie anders geschrieben, heißt es „Das
                  ist keine Baustein-Datei aus dem Ausbildungsportal“.
                </Begriff>
                <Begriff wort="version">
                  Immer <code>1</code>.
                </Begriff>
                <Begriff wort="vorlagen">
                  Die Liste der Bausteine in eckigen Klammern. Mindestens einer, höchstens 50 je
                  Datei.
                </Begriff>
              </dl>
              <h3>Ein Baustein</h3>
              <dl className="begriffe">
                <Begriff wort="titel">
                  Name des Bausteins, Pflicht, höchstens 120 Zeichen. Gibt es den Namen schon, hängt
                  das Portal „(Import)“ an – vorhandene Bausteine werden nie überschrieben.
                </Begriff>
                <Begriff wort="beruf">
                  Für welchen Beruf der Baustein gilt: der Name genau so, wie er in den Stammdaten
                  steht – mit Fachrichtung in der Form <code>"Bezeichnung – Fachrichtung"</code>{' '}
                  (Leerzeichen, Halbgeviertstrich, Leerzeichen). Für alle Berufe: <code>null</code>{' '}
                  (ohne Anführungszeichen). Kennt das Portal den Beruf nicht, gilt der Baustein für
                  alle Berufe; das Portal sagt das nach dem Import.
                </Begriff>
                <Begriff wort="eintraege">
                  Die Einträge des Bausteins in eckigen Klammern, höchstens 100.
                </Begriff>
              </dl>
              <h3>Ein Eintrag</h3>
              <dl className="begriffe">
                <Begriff wort="art">
                  Pflicht. Eines von: <code>"schule"</code> (Berufsschule), <code>"einsatz"</code>{' '}
                  (Einsatz in einer Abteilung), <code>"aufgabe"</code>, <code>"notiz"</code>. Klein
                  geschrieben. Termine gibt es in Bausteinen nicht.
                </Begriff>
                <Begriff wort="abWoche">
                  In welcher Woche des Bausteins der Eintrag beginnt: <code>1</code> ist die Woche,
                  die du beim Einfügen als Startwoche wählst, <code>3</code> zwei Wochen später.
                  Ganze Zahl von 1 bis 260, ohne Anführungszeichen. Fehlt die Angabe, gilt{' '}
                  <code>1</code>. Im Formular heißt sie „Beginnt in Woche“ und erscheint dort nur,
                  wenn ein Baustein mehrere Einträge hat oder ein Eintrag später beginnt – in der
                  Datei steht sie nach einem Export trotzdem immer.
                </Begriff>
                <Begriff wort="wochen">
                  Dauer in Wochen, ganze Zahl von 1 bis 160. Fehlt die Angabe, gilt <code>1</code>.
                </Begriff>
                <Begriff wort="titel">
                  Pflicht, höchstens 120 Zeichen. Zum Beispiel „IT-Support“ oder „Drucker
                  einrichten“.
                </Begriff>
                <Begriff wort="text">
                  Beschreibung, höchstens 2000 Zeichen. Ohne Beschreibung: <code>""</code>. Ein
                  Zeilenumbruch im Text wird als <code>\n</code> geschrieben.
                </Begriff>
                <Begriff wort="unteraufgaben">
                  Nur bei der Art <code>"aufgabe"</code>: Liste von Texten, höchstens 30, je
                  höchstens 200 Zeichen. Bei den anderen Arten wird sie nicht beachtet. Ohne
                  Unteraufgaben: <code>[]</code>.
                </Begriff>
              </dl>
              <h3>Worauf es bei JSON ankommt</h3>
              <ul className="punkte">
                <li>
                  Namen und Texte stehen in geraden doppelten Anführungszeichen <code>"…"</code> –
                  nicht in „deutschen“ und nicht in einfachen.
                </li>
                <li>
                  Zahlen und <code>null</code> stehen ohne Anführungszeichen.
                </li>
                <li>
                  Zwischen zwei Angaben steht ein Komma, nach der letzten in einer Klammer keines.
                </li>
                <li>
                  Die Namen der Angaben genau so schreiben wie hier, auch die Großbuchstaben
                  („abWoche“).
                </li>
                <li>
                  Ein Anführungszeichen im Text wird als <code>\"</code> geschrieben.
                </li>
              </ul>
              <h3>Was beim Import passiert</h3>
              <ul className="punkte">
                <li>
                  Jeder Baustein der Datei wird zusätzlich angelegt. Nichts wird überschrieben oder
                  gelöscht.
                </li>
                <li>
                  Stimmt in einem Baustein etwas nicht, bricht der Import dort ab. Das Portal nennt
                  den Baustein und den Grund und sagt, wie viele davor schon angelegt wurden. Die
                  Datei berichtigen, die schon importierten Bausteine aus der Datei entfernen und
                  noch einmal importieren.
                </li>
                <li>
                  „Die Datei lässt sich nicht lesen“ heißt: Das JSON ist nicht in Ordnung – meist
                  fehlt ein Komma oder eine Klammer, oder es stehen falsche Anführungszeichen darin.
                </li>
                <li>Danach den Baustein öffnen und prüfen, bevor du ihn in Pläne einfügst.</li>
              </ul>
            </>
          ),
        },
        {
          id: 'zustaendig',
          titel: 'Meine Azubis, Übernehmen, Vertretung',
          gruppe: 'Azubis betreuen',
          inhalt: (
            <>
              <p>
                Jeder Azubi hat einen zuständigen Ausbilder. Davon hängt ab, wen du siehst und wen
                du voll bearbeiten darfst.
              </p>
              <h3>Gut zu wissen</h3>
              <ul className="punkte">
                <li>
                  <strong>Zuständig</strong> bist du für Azubis, bei denen du im Profil unter
                  „Zuständiger Ausbilder“ stehst. Legst du selbst ein Azubi-Konto an, trägt das
                  Portal dich gleich ein. Nur diese Azubis siehst du in Listen, Jahreskalender,
                  Abzeichnen und Glocke.
                </li>
                <li>
                  <strong>Ohne Ausbilder</strong> (gelbe Marke): Solange niemand zuständig ist,
                  sehen und bearbeiten alle Ausbilder den Azubi. Im Profil übernimmst du ihn mit
                  „Azubi übernehmen“. Das gilt auch, solange das Konto des zuständigen Ausbilders
                  gesperrt ist.
                </li>
                <li>
                  <strong>Abgeben:</strong> Im Profil einen anderen Ausbilder als zuständig
                  eintragen und speichern. Danach siehst du den Azubi nicht mehr – das Portal fragt
                  vorher nach.
                </li>
                <li>
                  <strong>Vertretung</strong> (Urlaub, Krankheit): Im Profil unter
                  „Ausbildungsbeauftragte und Vertretung“ einen anderen Ausbilder mit Zeitraum
                  zuweisen. Die Vertretung liest Plan und Berichte, zeichnet Berichte der Wochen in
                  ihrem Zeitraum ab und trägt Aufgaben und Notizen ein. Profil, Einsätze,
                  Schulblöcke und Zuweisungen bleiben bei dir. Eine Abzeichnung aufheben kann die
                  Vertretung nicht.
                </li>
                <li>
                  <strong>Gesamtsicht:</strong> Der Super-Admin kann einem Ausbilder-Konto erlauben,
                  alle Azubis zu sehen und zu bearbeiten – gedacht für die Ausbildungsleitung.
                </li>
              </ul>
              <p className="leise klein">
                Stammdaten und Planbausteine gelten weiter für das ganze Portal. In der
                Sammelplanung stehen nur Azubis zur Wahl, die du voll bearbeiten darfst;
                zurücknehmen lässt sich ein Lauf nur von der Person, die ihn eingetragen hat (oder
                mit Gesamtsicht).
              </p>
            </>
          ),
        },
        {
          id: 'profil',
          titel: 'Das Profil eines Azubis',
          gruppe: 'Azubis betreuen',
          inhalt: (
            <>
              <p>
                Über <Link zu="/azubis">Azubis</Link> → „Profil“. Aus diesen Angaben berechnet das
                Portal Ausbildungsjahr, Wochen und Ende der Ausbildung.
              </p>
              <p>
                Oben wechselst du zum vorherigen oder nächsten Azubi oder wählst einen aus der Liste
                – auf Profil, Plan, Berichtsheft, Urlaub und Zeitleiste. Du bleibst dabei auf
                derselben Seite.
              </p>
              <h3>Begriffe</h3>
              <dl className="begriffe">
                <Begriff wort="Ausbildungsberuf, Berufsschule">
                  Aus den Stammdaten. Der Beruf bestimmt die Regeldauer, die Berufsschule das
                  Bundesland für die Schulferien.
                </Begriff>
                <Begriff wort="Klasse">
                  Die Klasse an der Berufsschule – erst wählbar, wenn die Berufsschule feststeht.
                  Die Schulblöcke der Klasse stehen dann im Plan. Mehr im Kapitel „Schulblöcke der
                  Klassen pflegen“.
                </Begriff>
                <Begriff wort="Zuständiger Ausbilder">
                  Bestimmt, wer den Azubi sieht und voll bearbeitet. Mehr im Kapitel „Meine Azubis,
                  Übernehmen, Vertretung“.
                </Begriff>
                <Begriff wort="Ausbildungsbeginn">
                  Erst damit gibt es Berichtsheft und Plan. Die erste Woche ist die Woche mit diesem
                  Tag.
                </Begriff>
                <Begriff wort="Vertragsende">
                  Nur eintragen, wenn es vom berechneten Ende abweicht.
                </Begriff>
                <Begriff wort="Verkürzung">
                  Monate und Art: „Ausbildung endet früher“ oder „am Anfang angerechnet“ (Start in
                  einem höheren Ausbildungsjahr). Das Portal rechnet nur mit den Monaten – ob eine
                  Verkürzung zulässig ist, entscheidet die Kammer.
                </Begriff>
                <Begriff wort="Wochenstunden">
                  Daran misst der Bericht, ob die eingetragenen Stunden zur Woche passen.
                </Begriff>
                <Begriff wort="Form des Berichtshefts">
                  Ob dieser Azubi die Woche im Ganzen beschreibt oder Tag für Tag. „Wie im Betrieb
                  eingestellt“ übernimmt, was in den Stammdaten im Reiter „Berichtsheft“ steht. Gilt
                  für Berichte, die ab dann begonnen werden; schon gespeicherte behalten ihre Form.
                </Begriff>
                <Begriff wort="Samstag und Sonntag im Berichtsheft">
                  Nur bei Einträgen je Tag: Für Azubis, die auch am Wochenende arbeiten, stehen dann
                  Samstag und Sonntag in jedem Bericht. Ohne Freischaltung gibt es nur Montag bis
                  Freitag; was schon am Wochenende eingetragen ist, bleibt. Die Wochenstunden je Tag
                  rechnet das Portal weiter durch fünf.
                </Begriff>
                <Begriff wort="Urlaubstage im Jahr">
                  Der Urlaubsanspruch in Arbeitstagen je Kalenderjahr. Daraus rechnet das
                  Urlaubskonto, was noch frei ist. Bleibt das Feld leer, lässt sich Urlaub trotzdem
                  beantragen – nur ohne Rechnung.
                </Begriff>
                <Begriff wort="Planer für die Prüfung">
                  Schaltet für diesen Azubi den Planer seines Berufs frei, zum Beispiel für das
                  Abschlussprojekt. Gesperrt, solange es für den Beruf keinen gibt. Mehr im Kapitel
                  „Planer für die Prüfung freischalten“.
                </Begriff>
                <Begriff wort="Prüfungstermine">
                  Bis zu acht, mit freier Bezeichnung. Sie erscheinen im Plan des Azubis, in der
                  Kachel „Wochen bis zur Prüfung“ und im abonnierten Kalender.
                </Begriff>
              </dl>
              <p className="leise klein">
                Der Azubi sieht diese Angaben unter „Konto“ bei „Meine Ausbildung“, kann sie aber
                nicht ändern.
              </p>
            </>
          ),
        },
        {
          id: 'stammdaten',
          titel: 'Stammdaten pflegen',
          gruppe: 'Verwaltung',
          inhalt: (
            <>
              <p>
                Unter <Link zu="/verwaltung/stammdaten">Stammdaten</Link> stehen sechs Reiter:
                Berichtsheft, Abteilungen, Ausbildungsberufe, Berufsschulen, Firmentermine und
                Lerninhalte. Jeder zeigt nur seinen Abschnitt; die Zahl dahinter sagt, wie viel
                schon angelegt ist. Alles gilt <strong>für das ganze Portal</strong> – alle
                Ausbilder arbeiten mit denselben Einträgen.
              </p>
              <h3>Begriffe</h3>
              <dl className="begriffe">
                <Begriff wort="Berichtsheft">
                  Der erste Reiter: Dort legst du fest, in welcher Form eure Azubis ihre Berichte
                  schreiben. Darunter steht, was der Super-Admin festgelegt hat: nach welchem
                  Bundesland die Feiertage gelten und an welche Adresse die Urlaubsmails gehen.
                  Stimmt etwas nicht, wende dich an ihn.
                </Begriff>
                <Begriff wort="Form des Berichtshefts">
                  Entweder beschreiben Azubis die Woche im Ganzen (drei Teile: Betrieb,
                  Unterweisung, Berufsschule) oder Tag für Tag (für jeden Tag ein Kasten mit eigenen
                  Zeilen). In beiden Fällen ist es ein Bericht je Woche, der einmal eingereicht und
                  abgezeichnet wird. Die Wahl gilt für Berichte, die ab dann begonnen werden; schon
                  gespeicherte behalten ihre Form. Für einzelne Azubis lässt sich die Form im Profil
                  des Azubis abweichend einstellen (Feld „Form des Berichtshefts“) – zum Beispiel,
                  wenn nur ein Beruf oder ein Ausbildungsjahr Tag für Tag schreiben soll. Welche
                  Form eure Kammer verlangt, klärt ihr am besten mit ihr.
                </Begriff>
                <Begriff wort="Ausbildungsberufe">
                  Bezeichnung, bei Bedarf Fachrichtung, und Regeldauer in Monaten.
                </Begriff>
                <Begriff wort="Lernmodul">
                  Am Beruf lässt sich ein Paket mit Lerninhalten einschalten, sofern eines auf dem
                  Server liegt. Azubis dieses Berufs sehen dann den Menüpunkt „Lernen“ mit
                  Cheatsheets und einer Ampel zur Selbsteinschätzung. Den Lernstand sieht nur der
                  Azubi selbst – du siehst ihn nicht, auch nicht als Zusammenfassung. Die Inhalte
                  schreibst du selbst und reichst sie als ZIP-Datei ein – siehe „Lerninhalte für
                  einen Beruf erstellen“; der Betreiber des Portals kann sie auch als Ordner auf dem
                  Server ablegen. Liegen noch keine vor, ist das Feld gesperrt und die Seite sagt,
                  was fehlt.
                </Begriff>
                <Begriff wort="Lerninhalte">
                  Der Reiter zeigt, welche Lerninhalte auf dem Server liegen und ob sie Fehler
                  haben. Dort steht auch „Lerninhalte für alle Berufe“: ein Lernmodul, das alle
                  Azubis nur lesen – siehe Kapitel „Lerninhalte für alle Berufe festlegen“.
                </Begriff>
                <Begriff wort="Abteilungen und Firmentermine">
                  Haben eigene Kapitel: „Abteilungen und Einsätze“ und „Firmentermine für alle“.
                </Begriff>
                <Begriff wort="Berufsschulen">
                  Name, Ort und Bundesland. Das Bundesland bestimmt die Schulferien im Plan;
                  hinterlegt sind die Ferien aller Bundesländer (ohne bewegliche Ferientage, die
                  jede Schule selbst festlegt).
                </Begriff>
                <Begriff wort="Klassen">
                  Unter jeder Berufsschule bei „Klassen“: Name (z. B. „FI-25a“) und, wenn es hilft,
                  der Beruf. An einer Klasse hängen die Schulblöcke – siehe „Schulblöcke der Klassen
                  pflegen“. Löschen lässt sich eine Klasse erst, wenn niemand mehr in ihr ist.
                </Begriff>
              </dl>
              <h3>Gut zu wissen</h3>
              <ul className="punkte">
                <li>
                  Bitte nichts ändern oder löschen, nur weil du es selbst gerade nicht brauchst.
                </li>
                <li>
                  Ein Beruf oder eine Berufsschule lässt sich erst löschen, wenn kein Azubi mehr
                  zugeordnet ist.
                </li>
                <li>Änderungen stehen mit deinem Namen im Protokoll.</li>
              </ul>
            </>
          ),
        },
        {
          id: 'firmentermine',
          titel: 'Firmentermine für alle',
          gruppe: 'Verwaltung',
          inhalt: (
            <>
              <p>
                Unter <Link zu="/verwaltung/stammdaten/firmentermine">Stammdaten</Link> im Reiter
                „Firmentermine“ trägst du ganztägige Termine ein, die für alle im Betrieb gelten –
                zum Beispiel eine Betriebsschließung zwischen den Feiertagen, eine
                Betriebsversammlung oder ein Sommerfest.
              </p>
              <h3>Begriffe</h3>
              <dl className="begriffe">
                <Begriff wort="Titel">
                  Freier Text, so wie er im Plan stehen soll – etwa „Betrieb geschlossen“.
                </Begriff>
                <Begriff wort="Erster und letzter Tag">
                  Der Termin gilt für ganze Tage. Lässt du den letzten Tag leer, ist es ein
                  einzelner Tag.
                </Begriff>
                <Begriff wort="Hinweis">
                  Freiwillig, eine Zeile – zum Beispiel „Notdienst über die Zentrale“.
                </Begriff>
              </dl>
              <h3>Gut zu wissen</h3>
              <ul className="punkte">
                <li>
                  Alle Azubis, Ausbildungsbeauftragten und Ausbilder sehen den Termin: im
                  Ausbildungsplan in der betroffenen Woche (gelbe Zeile „Firmentermin“) und im
                  Jahreskalender. Dort stehen sie in der Übersicht aller Azubis als eigene Zeile
                  „Firmentermine“ und als gelbes Band durch jede Zeile, im Kalender eines Azubis als
                  gelber Rand am Tag. Am Handy steht über der Übersicht aller Azubis zusätzlich eine
                  Liste, weil die Bänder dort keinen Titel zeigen.
                </li>
                <li>
                  <strong>Es ist nur eine Übersicht.</strong> Ein Firmentermin steht nicht im
                  Berichtsheft, zieht keinen Urlaub ab und ändert nichts an Berufsschule oder
                  Einsätzen. Müssen Azubis für eine Schließung Urlaub nehmen, beantragen sie ihn wie
                  sonst auch.
                </li>
                <li>Eine Benachrichtigung gibt es dafür nicht – auch nicht in der Glocke.</li>
                <li>
                  Vergangene Termine stehen eingeklappt unter „Vergangene Firmentermine“. Du kannst
                  sie dort ändern oder löschen.
                </li>
                <li>
                  Anlegen, ändern und löschen können alle Ausbilder. Jede Änderung steht mit Namen
                  im Protokoll.
                </li>
              </ul>
            </>
          ),
        },
        {
          id: 'rueckmeldungen',
          titel: 'Rückmeldungen lesen',
          gruppe: 'Lernen und Prüfung',
          inhalt: (
            <>
              <p>
                Über „Rückmeldung geben“ (das Symbol mit den zwei Daumen oben in der Leiste)
                schreiben Azubis, was sie im Lernmodul besser erklärt haben möchten. Diese Wünsche
                gehen an euch Ausbilder, weil ihr die Lerninhalte schreibt. Dazu lest ihr die Ideen
                fürs Portal mit.
              </p>
              <h3>So geht's</h3>
              <ol className="schritte">
                <li>
                  Unter „Verwaltung“ (am Handy unter „Mehr“){' '}
                  <Link zu="/rueckmeldungen">Rückmeldungen</Link> öffnen. Die Zahl am Menüpunkt
                  zeigt die offenen Wünsche; sie steht auch am Knopf „Verwaltung“ bzw. „Mehr“.
                </li>
                <li>
                  Den Wunsch lesen: Oben steht das Thema, darunter das Lernmodul und der Tag. „Zum
                  Thema springen“ öffnet das Lernmodul genau an dieser Stelle.
                </li>
                <li>
                  Die Lerninhalte anpassen und neu einreichen – siehe „Lerninhalte für einen Beruf
                  erstellen“.
                </li>
                <li>„Als erledigt markieren“. Erledigte Wünsche stehen eingeklappt darunter.</li>
              </ol>
              <h3>Bei einer Idee nachfragen</h3>
              <ol className="schritte">
                <li>Unter der Idee „Rückfrage stellen“ aufklappen.</li>
                <li>
                  Die Frage schreiben und „Rückfrage senden“. Die Person sieht sie in ihrer Glocke
                  und antwortet unter „Meine Meldungen“.
                </li>
                <li>
                  Ihre Antwort steht im Gespräch unter der Idee; „Neue Antwort“ zeigt, dass sie
                  zuletzt geschrieben hat.
                </li>
              </ol>
              <h3>Begriffe</h3>
              <dl className="begriffe">
                <Begriff wort="Wünsche zu den Lerninhalten">
                  Kommen ohne Namen an. Gespeichert sind nur Text, Lernmodul, Thema und der Tag –
                  auch der Betreiber des Portals erfährt nicht, wer geschrieben hat.
                </Begriff>
                <Begriff wort="Ideen fürs Portal">
                  Wünsche an das Portal selbst, mit Namen. Ihr lest sie mit und könnt nachfragen;
                  bearbeitet und auf „erledigt“ gesetzt werden sie vom Betreiber des Portals
                  (Super-Admin).
                </Begriff>
                <Begriff wort="Gespräch">
                  Die Rückfragen zu einer Idee und die Antworten der Person. Alle Ausbilder und der
                  Super-Admin sehen dasselbe Gespräch – schreib nichts hinein, was nur für die
                  Person gedacht ist.
                </Begriff>
              </dl>
              <h3>Gut zu wissen</h3>
              <ul className="punkte">
                <li>
                  Nachfragen kannst du bei einem Wunsch zu den Lerninhalten nicht – er ist ohne
                  Namen gespeichert. Sprich das Thema lieber allgemein an, statt zu rätseln, von wem
                  der Wunsch kommt.
                </li>
                <li>
                  Bei wenigen Azubis in einem Beruf lässt sich manchmal erraten, wer geschrieben
                  hat. Geh damit so um, wie du es dir selbst wünschen würdest.
                </li>
                <li>
                  Alle Ausbilder sehen dieselbe Liste. Ausbildungsbeauftragte und der Super-Admin
                  sehen die Wünsche zu den Lerninhalten nicht.
                </li>
                <li>
                  „Wunsch löschen“ entfernt ihn sofort endgültig. Erledigte Wünsche löscht das
                  Portal 30 Tage nach „erledigt“ von selbst; offene bleiben.
                </li>
                <li>Fehler, die jemand meldet, gehen nur an den Betreiber des Portals.</li>
              </ul>
            </>
          ),
        },
        {
          id: 'lerninhalte',
          titel: 'Lerninhalte für einen Beruf erstellen',
          gruppe: 'Lernen und Prüfung',
          inhalt: (
            <>
              <p>
                Für jeden Ausbildungsberuf kann es ein eigenes <strong>Lernmodul</strong> geben –
                Cheatsheets, Kompendium und Zusatzwissen. Dafür muss niemand programmieren: Ein
                Lernmodul ist ein Ordner mit Textdateien in einem festen Aufbau. Die eigentliche
                Arbeit ist, die Inhalte zu schreiben.
              </p>
              <p className="hinweis">
                <strong>So kommen die Inhalte ins Portal:</strong> Du packst den fertigen Ordner als
                ZIP-Datei und reichst ihn unter <Link zu="/lerninhalte">Lerninhalte</Link> ein. Das
                Portal prüft den Aufbau sofort. Danach sieht der Betreiber des Portals (Super-Admin)
                die Einreichung und lädt sie hoch oder gibt sie dir mit einer Rückmeldung zurück.
                Nach dem Hochladen erscheint das Paket unter{' '}
                <Link zu="/verwaltung/stammdaten">Stammdaten</Link>, und du schaltest es am Beruf im
                Feld „Lernmodul“ ein. Für jede spätere Änderung nimmst du unter „Lerninhalte“ an der
                Karte des Lernmoduls „Lerninhalte aktualisieren“ und lädst das ganze Paket noch
                einmal hoch.
              </p>
              <h3>So geht's</h3>
              <ol className="schritte">
                <li>
                  <strong>Stoff gliedern.</strong> Ausbildungsrahmenplan und Prüfungskatalog des
                  Berufs in etwa 8 bis 15 Themenfelder aufteilen, jedes mit 5 bis 10 Unterthemen.
                  Zum Vergleich: Das Modul für Fachinformatiker hat 13 Themenfelder.
                </li>
                <li>
                  <strong>Gerüst anlegen.</strong> Die Liste der Themenfelder und je Themenfeld eine
                  Datei mit den Unterthemen – noch ohne Inhalt. Schon damit funktioniert das Modul;
                  bei leeren Unterthemen steht „Cheatsheet folgt“.
                </li>
                <li>
                  <strong>Cheatsheets schreiben.</strong> Unterthema für Unterthema füllen:
                  Kernbegriffe, Tabellen, ein Merksatz, eine typische Prüfungsfrage mit Lösungsweg.
                </li>
                <li>
                  <strong>Als ZIP-Datei einreichen.</strong> Den Ordner packen und unter
                  „Lerninhalte“ hochladen. Ein neues Lernmodul: „Neues Lernmodul einreichen“
                  aufklappen, Kennung eintragen (der Ordnername, z. B. <code>kaufleute-buero</code>
                  ), Datei wählen, auf Wunsch eine Notiz. Ein vorhandenes: an seiner Karte
                  „Lerninhalte aktualisieren“ – die Kennung steht dann schon fest.
                </li>
                <li>
                  <strong>Prüfen und einschalten.</strong> Unter Stammdaten steht das Paket mit der
                  Zahl der Themenfelder. Stimmt in einer Datei etwas nicht, zeigt die Seite den
                  Fehler mit Datei und Zeile. Dann am Beruf einschalten.
                </li>
              </ol>
              <p>
                Wie der Ordner und die Dateien aufgebaut sind, steht im Kapitel „Lerninhalte: Aufbau
                des Ordners und der Dateien“.
              </p>
              <h3>Worauf du achten solltest</h3>
              <ul className="punkte">
                <li>
                  <strong>Urheberrecht:</strong> Texte, Tabellen und Bilder aus Lehrbüchern, von
                  Webseiten oder aus alten Prüfungen darfst du nicht einfach übernehmen. Schreib die
                  Inhalte selbst oder klär die Rechte. In <code>paket.json</code> steht, woher die
                  Inhalte kommen.
                </li>
                <li>
                  <strong>Sprache:</strong> kurze Sätze, ein Gedanke je Satz. Ein Cheatsheet ist ein
                  Spickzettel, kein Lehrbuch.
                </li>
                <li>
                  <strong>Keine Personen:</strong> In die Inhalte gehören keine Namen oder Daten von
                  Azubis oder Kollegen.
                </li>
                <li>
                  Bearbeiten mit einem Texteditor (Editor, Notepad++, VS Code) – nicht mit Word.
                  Zeichensatz UTF-8, damit Umlaute stimmen.
                </li>
                <li>
                  Änderst du später ein Cheatsheet, sehen Azubis, die das Unterthema schon bewertet
                  haben, den Hinweis „Inhalt aktualisiert“. Die Stellen, die neu sind oder sich
                  geändert haben, tragen bei ihnen die Marke „neu“ oder „geändert“ – je Kernbegriff,
                  Tabellenzeile, Befehl, Merksatz, Prüfungsfrage und Abbildung. Ihre Ampel bleibt.
                  Sobald die neue Fassung im Portal ist, bekommen alle Azubis des Berufs außerdem
                  einen Eintrag in der Glocke („Lerninhalte aktualisiert“) – nur dort, nicht per
                  Teams oder E-Mail. Beim Paket für alle Berufe gilt das für alle Azubis.
                </li>
                <li>
                  Ist eine Änderung nur eine Kleinigkeit (Tippfehler, Formulierung), schreib in das
                  Unterthema eine eigene Zeile <code>&lt;!-- kein-hinweis --&gt;</code>. Dann gibt
                  es weder den Hinweis noch die Glocke.
                </li>
                <li>
                  Löschst du ein Unterthema, bleibt der Lernstand dazu gespeichert und taucht wieder
                  auf, wenn die Kennung zurückkommt.
                </li>
                <li>
                  Den Lernstand der Azubis siehst du nie – auch nicht als Verfasser der Inhalte.
                </li>
                <li>
                  <strong>Aktualisieren:</strong> Ändere die Dateien und reich den ganzen Ordner
                  noch einmal ein – unter derselben Kennung des Pakets (dem Ordnernamen). Die neue
                  Fassung ersetzt die alte. Unter einer anderen Kennung entsteht ein zweites
                  Lernmodul.
                </li>
                <li>
                  <strong>Je Paket nur ein Weg:</strong> Bindet der Betreiber ein Paket als Ordner
                  auf dem Server ein (zum Beispiel aus einem Git-Repository), reich unter derselben
                  Kennung nichts im Portal ein. Sonst gilt ab dann die Einreichung, und Änderungen
                  im Ordner kommen nicht mehr an.
                </li>
                <li>
                  Zum Paket kann ein Planer für die Prüfung gehören (Datei <code>planer.md</code>).
                  Wie sie aufgebaut ist, steht im Kapitel „Planer für einen Beruf erstellen: Aufbau
                  der Datei“.
                </li>
              </ul>
              <h3>Einreichen und Status</h3>
              <dl className="begriffe">
                <Begriff wort="Rückfrage „Trotzdem einreichen?“">
                  Kommt bei einer neuen Fassung, wenn Kennungen fehlen, die es bisher gab (dann wäre
                  Lernstand der Azubis nicht mehr zu sehen), oder wenn der Betreiber ein Lernmodul
                  mit dieser Kennung schon als Ordner einbindet. Die Rückfrage nennt die Folgen. Was
                  du bestätigst, sieht auch der Betreiber an der Einreichung.
                </Begriff>
                <Begriff wort="Sofort-Prüfung">
                  Beim Hochladen liest das Portal das Paket ein. Findet es Fehler, nimmt es nichts
                  an und zeigt sie mit Datei und Zeile. Behebe sie und lade neu hoch.
                </Begriff>
                <Begriff wort="Karte des Lernmoduls">
                  Unter „Lerninhalte“ hat jedes Lernmodul eine Karte. Oben rechts steht, was gerade
                  gilt; darunter stehen die eingereichte Fassung und die Knöpfe. Ein neues Lernmodul
                  hat schon eine Karte, während es noch geprüft wird.
                </Begriff>
                <Begriff wort="Wartet auf Prüfung">
                  Die eingereichte Fassung liegt beim Betreiber des Portals. Wer eingereicht hat,
                  kann sie solange zurückziehen. Für dasselbe Lernmodul geht in dieser Zeit keine
                  zweite Einreichung.
                </Begriff>
                <Begriff wort="Zurückgegeben">
                  Der Betreiber möchte Änderungen. Seine Rückmeldung steht an der Karte. Ändere die
                  Dateien und nimm „Lerninhalte aktualisieren“.
                </Begriff>
                <Begriff wort="Im Portal">
                  Die Inhalte sind hochgeladen. Ein neues Lernmodul schaltest du jetzt am Beruf ein;
                  eine neue Fassung eines vorhandenen Lernmoduls gilt sofort. Der Lernstand der
                  Azubis bleibt erhalten.
                </Begriff>
              </dl>
              <ul className="punkte">
                <li>
                  Die ZIP-Datei darf den Ordner selbst enthalten oder direkt seinen Inhalt – das
                  Portal findet das Paket an der Datei <code>themenfelder.json</code>.
                </li>
                <li>
                  Übernommen werden nur Dateien, die zu einem Inhaltspaket gehören. Was sonst in der
                  ZIP-Datei liegt, zeigt die Einreichung unter „Nicht übernommene Dateien“.
                </li>
                <li>
                  Unter den Karten steht der „Verlauf“, zugeklappt: eine Zeile je Schritt – wer wann
                  eingereicht hat und wann zurückgegeben oder hochgeladen wurde, mit Notiz und
                  Rückmeldung.
                </li>
                <li>
                  Alle Ausbilder sehen alle Einreichungen und den ganzen Verlauf, weil die
                  Lernmodule für das ganze Portal gelten.
                </li>
                <li>
                  Ausbildungsbeauftragte reichen nicht selbst ein. Sie wenden sich an einen
                  Ausbilder.
                </li>
              </ul>
              <p>
                Für den Betreiber: Er kann Pakete weiterhin auch als Ordner auf dem Server
                einbinden; wie, steht in der Datei <code>lerninhalte/README.md</code> des Portals.
              </p>
            </>
          ),
        },
        {
          id: 'lern-dateien',
          titel: 'Lerninhalte: Aufbau des Ordners und der Dateien',
          gruppe: 'Dateien und Formate',
          inhalt: (
            <>
              <p>
                Ein Lernmodul ist ein Ordner mit Textdateien. Hier steht, welche Dateien
                hineingehören und wie eine Themen-Datei aufgebaut ist. Wie du vorgehst und
                einreichst, steht im Kapitel „Lerninhalte für einen Beruf erstellen“.
              </p>
              <h3>Der Ordner</h3>
              <p>
                Der Name des Ordners ist die Kennung des Pakets: nur Kleinbuchstaben, Ziffern und
                Bindestrich, zum Beispiel <code>industriekaufleute</code>.
              </p>
              <pre
                className="datei-beispiel"
                tabIndex={0}
                aria-label="Aufbau des Ordners eines Lernmoduls"
              >
                {LERN_ORDNER}
              </pre>
              <dl className="begriffe">
                <Begriff wort="paket.json">
                  Titel, Quelle und Lizenz – stehen unter den Lerninhalten. Beispiel:{' '}
                  <code>
                    {
                      '{ "titel": "Industriekaufleute", "quelle": "Muster GmbH", "lizenz": "nur für den internen Gebrauch" }'
                    }
                  </code>
                </Begriff>
                <Begriff wort="meta.json">
                  Der Stand der Inhalte als Datum: <code>{'{ "stand": "2026-11-11" }'}</code>. Bei
                  jeder Änderung das Datum erhöhen – daran erkennt das Portal, dass es neu einlesen
                  soll.
                </Begriff>
                <Begriff wort="themenfelder.json">
                  Die Themenfelder in der Reihenfolge, in der sie erscheinen sollen. Je Themenfeld:{' '}
                  <code>id</code> (so heißt auch die Datei unter <code>themen/</code>),{' '}
                  <code>lernfelder</code> und <code>pruefung</code> (beides Listen kurzer Texte, die
                  als Marken am Themenfeld stehen).
                </Begriff>
                <Begriff wort="themen/">
                  Je Themenfeld eine Textdatei im Format Markdown – siehe unten.
                </Begriff>
                <Begriff wort="bilder/">
                  Grafiken, nur im Format SVG. Dateinamen nur mit Kleinbuchstaben, Ziffern und
                  Bindestrich. Das Portal übernimmt nur die Zeichnung selbst: Formen, Linien, Text,
                  Marker und Verläufe. Skripte, Links, Bewegung, Stilangaben und alles außerhalb der
                  Grafik fallen weg.
                </Begriff>
                <Begriff wort="zusatz/">
                  Nur für Abläufe Schritt für Schritt im Zusatzwissen. Das Format ist aufwendiger –
                  dafür am besten Hilfe holen.
                </Begriff>
              </dl>
              <h3>Eine Themen-Datei</h3>
              <pre className="datei-beispiel" tabIndex={0} aria-label="Beispiel einer Themen-Datei">
                {LERN_THEMA}
              </pre>
              <ul className="punkte">
                <li>
                  Ganz oben steht zwischen zwei Zeilen aus drei Strichen der Titel des Themenfelds.
                  Der Absatz danach ist „Worum geht’s“.
                </li>
                <li>
                  Jede Überschrift mit <code>##</code> ist ein <strong>Unterthema</strong> und
                  braucht eine Kennung in geschweiften Klammern: <code>{'{#buchungssaetze}'}</code>.
                  Nur Kleinbuchstaben, Ziffern und Bindestrich; in einer Datei jede nur einmal.
                </li>
                <li>
                  <strong>An dieser Kennung hängt der Lernstand der Azubis.</strong> Den Titel
                  darfst du jederzeit ändern – die Kennung nicht. Musst du sie doch ändern, sag es
                  dem Betreiber: Er trägt alt und neu in die Datei <code>umbenennungen.json</code>{' '}
                  ein, damit kein Lernstand verloren geht.
                </li>
                <li>
                  Im Unterthema sind diese Abschnitte erlaubt, alle freiwillig:{' '}
                  <code>### Kernbegriffe</code>, <code>### Tabelle: Titel</code> (beliebig oft),{' '}
                  <code>### Abbildung: Titel</code>, <code>### Befehle</code>,{' '}
                  <code>### Merksatz</code>, <code>### Prüfungsfrage</code>. Andere Überschriften
                  mit <code>###</code> meldet das Portal als Fehler.
                </li>
                <li>
                  Kernbegriffe immer in der Form <code>- **Begriff:** Erklärung</code>. Eine
                  Prüfungsfrage besteht aus dem Fragetext und nummerierten Lösungsschritten.
                </li>
                <li>
                  Am Ende der Datei dürfen <code>## Häufige Fehler</code> (Liste) und{' '}
                  <code>## Links</code> stehen. Links in der Form{' '}
                  <code>- [Titel](https://…) – Beschreibung</code>.
                </li>
                <li>
                  Zusatzwissen beginnt mit <code>## Zusatz: Titel {'{#kennung}'}</code>, darunter{' '}
                  <code>typ: text</code> und bei Bedarf <code>zu: kennung-des-unterthemas</code>.
                  Darin sind Abschnitte mit <code>###</code> frei; <code>### Checkliste: …</code>{' '}
                  zeigt Haken, <code>### Vergleich: …</code> mit Karten unter <code>####</code>{' '}
                  stellt Dinge nebeneinander.
                </li>
                <li>
                  Im Text gehen <code>**fett**</code>, <code>`Code`</code> und Links. Mehr
                  Auszeichnung gibt es nicht.
                </li>
                <li>
                  Tabellen dürfen mehrere Spalten haben. Passt eine Tabelle am Handy nicht in die
                  Breite, zeigt das Portal jede Zeile als Karte untereinander – mit der
                  Spaltenüberschrift über jedem Wert. Die erste Spalte steht dabei fett oben; nimm
                  dafür das, woran man die Zeile erkennt.
                </li>
              </ul>
            </>
          ),
        },
        {
          id: 'lern-allgemein',
          titel: 'Lerninhalte für alle Berufe festlegen',
          gruppe: 'Verwaltung',
          inhalt: (
            <>
              <p>
                Ein Lernmodul gehört sonst zu einem Beruf. Zusätzlich kannst du <strong>ein</strong>{' '}
                Lernmodul festlegen, das alle Azubis sehen – gedacht für Anleitungen, die in jedem
                Beruf gelten, zum Beispiel „Arbeiten und Prüfung“. Azubis lesen es nur: ohne Ampel,
                Notizen, Üben und Abzeichen.
              </p>
              <h3>So geht's</h3>
              <ol className="schritte">
                <li>
                  Die Inhalte müssen auf dem Server liegen. Entweder bindet der Betreiber sie als
                  Ordner ein, oder du reichst sie unter <Link zu="/lerninhalte">Lerninhalte</Link>{' '}
                  als ZIP-Datei ein und der Super-Admin lädt sie hoch.
                </li>
                <li>
                  Öffne <Link zu="/verwaltung/stammdaten/lerninhalte">Stammdaten</Link> und dort den
                  Reiter „Lerninhalte“. Unten steht das Feld „Lerninhalte für alle Berufe“.
                </li>
                <li>
                  Wähle das Lernmodul und dann „Auswahl speichern“. Mit „– aus –“ nimmst du es
                  wieder weg.
                </li>
              </ol>
              <h3>Gut zu wissen</h3>
              <ul className="punkte">
                <li>
                  Jeder Azubi sieht es sofort unter „Lernen“ – auch Azubis, deren Beruf kein eigenes
                  Lernmodul hat. Bei ihnen erscheint dadurch der Menüpunkt „Lernen“.
                </li>
                <li>
                  Das Format ist dasselbe wie bei jedem Lernmodul (Kapitel „Lerninhalte für einen
                  Beruf erstellen“). Prüfungsfragen und Karteikarten brauchst du hier nicht: Geübt
                  wird in diesem Bereich nicht.
                </li>
                <li>
                  Es wird nichts über die Azubis gespeichert – auch nicht, wer was gelesen hat.
                </li>
                <li>
                  Dasselbe Lernmodul kann zugleich an einem Beruf eingeschaltet sein. Dort hat es
                  dann wie gewohnt Ampel und Abzeichen. Sinnvoll ist das selten.
                </li>
                <li>Ist das Feld gesperrt, liegen noch keine Lerninhalte auf dem Server.</li>
                <li>
                  Du und die Ausbildungsbeauftragten seht das Lernmodul unter „Lerninhalte“ mit dem
                  Vermerk „alle Berufe“.
                </li>
                <li>
                  Die Azubis bekommen dazu keine Nachricht. Sag ihnen Bescheid, wenn es etwas Neues
                  gibt.
                </li>
              </ul>
            </>
          ),
        },
        {
          id: 'planer-datei',
          titel: 'Planer für einen Beruf erstellen: Aufbau der Datei',
          gruppe: 'Dateien und Formate',
          inhalt: (
            <>
              <p>
                Der Planer für die Prüfung (Abschlussprojekt, Gesellenstück, Fachaufgabe …) ist für
                jeden Beruf anders. Was er enthält, legst du in einer Textdatei fest:{' '}
                <code>planer.md</code>. Sie liegt im Inhaltspaket des Berufs direkt neben{' '}
                <code>themenfelder.json</code> und wird mit dem Paket eingereicht – siehe Kapitel
                „Lerninhalte für einen Beruf erstellen“. Ohne diese Datei gibt es für den Beruf
                keinen Planer.
              </p>
              <h3>So geht's</h3>
              <ol className="schritte">
                <li>
                  Schlag in der Ausbildungsordnung und im Merkblatt der Kammer oder Innung nach, was
                  für das Prüfungsvorhaben gilt: Fristen, Höchststunden, Pflichtangaben, Form der
                  Abgabe.
                </li>
                <li>
                  Leg im Ordner des Inhaltspakets die Datei <code>planer.md</code> an – nach dem
                  Beispiel unten. Nimm nur die Abschnitte, die zu deinem Beruf passen.
                </li>
                <li>
                  Gib jedem Termin, jedem Punkt einer Checkliste und jeder Frage eine{' '}
                  <strong>Kennung</strong> in geschweiften Klammern, zum Beispiel{' '}
                  <code>{'{#zeichnung}'}</code>.
                </li>
                <li>
                  Pack den ganzen Ordner als ZIP-Datei und reich ihn unter{' '}
                  <Link zu="/lerninhalte">Lerninhalte</Link> ein. Das Portal prüft die Datei sofort
                  und nennt Fehler mit Zeile.
                </li>
                <li>
                  Ist das Paket hochgeladen, schaltest du den Planer im Profil der Azubis frei
                  (Kapitel „Planer für die Prüfung freischalten“).
                </li>
              </ol>
              <h3>Beispiel</h3>
              <pre className="datei-beispiel" tabIndex={0} aria-label="Beispiel einer Planer-Datei">
                {PLANER_BEISPIEL}
              </pre>
              <h3>Die Abschnitte</h3>
              <dl className="begriffe">
                <Begriff wort="Kopf (zwischen den Zeilen ---)">
                  <code>titel</code> ist Pflicht und steht beim Azubi im Menü (höchstens 40
                  Zeichen). <code>untertitel</code> steht klein über dem Namensfeld.{' '}
                  <code>name-feld</code> und <code>name-beispiel</code> beschriften das erste
                  Eingabefeld. Mit <code>auftraggeber-feld</code> gibt es ein zweites Feld; ohne die
                  Zeile entfällt es.
                </Begriff>
                <Begriff wort="Text vor dem ersten Abschnitt">
                  Ein Satz, wozu der Planer dient. Er steht beim Azubi unter der Überschrift.
                </Begriff>
                <Begriff wort="## Termine">
                  Je Zeile ein Termin: <code>- Beschriftung {'{#kennung}'} – Hinweis</code>. Der
                  Hinweis ist freiwillig. Der Azubi trägt zu jedem Termin ein Datum ein. Höchstens
                  12 Termine.
                </Begriff>
                <Begriff wort="## Checkliste: Titel {#kennung}">
                  Beliebig viele Checklisten. Mit <code>###</code> teilst du sie in Gruppen. Je
                  Zeile ein Punkt: <code>- Text {'{#kennung}'} – Tipp</code>. Höchstens 60 Punkte je
                  Checkliste.
                </Begriff>
                <Begriff wort="## Zeitplanung">
                  <code>hoechststunden: 40</code> setzt eine Obergrenze; ohne die Zeile gibt es
                  keine. Die Liste darunter ist ein Vorschlag für die Phasen:{' '}
                  <code>- Name: Stunden</code>. Ein Absatz dazwischen steht als Hinweis über der
                  Tabelle.
                </Begriff>
                <Begriff wort="## Fragen: Titel {#kennung}">
                  Fragen zum Üben: <code>- Frage {'{#kennung}'}</code>. Der Azubi notiert sich zu
                  jeder Frage Stichworte. <code>timer: 15</code> zeigt eine Uhr, die 15 Minuten
                  herunterzählt – für den Vortrag.
                </Begriff>
                <Begriff wort="## Links">
                  <code>- [Titel](https://…) – Beschreibung</code>. Zum Beispiel das Merkblatt der
                  Kammer. Nur Adressen mit https.
                </Begriff>
              </dl>
              <p>
                Checklisten, Zeitplanung und Fragen stehen beim Azubi in der Reihenfolge der Datei.
                Die Termine stehen immer oben, die Links rechts im Kopf, ein Feld für Notizen immer
                unten.
              </p>
              <h3>Kennungen – das Wichtigste</h3>
              <p>
                Eine Kennung ist der feste Name eines Punktes. Das Portal merkt sich nicht „Anna hat
                ‚Zeichnung mit Maßen‘ abgehakt“, sondern „Anna hat <code>entwurf.zeichnung</code>{' '}
                abgehakt“ – also Kennung der Checkliste, Punkt, Kennung des Punktes. Der Text
                daneben ist nur die Beschriftung.
              </p>
              <dl className="begriffe">
                <Begriff wort="Du änderst den Text, die Kennung bleibt">
                  Haken, Datum und Stichworte der Azubis bleiben. Texte darfst du jederzeit
                  verbessern.
                </Begriff>
                <Begriff wort="Du änderst die Kennung">
                  Für das Portal ist das ein neuer Punkt. Die Eintragungen der Azubis zu diesem
                  Punkt sind nicht mehr zu sehen – als hätte niemand etwas eingetragen.
                </Begriff>
                <Begriff wort="Du löschst einen Punkt">
                  Er verschwindet bei den Azubis. Ihre Eintragung bleibt gespeichert und ist wieder
                  da, wenn die Kennung zurückkommt.
                </Begriff>
                <Begriff wort="Du fügst einen Punkt hinzu">
                  Er erscheint bei allen Azubis leer. Wer „16 von 16“ hatte, hat danach „16 von 17“.
                  Azubis, die den Planer schon benutzen, sehen oben den Hinweis „Dein Planer wurde
                  ergänzt“ und die Marke „neu“ am Punkt.
                </Begriff>
              </dl>
              <ul className="punkte">
                <li>
                  <strong>Merksatz: Texte darfst du ändern, Kennungen nicht.</strong>
                </li>
                <li>
                  Kennungen bestehen nur aus Kleinbuchstaben, Ziffern und Bindestrich. Wähle sie
                  kurz und nach dem Inhalt (<code>zeichnung</code>), nicht nach der Reihenfolge (
                  <code>punkt3</code>) – dann stimmen sie auch noch, wenn du Punkte umstellst.
                </li>
                <li>
                  Innerhalb einer Checkliste darf jede Kennung nur einmal vorkommen, ebenso
                  innerhalb der Termine und innerhalb eines Fragen-Abschnitts. Checklisten und
                  Fragen-Abschnitte brauchen untereinander verschiedene Kennungen. Das Portal prüft
                  das beim Einreichen.
                </li>
                <li>
                  Muss eine Kennung doch einmal anders heißen, trag alt und neu am Ende der Datei
                  ein. Dann nimmt das Portal die Eintragungen der Azubis mit:
                  <pre
                    className="datei-beispiel"
                    tabIndex={0}
                    aria-label="Beispiel für Umbenennungen"
                  >
                    {PLANER_UMBENENNEN}
                  </pre>
                  Vorn steht bei Checklisten und Fragen die Kennung des Abschnitts, bei Terminen das
                  Wort <code>termine</code>. Die Zeilen bleiben dauerhaft in der Datei stehen.
                </li>
                <li>
                  <strong>Das Portal passt mit auf:</strong> Fehlt in einer neuen Fassung eine
                  Kennung, die es bisher gab, fragt es dich vor dem Einreichen und nennt die
                  Kennungen. Brich dann ab und trag die Umbenennung ein – oder bestätige, wenn der
                  Punkt wirklich wegfallen soll.
                </li>
              </ul>
              <h3>Gut zu wissen</h3>
              <ul className="punkte">
                <li>
                  <strong>Aktualisieren heißt: das ganze Paket neu einreichen</strong> – unter
                  derselben Kennung des Pakets (dem Ordnernamen). Einzelne Dateien nachreichen geht
                  nicht. Nach dem Hochladen gilt die neue Fassung sofort für alle Azubis.
                </li>
                <li>
                  Die vorgeschlagenen Phasen der Zeitplanung wirken nur bei Azubis, die ihre
                  Zeitplanung noch nicht gespeichert haben. Danach gehört die Planung dem Azubi;
                  eine neue Fassung überschreibt sie nicht. Geänderte Höchststunden gelten sofort
                  für alle.
                </li>
                <li>
                  Was die Azubis eintragen, siehst du nicht – auch nicht als Verfasser der Datei.
                </li>
                <li>
                  Mehr als diese Bausteine kann der Planer nicht: keine eigenen Eingabefelder, keine
                  Rechnungen, keine Datei-Anhänge, nur ein Planer je Beruf.
                </li>
                <li>
                  Das Portal prüft nur den Aufbau. Ob Fristen, Stunden und Pflichtangaben stimmen,
                  kann es nicht wissen. Nenn im Planer die Quelle (Link zum Merkblatt) und prüfe die
                  Angaben, wenn die Kammer ihr Merkblatt ändert.
                </li>
                <li>
                  Eigene Texte verwenden: nichts aus Merkblättern, Lehrbüchern oder Prüfungen
                  abschreiben. Sinngemäß wiedergeben und verlinken ist in Ordnung.
                </li>
                <li>Bearbeiten mit einem Texteditor, nicht mit Word. Zeichensatz UTF-8.</li>
              </ul>
            </>
          ),
        },
        {
          id: 'einrichten',
          titel: 'Einen neuen Azubi einrichten',
          gruppe: 'Azubis betreuen',
          inhalt: (
            <>
              <p>
                Ein neuer Azubi braucht ein Konto und ein Profil. In dieser Reihenfolge fehlt am
                Ende nichts.
              </p>
              <h3>So geht's</h3>
              <ol className="schritte">
                <li>
                  Einmalig unter <Link zu="/verwaltung/stammdaten">Stammdaten</Link>{' '}
                  Ausbildungsberuf und Berufsschule anlegen. Name, Anschrift und Bundesland des
                  Betriebs (für die Feiertage) trägt vorher der Super-Admin ein.
                </li>
                <li>
                  Unter <Link zu="/verwaltung/konten">Konten</Link> das Konto anlegen: Rolle
                  „Azubi“, Microsoft-Anmeldename, Anzeigename. Die Anmeldung läuft über Microsoft;
                  beim ersten Anmelden wird das Konto fest verknüpft. Du bist damit gleich als
                  zuständiger Ausbilder eingetragen.
                </li>
                <li>
                  Unter <Link zu="/azubis">Azubis</Link> das Profil ausfüllen: Beruf, Berufsschule,
                  Ausbildungsbeginn, Wochenstunden, Prüfungstermine.{' '}
                  <strong>Erst mit einem Ausbildungsbeginn</strong> gibt es Berichtsheft und Plan.
                </li>
                <li>
                  Bei Bedarf Ausbildungsbeauftragte – oder einen anderen Ausbilder als Vertretung –
                  mit Zeitraum zuweisen.
                </li>
                <li>Im Ausbildungsplan Bausteine einfügen oder die Einträge von Hand anlegen.</li>
                <li>
                  Dem Azubi das Handbuch zeigen (Reiter „Azubi“ oben auf dieser Seite) und beim
                  ersten Bericht helfen.
                </li>
              </ol>
            </>
          ),
        },
        {
          id: 'konten',
          titel: 'Konten verwalten',
          gruppe: 'Verwaltung',
          inhalt: (
            <>
              <p>
                Unter „Konten“ legst du fest, wer sich am Portal anmelden darf und in welcher Rolle.
              </p>
              <h3>Gut zu wissen</h3>
              <ul className="punkte">
                <li>
                  Du legst Konten für Azubis und Ausbildungsbeauftragte an, sperrst oder löschst
                  sie. Von den Azubi-Konten siehst du nur die deiner Azubis (und die ohne
                  Ausbilder). Konten von Ausbildern verwaltet der Super-Admin.
                </li>
                <li>
                  <strong>Sperren</strong> verhindert die Anmeldung, alle Daten bleiben.{' '}
                  <strong>Löschen</strong> entfernt bei einem Azubi auch Berichte und Plan – das
                  lässt sich nicht rückgängig machen. Vorher bei Bedarf das Berichtsheft als PDF
                  herunterladen.
                </li>
                <li>
                  <strong>Nach der Ausbildung:</strong> 30 Tage nach dem Ende laut Profil erinnert
                  dich die Glocke, das Konto zu löschen. In der Liste steht dann „Ausbildung beendet
                  am …“. Sichere vorher bei Bedarf das Berichtsheft als PDF für die Personalakte.
                  Das Portal löscht nichts von selbst – du entscheidest.
                </li>
                <li>
                  „Verknüpfung lösen“ brauchst du nur, wenn die IT das Microsoft-Konto einer Person
                  neu angelegt hat. Es gehen keine Daten verloren. Die Verknüpfung löst nur der
                  Super-Admin – bei Azubis wie bei Ausbildungsbeauftragten. Den Anmeldenamen
                  korrigierst du selbst, solange sich dein Azubi noch nie angemeldet hat; danach und
                  bei Ausbildungsbeauftragten ändert ihn nur der Super-Admin.
                </li>
                <li>
                  Ein Konto, das schon eine andere Rolle hat (zum Beispiel eine
                  Ausbildungsbeauftragte), macht nur der Super-Admin zum Azubi.
                </li>
                <li>
                  Den Namen, den du beim Anlegen einträgst, ersetzt das Portal bei der ersten
                  Anmeldung durch den Namen aus Microsoft – und gleicht ihn bei jeder weiteren
                  Anmeldung an. Unterschriften unter alten Berichten behalten den Namen von damals.
                </li>
                <li>
                  Wann sich jemand zuletzt angemeldet hat, siehst du nicht – das sieht nur der
                  Super-Admin. So lässt sich aus dem Portal nicht ablesen, wann jemand arbeitet.
                  Deine eigene letzte Anmeldung steht unter „Konto“.
                </li>
                <li>
                  Auf der Seite selbst erklärt „Was bewirkt was?“ jede Rolle und jede Funktion mit
                  ihren Folgen.
                </li>
              </ul>
            </>
          ),
        },
        MEHRERE_KONTEN(rolle),
      ] satisfies Kapitel[])
    : []),
  {
    id: 'azubi-sicht',
    titel: 'Was der Azubi sieht',
    gruppe: 'Erste Schritte',
    inhalt: (
      <p>
        Azubis sehen nur ihre eigenen Daten. Ihre Startseite ist der Ausbildungsplan; im
        Berichtsheft schreiben und reichen sie ein. Was genau sie lesen, steht im Handbuch für
        Azubis{rolle === 'ausbilder' || rolle === 'beauftragter' ? ' (Reiter oben)' : ''}.
      </p>
    ),
  },
  DRUCKEN(rolle),
  KALENDER(rolle),
  GLOCKE(rolle),
  BENACHRICHTIGUNGEN(rolle),
  PROFILBILD(rolle),
  GERAETE(rolle),
  FEHLER(rolle),
  BARRIEREFREIHEIT,
  APP,
  BEDIENUNG,
];

const ADMIN: Kapitel[] = [
  {
    id: 'aufgabe',
    titel: 'Deine Aufgaben als Super-Admin',
    gruppe: 'Erste Schritte',
    inhalt: (
      <p>
        Du verwaltest Konten, siehst das Protokoll, bearbeitest{' '}
        <Link zu="/verwaltung/meldungen">Rückmeldungen</Link> (Fehler und Ideen fürs Portal), prüfst
        eingereichte Lerninhalte und lädst sie hoch, stellst das Logo ein und entscheidest, ob es
        den Begleiter der Azubis gibt. Ausbildungspläne, Berichte und Stammdaten siehst du nicht.
        Fehlermeldungen kommen von allen Nutzern über „Fehler melden“; die Zahl am Menüpunkt zeigt
        die offenen. „Als Text kopieren“ erzeugt eine Fassung ohne Namen zum Weitergeben.
      </p>
    ),
  },
  {
    id: 'konten',
    titel: 'Konten verwalten',
    gruppe: 'Verwaltung',
    inhalt: (
      <>
        <p>Du verwaltest alle Konten des Portals – auch die der Ausbilder.</p>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>
            Unter <Link zu="/verwaltung/konten">Konten</Link> legst du Konten an, sperrst oder
            löschst sie – auch die der Ausbilder.
          </li>
          <li>
            Ausbilder sehen nur ihre eigenen Azubis, Azubis ohne Ausbilder und Vertretungen. Mit dem
            Haken <strong>„sieht alle Azubis“</strong> an einem Ausbilder-Konto gibst du die
            Gesamtsicht über alle Azubis des Betriebs – gedacht für die Ausbildungsleitung. Legst du
            selbst ein Azubi-Konto an, hat der Azubi zunächst keinen Ausbilder; alle Ausbilder sehen
            ihn, bis einer ihn übernimmt.
          </li>
          <li>
            Azubis, Ausbildungsbeauftragte und Ausbilder melden sich mit ihrem Microsoft-Konto an.
            Beim Anlegen genügt der Microsoft-Anmeldename. Den Namen übernimmt das Portal bei jeder
            Anmeldung aus Microsoft; Unterschriften unter alten Berichten behalten den Namen von
            damals.
          </li>
          <li>
            Die Verknüpfung mit Microsoft löst nur du – bei allen Rollen. Auch den Anmeldenamen
            änderst nur du; Ausbilder korrigieren ihn allein bei eigenen Azubis, die sich noch nie
            angemeldet haben. Wer die Verknüpfung ändert, bestimmt, welches Microsoft-Konto das
            Portal-Konto bekommt. Ebenso machst nur du ein Konto mit anderer Rolle zum Azubi.
          </li>
          <li>
            Nur der Super-Admin meldet sich lokal mit Passwort an (mindestens 14 Zeichen) – unter
            der Adresse des Portals mit <code>/super</code> am Ende.
          </li>
          <li>
            Die Spalte „Letzte Anmeldung“ siehst nur du. Ausbilder sehen sie nicht – sie verwalten
            Konten, sollen daraus aber keine Arbeitszeiten ablesen können. Gedacht ist sie, um
            verwaiste Konten zu finden.
          </li>
        </ul>
      </>
    ),
  },
  MEHRERE_KONTEN('admin'),
  {
    id: 'protokoll',
    titel: 'Das Protokoll lesen',
    gruppe: 'Verwaltung',
    inhalt: (
      <>
        <p>
          Das <Link zu="/verwaltung/protokoll">Protokoll</Link> zeigt Anmeldungen und Änderungen an
          Konten, Zuweisungen, Stammdaten und Azubi-Profilen. Berichte und Ausbildungspläne
          erscheinen dort nicht – weder ihr Inhalt noch, wer wann eingereicht oder abgezeichnet hat.
          Nur du kannst das Protokoll einsehen. Nach 90 Tagen löscht das Portal jeden Eintrag von
          selbst – auch Anmeldungen. Ist der Alarm an die IT eingerichtet, meldet das Portal dorthin
          unter anderem jede Anmeldung des Super-Admins, den Notfallzugang und gehäufte Fehlversuche
          – nur Art und Zeit, ohne Namen; was genau geschah, steht hier im Protokoll.
        </p>
        <h3>So geht's</h3>
        <ol className="schritte">
          <li>
            Tippe in „Suchen“ einen Namen, ein Ereignis oder ein Stück aus den Einzelheiten – die
            Liste zeigt sofort nur noch, was passt.
          </li>
          <li>
            Mit „Ereignis“ grenzt du auf eine Art ein, zum Beispiel „Anmeldung fehlgeschlagen“.
          </li>
          <li>Unter der Liste holt „Weitere … Einträge anzeigen“ die nächsten 50 dazu.</li>
        </ol>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>Gesucht wird in den neuesten 200 Einträgen, die die Seite geladen hat.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'lernpruefung',
    titel: 'Lerninhalte prüfen und hochladen',
    gruppe: 'Verwaltung',
    inhalt: (
      <>
        <p>
          Ausbilder reichen Lerninhalte für das Lernmodul als ZIP-Datei ein. Unter{' '}
          <Link zu="/verwaltung/lerninhalte">Lerninhalte</Link> stehen oben die Einreichungen, die
          auf dich warten; eine Zahl am Menüpunkt zeigt, wie viele es sind. Was erledigt ist, steht
          darunter zugeklappt im „Verlauf“ – eine Zeile je Schritt.
        </p>
        <h3>Begriffe</h3>
        <dl className="begriffe">
          <Begriff wort="Was das Portal schon geprüft hat">
            Den Aufbau: Jede Einreichung wurde mit dem Einleser des Lernmoduls gelesen. Pakete mit
            Fehlern kommen gar nicht erst bei dir an. Hinweise (zum Beispiel ein Unterthema ohne
            Inhalt) stehen an der Einreichung.
          </Begriff>
          <Begriff wort="Was du prüfst">
            Den Inhalt: Stimmt er fachlich, ist er eigener Text (Urheberrecht), stehen keine Namen
            oder Daten realer Personen darin? Mit „ZIP-Datei herunterladen“ siehst du dir die
            Dateien an.
          </Begriff>
          <Begriff wort="Folgen für vorhandene Daten">
            Steht an einer Einreichung, wenn die neue Fassung Kennungen nicht mehr enthält, an denen
            Lernstand oder Eintragungen im Planer hängen – oder wenn du dasselbe Lernmodul schon als
            Ordner auf dem Server einbindest. Der Ausbilder hat das beim Einreichen bestätigt.
            Prüfe, ob es so gewollt ist, bevor du hochlädst.
          </Begriff>
          <Begriff wort="Einreichung zurückgeben …">
            Mit Rückmeldung, was zu ändern ist. Der Ausbilder liest sie und reicht neu ein.
          </Begriff>
          <Begriff wort="Lerninhalte hochladen …">
            Übernimmt das Paket ins Portal, auf Wunsch mit einem Kommentar. Gibt es schon ein
            Lernmodul mit dieser Kennung, wird es ersetzt und gilt sofort für alle Azubis, deren
            Beruf es nutzt. Ihr Lernstand bleibt erhalten.
          </Begriff>
        </dl>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>
            Ist die Benachrichtigung in Teams eingerichtet (siehe „Rückmeldungen bearbeiten“),
            erscheint dort ein Hinweis, sobald jemand Lerninhalte einreicht.
          </li>
          <li>
            Ein neues Lernmodul sehen Azubis erst, wenn ein Ausbilder es in den Stammdaten an einem
            Beruf einschaltet.
          </li>
          <li>
            Hochgeladene Pakete liegen im Datenordner des Portals unter <code>lerninhalte/</code>{' '}
            und sind damit in der Datensicherung. Sie gehen vor ein gleichnamiges Paket, das als
            Ordner auf dem Server eingebunden ist.
          </li>
          <li>
            Zu einem Paket kann ein Planer für die Prüfung gehören (Datei <code>planer.md</code>, z.
            B. für das Abschlussprojekt). Die Einreichung zeigt dann „Planer: …“. Prüfe ihn wie die
            Cheatsheets: eigener Text, keine Personen, Links nur zu vertrauenswürdigen Seiten.
          </li>
          <li>
            Eine neue Fassung ersetzt das ganze Paket. Was Azubis im Planer eingetragen haben, hängt
            an den Kennungen der Punkte und bleibt erhalten, solange die Kennungen gleich bleiben.
            Was sie eintragen, siehst du nicht.
          </li>
          <li>Nach der Entscheidung löscht das Portal die eingereichte ZIP-Datei.</li>
          <li>
            Lerninhalte sind keine Daten über Personen. Den Lernstand der Azubis siehst du weiterhin
            nicht.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'meldungen',
    titel: 'Rückmeldungen bearbeiten',
    gruppe: 'Verwaltung',
    inhalt: (
      <>
        <p>
          Über „Rückmeldung geben“ (das Symbol mit den zwei Daumen oben in der Leiste) erreichen
          dich Fehler und Ideen fürs Portal.
        </p>
        <h3>Begriffe</h3>
        <dl className="begriffe">
          <Begriff wort="Fehler">
            Etwas funktioniert nicht. Mit Seite, Version, Browser, Fenstergröße und – wenn angehängt
            – einem Bildschirmfoto. Nur du liest das.
          </Begriff>
          <Begriff wort="Idee">
            Ein Wunsch ans Portal, mit Name, Rolle und Seite, ohne technische Angaben. Die Ausbilder
            lesen die Ideen mit; auf „erledigt“ setzen und löschen kannst nur du.
          </Begriff>
          <Begriff wort="Wünsche zu Lerninhalten">
            Die dritte Art siehst du nicht: Azubis schreiben, was sie im Lernmodul besser erklärt
            haben möchten. Das geht ohne Namen nur an die Ausbilder – wie der Lernstand ist es nicht
            für den Betreiber gedacht.
          </Begriff>
        </dl>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>
            Jede angemeldete Person kann einen Fehler melden oder eine Idee schicken. Beides steht
            unter <Link zu="/verwaltung/meldungen">Rückmeldungen</Link>; die Zahl am Menüpunkt zeigt
            die offenen. Gibt es beides, kannst du oben nach Fehlern oder Ideen filtern.
          </li>
          <li>
            Ein Bildschirmfoto erscheint erst nach einem Klick. Es kann Inhalte zeigen, die du sonst
            nicht siehst – etwa Texte aus Berichten.
          </li>
          <li>
            <strong>Nachfragen:</strong> Unter jeder Meldung „Rückfrage stellen“ aufklappen,
            schreiben, „Rückfrage senden“. Die Person sieht es in ihrer Glocke (und per Teams oder
            E-Mail, wenn sie das eingeschaltet hat) und antwortet unter „Meine Meldungen“. Bei Ideen
            können auch die Ausbilder nachfragen und lesen das Gespräch mit. Hat die Person zuletzt
            geschrieben, steht an der Meldung „Neue Antwort“; ihre Antwort öffnet eine erledigte
            Meldung wieder. Gibt es das Konto nicht mehr, ist keine Rückfrage möglich.
          </li>
          <li>
            „Als Text kopieren“ erzeugt eine Fassung ohne Namen zum Weitergeben. „Als erledigt
            markieren“ räumt die Liste auf, „Meldung löschen“ entfernt sie sofort endgültig, samt
            Gespräch. Erledigte Meldungen löscht das Portal 30 Tage nach „erledigt“ von selbst, samt
            Gespräch und Bildschirmfoto; offene bleiben. Wird eine erledigte Meldung durch eine
            Antwort wieder offen, beginnt die Frist neu.
          </li>
          <li>
            Wer den Server betreibt, kann eine Benachrichtigung in Teams einrichten; sie kommt bei
            jedem neuen Fehler, jeder neuen Idee und jeder Antwort auf eine Rückfrage – so erfährst
            du davon, obwohl du keine Glocke hast. Ob sie eingerichtet ist, steht oben auf der
            Seite; dort lässt sich auch eine Testnachricht senden.
          </li>
          <li>
            Davon getrennt sind die persönlichen Benachrichtigungen per Teams und E-Mail, die
            Azubis, Ausbildungsbeauftragte und Ausbilder unter „Konto“ für sich einschalten. Sie
            brauchen eine eigene Einrichtung auf dem Server (README, Abschnitt „Benachrichtigungen
            per Teams und E-Mail“). Ein Super-Admin bekommt keine.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'logo',
    titel: 'Das Logo des Betriebs hinterlegen',
    gruppe: 'Verwaltung',
    inhalt: (
      <p>
        Unter <Link zu="/verwaltung/einrichtung/logo">Einrichtung</Link> (am Handy unter „Mehr“) im
        Reiter „Logo“ hinterlegst du das Logo des Betriebs (PNG, JPEG oder WebP, höchstens 150 KB) –
        eines für die helle und, wenn du möchtest, eines für die dunkle Darstellung. Es steht in der
        Kopfzeile und auf der Anmeldeseite; „Ausbildungsportal“ bleibt klein daneben stehen. Die
        Kopfzeile ist in beiden Darstellungen dunkel (Indigo) – dort steht deshalb das Logo für die
        dunkle Darstellung. Gibt es nur das helle, steht es in der Kopfzeile auf einem kleinen
        weißen Schild.
      </p>
    ),
  },
  {
    id: 'teams-app',
    titel: 'Die Teams-App einrichten',
    gruppe: 'Verwaltung',
    inhalt: (
      <>
        <p>
          Mit der App „Ausbildungsportal“ läuft das Portal direkt in Teams – angemeldet wird mit dem
          Microsoft-Konto, ohne erneute Eingabe. Benachrichtigungen per Teams erscheinen unter
          „Aktivität“. Das Paket der App lädst du unter{' '}
          <Link zu="/verwaltung/einrichtung/teams">Einrichtung</Link> im Reiter „Teams-App“
          herunter. Den Rest erledigt, wer Entra und Teams verwaltet.
        </p>
        <h3>So geht's</h3>
        <ol className="schritte">
          <li>
            In Entra bekommt die App-Registrierung des Portals die Anwendungsberechtigung
            „TeamsActivity.Send“ (Microsoft Graph) mit Administratorzustimmung.
          </li>
          <li>
            Ebenfalls in Entra wird unter „API verfügbar machen“ der Bereich „access_as_user“ für
            Teams angelegt. Die Anwendungs-ID-URI steht unter „Teams-App“.
          </li>
          <li>
            Öffne <Link zu="/verwaltung/einrichtung/teams">Einrichtung</Link>, Reiter „Teams-App“,
            und klicke auf „App-Paket herunterladen“.
          </li>
          <li>
            Das Paket wird im Teams Admin Center unter „Apps verwalten“ hochgeladen und per
            Setup-Richtlinie für alle installiert, die das Portal nutzen.
          </li>
          <li>
            Unter „Teams-App“ auf „Teams-App einschalten“ klicken. Erst dann gehen Nachrichten
            hinaus. Ist in Teams schon eine App mit anderer ID hochgeladen (etwa nach dem
            Neuaufsetzen des Portals), trägst du deren ID vorher unter „App-ID ändern“ ein.
          </li>
          <li>
            Unter „Konto“ schickt sich jemand mit Microsoft-Konto eine Testnachricht per Teams.
          </li>
        </ol>
        <h3>Begriffe</h3>
        <dl className="begriffe">
          <Begriff wort="App-Paket">
            Eine ZIP-Datei mit der Beschreibung der App (manifest.json) und zwei Symbolen. Nur sie
            wird im Teams Admin Center hochgeladen.
          </Begriff>
          <Begriff wort="App-ID">
            Die feste Kennung der App in Teams. Ändert sie sich, gilt die App als neue App und muss
            neu verteilt werden.
          </Begriff>
          <Begriff wort="Aktivität">
            Der Bereich in Teams mit der Glocke. Dort stehen die Benachrichtigungen aus dem Portal.
          </Begriff>
          <Begriff wort="Single Sign-on">
            Teams meldet die Person mit ihrem Microsoft-Konto im Portal an – ohne erneute Eingabe.
            In Teams gilt dafür eine eigene Sitzung; unter „Angemeldete Geräte“ steht sie als
            „Teams“.
          </Begriff>
        </dl>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>
            Ändern sich die Adresse des Portals oder der Name des Betriebs, bekommt das nächste
            Paket von selbst eine höhere Version. Es wird dann im Teams Admin Center als
            Aktualisierung hochgeladen.
          </li>
          <li>
            Ohne die App-ID in der .env gehen keine Nachrichten per Teams hinaus, und das Portal
            lässt sich nicht in Teams öffnen. Bei den Personen ist der Haken „Teams“ dann gesperrt,
            mit Grund.
          </li>
          <li>
            Klappt die Anmeldung in Teams nicht, zeigt die App „Im Browser öffnen“. Der Grund steht
            im Log des Portals und im Protokoll.
          </li>
          <li>Die Nachrichten nennen keine Namen und keine Inhalte – nur, was passiert ist.</li>
          <li>
            Der frühere Weg über einen Teams-Workflow (TEAMS_CHAT_WEBHOOK_URL) wird nicht mehr
            genutzt. Der Workflow für den Kanal bei neuen Fehlern und Ideen bleibt.
          </li>
          <li>Das Herunterladen des Pakets steht im Protokoll.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'begleiter-schalter',
    titel: 'Den Begleiter der Azubis ein- oder ausschalten',
    gruppe: 'Verwaltung',
    inhalt: (
      <>
        <p>
          Azubis können sich einen Begleiter aussuchen: eine kleine Figur, die sie durch die
          Ausbildung begleitet und mit der Zeit Zubehör bekommt. Ob es den Begleiter in eurem Portal
          gibt, entscheidest du.
        </p>
        <h3>So geht's</h3>
        <ol className="schritte">
          <li>
            Öffne <Link zu="/verwaltung/einrichtung/azubis">Einrichtung</Link> und dort den Reiter
            „Für Azubis“.
          </li>
          <li>
            Setze oder entferne unter „Begleiter für Azubis“ den Haken. Er wird sofort gespeichert.
          </li>
        </ol>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>
            Am Anfang ist der Begleiter eingeschaltet. Jeder Azubi entscheidet dann selbst, ob er
            einen will.
          </li>
          <li>
            Schaltest du ihn aus, verschwindet er bei allen Azubis. Unter „Konto“ steht bei ihnen,
            dass er für das Portal ausgeschaltet ist. Figur, Name und Zubehör bleiben gespeichert –
            schaltest du wieder ein, ist alles wie vorher.
          </li>
          <li>
            Du siehst nicht, welcher Azubi einen Begleiter hat, welche Figur es ist oder wie sie
            heißt. Das sehen auch Ausbilder und Ausbildungsbeauftragte nicht.
          </li>
          <li>
            Das Zubehör hängt nur an der Ausbildungszeit, nicht an dem, was ein Azubi im Portal
            macht. Es gibt keine Punkte und keinen Vergleich.
          </li>
          <li>
            Der Begleiter erinnert Azubis an das, was ansteht – zum Beispiel an einen fehlenden
            Bericht oder einen Firmentermin. Das sieht nur der Azubi; gespeichert wird dazu nur,
            welche Erinnerungen er abgeschaltet hat.
          </li>
          <li>Das Ein- und Ausschalten steht im Protokoll.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'betrieb',
    titel: 'Die Angaben zum Betrieb eintragen',
    gruppe: 'Verwaltung',
    inhalt: (
      <>
        <p>
          Name, Anschrift und Bundesland des Betriebs gelten für das ganze Portal. Du trägst sie
          einmal bei der Einrichtung ein.
        </p>
        <h3>So geht's</h3>
        <ol className="schritte">
          <li>
            Öffne <Link zu="/verwaltung/einrichtung">Einrichtung</Link>. Der erste Reiter ist
            „Betrieb“.
          </li>
          <li>Trage Name und Anschrift ein und wähle das Bundesland.</li>
          <li>Wähle „Betrieb speichern“.</li>
        </ol>
        <h3>Begriffe</h3>
        <dl className="begriffe">
          <Begriff wort="Name und Anschrift">
            Stehen im Kopf gedruckter Berichtshefte; der Name steht auch in den Mails des Portals.
          </Begriff>
          <Begriff wort="Bundesland">
            Bestimmt die Feiertage – im Ausbildungsplan, im Jahreskalender und beim Zählen der
            Urlaubstage aller Azubis.
          </Begriff>
        </dl>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>
            Wer das Bundesland ändert, ändert die Feiertage für alle – sprich eine Änderung vorher
            mit den Ausbildern ab.
          </li>
          <li>
            Ausbilder sehen in den Stammdaten, nach welchem Bundesland die Feiertage gelten, ändern
            es aber nicht.
          </li>
          <li>
            In welcher Form Azubis ihre Berichte schreiben, legen die Ausbilder in den Stammdaten
            fest – nicht du.
          </li>
          <li>Jede Änderung steht im Protokoll.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'personalstelle',
    titel: 'Die Personalstelle eintragen',
    gruppe: 'Verwaltung',
    inhalt: (
      <>
        <p>
          Wird ein Urlaub genehmigt oder storniert, schickt das Portal eine kurze Mail an die
          Personalstelle. Adresse und Anrede legst du fest.
        </p>
        <h3>So geht's</h3>
        <ol className="schritte">
          <li>
            Öffne <Link zu="/verwaltung/einrichtung/personalstelle">Einrichtung</Link> und dort den
            Reiter „Personalstelle“.
          </li>
          <li>
            Trage genau eine Mail-Adresse ein, am besten ein Sammelpostfach, und – wenn du möchtest
            – die Anrede.
          </li>
          <li>Wähle „Personalstelle speichern“.</li>
          <li>Prüfe mit „Testmail an die Personalstelle senden“, ob die Mail ankommt.</li>
        </ol>
        <h3>Begriffe</h3>
        <dl className="begriffe">
          <Begriff wort="Anrede in der Mail">
            So beginnt die Mail, zum Beispiel „Hallo Kim“ oder „Guten Tag Frau Beispiel“. Das Komma
            dahinter setzt das Portal. Leer heißt „Guten Tag“.
          </Begriff>
          <Begriff wort="Testmail">
            Geht an die gespeicherte Adresse. Der Knopf ist gesperrt, solange kein Mailserver
            eingerichtet ist (Datei <code>.env</code>) oder die Adresse fehlt.
          </Begriff>
        </dl>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>
            In der Mail stehen Name, Zeitraum und Arbeitstage des Urlaubs – deshalb änderst nur du
            Adresse und Anrede. Ausbilder sehen die Adresse in den Stammdaten (Reiter
            „Berichtsheft“), damit auffällt, wenn die Mails woandershin gehen; die Anrede sehen sie
            nicht.
          </li>
          <li>Ohne Adresse gehen keine Urlaubsmails raus. Die Genehmigung gilt trotzdem.</li>
          <li>Jede Änderung der Adresse steht mit alter und neuer Adresse im Protokoll.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'vault-schalter',
    titel: 'Den Game Vault der Azubis ein- oder ausschalten',
    gruppe: 'Verwaltung',
    inhalt: (
      <>
        <p>
          Der Game Vault ist ein freiwilliges Spiel unter „Lernen“: Azubis pflegen ein Pflanzenregal
          mit Tropfen, die sie für Berichte und fürs Lernen bekommen. Ob es ihn in eurem Portal
          gibt, entscheidest du.
        </p>
        <h3>So geht's</h3>
        <ol className="schritte">
          <li>
            Öffne <Link zu="/verwaltung/einrichtung/azubis">Einrichtung</Link> und dort den Reiter
            „Für Azubis“.
          </li>
          <li>
            Setze oder entferne unter „Game Vault für Azubis“ den Haken. Er wird sofort gespeichert.
          </li>
        </ol>
        <h3>Gut zu wissen</h3>
        <ul className="punkte">
          <li>
            <strong>Am Anfang ist der Game Vault ausgeschaltet.</strong> Er belohnt eingereichte
            Berichte und Lernen – sprich vor dem Einschalten am besten mit dem Betriebsrat.
          </li>
          <li>
            Du siehst nicht, wer ein Regal hat oder was darin steht. Das sehen auch Ausbilder und
            Ausbildungsbeauftragte nicht. Es gibt keine Rangliste.
          </li>
          <li>
            Tropfen und Funken werden nicht mitgeschrieben, sondern jedes Mal aus Berichtsheft und
            Lernstand errechnet. Es gibt keine Fristen. Gespeichert werden nur Ausgaben, ein Zähler
            für wiederholte Karteikarten und je Pflanze der Tag, an dem sie zuletzt gegossen wurde.
          </li>
          <li>
            Zum Game Vault gehören auch Duelle: Azubis desselben Berufs, die beide mitmachen,
            spielen dieselbe Runde gegeneinander. Solange ein Duell läuft, speichert das Portal, wer
            gegen wen spielt, und die Ergebnisse; danach wird es gelöscht. Auch das siehst du nicht.
          </li>
          <li>
            Schaltest du aus, verschwindet der Game Vault bei allen Azubis. Ihre Regale bleiben
            gespeichert.
          </li>
          <li>Das Ein- und Ausschalten steht im Protokoll.</li>
        </ul>
      </>
    ),
  },
  GERAETE('admin'),
  FEHLER('admin'),
  BARRIEREFREIHEIT,
  APP,
  BEDIENUNG,
];

const kapitelVon = (r: Rolle): Kapitel[] => {
  const alle = r === 'azubi' ? AZUBI : r === 'admin' ? ADMIN : BETREUUNG(r);
  // nach Gruppen sortiert; innerhalb einer Gruppe in der Reihenfolge, in der die Kapitel oben stehen
  return GRUPPEN.flatMap((g) => alle.filter((k) => k.gruppe === g));
};

/** true ab der Breite, bei der das Inhaltsverzeichnis links neben dem Text steht */
function useBreit(): boolean {
  const [breit, setBreit] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
  useEffect(() => {
    const m = window.matchMedia('(min-width: 1024px)');
    const hoere = () => setBreit(m.matches);
    m.addEventListener('change', hoere);
    return () => m.removeEventListener('change', hoere);
  }, []);
  return breit;
}

export function Handbuch({ rolle, onFuehrung }: { rolle: Rolle; onFuehrung: () => void }) {
  // Ausbilder und Beauftragte können auch das Handbuch der Azubis lesen, um ihnen zu helfen
  const ansichten: Rolle[] =
    rolle === 'ausbilder'
      ? ['ausbilder', 'beauftragter', 'azubi']
      : rolle === 'beauftragter'
        ? ['beauftragter', 'azubi']
        : [rolle];
  const [ansicht, setAnsicht] = useState<Rolle>(rolle);
  const [suche, setSuche] = useState('');
  const [aktiv, setAktiv] = useState<string | null>(null);
  const [inhaltOffen, setInhaltOffen] = useState(false);
  const breit = useBreit();
  const { naviZu } = useAnsicht();
  const kapitel = useMemo(() => kapitelVon(ansicht), [ansicht]);
  // Text jedes Kapitels in Kleinbuchstaben – für die Suche; wird gelesen, solange alle Kapitel angezeigt sind
  const texte = useRef(new Map<string, string>());

  const wort = suche.trim().toLowerCase();
  const gefunden = wort
    ? kapitel.filter(
        (k) =>
          k.titel.toLowerCase().includes(wort) ||
          (texte.current.get(`${ansicht}:${k.id}`) ?? '').includes(wort),
      )
    : kapitel;
  const nummer = (k: Kapitel) => kapitel.indexOf(k) + 1;

  useEffect(() => {
    if (wort) return;
    for (const k of kapitel) {
      const el = document.getElementById(`kapitel-${k.id}`);
      if (el) texte.current.set(`${ansicht}:${k.id}`, (el.textContent ?? '').toLowerCase());
    }
  }, [ansicht, kapitel, wort]);

  const springe = (id: string) => {
    setInhaltOffen(false);
    // erst nach dem Einklappen springen, sonst verrutscht das Ziel
    window.requestAnimationFrame(() => {
      const el = document.getElementById(`kapitel-${id}`);
      el?.scrollIntoView({ block: 'start' });
      el?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
    });
  };

  // Verweise aus dem Portal (HandbuchLink) öffnen das Handbuch gleich beim richtigen Kapitel
  useEffect(() => {
    const zeige = () => {
      const id = /^#kapitel-([a-z-]+)$/.exec(window.location.hash)?.[1];
      if (!id) return;
      document.querySelectorAll('.kapitel.ziel').forEach((x) => x.classList.remove('ziel'));
      const el = document.getElementById(`kapitel-${id}`);
      if (el) {
        el.scrollIntoView({ block: 'start' });
        el.classList.add('ziel');
        return;
      }
      // steht das Kapitel nur im Handbuch einer anderen Rolle, die man lesen darf, dorthin wechseln
      const andere = ansichten.find((r) => r !== ansicht && kapitelVon(r).some((k) => k.id === id));
      if (andere) setAnsicht(andere);
    };
    zeige();
    window.addEventListener('hashchange', zeige);
    return () => window.removeEventListener('hashchange', zeige);
  }, [ansicht]); // eslint-disable-line react-hooks/exhaustive-deps

  // im Inhaltsverzeichnis markieren, welches Kapitel gerade oben im Fenster steht
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return;
    const sichtbar = new Set<string>();
    const beobachter = new IntersectionObserver(
      (eintraege) => {
        for (const e of eintraege) {
          const id = e.target.id.replace('kapitel-', '');
          if (e.isIntersecting) sichtbar.add(id);
          else sichtbar.delete(id);
        }
        setAktiv(gefunden.find((k) => sichtbar.has(k.id))?.id ?? null);
      },
      { rootMargin: '-80px 0px -55% 0px' },
    );
    for (const k of gefunden) {
      const el = document.getElementById(`kapitel-${k.id}`);
      if (el) beobachter.observe(el);
    }
    return () => beobachter.disconnect();
  }, [ansicht, wort]); // eslint-disable-line react-hooks/exhaustive-deps

  // das markierte Kapitel im Verzeichnis sichtbar halten – nur das Verzeichnis rollt, nicht die Seite
  useEffect(() => {
    const nav = document.querySelector<HTMLElement>('nav.handbuch-inhalt');
    const knopf = nav?.querySelector<HTMLElement>('button.aktiv');
    if (!nav || !knopf || nav.scrollHeight <= nav.clientHeight) return;
    const n = nav.getBoundingClientRect();
    const k = knopf.getBoundingClientRect();
    if (k.top < n.top + 8) nav.scrollTop -= n.top + 8 - k.top;
    else if (k.bottom > n.bottom - 8) nav.scrollTop += k.bottom - (n.bottom - 8);
  }, [aktiv]);

  const verzeichnis = (
    <>
      <label className="handbuch-suche">
        Im Handbuch suchen
        <input
          type="search"
          value={suche}
          placeholder="z. B. Urlaub"
          onChange={(e) => setSuche(e.target.value)}
        />
      </label>
      <p className="leise klein" role="status">
        {wort
          ? gefunden.length === 0
            ? 'Kein Kapitel gefunden. Versuch ein anderes Wort.'
            : `${gefunden.length} von ${kapitel.length} Kapiteln enthalten „${suche.trim()}“.`
          : `${kapitel.length} Kapitel`}
      </p>
      {GRUPPEN.filter((g) => gefunden.some((k) => k.gruppe === g)).map((g) => (
        <div key={g} className="handbuch-gruppe">
          <h3>{g}</h3>
          <ul>
            {gefunden
              .filter((k) => k.gruppe === g)
              .map((k) => (
                <li key={k.id}>
                  <button
                    type="button"
                    className={aktiv === k.id ? 'aktiv' : undefined}
                    aria-current={aktiv === k.id ? 'location' : undefined}
                    onClick={() => springe(k.id)}
                  >
                    <span className="handbuch-nr">{nummer(k)}.</span> {k.titel}
                  </button>
                </li>
              ))}
          </ul>
        </div>
      ))}
      <div className="aktionen links">
        {ansicht === rolle && (
          <button type="button" className="knopf" onClick={onFuehrung}>
            Führung starten
          </button>
        )}
        <button type="button" className="knopf schlicht" onClick={() => window.print()}>
          Handbuch drucken
        </button>
      </div>
      {ansicht === rolle && (
        <p className="leise klein">
          Die Führung zeigt dir die wichtigsten Stellen direkt im Portal. Sie dauert etwa eine
          Minute.
        </p>
      )}
    </>
  );

  return (
    <>
      <div className="ansicht-kopf">
        <h1>Handbuch</h1>
        <AnsichtKnoepfe />
      </div>
      <p className="leise">
        {ansicht === 'azubi'
          ? 'Hier steht, wie das Portal funktioniert – kurz und der Reihe nach.'
          : `Anleitung für die Rolle ${ROLLE_TEXT[ansicht]}.`}{' '}
        Jedes Kapitel ist gleich aufgebaut: erst wozu, dann „So geht's“, „Begriffe“ und „Gut zu
        wissen“.
      </p>
      {ansichten.length > 1 && (
        <div className="filter nicht-drucken" role="group" aria-label="Handbuch für">
          {ansichten.map((r) => (
            <button
              key={r}
              type="button"
              className="knopf schlicht"
              aria-pressed={ansicht === r}
              onClick={() => {
                // eine Sprungmarke aus einem Verweis gilt für das alte Handbuch – sonst spränge die Ansicht gleich wieder zurück
                if (window.location.hash)
                  window.history.replaceState(window.history.state, '', window.location.pathname);
                setAnsicht(r);
                setSuche('');
              }}
            >
              {ROLLE_TEXT[r]}
            </button>
          ))}
        </div>
      )}
      <div className={`handbuch${breit && naviZu ? ' navi-zu' : ''}`}>
        {breit && naviZu ? (
          <nav
            aria-label="Inhalt des Handbuchs"
            className="karte handbuch-inhalt schmal nicht-drucken"
          >
            <NaviKnopf was="Inhalt" />
            <button
              type="button"
              className="navi-knopf"
              aria-label="Im Handbuch suchen"
              title="Im Handbuch suchen"
              onClick={() => {
                setzeNaviZu(false);
                requestAnimationFrame(() =>
                  document.querySelector<HTMLInputElement>('.handbuch-suche input')?.focus(),
                );
              }}
            >
              <Icon name="suche" groesse={20} />
            </button>
          </nav>
        ) : breit ? (
          <nav aria-label="Inhalt des Handbuchs" className="karte handbuch-inhalt nicht-drucken">
            <div className="navi-kopf">
              <h2>Inhalt und Suche</h2>
              <NaviKnopf was="Inhalt" />
            </div>
            {verzeichnis}
          </nav>
        ) : (
          <details
            className="karte handbuch-inhalt nicht-drucken"
            open={inhaltOffen}
            onToggle={(e) => setInhaltOffen(e.currentTarget.open)}
          >
            <summary>
              <span className="handbuch-kopf">
                <span>Inhalt und Suche</span>
                {/* angeheftet zeigt der Kopf, in welchem Kapitel man gerade liest */}
                {!inhaltOffen && !wort && aktiv && (
                  <span className="handbuch-wo">{kapitel.find((k) => k.id === aktiv)?.titel}</span>
                )}
                {/* eingeklappt mit Suchwort: zeigen, dass nur die Treffer zu sehen sind */}
                {!inhaltOffen && wort && (
                  <span className="handbuch-wo">
                    Suche: „{suche.trim()}“ · {gefunden.length} Kapitel
                  </span>
                )}
              </span>
            </summary>
            <nav aria-label="Inhalt des Handbuchs">{verzeichnis}</nav>
          </details>
        )}
        <div className="handbuch-text">
          {gefunden.map((k) => (
            <section className="karte kapitel" id={`kapitel-${k.id}`} key={`${ansicht}-${k.id}`}>
              <p className="kapitel-gruppe">{k.gruppe}</p>
              <h2 tabIndex={-1}>
                {nummer(k)}. {k.titel}
              </h2>
              {k.inhalt}
            </section>
          ))}
          {gefunden.length === 0 && (
            <p className="karte leise">
              Zu „{suche.trim()}“ steht nichts im Handbuch. Versuch ein anderes Wort – oder frag{' '}
              {ansicht === 'azubi' ? 'deinen Ausbilder' : 'den Betreiber des Portals'}.
            </p>
          )}
        </div>
      </div>
    </>
  );
}
