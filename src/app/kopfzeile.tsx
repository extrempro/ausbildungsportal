import type { ReactNode } from 'react';
import { setzeBreit, useAnsicht, useBreitesFenster } from '../ansicht';
import { ROLLE_TEXT } from '../api';
import type { Konto, Logos } from '../api';
import { Avatar } from '../avatar';
import { Glocke } from '../glocke';
import { Icon } from '../icons';
import { Link } from '../router';
import { startseite } from './adressen';
import { PunktListe, Zahl } from './menuePunkte';
import { istOffen, summe } from './navigation';
import type { Navigation } from './navigation';
import type { Menue } from './useMenue';

/** Kopfzeile auf jeder Seite: Logo, Hauptnavigation (ab 1024 px), Begleiter, Rückmeldung, Glocke und das Menü am Namen. */
export function Kopfzeile({
  konto,
  pfad,
  logos,
  navi: { haupt, gruppen, persoenlich },
  menue,
  schalte,
  schalter,
  begleiter,
  onMelden,
}: {
  konto: Konto;
  pfad: string;
  logos: Logos;
  navi: Navigation;
  /** das offene Menü */
  menue: Menue;
  schalte: (m: Menue) => void;
  /** Schalter unter den persönlichen Punkten */
  schalter: ReactNode;
  /** Knopf des Begleiters (nur Azubis) */
  begleiter: ReactNode;
  onMelden: () => void;
}) {
  // volle Breite: der Schalter erscheint nur, wo es etwas zu gewinnen gibt
  const ansicht = useAnsicht();
  const grossesFenster = useBreitesFenster();
  // die Kopfzeile ist immer dunkel: das Logo für dunklen Grund – gibt es nur das helle, steht es auf einem weißen Schild
  const logo = logos.logoDunkel ?? logos.logo;
  const logoAufHell = !logos.logoDunkel;
  return (
    <header className="leiste">
      <div className="leiste-innen">
        <Link
          zu={startseite(konto.rolle)}
          className="marke"
          aria-label="Ausbildungsportal – zur Startseite"
        >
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
              <Zahl n={p.zahl} />
            </Link>
          ))}
          {gruppen.map((g) => (
            <div className="menue" key={g.id}>
              <button
                type="button"
                className={`menue-knopf${g.punkte.some((p) => istOffen(p, pfad)) ? ' aktiv' : ''}`}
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
                <Zahl n={summe(g.punkte)} />
              </button>
              {menue === g.id && (
                <ul id={`menue-${g.id}`} className="menue-flaeche">
                  <PunktListe punkte={g.punkte} />
                </ul>
              )}
            </div>
          ))}
        </nav>
        {/* rechts beieinander: Begleiter (am Handy), Rückmeldung, Glocke */}
        <div className="leiste-rechts">
          {begleiter}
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
            onClick={onMelden}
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
            <Zahl n={summe(persoenlich)} />
            <Icon name="unten" groesse={16} />
          </button>
          {menue === 'ich' && (
            <ul id="menue-ich" className="menue-flaeche rechts">
              <PunktListe punkte={persoenlich} />
              <li className="trenner" role="separator" />
              {schalter}
            </ul>
          )}
        </div>
      </div>
    </header>
  );
}
