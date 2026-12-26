import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { LesemodusEnde, setzeBreit, useAnsicht, useBreitesFenster } from './ansicht';
import { api, eingebettet, ROLLE_TEXT } from './api';
import type { Logos } from './api';
import { startseite, umleitung } from './app/adressen';
import { waehleSeite } from './app/seite';
import { useDarstellung } from './app/useDarstellung';
import { useFuehrung } from './app/useFuehrung';
import { useKonto } from './app/useKonto';
import { useMenue } from './app/useMenue';
import { useZahlen } from './app/useZahlen';
import { useInstallation, useSeitenverhalten, useWeitUnten } from './app/verhalten';
import { Avatar } from './avatar';
import { merkeRolle } from './azubiReiter';
import { useBegleiter } from './begleiter';
import { Dialoge, melde, useFensterFokus } from './dialoge';
import { RueckmeldungFenster } from './fehler';
import { Fuehrung } from './fuehrung';
import { Glocke } from './glocke';
import { Icon } from './icons';
import type { IconName } from './icons';
import { LernAzubi } from './lernen/basis';
import { Anmelden } from './pages/Anmelden';
import { PasswortFormular } from './pages/Konto';
import { geheZu, Link, usePfad } from './router';
import { AbgemeldetFenster, SitzungsWarnung } from './sitzung';

interface Punkt {
  zu: string;
  text: string;
  /** kurzer Name für die Leiste unten */
  kurz?: string;
  icon: IconName;
  aktivAb?: string;
  /** zweiter Bereich, der zu diesem Menüpunkt gehört (z. B. die Anleitungen unter „Lernen“) */
  auch?: string;
  /** auf dem Handy nicht in der Leiste unten, sondern unter „Mehr“ – die Leiste fasst nur fünf Punkte */
  mehr?: boolean;
  /** Zahl am Menüpunkt, z. B. offene Fehlermeldungen */
  zahl?: number;
}

