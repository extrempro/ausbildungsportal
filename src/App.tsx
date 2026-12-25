import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { api, eingebettet, pruefeAufNeueVersion, ROLLE_TEXT, setzeAbmeldung } from './api';
import type { Konto, Logos, Theme } from './api';
import { Anmelden } from './pages/Anmelden';
import { AzubiDetail } from './pages/AzubiDetail';
import { Azubis } from './pages/Azubis';
import { BerichtSeite } from './pages/Bericht';
import { Abzeichnen } from './pages/Abzeichnen';
import { BerichteDruck, Berichtsheft } from './pages/Berichtsheft';
import { BerichteEinlesen } from './pages/BerichteEinlesen';
import { Konten } from './pages/Konten';
import { PlanSeite } from './pages/Plan';
import { Sammelplanung } from './pages/Sammelplanung';
import { Schulbloecke } from './pages/Schulbloecke';
import { SchulplanEinlesen } from './pages/SchulplanEinlesen';
import { Versionen } from './pages/Versionen';
import { Vorlagen } from './pages/Vorlagen';
import { KontoSeite, PasswortFormular } from './pages/Konto';
import { Jahreskalender } from './pages/Jahreskalender';
import { Gaertnerei, GameVault, PflanzenRegal, VaultTropfen } from './pages/GameVault';
import { Lernen } from './pages/Lernen';
import { BegriffeMemory, ZeitSprint } from './pages/Lernspiele';
import { DuellSpielen, Duelle } from './pages/Duelle';
import { LerninhalteListe, LerninhalteUebersicht } from './pages/Lerninhalte';
import { LernEinreichungen } from './pages/LernEinreichungen';
import { useBegleiter } from './begleiter';
import { Anleitungen, LernAzubi, Leseansicht } from './lernen/basis';
import { Planer } from './pages/Planer';
import { LernKompendium } from './pages/LernKompendium';
import { LernThema } from './pages/LernThema';
import { LernKarten, LernQuiz, LernUeben } from './pages/LernUeben';
import { Protokoll } from './pages/Protokoll';
import { Stammdaten, STAMMDATEN_ABSCHNITTE } from './pages/Stammdaten';
import type { StammdatenAbschnitt } from './pages/Stammdaten';
import { Start } from './pages/Start';
import { UrlaubAzubi, UrlaubListe } from './pages/Urlaub';
import { merkeRolle } from './azubiReiter';
import { WuenscheAzubi, WuenscheListe } from './pages/Einsatzwuensche';
import { Erinnerungen } from './pages/Erinnerungen';
import { Zeitleiste } from './pages/Zeitleiste';
import { Einrichtung, EINRICHTUNG_ABSCHNITTE } from './pages/Erscheinungsbild';
import type { EinrichtungAbschnitt } from './pages/Erscheinungsbild';
import { Handbuch } from './pages/Handbuch';
import { Fuehrung } from './fuehrung';
import { Dialoge, melde, useFensterFokus } from './dialoge';
import { halteFokusFrei, halteRueckmeldungSichtbar, halteTastaturFrei } from './fokusFrei';
import { RueckmeldungFenster } from './fehler';
import {
  LESESEITE,
  LesemodusEnde,
  setzeBreit,
  setzeLesemodus,
  useAnsicht,
  useBreitesFenster,
} from './ansicht';
import { Rueckmeldungen } from './pages/Rueckmeldungen';
import { Glocke } from './glocke';
import { Meldungen } from './pages/Meldungen';
import { MeineMeldungen } from './pages/MeineMeldungen';
import { Avatar } from './avatar';
import { Icon } from './icons';
import type { IconName } from './icons';
import { geheZu, hatUngespeichertes, Link, usePfad } from './router';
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
type Menue = 'verwaltung' | 'planung' | 'ich' | 'mehr' | 'glocke' | null;

function wendeThemeAn(theme: Theme): boolean {
  const dunkel =
    theme === 'dark' ||
    (theme === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dunkel);
  // Farbe der Browser- und Statusleiste (Android) passend zur Kopfzeile – die ist hell und dunkel Indigo (--c-kopf)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#1e1b4b');
  // fürs nächste Laden merken, damit die Seite nicht erst hell aufblitzt (siehe main.tsx)
  try {
    localStorage.setItem('theme', theme);
  } catch {
    // ohne Speicher gilt das Schema erst nach dem Laden des Kontos
  }
  return dunkel;
}

