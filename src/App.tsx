import { useCallback, useEffect, useState } from 'react';
import { LesemodusEnde } from './ansicht';
import { api, eingebettet } from './api';
import type { Logos } from './api';
import { umleitung } from './app/adressen';
import { FuehrungAngebot } from './app/fuehrungAngebot';
import { Kopfzeile } from './app/kopfzeile';
import { LeisteUnten } from './app/leisteUnten';
import { MenueSchalter } from './app/menuePunkte';
import { NachOben } from './app/nachOben';
import { navigation } from './app/navigation';
import { PasswortWechsel } from './app/passwortWechsel';
import { waehleSeite } from './app/seite';
import { useDarstellung } from './app/useDarstellung';
import { useFuehrung } from './app/useFuehrung';
import { useKonto } from './app/useKonto';
import { useMenue } from './app/useMenue';
import { useZahlen } from './app/useZahlen';
import { useInstallation, useSeitenverhalten } from './app/verhalten';
import { merkeRolle } from './azubiReiter';
import { useBegleiter } from './begleiter';
import { Dialoge, melde } from './dialoge';
import { RueckmeldungFenster } from './fehler';
import { Fuehrung } from './fuehrung';
import { LernAzubi } from './lernen/basis';
import { Anmelden } from './pages/Anmelden';
import { geheZu, Link, usePfad } from './router';
import { AbgemeldetFenster, SitzungsWarnung } from './sitzung';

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

  if (konto.passwortWechsel)
    return <PasswortWechsel onFertig={lade} onAbmelden={() => void abmelden()} />;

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

  const navi = navigation({ pfad, rolle: konto.rolle, freigaben, zahlen });
  const schalter = (
    <MenueSchalter
      dunkel={darstellung.dunkel}
      onFuehrung={starteFuehrung}
      onInstallieren={
        installiere &&
        (() => {
          installiere();
          schliesse();
        })
      }
      onDarstellung={() => {
        schliesse();
        void darstellung.wechsle();
      }}
      onAbmelden={() => void abmelden()}
    />
  );

  return (
    <>
      <a className="sprung" href="#inhalt">
        Zum Inhalt springen
      </a>
      <Kopfzeile
        konto={konto}
        pfad={pfad}
        logos={logos}
        navi={navi}
        menue={menue}
        schalte={schalte}
        schalter={schalter}
        begleiter={begleiter.kopf}
        onMelden={() => {
          schliesse();
          setMelden(true);
        }}
      />

      <main id="inhalt" tabIndex={-1}>
        {fuehrung.angebot && !fuehrung.laeuft && (
          <FuehrungAngebot onStarten={starteFuehrung} onSpaeter={fuehrung.spaeter} />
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
      <NachOben aus={fuehrung.laeuft} />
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

      <LeisteUnten
        konto={konto}
        pfad={pfad}
        navi={navi}
        menue={menue}
        schalte={schalte}
        schliesse={schliesse}
        schalter={schalter}
      />
    </>
  );
}
