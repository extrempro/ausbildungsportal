import { useRef } from 'react';
import type { ReactNode } from 'react';
import { ROLLE_TEXT } from '../api';
import type { Konto } from '../api';
import { Avatar } from '../avatar';
import { useFensterFokus } from '../dialoge';
import { Icon } from '../icons';
import { Link } from '../router';
import { PunktListe, Zahl } from './menuePunkte';
import { istOffen, summe } from './navigation';
import type { Navigation } from './navigation';
import type { Menue } from './useMenue';

/** Handy und Tablet: Leiste unten, die wichtigsten Bereiche mit dem Daumen erreichbar, und „Mehr“ mit allem Übrigen. */
export function LeisteUnten({
  konto,
  pfad,
  navi: { haupt, gruppen, persoenlich },
  menue,
  schalte,
  schliesse,
  schalter,
}: {
  konto: Konto;
  pfad: string;
  navi: Navigation;
  /** das offene Menü */
  menue: Menue;
  schalte: (m: Menue) => void;
  schliesse: () => void;
  /** Schalter unter den persönlichen Punkten */
  schalter: ReactNode;
}) {
  const hauptMehr = haupt.filter((p) => p.mehr);
  // alles, was unter „Mehr“ steht
  const mehr = [...hauptMehr, ...gruppen.flatMap((g) => g.punkte), ...persoenlich];
  const inMehr = mehr.some((p) => istOffen(p, pfad));
  return (
    <>
      <nav aria-label="Hauptnavigation" className="tabs">
        {haupt
          .filter((p) => !p.mehr)
          .map((p) => (
            <Link key={p.zu} zu={p.zu} aktivAb={p.aktivAb} auch={p.auch}>
              <Icon name={p.icon} groesse={22} />
              <span>{p.kurz ?? p.text}</span>
              <Zahl n={p.zahl} />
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
          <Zahl n={summe(mehr)} />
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
              <ul className="bogen-liste">
                <PunktListe punkte={hauptMehr} />
              </ul>
            </div>
          )}
          {gruppen.map((g) => (
            <div key={g.id}>
              <span className="ueberschrift-klein">{g.text}</span>
              <ul className="bogen-liste">
                <PunktListe punkte={g.punkte} />
              </ul>
            </div>
          ))}
          <span className="ueberschrift-klein">Persönlich</span>
          <ul className="bogen-liste">
            <PunktListe punkte={persoenlich} />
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
