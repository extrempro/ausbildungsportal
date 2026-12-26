import type { ReactNode } from 'react';
import type { Konto, Logos } from '../api';
import { Anleitungen, Leseansicht } from '../lernen/basis';
import { Abzeichnen } from '../pages/Abzeichnen';
import { AzubiDetail } from '../pages/AzubiDetail';
import { Azubis } from '../pages/Azubis';
import { BerichtSeite } from '../pages/Bericht';
import { BerichteEinlesen } from '../pages/BerichteEinlesen';
import { BerichteDruck, Berichtsheft } from '../pages/Berichtsheft';
import { Duelle, DuellSpielen } from '../pages/Duelle';
import { WuenscheAzubi, WuenscheListe } from '../pages/Einsatzwuensche';
import { Erinnerungen } from '../pages/Erinnerungen';
import { Einrichtung, EINRICHTUNG_ABSCHNITTE } from '../pages/Erscheinungsbild';
import type { EinrichtungAbschnitt } from '../pages/Erscheinungsbild';
import { Gaertnerei, GameVault, PflanzenRegal, VaultTropfen } from '../pages/GameVault';
import { Handbuch } from '../pages/Handbuch';
import { Jahreskalender } from '../pages/Jahreskalender';
import { Konten } from '../pages/Konten';
import { KontoSeite } from '../pages/Konto';
import { LernEinreichungen } from '../pages/LernEinreichungen';
import { Lernen } from '../pages/Lernen';
import { LerninhalteListe, LerninhalteUebersicht } from '../pages/Lerninhalte';
import { LernKompendium } from '../pages/LernKompendium';
import { BegriffeMemory, ZeitSprint } from '../pages/Lernspiele';
import { LernThema } from '../pages/LernThema';
import { LernKarten, LernQuiz, LernUeben } from '../pages/LernUeben';
import { MeineMeldungen } from '../pages/MeineMeldungen';
import { Meldungen } from '../pages/Meldungen';
import { PlanSeite } from '../pages/Plan';
import { Planer } from '../pages/Planer';
import { Protokoll } from '../pages/Protokoll';
import { Rueckmeldungen } from '../pages/Rueckmeldungen';
import { Sammelplanung } from '../pages/Sammelplanung';
import { Schulbloecke } from '../pages/Schulbloecke';
import { SchulplanEinlesen } from '../pages/SchulplanEinlesen';
import { Stammdaten, STAMMDATEN_ABSCHNITTE } from '../pages/Stammdaten';
import type { StammdatenAbschnitt } from '../pages/Stammdaten';
import { Start } from '../pages/Start';
import { UrlaubAzubi, UrlaubListe } from '../pages/Urlaub';
import { Versionen } from '../pages/Versionen';
import { Vorlagen } from '../pages/Vorlagen';
import { Zeitleiste } from '../pages/Zeitleiste';
import { startseite } from './adressen';
import { NichtGefunden } from './nichtGefunden';

/** Was die Seiten vom Portal brauchen: wer angemeldet ist, was freigeschaltet ist, und wem sie Änderungen melden. */
export interface SeitenRahmen {
  pfad: string;
  konto: Konto;
  lernen: boolean;
  vault: boolean;
  /** Titel des Pakets für alle Berufe – null, wenn es keins gibt */
  anleitungen: string | null;
  /** Titel des Planers – null, solange er nicht freigeschaltet ist */
  planer: string | null;
  profilbild: boolean;
  logos: Logos;
  /** das eigene Konto hat sich geändert: neu laden */
  onKonto: () => Promise<void>;
  /** still nachfragen, ob inzwischen etwas freigeschaltet ist */
  onNachfragen: () => Promise<void>;
  onFuehrung: () => void;
  onLogos: (logos: Logos) => void;
  onUrlaub: () => void;
  // neue Zahlen für die Navigation
  onEinsatzwuensche: (offen: number) => void;
  onErinnerungen: (faellig: number) => void;
  onWuensche: (offen: number) => void;
  onEinreichungen: (offen: number) => void;
  onMeldungen: (offen: number) => void;
  onMeineMeldungen: (neu: number) => void;
}

/**
 * Die Seite zur Adresse. Jede Rolle hat ihre eigene Liste; steht die Adresse in keiner, heißt es „Seite nicht gefunden“ –
 * auch für Seiten, die es nur für andere Rollen gibt. Die Rechte selbst prüft der Server.
 */
export function waehleSeite(r: SeitenRahmen): ReactNode {
  const { rolle } = r.konto;
  return (
    (rolle === 'azubi' && seiteAzubi(r)) ||
    ((rolle === 'ausbilder' || rolle === 'beauftragter') && seiteBetreuer(r)) ||
    (rolle === 'ausbilder' && seiteAusbilder(r)) ||
    (rolle === 'admin' && seiteAdmin(r)) ||
    seiteLernen(r) ||
    seiteAlle(r) || (
      <NichtGefunden
        key={r.pfad}
        start={startseite(rolle)}
        nachfragen={
          rolle === 'azubi' && /^\/(planer|lernen|anleitungen)(\/|$)/.test(r.pfad)
            ? r.onNachfragen
            : null
        }
      />
    )
  );
}

