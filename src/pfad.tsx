import { Link } from './router';

export interface Schritt {
  zu: string;
  text: string;
}

/**
 * Pfad über einer Seite unterhalb der Hauptnavigation (docs/bedienregeln.md, „Reiter oder Pfad“): die Ebenen darüber,
 * jede als Link, von oben nach unten. Die Seite selbst steht nicht im Pfad – sie ist die Überschrift darunter.
 */
export function Pfad({ schritte }: { schritte: Schritt[] }) {
  if (schritte.length === 0) return null;
  return (
    <nav className="pfad nicht-drucken" aria-label="Pfad">
      <ol>
        {schritte.map((s) => (
          <li key={s.zu}>
            <Link zu={s.zu}>{s.text}</Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
