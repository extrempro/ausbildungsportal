import { begleiterSagt } from './begleiter';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api } from './api';
import type { Konto } from './api';
import { Icon } from './icons';
import type { IconName } from './icons';
import { Link } from './router';
import { HandbuchLink } from './handbuchLink';

/**
 * Glocke in der Kopfzeile: neue Einträge im Ausbildungsplan und Schritte im Berichtsheft.
 * Der Server fasst zusammen, was zusammengehört (gleiche Person, gleicher Azubi, gleiche Art, gleicher Tag).
 */
type Art =
  | 'plan_neu'
  | 'schule_geaendert'
  | 'bericht_eingereicht'
  | 'bericht_abgezeichnet'
  | 'bericht_zurueck'
  | 'bericht_geoeffnet'
  | 'urlaub_beantragt'
  | 'urlaub_bestaetigt'
  | 'urlaub_genehmigt'
  | 'urlaub_abgelehnt'
  | 'urlaub_zurueckgezogen'
  | 'urlaub_storniert'
  | 'planer_frei'
  | 'planer_termine'
  // Lerninhalte des Berufs bzw. die Anleitungen für alle Berufe wurden aktualisiert – nur für den Azubi selbst, nur in der Glocke
  | 'lernen_aktualisiert'
  | 'anleitungen_aktualisiert'
  // Rückfrage zur eigenen Rückmeldung bzw. Rückmeldung erledigt – nur für die meldende Person, ohne Namen und Inhalt
  | 'meldung_rueckfrage'
  | 'meldung_erledigt'
  // Einsatzwunsch eines Azubis: gestellt (Ausbilder) bzw. entschieden (Azubi) – nicht für Beauftragte
  | 'wunsch_neu'
  | 'wunsch_genehmigt'
  | 'wunsch_abgelehnt'
  // eigene Erinnerung fällig – nur für die Person, die sie angelegt hat
  | 'erinnerung_faellig'
  // Ausbildung seit 30 Tagen beendet – nur für den zuständigen Ausbilder
  | 'aufbewahrung_faellig'
  // Duell im Game Vault – nur für den Azubi selbst, ohne Namen und Punkte
  | 'duell_neu'
  | 'duell_ergebnis';

interface Gruppe {
  id: number;
  art: Art;
  zeit: string;
  azubiId: number;
  azubiName: string;
  akteurName: string;
  anzahl: number;
  titel: string[];
  wochen: string[];
  neu: boolean;
}

interface Antwort {
  neu: number;
  bis: number;
  gruppen: Gruppe[];
}

const ABFRAGE_MS = 90_000;