/** Unterseiten des Berichtshefts: das eigene (/berichtsheft…) oder das eines betreuten Azubis (/azubis/12/berichtsheft…) */
function berichtsheft(unterseite: string | undefined, azubiId: number, eigenes: boolean) {
  if (unterseite === 'druck') return <BerichteDruck key={azubiId} azubiId={azubiId} />;
  if (unterseite)
    return (
      <BerichtSeite
        key={`${azubiId}-${unterseite}`}
        azubiId={azubiId}
        montag={unterseite}
        eigenes={eigenes}
      />
    );
  return <Berichtsheft key={azubiId} azubiId={azubiId} />;
}

function seiteAzubi({ pfad, konto }: SeitenRahmen): ReactNode {
  const { id } = konto;
  // der eigene Plan ist die Startseite des Azubis
  if (pfad === '/') return <PlanSeite key={id} azubiId={id} />;
  if (pfad === '/berichtsheft/einlesen') return <BerichteEinlesen key={id} azubiId={id} />;
  const heft = /^\/berichtsheft(?:\/(druck|\d{4}-\d{2}-\d{2}))?$/.exec(pfad);
  if (heft) return berichtsheft(heft[1], id, true);
  if (pfad === '/jahreskalender') return <Jahreskalender />;
  if (pfad === '/urlaub') return <UrlaubAzubi key={id} azubiId={id} />;
  if (pfad === '/einsatzwuensche') return <WuenscheAzubi key={id} azubiId={id} />;
  return null;
}

/** Ausbilder und Beauftragte */
function seiteBetreuer(r: SeitenRahmen): ReactNode {
  const { pfad, konto } = r;
  if (pfad === '/') return <Start konto={konto} />;
  if (pfad === '/abzeichnen') return <Abzeichnen />;
  if (pfad === '/azubis') return <Azubis ich={konto} />;
  if (pfad === '/jahreskalender') return <Jahreskalender />;
  if (pfad === '/urlaub') return <UrlaubListe konto={konto} onGeaendert={r.onUrlaub} />;
  if (pfad === '/erinnerungen')
    return <Erinnerungen rolle={konto.rolle} onGeaendert={r.onErinnerungen} />;
  if (pfad === '/lerninhalte') return <LerninhalteListe ausbilder={konto.rolle === 'ausbilder'} />;

  const azubi = /^\/azubis\/(\d{1,12})$/.exec(pfad)?.[1];
  if (azubi) return <AzubiDetail key={azubi} id={Number(azubi)} ich={konto} />;
  const plan = /^\/azubis\/(\d{1,12})\/plan$/.exec(pfad)?.[1];
  if (plan) return <PlanSeite key={Number(plan)} azubiId={Number(plan)} />;
  const heft = /^\/azubis\/(\d{1,12})\/berichtsheft(?:\/(druck|\d{4}-\d{2}-\d{2}))?$/.exec(pfad);
  if (heft) return berichtsheft(heft[2], Number(heft[1]), false);
  const urlaub = /^\/azubis\/(\d{1,12})\/urlaub$/.exec(pfad)?.[1];
  if (urlaub) return <UrlaubAzubi key={urlaub} azubiId={Number(urlaub)} />;
  const jahr = /^\/jahreskalender\/(\d{1,12})$/.exec(pfad)?.[1];
  if (jahr) return <Jahreskalender key={jahr} azubiId={Number(jahr)} />;

  // Leseansicht der Lerninhalte: /lerninhalte/<paket>[/kompendium|/<themenfeld>]
  const lesen = /^\/lerninhalte\/([a-z0-9][a-z0-9-]{0,30})(?:\/([a-z0-9-]{1,40}))?$/.exec(pfad);
  if (lesen)
    return (
      <Leseansicht paket={lesen[1]}>
        {!lesen[2] ? (
          <LerninhalteUebersicht />
        ) : lesen[2] === 'kompendium' ? (
          <LernKompendium />
        ) : (
          <LernThema key={lesen[2]} id={lesen[2]} />
        )}
      </Leseansicht>
    );
  return null;
}

/** nur Ausbilder, nicht Beauftragte */
function seiteAusbilder(r: SeitenRahmen): ReactNode {
  const { pfad } = r;
  const zeitleiste = /^\/azubis\/(\d{1,12})\/zeitleiste$/.exec(pfad)?.[1];
  if (zeitleiste) return <Zeitleiste key={zeitleiste} azubiId={Number(zeitleiste)} />;
  if (pfad === '/planung/einsatzwuensche')
    return <WuenscheListe onGeaendert={r.onEinsatzwuensche} />;
  if (pfad === '/planung/sammelplanung') return <Sammelplanung />;
  if (pfad === '/planung/schulbloecke') return <Schulbloecke />;
  if (pfad === '/planung/schulbloecke/einlesen') return <SchulplanEinlesen />;
  if (pfad === '/planung/bausteine') return <Vorlagen />;
  if (pfad === '/rueckmeldungen') return <Rueckmeldungen onGeaendert={r.onWuensche} />;
  if (pfad === '/verwaltung/konten') return <Konten ich={r.konto} />;
  if (pfad === '/verwaltung/stammdaten') return <Stammdaten />;
  const abschnitt = unterseite(pfad, '/verwaltung/stammdaten/', STAMMDATEN_ABSCHNITTE);
  if (abschnitt) return <Stammdaten abschnitt={abschnitt as StammdatenAbschnitt} />;
  return null;
}