/**
 * Planer, Lernen und Anleitungen gibt es nur, wenn sie für den Azubi freigeschaltet sind – das erfährt die App beim Laden.
 * Wird etwas freigeschaltet, während das Portal offen ist (die Glocke meldet es und führt hierher), fragt die Seite
 * einmal nach, bevor sie „nicht gefunden“ sagt. Gibt es die Seite jetzt, zeigt die App sie von selbst.
 */
function NichtGefunden({
  start,
  nachfragen,
}: {
  start: string;
  nachfragen: (() => Promise<void>) | null;
}) {
  const [fertig, setFertig] = useState(nachfragen === null);
  useEffect(() => {
    if (!nachfragen) return;
    let da = true;
    void nachfragen().then(() => da && setFertig(true));
    return () => {
      da = false;
    };
    // nur einmal je Seite – `nachfragen` ist bei jedem Zeichnen eine neue Funktion
  }, []);
  if (!fertig) return <p className="leise">Lädt …</p>;
  return (
    <>
      <h1>Seite nicht gefunden</h1>
      <p>
        <Link zu={start}>Zur Startseite</Link>
      </p>
    </>
  );
}

export function App() {
  const pfad = usePfad();
  const [konto, setKonto] = useState<Konto | null | undefined>(undefined); // undefined = lädt
  // Lernmodul: nur für Azubis, deren Ausbildungsberuf ein Inhaltspaket hat
  const [lernen, setLernen] = useState(false);
  // Game Vault (Pflanzenregal): nur Azubis mit Lernmodul, wenn der Super-Admin ihn eingeschaltet hat
  const [vault, setVault] = useState(false);
  // Titel des Lernpakets für alle Berufe (Anleitungen) – null, wenn es keins gibt; nur Azubis
  const [anleitungen, setAnleitungen] = useState<string | null>(null);
  // Titel des Planers für das Prüfungsvorhaben (z. B. „Abschlussprojekt“) – null, solange er für den Azubi nicht freigeschaltet ist
  const [planer, setPlaner] = useState<string | null>(null);
  const [version, setVersion] = useState('');
  const [dunkel, setDunkel] = useState(false);
  const [menue, setMenue] = useState<Menue>(null);
  // interaktive Führung: läuft gerade / wird beim ersten Besuch einmal angeboten
  const [fuehrung, setFuehrung] = useState(false);
  const [angebot, setAngebot] = useState(false);
  // Fenster „Rückmeldung geben“ und (Super-Admin) Zahl der offenen Fehler und Ideen
  const [melden, setMelden] = useState(false);
  // holt das Portal Profilbilder aus Microsoft? (Schalter unter „Konto“)
  const [profilbild, setProfilbild] = useState(false);
  const [offeneMeldungen, setOffeneMeldungen] = useState(0);
  // Super-Admin: eingereichte Lerninhalte, die auf die Prüfung warten
  const [offeneEinreichungen, setOffeneEinreichungen] = useState(0);
  // Ausbilder: offene Wünsche der Azubis zu den Lerninhalten
  const [offeneWuensche, setOffeneWuensche] = useState(0);
  const schliesseMelden = useCallback(() => setMelden(false), []);
  // eigene Fehlermeldungen und Ideen: ob es welche gibt (dann „Meine Meldungen“ im Menü) und wie viele neue Antworten
  const [meine, setMeine] = useState<{ da: boolean; neu: number }>({ da: false, neu: 0 });
  // Ausbilder und Beauftragte: Urlaubsanträge, bei denen sie selbst etwas tun müssen
  const [urlaubZuTun, setUrlaubZuTun] = useState(0);
  const ladeUrlaubZuTun = useCallback(() => {
    api<{ zuTun: number }>('GET', '/api/urlaub').then(
      (r) => setUrlaubZuTun(r.zuTun),
      () => {},
    );
  }, []);
  // Ausbilder: offene Einsatzwünsche; Ausbilder und Beauftragte: fällige eigene Erinnerungen
  const [offeneEinsatzwuensche, setOffeneEinsatzwuensche] = useState(0);
  const [faelligeErinnerungen, setFaelligeErinnerungen] = useState(0);
  // Knopf „Nach oben“ erscheint erst, wenn man ein Stück gescrollt hat
  const [weitUnten, setWeitUnten] = useState(false);
  useEffect(() => {
    const pruefe = () => setWeitUnten(window.scrollY > 700);
    pruefe();
    window.addEventListener('scroll', pruefe, { passive: true });
    return () => window.removeEventListener('scroll', pruefe);
  }, []);
  const [logos, setLogos] = useState<Logos>({ logo: null, logoDunkel: null });
  // Android/Chrome meldet, wenn sich das Portal als App installieren lässt; iOS kennt das nicht (dort über „Teilen“)
  const [installation, setInstallation] = useState<{ prompt: () => Promise<unknown> } | null>(null);
  useEffect(() => {
    const merke = (e: Event) => {
      e.preventDefault();
      setInstallation(e as unknown as { prompt: () => Promise<unknown> });
    };
    const fertig = () => setInstallation(null);
    window.addEventListener('beforeinstallprompt', merke);
    window.addEventListener('appinstalled', fertig);
    return () => {
      window.removeEventListener('beforeinstallprompt', merke);
      window.removeEventListener('appinstalled', fertig);
    };
  }, []);

  // `still`: Nachfragen im laufenden Betrieb – ein Fehler (z. B. kurz kein Netz) meldet dabei niemanden ab
  // abgelaufen, während ungespeicherte Eingaben auf der Seite stehen: Seite stehen lassen, nicht gleich zur Anmeldung
  const [abgemeldet, setAbgemeldet] = useState(false);
  // Sitzung abgelaufen, während das Portal offen war: Die Anmeldeseite sagt es dazu
  const [abgelaufen, setAbgelaufen] = useState(false);
  const kontoDa = useRef(false);
  const hole = useCallback(async (still: boolean) => {
    try {
      const r = await api<{
        konto: Konto;
        version: string;
        lernen?: boolean;
        vault?: boolean;
        anleitungen?: string | null;
        planer?: string | null;
        profilbild?: boolean;
      }>('GET', '/api/ich');
      setKonto(r.konto);
      kontoDa.current = true;
      setAbgelaufen(false);
      setProfilbild(r.profilbild === true);
      setLernen(r.lernen === true);
      setVault(r.vault === true);
      setAnleitungen(r.anleitungen ?? null);
      setPlaner(r.planer ?? null);
      setVersion(r.version);
    } catch {
      if (!still) setKonto(null);
    }
  }, []);
  const lade = useCallback(() => hole(false), [hole]);

  useEffect(() => {
    setzeAbmeldung(() => {
      if (hatUngespeichertes()) return setAbgemeldet(true);
      if (kontoDa.current) setAbgelaufen(true);
      setKonto(null);
    });
    void lade();
    api<Logos>('GET', '/api/branding').then(setLogos, () => {});
  }, [lade]);

  useEffect(() => {
    if (konto) setDunkel(wendeThemeAn(konto.theme));
  }, [konto]);

  // Führung einmal je Konto und Browser anbieten
  useEffect(() => {
    if (!konto || konto.passwortWechsel) return;
    try {
      setAngebot(localStorage.getItem(`fuehrung-${konto.id}`) === null);
    } catch {
      // ohne Speicher kein Angebot – die Führung bleibt über das Menü erreichbar
    }
  }, [konto?.id, konto?.passwortWechsel]);
  const merkeFuehrung = () => {
    setAngebot(false);
    try {
      if (konto) localStorage.setItem(`fuehrung-${konto.id}`, '1');
    } catch {
      // siehe oben
    }
  };
  const starteFuehrung = () => {
    merkeFuehrung();
    setMenue(null);
    setFuehrung(true);
  };
  const beendeFuehrung = useCallback(() => setFuehrung(false), []);

  useEffect(() => {
    if (konto?.rolle !== 'admin' || konto.passwortWechsel) return;
    api<{ offen: number }>('GET', '/api/fehlermeldungen').then(
      (r) => setOffeneMeldungen(r.offen),
      () => {},
    );
    api<{ offen: number }>('GET', '/api/lernpakete/einreichungen').then(
      (r) => setOffeneEinreichungen(r.offen),
      () => {},
    );
  }, [konto?.rolle, konto?.passwortWechsel, pfad]);
  useEffect(() => {
    if (!konto || konto.passwortWechsel || melden) return;
    api<{ meldungen: unknown[]; neu: number }>('GET', '/api/meine-meldungen').then(
      (r) => setMeine({ da: r.meldungen.length > 0, neu: r.neu }),
      () => {},
    );
  }, [konto, pfad, melden]);
  useEffect(() => {
    if (konto?.rolle === 'ausbilder' || konto?.rolle === 'beauftragter') ladeUrlaubZuTun();
    if (konto?.rolle === 'ausbilder')
      api<{ offen: number }>('GET', '/api/rueckmeldungen').then(
        (r) => setOffeneWuensche(r.offen),
        () => {},
      );
    if (konto?.rolle === 'ausbilder')
      api<{ offen: number }>('GET', '/api/wuensche').then(
        (r) => setOffeneEinsatzwuensche(r.offen),
        () => {},
      );
    if (konto?.rolle === 'ausbilder' || konto?.rolle === 'beauftragter')
      api<{ faellig: number }>('GET', '/api/erinnerungen').then(
        (r) => setFaelligeErinnerungen(r.faellig),
        () => {},
      );
  }, [konto?.rolle, pfad, ladeUrlaubZuTun]);

  // neue Version gleich bemerken, wenn man in die App zurückkehrt – am Handy liegt sie oft lange im Hintergrund
  // (auch ohne Glocke, also beim Super-Admin); „pageshow“: Rückkehr aus dem Zwischenspeicher des Browsers
  useEffect(() => {
    const sichtbar = () => document.visibilityState === 'visible' && pruefeAufNeueVersion();
    document.addEventListener('visibilitychange', sichtbar);
    window.addEventListener('pageshow', sichtbar);
    window.addEventListener('online', sichtbar);
    return () => {
      document.removeEventListener('visibilitychange', sichtbar);
      window.removeEventListener('pageshow', sichtbar);
      window.removeEventListener('online', sichtbar);
    };
  }, []);

  // angeheftete Leisten verdecken nie das Element mit dem Fokus (WCAG 2.4.11)
  useEffect(() => halteFokusFrei(), []);
  // Rückmeldungen an der Stelle rollen ins Bild, feste Meldungen stehen über der Tastatur – PC, Tablet, Handy
  useEffect(() => halteRueckmeldungSichtbar(), []);
  useEffect(() => halteTastaturFrei(), []);

  // Menüs schließen sich beim Seitenwechsel, mit Escape und bei einem Klick daneben
  useEffect(() => setMenue(null), [pfad]);
  // Ansicht: volle Breite (alle Seiten) und Lesemodus (nur Leseseiten – auf anderen Seiten endet er)
  const ansicht = useAnsicht();
  const grossesFenster = useBreitesFenster();
  useEffect(() => {
    if (ansicht.lesen && !LESESEITE.test(pfad)) setzeLesemodus(false);
  }, [pfad, ansicht.lesen]);
  useEffect(() => {
    if (!menue) return;
    const taste = (e: KeyboardEvent) => e.key === 'Escape' && setMenue(null);
    const klick = (e: MouseEvent) => {
      if (!(e.target as Element).closest('.menue, .tabs, .bogen')) setMenue(null);
    };
    window.addEventListener('keydown', taste);
    window.addEventListener('mousedown', klick);
    return () => {
      window.removeEventListener('keydown', taste);
      window.removeEventListener('mousedown', klick);
    };
  }, [menue]);

  // Seitentitel folgt der Überschrift der Seite (Verlauf, Lesezeichen, Bildschirmleser, App-Umschalter)
  useEffect(() => {
    const inhalt = document.getElementById('inhalt');
    if (!inhalt) return;
    const setze = () => {
      const h1 = inhalt.querySelector('h1');
      const text = [...(h1?.childNodes ?? [])]
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent)
        .join('')
        .trim();
      document.title = text ? `${text} – Ausbildungsportal` : 'Ausbildungsportal';
    };
    setze();
    const beobachter = new MutationObserver(setze);
    beobachter.observe(inhalt, { childList: true, subtree: true, characterData: true });
    return () => beobachter.disconnect();
  }, [konto?.id, konto?.passwortWechsel]);

  // Nach einem Seitenwechsel steht der Fokus am Anfang des Inhalts, nicht mehr im Menü
  const ersterPfad = useRef(pfad);
  useEffect(() => {
    if (ersterPfad.current === pfad) return;
    ersterPfad.current = pfad;
    document.getElementById('inhalt')?.focus({ preventScroll: true });
  }, [pfad]);

  // Höhe der festen Kopfzeile als CSS-Variable – daran richten sich Seitenleisten und Sprungziele aus
  useEffect(() => {
    const leiste = document.querySelector('.leiste');
    if (!leiste) return;
    const setze = () =>
      document.documentElement.style.setProperty(
        '--kopf',
        `${Math.round(leiste.getBoundingClientRect().height)}px`,
      );
    setze();
    const beobachter = new ResizeObserver(setze);
    beobachter.observe(leiste);
    return () => beobachter.disconnect();
  }, [konto?.id, konto?.passwortWechsel]);

  // Begleiter der Azubis: wartet, solange die Führung läuft oder angeboten wird (steht vor den frühen Rückgaben – Hooks brauchen eine feste Reihenfolge)
  const begleiter = useBegleiter(
    konto?.rolle === 'azubi' && !konto.passwortWechsel,
    !fuehrung && !angebot,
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

  // Schalter in der Kopfzeile: wechselt fest auf hell oder dunkel; „automatisch“ gibt es unter Konto
  const wechsleTheme = async () => {
    const theme: Theme = dunkel ? 'light' : 'dark';
    setMenue(null);
    setDunkel(wendeThemeAn(theme));
    await api('PUT', '/api/ich/theme', { theme }).catch(() => {});
    await lade();
  };

  const abmelden = async () => {
    await api('POST', '/api/auth/abmelden').catch(() => {});
    // in der Teams-App zurück zum Einstieg – dort steht „Wieder anmelden“
    if (eingebettet()) return window.location.replace('/teams/app?abgemeldet=1');
    const ziel = konto.rolle === 'admin' ? '/super' : '/anmelden';
    kontoDa.current = false;
    setAbgelaufen(false);
    setKonto(null);
    geheZu(`${ziel}?abgemeldet=1`);
  };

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

  const verwaltet = konto.rolle === 'admin' || konto.rolle === 'ausbilder';
  // der Super-Admin hat nur die Kontenverwaltung
  const start = konto.rolle === 'admin' ? '/verwaltung/konten' : '/';
  if (pfad === '/anmelden' || pfad === '/super' || (konto.rolle === 'admin' && pfad === '/')) {
    queueMicrotask(() => geheZu(start));
    return null;
  }

  const betreut = konto.rolle === 'ausbilder' || konto.rolle === 'beauftragter';
  const azubiId = /^\/azubis\/(\d{1,12})$/.exec(pfad)?.[1];
  // Berichtsheft: das eigene (/berichtsheft…) oder das eines betreuten Azubis (/azubis/12/berichtsheft…)
  const heft = /^(?:\/azubis\/(\d{1,12}))?\/berichtsheft(?:\/(druck|\d{4}-\d{2}-\d{2}))?$/.exec(
    pfad,
  );
  const heftAzubi = heft
    ? heft[1]
      ? betreut
        ? Number(heft[1])
        : null
      : konto.rolle === 'azubi'
        ? konto.id
        : null
    : null;

  // Plan eines betreuten Azubis; der eigene Plan des Azubis ist seine Startseite
  const plan = /^\/azubis\/(\d{1,12})\/plan$/.exec(pfad);
  const planAzubi = plan && betreut ? Number(plan[1]) : null;
  // alte Adressen
  const ALT: Record<string, string> = {
    '/hilfe': '/handbuch',
    '/sammelplanung': '/planung/sammelplanung',
    '/verwaltung/vorlagen': '/planung/bausteine',
  };
  if ((pfad === '/plan' && konto.rolle === 'azubi') || ALT[pfad]) {
    queueMicrotask(() => geheZu(ALT[pfad] ?? '/'));
    return null;
  }

  const jahrAzubi = /^\/jahreskalender\/(\d{1,12})$/.exec(pfad)?.[1];
  const urlaubAzubi = /^\/azubis\/(\d{1,12})\/urlaub$/.exec(pfad)?.[1];
  const zeitleisteAzubi = /^\/azubis\/(\d{1,12})\/zeitleiste$/.exec(pfad)?.[1];
  // die Reiter eines Azubis zeigen die Zeitleiste nur Ausbildern
  merkeRolle(konto.rolle);
  // Leseansicht der Lerninhalte für Ausbilder und Beauftragte: /lerninhalte/<paket>[/kompendium|/<themenfeld>]
  const lesePfad = /^\/lerninhalte\/([a-z0-9][a-z0-9-]{0,30})(?:\/([a-z0-9-]{1,40}))?$/.exec(pfad);
  const anleitung = /^\/anleitungen\/([a-z0-9-]{1,40})$/.exec(pfad)?.[1];
  const duellId = /^\/lernen\/vault\/duelle\/(\d{1,12})$/.exec(pfad)?.[1];
  const lernThema = /^\/lernen\/(?!ueben$|vault$)([a-z0-9-]{1,40})$/.exec(pfad)?.[1];
  const lernKarten = /^\/lernen\/ueben\/karten\/([a-z0-9-]{1,40})$/.exec(pfad)?.[1];
  const lernQuiz = /^\/lernen\/ueben\/quiz\/([a-z0-9-]{1,40}\.[a-z0-9-]{1,60})$/.exec(pfad)?.[1];

  let seite;
  if (pfad === '/' && konto.rolle === 'azubi')
    seite = <PlanSeite key={konto.id} azubiId={konto.id} />;
  else if (pfad === '/' && konto.rolle !== 'admin') seite = <Start konto={konto} />;
  else if (pfad === '/berichtsheft/einlesen' && konto.rolle === 'azubi')
    seite = <BerichteEinlesen key={konto.id} azubiId={konto.id} />;
  else if (heft && heftAzubi !== null && heft[2] === 'druck')
    seite = <BerichteDruck key={heftAzubi} azubiId={heftAzubi} />;
  else if (heft && heftAzubi !== null && heft[2])
    seite = (
      <BerichtSeite
        key={`${heftAzubi}-${heft[2]}`}
        azubiId={heftAzubi}
        montag={heft[2]}
        eigenes={!heft[1]}
      />
    );
  else if (heft && heftAzubi !== null) seite = <Berichtsheft key={heftAzubi} azubiId={heftAzubi} />;
  else if (plan && planAzubi !== null) seite = <PlanSeite key={planAzubi} azubiId={planAzubi} />;
  else if (pfad === '/jahreskalender' && (betreut || konto.rolle === 'azubi'))
    seite = <Jahreskalender />;
  else if (jahrAzubi && betreut)
    seite = <Jahreskalender key={jahrAzubi} azubiId={Number(jahrAzubi)} />;
  else if (pfad === '/urlaub' && konto.rolle === 'azubi')
    seite = <UrlaubAzubi key={konto.id} azubiId={konto.id} />;
  else if (pfad === '/urlaub' && betreut)
    seite = <UrlaubListe konto={konto} onGeaendert={ladeUrlaubZuTun} />;
  else if (urlaubAzubi && betreut)
    seite = <UrlaubAzubi key={urlaubAzubi} azubiId={Number(urlaubAzubi)} />;
  else if (zeitleisteAzubi && konto.rolle === 'ausbilder')
    seite = <Zeitleiste key={zeitleisteAzubi} azubiId={Number(zeitleisteAzubi)} />;
  else if (pfad === '/einsatzwuensche' && konto.rolle === 'azubi')
    seite = <WuenscheAzubi key={konto.id} azubiId={konto.id} />;
  else if (pfad === '/planung/einsatzwuensche' && konto.rolle === 'ausbilder')
    seite = <WuenscheListe onGeaendert={setOffeneEinsatzwuensche} />;
  else if (pfad === '/erinnerungen' && betreut)
    seite = <Erinnerungen rolle={konto.rolle} onGeaendert={setFaelligeErinnerungen} />;
  else if (pfad === '/planung/sammelplanung' && konto.rolle === 'ausbilder')
    seite = <Sammelplanung />;
  else if (pfad === '/planung/schulbloecke' && konto.rolle === 'ausbilder')
    seite = <Schulbloecke />;
  else if (pfad === '/planung/schulbloecke/einlesen' && konto.rolle === 'ausbilder')
    seite = <SchulplanEinlesen />;
  else if (pfad === '/planung/bausteine' && konto.rolle === 'ausbilder') seite = <Vorlagen />;
  else if (pfad === '/versionen') seite = <Versionen />;
  else if (pfad === '/handbuch')
    seite = <Handbuch rolle={konto.rolle} onFuehrung={starteFuehrung} />;
  else if (pfad === '/verwaltung/einrichtung' && konto.rolle === 'admin')
    seite = <Einrichtung logos={logos} onGeaendert={setLogos} />;
  else if (
    konto.rolle === 'admin' &&
    pfad.startsWith('/verwaltung/einrichtung/') &&
    (EINRICHTUNG_ABSCHNITTE as readonly string[]).includes(pfad.slice(24))
  )
    seite = (
      <Einrichtung
        abschnitt={pfad.slice(24) as EinrichtungAbschnitt}
        logos={logos}
        onGeaendert={setLogos}
      />
    );
  // alte Adresse (bis 0.99): Lesezeichen und Verweise landen beim Logo
  else if (pfad === '/verwaltung/erscheinungsbild' && konto.rolle === 'admin')
    seite = <Einrichtung abschnitt="logo" logos={logos} onGeaendert={setLogos} />;
  else if (pfad === '/abzeichnen' && betreut) seite = <Abzeichnen />;
  else if (pfad === '/azubis' && betreut) seite = <Azubis ich={konto} />;
  else if (azubiId && betreut)
    seite = <AzubiDetail key={azubiId} id={Number(azubiId)} ich={konto} />;
  else if (pfad === '/verwaltung/stammdaten' && konto.rolle === 'ausbilder') seite = <Stammdaten />;
  else if (
    konto.rolle === 'ausbilder' &&
    pfad.startsWith('/verwaltung/stammdaten/') &&
    (STAMMDATEN_ABSCHNITTE as readonly string[]).includes(pfad.slice(23))
  )
    seite = <Stammdaten abschnitt={pfad.slice(23) as StammdatenAbschnitt} />;
  else if (pfad === '/verwaltung/konten' && verwaltet) seite = <Konten ich={konto} />;
  else if (pfad === '/verwaltung/protokoll' && konto.rolle === 'admin') seite = <Protokoll />;
  else if (pfad === '/verwaltung/lerninhalte' && konto.rolle === 'admin')
    seite = <LernEinreichungen onGeaendert={setOffeneEinreichungen} />;
  else if (pfad === '/verwaltung/meldungen' && konto.rolle === 'admin')
    seite = <Meldungen onGeaendert={setOffeneMeldungen} />;
  else if (pfad === '/rueckmeldungen' && konto.rolle === 'ausbilder')
    seite = <Rueckmeldungen onGeaendert={setOffeneWuensche} />;
  else if (pfad === '/lerninhalte' && betreut)
    seite = <LerninhalteListe ausbilder={konto.rolle === 'ausbilder'} />;
  else if (lesePfad && betreut)
    seite = (
      <Leseansicht paket={lesePfad[1]}>
        {!lesePfad[2] ? (
          <LerninhalteUebersicht />
        ) : lesePfad[2] === 'kompendium' ? (
          <LernKompendium />
        ) : (
          <LernThema key={lesePfad[2]} id={lesePfad[2]} />
        )}
      </Leseansicht>
    );
  else if (pfad === '/planer' && planer) seite = <Planer />;
  // Paket für alle Berufe: jeder Azubi liest es – auch ohne eigenes Lernmodul
  else if (pfad === '/anleitungen' && anleitungen)
    seite = (
      <Anleitungen>
        <LerninhalteUebersicht />
      </Anleitungen>
    );
  else if (anleitung && anleitungen)
    seite = (
      <Anleitungen>
        <LernThema key={anleitung} id={anleitung} />
      </Anleitungen>
    );
  else if (pfad === '/lernen' && lernen) seite = <Lernen />;
  else if (pfad === '/lernen/kompendium' && lernen) seite = <LernKompendium />;
  else if (pfad === '/lernen/ueben' && lernen) seite = <LernUeben />;
  else if (pfad === '/lernen/vault' && lernen && vault) seite = <GameVault />;
  else if (pfad === '/lernen/vault/regal' && lernen && vault) seite = <PflanzenRegal />;
  else if (pfad === '/lernen/vault/gaertnerei' && lernen && vault) seite = <Gaertnerei />;
  else if (pfad === '/lernen/vault/tropfen' && lernen && vault) seite = <VaultTropfen />;
  else if (pfad === '/lernen/vault/memory' && lernen && vault) seite = <BegriffeMemory />;
  else if (pfad === '/lernen/vault/sprint' && lernen && vault) seite = <ZeitSprint />;
  else if (pfad === '/lernen/vault/duelle' && lernen && vault) seite = <Duelle />;
  else if (duellId && lernen && vault) seite = <DuellSpielen id={duellId} />;
  else if (lernKarten && lernen) seite = <LernKarten key={lernKarten} feld={lernKarten} />;
  else if (lernQuiz && lernen) seite = <LernQuiz key={lernQuiz} id={lernQuiz} />;
  else if (lernThema && lernen) seite = <LernThema id={lernThema} />;
  else if (pfad === '/meine-meldungen')
    seite = <MeineMeldungen onGeaendert={(neu) => setMeine({ da: true, neu })} />;
  else if (pfad === '/konto')
    seite = <KontoSeite konto={konto} profilbild={profilbild} onGeaendert={lade} />;
  else
    seite = (
      <NichtGefunden
        key={pfad}
        start={start}
        nachfragen={
          konto.rolle === 'azubi' && /^\/(planer|lernen|anleitungen)(\/|$)/.test(pfad)
            ? () => hole(true)
            : null
        }
      />
    );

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
            zahl: offeneMeldungen,
          },
          {
            zu: '/verwaltung/lerninhalte',
            text: 'Lerninhalte',
            icon: 'lernen',
            zahl: offeneEinreichungen,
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
            { zu: '/urlaub', text: 'Urlaub', icon: 'urlaub', mehr: true, zahl: urlaubZuTun },
            // Ausbilder finden die Erinnerungen unter „Planung“
            ...(konto.rolle === 'beauftragter'
              ? [
                  {
                    zu: '/erinnerungen',
                    text: 'Erinnerungen',
                    icon: 'glocke',
                    mehr: true,
                    zahl: faelligeErinnerungen,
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
          { zu: '/rueckmeldungen', text: 'Rückmeldungen', icon: 'ruf', zahl: offeneWuensche },
        ]
      : [];
  const persoenlich: Punkt[] = [
    { zu: '/konto', text: 'Konto', icon: 'konto' },
    // erst, wenn man selbst etwas gemeldet hat – die Zahl sind neue Antworten darauf
    ...(meine.da || pfad === '/meine-meldungen'
      ? [{ zu: '/meine-meldungen', text: 'Meine Meldungen', icon: 'ruf', zahl: meine.neu } as Punkt]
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
            zahl: offeneEinsatzwuensche,
          },
          { zu: '/erinnerungen', text: 'Erinnerungen', icon: 'glocke', zahl: faelligeErinnerungen },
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
  const schalte = (m: Menue) => setMenue((alt) => (alt === m ? null : m));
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
      {installation && (
        <li>
          <button
            type="button"
            onClick={() => {
              void installation.prompt();
              setInstallation(null);
              setMenue(null);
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
        <button type="button" onClick={() => void wechsleTheme()}>
          <Icon name={dunkel ? 'sonne' : 'mond'} />
          {dunkel ? 'Helle Darstellung' : 'Dunkle Darstellung'}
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
                setMenue(null);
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
        {angebot && !fuehrung && (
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
              <button type="button" className="knopf schlicht klein" onClick={merkeFuehrung}>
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
      {!fuehrung && begleiter.rest}
      {weitUnten && !fuehrung && (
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
      {fuehrung && (
        <Fuehrung
          rolle={konto.rolle}
          bereiche={[
            ...(lernen ? ['lernen' as const] : anleitungen ? ['anleitungen' as const] : []),
            ...(planer ? ['planer' as const] : []),
          ]}
          onEnde={beendeFuehrung}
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
            setAbgemeldet(false);
            melde('Du bist wieder angemeldet. Speichere jetzt deine Eingaben.');
          }}
          onVerwerfen={() => {
            setAbgemeldet(false);
            setAbgelaufen(true);
            setKonto(null);
          }}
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
        <Bogen onZu={() => setMenue(null)}>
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
              onClick={() => setMenue(null)}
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