/** Kalenderwoche nach ISO 8601 zu einem Montag (JJJJ-MM-TT) */
function kw(montag: string): number {
  const d = new Date(`${montag}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 3); // der Donnerstag bestimmt das Jahr der Woche
  const ersterJanuar = Date.UTC(d.getUTCFullYear(), 0, 1);
  return Math.floor((d.getTime() - ersterJanuar) / 86_400_000 / 7) + 1;
}

function aufzaehlung(teile: string[], weitere = 0): string {
  if (weitere > 0) return `${teile.join(', ')} und ${weitere} weitere`;
  if (teile.length < 2) return teile.join('');
  return `${teile.slice(0, -1).join(', ')} und ${teile.at(-1)}`;
}

function wochenText(wochen: string[]): string {
  if (wochen.length === 0) return '';
  const gezeigt = wochen.slice(0, 4).map((m) => String(kw(m)));
  return `KW ${aufzaehlung(gezeigt, wochen.length - gezeigt.length)}`;
}

function wann(iso: string): string {
  const d = new Date(iso);
  const minuten = Math.round((Date.now() - d.getTime()) / 60_000);
  if (minuten < 2) return 'gerade eben';
  if (minuten < 60) return `vor ${minuten} Min.`;
  if (minuten < 24 * 60 && d.getDate() === new Date().getDate())
    return `vor ${Math.round(minuten / 60)} Std.`;
  const gestern = new Date();
  gestern.setDate(gestern.getDate() - 1);
  const uhr = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === gestern.toDateString()) return `gestern, ${uhr} Uhr`;
  return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

interface Zeile {
  icon: IconName;
  farbe: string;
  kopf: string;
  mitte: string;
  zu: string;
}

function beschreibe(g: Gruppe, konto: Konto): Zeile {
  const azubi = konto.rolle === 'azubi';
  const n = g.anzahl;
  const heft = azubi ? '/berichtsheft' : `/azubis/${g.azubiId}/berichtsheft`;
  const bericht = g.wochen.length === 1 ? `${heft}/${g.wochen[0]}` : heft;
  switch (g.art) {
    case 'plan_neu':
      return {
        icon: 'plan',
        farbe: 'blau',
        kopf:
          n === 1 ? 'Neuer Eintrag im Ausbildungsplan' : `${n} neue Einträge im Ausbildungsplan`,
        mitte: aufzaehlung(
          g.titel,
          g.titel.some((t) => t.startsWith('Baustein ') || t.startsWith('Vorlage '))
            ? 0
            : Math.max(0, n - g.titel.length),
        ),
        zu: azubi ? '/' : `/azubis/${g.azubiId}/plan`,
      };
    case 'schule_geaendert':
      return {
        icon: 'plan',
        farbe: 'gelb',
        kopf:
          n === 1
            ? 'Schulblock im Ausbildungsplan geändert'
            : `${n} Schulblöcke im Ausbildungsplan geändert`,
        mitte: wochenText(g.wochen),
        zu: azubi ? '/' : `/azubis/${g.azubiId}/plan`,
      };
    case 'bericht_eingereicht':
      return {
        icon: 'heft',
        farbe: 'gelb',
        kopf: n === 1 ? 'Bericht wartet auf Abzeichnung' : `${n} Berichte warten auf Abzeichnung`,
        mitte: wochenText(g.wochen),
        zu: '/abzeichnen',
      };
    case 'bericht_abgezeichnet':
      return {
        icon: 'abzeichnen',
        farbe: 'gruen',
        kopf: n === 1 ? 'Bericht abgezeichnet' : `${n} Berichte abgezeichnet`,
        mitte: wochenText(g.wochen),
        zu: bericht,
      };
    case 'bericht_zurueck':
      return {
        icon: 'heft',
        farbe: 'rot',
        kopf:
          (n === 1 ? 'Bericht zurückgegeben' : `${n} Berichte zurückgegeben`) +
          (azubi ? ' – bitte überarbeiten' : ''),
        mitte: wochenText(g.wochen),
        zu: bericht,
      };
    case 'urlaub_beantragt':
      return {
        icon: 'urlaub',
        farbe: 'gelb',
        kopf: n === 1 ? 'Urlaub beantragt' : `${n} Urlaubsanträge`,
        mitte: aufzaehlung(g.titel, Math.max(0, n - g.titel.length)),
        zu: '/urlaub',
      };
    case 'urlaub_bestaetigt':
      return {
        icon: 'urlaub',
        farbe: 'blau',
        kopf: azubi ? 'Urlaub bestätigt – jetzt entscheidet dein Ausbilder' : 'Urlaub bestätigt',
        mitte: aufzaehlung(g.titel, Math.max(0, n - g.titel.length)),
        zu: '/urlaub',
      };
    case 'urlaub_genehmigt':
      return {
        icon: 'urlaub',
        farbe: 'gruen',
        kopf: 'Urlaub genehmigt',
        mitte: aufzaehlung(g.titel, Math.max(0, n - g.titel.length)),
        zu: '/urlaub',
      };
    case 'urlaub_abgelehnt':
      return {
        icon: 'urlaub',
        farbe: 'rot',
        kopf: 'Urlaub abgelehnt',
        mitte: aufzaehlung(g.titel, Math.max(0, n - g.titel.length)),
        zu: '/urlaub',
      };
    case 'urlaub_zurueckgezogen':
      return {
        icon: 'urlaub',
        farbe: 'grau',
        kopf: 'Urlaubsantrag zurückgezogen',
        mitte: aufzaehlung(g.titel, Math.max(0, n - g.titel.length)),
        zu: '/urlaub',
      };
    case 'planer_frei':
      return {
        icon: 'haken',
        farbe: 'blau',
        kopf: azubi
          ? 'Neu für dich: Planer für deine Prüfung'
          : 'Planer für die Prüfung freigeschaltet',
        mitte: g.titel[0] ? `„${g.titel[0]}“` : '',
        zu: azubi ? '/planer' : `/azubis/${g.azubiId}`,
      };
    case 'planer_termine':
      return {
        icon: 'plan',
        farbe: 'blau',
        kopf: 'Termine für die Prüfung eingetragen oder geändert',
        mitte: 'Sie stehen im Ausbildungsplan.',
        zu: azubi ? '/planer' : `/azubis/${g.azubiId}/plan`,
      };
    case 'lernen_aktualisiert':
    case 'anleitungen_aktualisiert':
      return {
        icon: 'lernen',
        farbe: 'blau',
        kopf:
          g.art === 'lernen_aktualisiert' ? 'Lerninhalte aktualisiert' : 'Anleitungen aktualisiert',
        mitte: `${n === 1 ? 'Ein Abschnitt' : `${n} Abschnitte`}${g.titel[0] ? ` in ${g.titel[0]}` : ''} – ein zweiter Blick lohnt sich.`,
        zu: g.art === 'lernen_aktualisiert' ? '/lernen' : '/anleitungen',
      };
    case 'meldung_rueckfrage':
      return {
        icon: 'ruf',
        farbe: 'gelb',
        kopf:
          n === 1 ? 'Rückfrage zu deiner Rückmeldung' : `${n} Rückfragen zu deinen Rückmeldungen`,
        mitte: aufzaehlung(g.titel, Math.max(0, n - g.titel.length)),
        zu: '/meine-meldungen',
      };
    case 'meldung_erledigt':
      return {
        icon: 'haken',
        farbe: 'gruen',
        kopf: 'Deine Rückmeldung ist erledigt – danke!',
        mitte: aufzaehlung(g.titel, Math.max(0, n - g.titel.length)),
        zu: '/meine-meldungen',
      };
    case 'wunsch_neu':
      return {
        icon: 'plan',
        farbe: azubi ? 'grau' : 'gelb',
        kopf: azubi
          ? 'Einsatzwunsch abgeschickt'
          : n === 1
            ? 'Einsatzwunsch wartet auf deine Entscheidung'
            : `${n} Einsatzwünsche warten auf deine Entscheidung`,
        mitte: aufzaehlung(g.titel, Math.max(0, n - g.titel.length)),
        zu: azubi ? '/einsatzwuensche' : '/planung/einsatzwuensche',
      };
    case 'wunsch_genehmigt':
      return {
        icon: 'plan',
        farbe: 'gruen',
        kopf: azubi
          ? 'Dein Einsatzwunsch ist genehmigt – er steht im Plan'
          : 'Einsatzwunsch genehmigt',
        mitte: aufzaehlung(g.titel, Math.max(0, n - g.titel.length)),
        zu: azubi ? '/einsatzwuensche' : `/azubis/${g.azubiId}/plan`,
      };
    case 'wunsch_abgelehnt':
      return {
        icon: 'plan',
        farbe: 'rot',
        kopf: azubi ? 'Dein Einsatzwunsch wurde abgelehnt' : 'Einsatzwunsch abgelehnt',
        mitte: aufzaehlung(g.titel, Math.max(0, n - g.titel.length)),
        zu: azubi ? '/einsatzwuensche' : '/planung/einsatzwuensche',
      };
    case 'erinnerung_faellig':
      return {
        icon: 'glocke',
        farbe: 'gelb',
        kopf: n === 1 ? 'Erinnerung fällig' : `${n} Erinnerungen fällig`,
        mitte: aufzaehlung(g.titel, Math.max(0, n - g.titel.length)),
        zu: '/erinnerungen',
      };
    case 'aufbewahrung_faellig':
      return {
        icon: 'glocke',
        farbe: 'gelb',
        kopf:
          n === 1
            ? 'Ausbildung beendet – Konto löschen?'
            : `${n} Ausbildungen beendet – Konten löschen?`,
        mitte: `${aufzaehlung(g.titel, Math.max(0, n - g.titel.length))} – wer, steht unter „Konten“.`,
        zu: '/verwaltung/konten',
      };
    case 'duell_neu':
      return {
        icon: 'lernen',
        farbe: 'blau',
        kopf: n === 1 ? 'Neue Duell-Herausforderung' : `${n} neue Duell-Herausforderungen`,
        mitte: 'Annehmen oder ablehnen – beides ist in Ordnung.',
        zu: '/lernen/vault/duelle',
      };
    case 'duell_ergebnis':
      return {
        icon: 'lernen',
        farbe: 'gruen',
        kopf: n === 1 ? 'Duell-Ergebnis ist da' : `${n} Duell-Ergebnisse sind da`,
        mitte: 'Schau nach, wie es ausgegangen ist.',
        zu: '/lernen/vault/duelle',
      };
    case 'urlaub_storniert':
      return {
        icon: 'urlaub',
        farbe: 'rot',
        kopf: 'Genehmigter Urlaub storniert',
        mitte: aufzaehlung(g.titel, Math.max(0, n - g.titel.length)),
        zu: '/urlaub',
      };
    default:
      return {
        icon: 'heft',
        farbe: 'rot',
        kopf: n === 1 ? 'Abzeichnung aufgehoben' : `${n} Abzeichnungen aufgehoben`,
        mitte: wochenText(g.wochen),
        zu: bericht,
      };
  }
}

export function Glocke({
  konto,
  pfad,
  offen,
  onSchalte,
}: {
  konto: Konto;
  pfad: string;
  offen: boolean;
  onSchalte: () => void;
}) {
  const [daten, setDaten] = useState<Antwort | null>(null);
  const [fehler, setFehler] = useState(false);
  // die Liste, wie sie beim Öffnen aussah – „neu“ bleibt markiert, bis die Glocke wieder zu ist
  const [gezeigt, setGezeigt] = useState<Gruppe[] | null>(null);
  const warOffen = useRef(false);

  const lade = useCallback(async () => {
    try {
      const frisch = await api<Antwort>('GET', '/api/aktivitaeten');
      setDaten(frisch);
      setFehler(false);
      // gute Nachricht für einen Azubi: Der Begleiter freut sich mit – je Neuigkeit einmal (in diesem Browser gemerkt)
      const gut = frisch.gruppen.find(
        (g) => g.neu && (g.art === 'bericht_abgezeichnet' || g.art === 'urlaub_genehmigt'),
      );
      if (gut) {
        let schon = '';
        try {
          schon = window.localStorage.getItem('begleiter-glocke') ?? '';
          window.localStorage.setItem('begleiter-glocke', String(frisch.bis));
        } catch {
          /* ohne Speicher freut er sich eben öfter */
        }
        if (schon !== String(frisch.bis))
          window.setTimeout(
            () => begleiterSagt(gut.art as 'bericht_abgezeichnet' | 'urlaub_genehmigt'),
            1500,
          );
      }
    } catch {
      setFehler(true);
    }
  }, []);

  // beim Start, bei jedem Seitenwechsel, regelmäßig und wenn man zum Fenster zurückkehrt
  useEffect(() => {
    void lade();
  }, [lade, pfad]);
  useEffect(() => {
    const takt = window.setInterval(
      () => document.visibilityState === 'visible' && void lade(),
      ABFRAGE_MS,
    );
    const sichtbar = () => document.visibilityState === 'visible' && void lade();
    document.addEventListener('visibilitychange', sichtbar);
    return () => {
      window.clearInterval(takt);
      document.removeEventListener('visibilitychange', sichtbar);
    };
  }, [lade]);

  // Öffnen heißt gesehen: Die Zahl verschwindet, die Markierung bleibt bis zum Schließen stehen
  useEffect(() => {
    if (offen && !warOffen.current) {
      warOffen.current = true;
      void (async () => {
        try {
          const frisch = await api<Antwort>('GET', '/api/aktivitaeten');
          setGezeigt(frisch.gruppen);
          setFehler(false);
          setDaten(
            frisch.neu > 0
              ? await api<Antwort>('POST', '/api/aktivitaeten/gesehen', { bis: frisch.bis })
              : frisch,
          );
        } catch {
          setFehler(true);
        }
      })();
    } else if (!offen && warOffen.current) {
      warOffen.current = false;
      setGezeigt(null);
    }
  }, [offen]);

  const neu = daten?.neu ?? 0;
  const liste = gezeigt ?? daten?.gruppen ?? [];
  const zahl = neu > 99 ? '99+' : String(neu);

  return (
    <div className="menue glocke">
      <button
        type="button"
        className="menue-knopf glocke-knopf"
        aria-expanded={offen}
        aria-controls="menue-glocke"
        aria-label={neu > 0 ? `Aktivitäten, ${zahl} neu` : 'Aktivitäten, nichts Neues'}
        title="Aktivitäten"
        onClick={onSchalte}
      >
        <Icon name="glocke" groesse={22} />
        {neu > 0 && (
          <span className="glocke-zahl" aria-hidden="true">
            {zahl}
          </span>
        )}
      </button>
      {/* dunkelt die Seite ab, damit sich das Fenster klar abhebt; liegt unter der Kopfzeile */}
      {offen && createPortal(<div className="glocke-schleier" aria-hidden="true" />, document.body)}
      {offen && (
        <section
          id="menue-glocke"
          className="menue-flaeche rechts glocke-flaeche"
          aria-label="Aktivitäten"
        >
          <div className="glocke-kopf">
            <span className="glocke-kopf-symbol" aria-hidden="true">
              <Icon name="glocke" groesse={20} />
            </span>
            <div>
              <h2>Aktivitäten</h2>
              <span>
                {konto.rolle === 'azubi'
                  ? 'Neues in deinem Plan und Berichtsheft'
                  : 'Neues von deinen Azubis'}
              </span>
            </div>
            <button
              type="button"
              className="glocke-zu"
              aria-label="Aktivitäten schließen"
              onClick={onSchalte}
            >
              <Icon name="zu" groesse={20} />
            </button>
          </div>
          {fehler && <p className="glocke-leer">Die Aktivitäten lassen sich gerade nicht laden.</p>}
          {!fehler && gezeigt === null && <p className="glocke-leer">Lädt …</p>}
          {!fehler && gezeigt !== null && liste.length === 0 && (
            <p className="glocke-leer">
              Noch nichts Neues.
              <br />
              <span className="klein">
                Hier steht, wenn jemand etwas in den Ausbildungsplan einträgt oder sich bei einem
                Bericht oder Urlaubsantrag etwas tut.
              </span>
            </p>
          )}
          {!fehler && gezeigt !== null && liste.length > 0 && (
            <ul className="glocke-liste">
              {liste.map((g) => {
                const z = beschreibe(g, konto);
                const wer =
                  g.art === 'bericht_eingereicht' ||
                  g.art === 'urlaub_beantragt' ||
                  g.art === 'urlaub_zurueckgezogen'
                    ? g.azubiName
                    : `von ${g.akteurName}`;
                // persönliche Einträge (Rückfragen zu eigenen Meldungen) betreffen einen selbst – kein „für …“
                const fuer =
                  konto.rolle !== 'azubi' &&
                  !g.art.startsWith('meldung_') &&
                  g.art !== 'bericht_eingereicht' &&
                  g.art !== 'urlaub_beantragt' &&
                  g.art !== 'urlaub_zurueckgezogen' &&
                  g.akteurName !== g.azubiName
                    ? ` · für ${g.azubiName}`
                    : '';
                return (
                  <li key={g.id} className={g.neu ? 'neu' : undefined}>
                    <Link zu={z.zu}>
                      <span className={`glocke-symbol ${z.farbe}`} aria-hidden="true">
                        <Icon name={z.icon} groesse={18} />
                      </span>
                      <span className="glocke-text">
                        <strong>
                          {z.kopf}
                          {g.neu && <span className="nur-vorleser"> (neu)</span>}
                        </strong>
                        {z.mitte && <span className="glocke-mitte">{z.mitte}</span>}
                        <small>
                          {/* ohne handelnde Person (z. B. aktualisierte Lerninhalte) nur die Zeit */}
                          {g.akteurName ? (
                            <>
                              {wer}
                              {fuer} ·{' '}
                            </>
                          ) : null}
                          {wann(g.zeit)}
                        </small>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="glocke-fuss leise klein">
            Gleiche Aktivitäten eines Tages sind zusammengefasst.{' '}
            <HandbuchLink kapitel="glocke">Die Glocke</HandbuchLink>
          </p>
        </section>
      )}
    </div>
  );
}