function seiteAdmin(r: SeitenRahmen): ReactNode {
  const { pfad, logos } = r;
  if (pfad === '/verwaltung/konten') return <Konten ich={r.konto} />;
  if (pfad === '/verwaltung/protokoll') return <Protokoll />;
  if (pfad === '/verwaltung/lerninhalte')
    return <LernEinreichungen onGeaendert={r.onEinreichungen} />;
  if (pfad === '/verwaltung/meldungen') return <Meldungen onGeaendert={r.onMeldungen} />;
  if (pfad === '/verwaltung/einrichtung')
    return <Einrichtung logos={logos} onGeaendert={r.onLogos} />;
  const abschnitt = unterseite(pfad, '/verwaltung/einrichtung/', EINRICHTUNG_ABSCHNITTE);
  if (abschnitt)
    return (
      <Einrichtung
        abschnitt={abschnitt as EinrichtungAbschnitt}
        logos={logos}
        onGeaendert={r.onLogos}
      />
    );
  // alte Adresse (bis 0.99): Lesezeichen und Verweise landen beim Logo
  if (pfad === '/verwaltung/erscheinungsbild')
    return <Einrichtung abschnitt="logo" logos={logos} onGeaendert={r.onLogos} />;
  return null;
}

/** Name des Abschnitts hinter `bereich`, wenn es ihn gibt */
function unterseite(pfad: string, bereich: string, abschnitte: readonly string[]): string | null {
  if (!pfad.startsWith(bereich)) return null;
  const name = pfad.slice(bereich.length);
  return abschnitte.includes(name) ? name : null;
}

/** Planer, Anleitungen, Lernmodul und Game Vault: nur, was für das Konto freigeschaltet ist */
function seiteLernen({ pfad, planer, anleitungen, lernen, vault }: SeitenRahmen): ReactNode {
  if (planer && pfad === '/planer') return <Planer />;
  // Paket für alle Berufe: jeder Azubi liest es – auch ohne eigenes Lernmodul
  if (anleitungen) {
    if (pfad === '/anleitungen')
      return (
        <Anleitungen>
          <LerninhalteUebersicht />
        </Anleitungen>
      );
    const thema = /^\/anleitungen\/([a-z0-9-]{1,40})$/.exec(pfad)?.[1];
    if (thema)
      return (
        <Anleitungen>
          <LernThema key={thema} id={thema} />
        </Anleitungen>
      );
  }
  if (!lernen) return null;
  if (pfad === '/lernen') return <Lernen />;
  if (pfad === '/lernen/kompendium') return <LernKompendium />;
  if (pfad === '/lernen/ueben') return <LernUeben />;
  const karten = /^\/lernen\/ueben\/karten\/([a-z0-9-]{1,40})$/.exec(pfad)?.[1];
  if (karten) return <LernKarten key={karten} feld={karten} />;
  const quiz = /^\/lernen\/ueben\/quiz\/([a-z0-9-]{1,40}\.[a-z0-9-]{1,60})$/.exec(pfad)?.[1];
  if (quiz) return <LernQuiz key={quiz} id={quiz} />;
  const thema = /^\/lernen\/(?!ueben$|vault$)([a-z0-9-]{1,40})$/.exec(pfad)?.[1];
  if (thema) return <LernThema id={thema} />;
  return vault ? seiteVault(pfad) : null;
}

function seiteVault(pfad: string): ReactNode {
  if (pfad === '/lernen/vault') return <GameVault />;
  if (pfad === '/lernen/vault/regal') return <PflanzenRegal />;
  if (pfad === '/lernen/vault/gaertnerei') return <Gaertnerei />;
  if (pfad === '/lernen/vault/tropfen') return <VaultTropfen />;
  if (pfad === '/lernen/vault/memory') return <BegriffeMemory />;
  if (pfad === '/lernen/vault/sprint') return <ZeitSprint />;
  if (pfad === '/lernen/vault/duelle') return <Duelle />;
  const duell = /^\/lernen\/vault\/duelle\/(\d{1,12})$/.exec(pfad)?.[1];
  return duell ? <DuellSpielen id={duell} /> : null;
}

/** Seiten für jede Rolle */
function seiteAlle(r: SeitenRahmen): ReactNode {
  const { pfad, konto } = r;
  if (pfad === '/konto')
    return <KontoSeite konto={konto} profilbild={r.profilbild} onGeaendert={r.onKonto} />;
  if (pfad === '/meine-meldungen') return <MeineMeldungen onGeaendert={r.onMeineMeldungen} />;
  if (pfad === '/handbuch') return <Handbuch rolle={konto.rolle} onFuehrung={r.onFuehrung} />;
  if (pfad === '/versionen') return <Versionen />;
  return null;
}