export function App() {
  const pfad = usePfad();
  const { konto, freigaben, abgemeldet, abgelaufen, lade, frageNach, abmelden, wiederDa, verwirf } =
    useKonto();
  const { lernen, vault, anleitungen, planer, profilbild, version } = freigaben;
  const [logos, setLogos] = useState<Logos>({ logo: null, logoDunkel: null });
  useEffect(() => {
    api<Logos>('GET', '/api/branding').then(setLogos, () => {});
  }, []);
  const darstellung = useDarstellung(konto, lade);
  // Fenster „Rückmeldung geben“
  const [melden, setMelden] = useState(false);
  const schliesseMelden = useCallback(() => setMelden(false), []);
  const zahlen = useZahlen(konto, pfad, melden);
  const { menue, schalte, schliesse } = useMenue(pfad);
  const fuehrung = useFuehrung(konto);
  const starteFuehrung = () => {
    schliesse();
    fuehrung.starte();
  };
  // volle Breite: der Schalter erscheint nur, wo es etwas zu gewinnen gibt
  const ansicht = useAnsicht();
  const grossesFenster = useBreitesFenster();
  const weitUnten = useWeitUnten();
  const installiere = useInstallation();
  useSeitenverhalten(pfad, konto);

  // Begleiter der Azubis: wartet, solange die Führung läuft oder angeboten wird (steht vor den frühen Rückgaben – Hooks brauchen eine feste Reihenfolge)
  const begleiter = useBegleiter(
    konto?.rolle === 'azubi' && !konto.passwortWechsel,
    !fuehrung.laeuft && !fuehrung.angebot,
  );

  if (konto === undefined) return <p className="mitte leise">Lädt …</p>;
  if (konto === null) {
    // in der Teams-App: neu über Teams anmelden statt der Anmeldeseite im Rahmen
    if (eingebettet() && pfad !== '/super') {
      window.location.replace(`/teams/app?ziel=${encodeURIComponent(pfad)}`);
      return null;
    }
    return <Anmelden superAdmin={pfad === '/super'} abgelaufen={abgelaufen} />;
  }

  if (konto.passwortWechsel) {
    return (
      <main className="schmal">
        <h1>Passwort ändern</h1>
        <p className="leise">
          Das Startpasswort gilt nur für die erste Anmeldung. Bitte jetzt ein eigenes Passwort
          vergeben.
        </p>
        <div className="karte">
          <PasswortFormular onFertig={lade} />
        </div>
        <button className="knopf schlicht" onClick={abmelden}>
          Abmelden
        </button>
      </main>
    );
  }

  const start = startseite(konto.rolle);
  const ziel = umleitung(pfad, konto.rolle);
  if (ziel !== null) {
    queueMicrotask(() => geheZu(ziel));
    return null;
  }

  // die Reiter eines Azubis zeigen die Zeitleiste nur Ausbildern
  merkeRolle(konto.rolle);
  const seite = waehleSeite({
    pfad,
    konto,
    lernen,
    vault,
    anleitungen,
    planer,
    profilbild,
    logos,
    onKonto: lade,
    onNachfragen: frageNach,
    onFuehrung: starteFuehrung,
    onLogos: setLogos,
    onUrlaub: zahlen.ladeUrlaub,
    onEinsatzwuensche: zahlen.setzeEinsatzwuensche,
    onErinnerungen: zahlen.setzeErinnerungen,
    onWuensche: zahlen.setzeLernwuensche,
    onEinreichungen: zahlen.setzeEinreichungen,
    onMeldungen: zahlen.setzeMeldungen,
    onMeineMeldungen: zahlen.setzeMeine,
  });

  // ---------- Navigation je Rolle ----------
  const haupt: Punkt[] =
    konto.rolle === 'admin'
      ? [
          { zu: '/verwaltung/konten', text: 'Konten', icon: 'konten' },
          { zu: '/verwaltung/protokoll', text: 'Protokoll', icon: 'protokoll' },
          {
            zu: '/verwaltung/meldungen',
            text: 'Rückmeldungen',
            kurz: 'Meldungen',
            icon: 'ruf',
            zahl: zahlen.meldungen,
          },
          {
            zu: '/verwaltung/lerninhalte',
            text: 'Lerninhalte',
            icon: 'lernen',
            zahl: zahlen.einreichungen,
          },
          // selten gebraucht – am Handy unter „Mehr“
          {
            zu: '/verwaltung/einrichtung',
            text: 'Einrichtung',
            icon: 'bild',
            mehr: true,
            aktivAb: '/verwaltung/einrichtung',
          },
        ]
      : konto.rolle === 'azubi'
        ? [
            // die Startseite des Azubis ist sein Ausbildungsplan
            {
              zu: '/',
              text: 'Ausbildungsplan',
              kurz: 'Plan',
              icon: 'plan',
              auch: '/einsatzwuensche',
            },
            { zu: '/berichtsheft', text: 'Berichtsheft', icon: 'heft', aktivAb: '/berichtsheft' },
            // ohne eigenes Lernmodul führt „Lernen“ zu den Anleitungen für alle Berufe
            ...(lernen
              ? [
                  {
                    zu: '/lernen',
                    text: 'Lernen',
                    icon: 'lernen',
                    aktivAb: '/lernen',
                    auch: '/anleitungen',
                  } as Punkt,
                ]
              : anleitungen
                ? [
                    {
                      zu: '/anleitungen',
                      text: 'Lernen',
                      icon: 'lernen',
                      aktivAb: '/anleitungen',
                    } as Punkt,
                  ]
                : []),
            ...(planer
              ? [{ zu: '/planer', text: planer, icon: 'haken', mehr: true } as Punkt]
              : []),
            { zu: '/urlaub', text: 'Urlaub', icon: 'urlaub' },
          ]
        : [
            { zu: '/', text: 'Start', icon: 'start' },
            { zu: '/azubis', text: 'Azubis', icon: 'azubis', aktivAb: '/azubis' },
            { zu: '/abzeichnen', text: 'Abzeichnen', icon: 'abzeichnen' },
            {
              zu: '/jahreskalender',
              text: 'Jahreskalender',
              kurz: 'Jahr',
              icon: 'uebersicht',
              aktivAb: '/jahreskalender',
            },
            { zu: '/urlaub', text: 'Urlaub', icon: 'urlaub', mehr: true, zahl: zahlen.urlaub },
            // Ausbilder finden die Erinnerungen unter „Planung“
            ...(konto.rolle === 'beauftragter'
              ? [
                  {
                    zu: '/erinnerungen',
                    text: 'Erinnerungen',
                    icon: 'glocke',
                    mehr: true,
                    zahl: zahlen.erinnerungen,
                  } as Punkt,
                ]
              : []),
            // Ausbilder finden die Lerninhalte unter „Planung“ – ihre Hauptleiste ist sonst zu voll
            ...(konto.rolle === 'beauftragter'
              ? [
                  {
                    zu: '/lerninhalte',
                    text: 'Lerninhalte',
                    icon: 'lernen',
                    aktivAb: '/lerninhalte',
                    mehr: true,
                  } as Punkt,
                ]
              : []),
          ];
  const verwaltung: Punkt[] =
    konto.rolle === 'ausbilder'
      ? [
          { zu: '/verwaltung/konten', text: 'Konten', icon: 'konten' },
          {
            zu: '/verwaltung/stammdaten',
            text: 'Stammdaten',
            icon: 'stammdaten',
            aktivAb: '/verwaltung/stammdaten',
          },
          { zu: '/rueckmeldungen', text: 'Rückmeldungen', icon: 'ruf', zahl: zahlen.lernwuensche },
        ]
      : [];
  const persoenlich: Punkt[] = [
    { zu: '/konto', text: 'Konto', icon: 'konto' },
    // erst, wenn man selbst etwas gemeldet hat – die Zahl sind neue Antworten darauf
    ...(zahlen.meine.da || pfad === '/meine-meldungen'
      ? [
          {
            zu: '/meine-meldungen',
            text: 'Meine Meldungen',
            icon: 'ruf',
            zahl: zahlen.meine.neu,
          } as Punkt,
        ]
      : []),
    { zu: '/handbuch', text: 'Handbuch', icon: 'hilfe' },
    { zu: '/versionen', text: 'Versionshinweise', icon: 'versionen' },
  ];
  // Planung: was zum Planen über einzelne Azubis hinaus gehört
  const planung: Punkt[] =
    konto.rolle === 'ausbilder'
      ? [
          {
            zu: '/planung/einsatzwuensche',
            text: 'Einsatzwünsche',
            icon: 'plan',
            zahl: zahlen.einsatzwuensche,
          },
          { zu: '/erinnerungen', text: 'Erinnerungen', icon: 'glocke', zahl: zahlen.erinnerungen },
          { zu: '/planung/sammelplanung', text: 'Sammelplanung', icon: 'sammel' },
          {
            zu: '/planung/schulbloecke',
            text: 'Schulblöcke',
            icon: 'schule',
            aktivAb: '/planung/schulbloecke',
          },
          { zu: '/planung/bausteine', text: 'Planbausteine', icon: 'baustein' },
          { zu: '/lerninhalte', text: 'Lerninhalte', icon: 'lernen', aktivAb: '/lerninhalte' },
        ]
      : [];
  const gruppen: { id: 'planung' | 'verwaltung'; text: string; punkte: Punkt[] }[] = [
    { id: 'planung' as const, text: 'Planung', punkte: planung },
    { id: 'verwaltung' as const, text: 'Verwaltung', punkte: verwaltung },
  ].filter((g) => g.punkte.length > 0);
  const inGruppe = (g: { punkte: Punkt[] }) =>
    g.punkte.some((p) => p.zu === pfad || (!!p.aktivAb && pfad.startsWith(`${p.aktivAb}/`)));
  const hauptMehr = haupt.filter((p) => p.mehr);
  const inMehr =
    gruppen.some(inGruppe) ||
    persoenlich.some((p) => p.zu === pfad) ||
    hauptMehr.some((p) => p.zu === pfad || (!!p.aktivAb && pfad.startsWith(`${p.aktivAb}/`)));
  // die Kopfzeile ist immer dunkel: das Logo für dunklen Grund – gibt es nur das helle, steht es auf einem weißen Schild
  const logo = logos.logoDunkel ?? logos.logo;
  const logoAufHell = !logos.logoDunkel;
  // Was in einem Menü offen ist, zeigt der Knopf davor als Summe – sonst merkt man es erst beim Aufklappen
  const summe = (punkte: Punkt[]) => punkte.reduce((n, p) => n + (p.zahl ?? 0), 0);
  const zahlKnopf = (n: number) =>
    n > 0 && (
      <span className="nav-zahl" aria-label={`${n} offen`}>
        {n}
      </span>
    );
  const mehrZahl =
    summe(hauptMehr) + gruppen.reduce((n, g) => n + summe(g.punkte), 0) + summe(persoenlich);

  const liste = (punkte: Punkt[]) =>
    punkte.map((p) => (
      <li key={p.zu}>
        <Link zu={p.zu} aktivAb={p.aktivAb} auch={p.auch}>
          <Icon name={p.icon} />
          {p.text}
          {!!p.zahl && (
            <span className="nav-zahl" aria-label={`${p.zahl} offen`}>
              {p.zahl}
            </span>
          )}
        </Link>
      </li>
    ));
  const schalter = (
    <>
      <li>
        <button type="button" onClick={starteFuehrung}>
          <Icon name="fuehrung" />
          Führung starten
        </button>
      </li>
      {installiere && (
        <li>
          <button
            type="button"
            onClick={() => {
              installiere();
              schliesse();
            }}
          >
            <Icon name="laden" />
            Als App installieren
          </button>
        </li>
      )}
      {grossesFenster && (
        <li>
          <button
            type="button"
            aria-pressed={ansicht.breit}
            onClick={() => setzeBreit(!ansicht.breit)}
          >
            <Icon name="breit" />
            {ansicht.breit ? 'Normale Breite' : 'Volle Breite'}
          </button>
        </li>
      )}
      <li>
        <button
          type="button"
          onClick={() => {
            schliesse();
            void darstellung.wechsle();
          }}
        >
          <Icon name={darstellung.dunkel ? 'sonne' : 'mond'} />
          {darstellung.dunkel ? 'Helle Darstellung' : 'Dunkle Darstellung'}
        </button>
      </li>
      <li>
        <button type="button" onClick={abmelden}>
          <Icon name="abmelden" />
          Abmelden
        </button>
      </li>
    </>
  );

  return (
    <>
      <a className="sprung" href="#inhalt">
        Zum Inhalt springen
      </a>
      <header className="leiste">
        <div className="leiste-innen">
          <Link zu={start} className="marke" aria-label="Ausbildungsportal – zur Startseite">
            {logo ? (
              <>
                <img
                  src={logo}
                  alt="Logo des Betriebs"
                  className={`logo${logoAufHell ? ' auf-hell' : ''}`}
                />
                <span className="marke-klein">Ausbildungsportal</span>
              </>
            ) : (
              <>
                <img src="/favicon.svg" alt="" width="28" height="28" />
                <span className="marke-name">Ausbildungsportal</span>
              </>
            )}
          </Link>
          <nav aria-label="Hauptnavigation" className="haupt-nav">
            {haupt.map((p) => (
              <Link key={p.zu} zu={p.zu} aktivAb={p.aktivAb} auch={p.auch}>
                {/* Symbol über dem Wort – wie in der Leiste am Handy; das Wort bleibt, damit nichts zu raten ist */}
                <span className="nav-symbol" aria-hidden="true">
                  <Icon name={p.icon} groesse={20} />
                </span>
                <span className="nav-text">{p.text}</span>
                {!!p.zahl && (
                  <span className="nav-zahl" aria-label={`${p.zahl} offen`}>
                    {p.zahl}
                  </span>
                )}
              </Link>
            ))}
            {gruppen.map((g) => (
              <div className="menue" key={g.id}>
                <button
                  type="button"
                  className={`menue-knopf${inGruppe(g) ? ' aktiv' : ''}`}
                  aria-expanded={menue === g.id}
                  aria-controls={`menue-${g.id}`}
                  onClick={() => schalte(g.id)}
                >
                  <span className="nav-symbol" aria-hidden="true">
                    <Icon name={g.id} groesse={20} />
                  </span>
                  <span className="nav-text">
                    {g.text}
                    <Icon name="unten" groesse={14} />
                  </span>
                  {zahlKnopf(summe(g.punkte))}
                </button>
                {menue === g.id && (
                  <ul id={`menue-${g.id}`} className="menue-flaeche">
                    {liste(g.punkte)}
                  </ul>
                )}
              </div>
            ))}
          </nav>
          {/* rechts beieinander: Begleiter (am Handy), Rückmeldung, Glocke */}
          <div className="leiste-rechts">
            {begleiter.kopf}
            {/* Volle Breite auf jeder Seite an derselben Stelle – erst ab 1300 px, darunter gibt es nichts zu gewinnen */}
            {grossesFenster && (
              <button
                type="button"
                className="menue-knopf rueck-knopf breite-knopf"
                aria-pressed={ansicht.breit}
                aria-label="Volle Breite"
                title={
                  ansicht.breit
                    ? 'Volle Breite ist an – zurück zur normalen Breite'
                    : 'Volle Breite: Inhalt über die ganze Fensterbreite'
                }
                onClick={() => setzeBreit(!ansicht.breit)}
              >
                <Icon name="breit" groesse={26} />
              </button>
            )}
            <button
              type="button"
              className="menue-knopf rueck-knopf"
              aria-label="Rückmeldung geben"
              title="Rückmeldung geben: Fehler, Idee oder Wunsch zu den Lerninhalten"
              aria-haspopup="dialog"
              onClick={() => {
                schliesse();
                setMelden(true);
              }}
            >
              <Icon name="ruf" groesse={30} />
            </button>
            {konto.rolle !== 'admin' && (
              <Glocke
                konto={konto}
                pfad={pfad}
                offen={menue === 'glocke'}
                onSchalte={() => schalte('glocke')}
              />
            )}
          </div>
          <div className="menue ich">
            <button
              type="button"
              className="menue-knopf"
              aria-expanded={menue === 'ich'}
              aria-controls="menue-ich"
              onClick={() => schalte('ich')}
            >
              <Avatar name={konto.anzeigename} bild={konto.bild} />
              <span className="ich-name">
                {konto.anzeigename}
                {/* weiches Trennzeichen: in der Kopfzeile darf das lange Wort umbrechen (siehe .leiste .ich-name small) */}
                <small>
                  {konto.rolle === 'beauftragter'
                    ? 'Ausbildungs\u00ADbeauftragte'
                    : ROLLE_TEXT[konto.rolle]}
                </small>
              </span>
              <span className="nur-vorleser">, Menü</span>
              {zahlKnopf(summe(persoenlich))}
              <Icon name="unten" groesse={16} />
            </button>
            {menue === 'ich' && (
              <ul id="menue-ich" className="menue-flaeche rechts">
                {liste(persoenlich)}
                <li className="trenner" role="separator" />
                {schalter}
              </ul>
            )}
          </div>
        </div>
      </header>

      <main id="inhalt" tabIndex={-1}>
        {fuehrung.angebot && !fuehrung.laeuft && (
          <aside
            className="hinweis fuehrung-angebot nicht-drucken"
            aria-label="Führung durch das Portal"
          >
            <span>
              <strong>Neu hier?</strong> Eine kurze Führung zeigt dir in einer Minute das
              Wichtigste.
            </span>
            <span className="fuehrung-rechts">
              <button type="button" className="knopf klein" onClick={starteFuehrung}>
                Führung starten
              </button>
              <button type="button" className="knopf schlicht klein" onClick={fuehrung.spaeter}>
                Später
              </button>
            </span>
          </aside>
        )}
        {begleiter.angebot}
        {konto.rolle === 'azubi' ? (
          <LernAzubi lernen={lernen} allgemein={anleitungen} vault={vault}>
            {seite}
          </LernAzubi>
        ) : (
          seite
        )}
      </main>
      {!fuehrung.laeuft && begleiter.rest}
      {weitUnten && !fuehrung.laeuft && (
        <button
          type="button"
          className="nach-oben nicht-drucken"
          aria-label="Nach oben"
          title="Nach oben"
          onClick={() => {
            window.scrollTo({
              top: 0,
              behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
                ? 'auto'
                : 'smooth',
            });
            document.getElementById('inhalt')?.focus({ preventScroll: true });
          }}
        >
          <Icon name="oben" groesse={22} />
        </button>
      )}
      {fuehrung.laeuft && (
        <Fuehrung
          rolle={konto.rolle}
          bereiche={[
            ...(lernen ? ['lernen' as const] : anleitungen ? ['anleitungen' as const] : []),
            ...(planer ? ['planer' as const] : []),
          ]}
          onEnde={fuehrung.beende}
        />
      )}
      {melden && (
        <RueckmeldungFenster version={version} rolle={konto.rolle} onZu={schliesseMelden} />
      )}
      <LesemodusEnde />
      <SitzungsWarnung />
      {abgemeldet && (
        <AbgemeldetFenster
          anmeldeSeite={konto.rolle === 'admin' ? '/super' : '/'}
          onWieder={() => {
            wiederDa();
            melde('Du bist wieder angemeldet. Speichere jetzt deine Eingaben.');
          }}
          onVerwerfen={verwirf}
        />
      )}
      <Dialoge versionshinweis={konto.versionshinweis !== false} />
      <footer className="fuss leise">
        Ausbildungsportal · Version {version}
        <span className="fuss-links">
          {' · '}
          <Link zu="/versionen">Versionshinweise</Link>
          {' · '}
          <Link zu="/handbuch">Handbuch</Link>
        </span>
      </footer>

      {/* Handy und Tablet: Leiste unten, die wichtigsten Bereiche mit dem Daumen erreichbar */}
      <nav aria-label="Hauptnavigation" className="tabs">
        {haupt
          .filter((p) => !p.mehr)
          .map((p) => (
            <Link key={p.zu} zu={p.zu} aktivAb={p.aktivAb} auch={p.auch}>
              <Icon name={p.icon} groesse={22} />
              <span>{p.kurz ?? p.text}</span>
              {!!p.zahl && (
                <span className="nav-zahl" aria-label={`${p.zahl} offen`}>
                  {p.zahl}
                </span>
              )}
            </Link>
          ))}
        <button
          type="button"
          className={inMehr ? 'aktiv' : undefined}
          aria-expanded={menue === 'mehr'}
          aria-controls="menue-mehr"
          onClick={() => schalte('mehr')}
        >
          <Icon name="mehr" groesse={22} />
          <span>Mehr</span>
          {zahlKnopf(mehrZahl)}
        </button>
      </nav>
      {menue === 'mehr' && (
        <Bogen onZu={schliesse}>
          <div className="bogen-kopf">
            <Avatar name={konto.anzeigename} bild={konto.bild} />
            <span className="ich-name">
              {konto.anzeigename}
              <small>{ROLLE_TEXT[konto.rolle]}</small>
            </span>
            <button
              type="button"
              className="knopf schlicht symbol"
              aria-label="Menü schließen"
              onClick={schliesse}
            >
              <Icon name="zu" />
            </button>
          </div>
          {hauptMehr.length > 0 && (
            <div>
              <span className="ueberschrift-klein">Weitere Bereiche</span>
              <ul className="bogen-liste">{liste(hauptMehr)}</ul>
            </div>
          )}
          {gruppen.map((g) => (
            <div key={g.id}>
              <span className="ueberschrift-klein">{g.text}</span>
              <ul className="bogen-liste">{liste(g.punkte)}</ul>
            </div>
          ))}
          <span className="ueberschrift-klein">Persönlich</span>
          <ul className="bogen-liste">
            {liste(persoenlich)}
            {schalter}
          </ul>
        </Bogen>
      )}
    </>
  );
}

/** „Mehr“ am Handy: ein Fenster von unten – der Fokus geht hinein und bleibt darin, bis es zu ist (WCAG 2.4.3). */
function Bogen({ onZu, children }: { onZu: () => void; children: ReactNode }) {
  const flaeche = useRef<HTMLDivElement>(null);
  useFensterFokus(flaeche, onZu);
  return (
    <div className="bogen-hintergrund" onClick={onZu}>
      <div
        ref={flaeche}
        id="menue-mehr"
        className="bogen"
        role="dialog"
        aria-modal="true"
        aria-label="Weitere Bereiche"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
