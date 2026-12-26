import { setzeBreit, useAnsicht, useBreitesFenster } from '../ansicht';
import { Icon } from '../icons';
import { Link } from '../router';
import type { Punkt } from './navigation';

/** Zahl an einem Menüpunkt oder am Knopf davor – nichts bei 0. */
export function Zahl({ n = 0 }: { n?: number }) {
  if (n <= 0) return null;
  return (
    <span className="nav-zahl" aria-label={`${n} offen`}>
      {n}
    </span>
  );
}

/** Die Punkte eines Menüs, für die Kopfzeile und für „Mehr“. */
export function PunktListe({ punkte }: { punkte: Punkt[] }) {
  return punkte.map((p) => (
    <li key={p.zu}>
      <Link zu={p.zu} aktivAb={p.aktivAb} auch={p.auch}>
        <Icon name={p.icon} />
        {p.text}
        <Zahl n={p.zahl} />
      </Link>
    </li>
  ));
}

interface SchalterProps {
  dunkel: boolean;
  onFuehrung: () => void;
  /** null, solange sich das Portal nicht als App installieren lässt */
  onInstallieren: (() => void) | null;
  onDarstellung: () => void;
  onAbmelden: () => void;
}

/** Schalter unter den persönlichen Punkten: Führung, App, Breite, Darstellung, Abmelden. */
export function MenueSchalter({
  dunkel,
  onFuehrung,
  onInstallieren,
  onDarstellung,
  onAbmelden,
}: SchalterProps) {
  const ansicht = useAnsicht();
  const grossesFenster = useBreitesFenster();
  return (
    <>
      <li>
        <button type="button" onClick={onFuehrung}>
          <Icon name="fuehrung" />
          Führung starten
        </button>
      </li>
      {onInstallieren && (
        <li>
          <button type="button" onClick={onInstallieren}>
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
        <button type="button" onClick={onDarstellung}>
          <Icon name={dunkel ? 'sonne' : 'mond'} />
          {dunkel ? 'Helle Darstellung' : 'Dunkle Darstellung'}
        </button>
      </li>
      <li>
        <button type="button" onClick={onAbmelden}>
          <Icon name="abmelden" />
          Abmelden
        </button>
      </li>
    </>
  );
}
