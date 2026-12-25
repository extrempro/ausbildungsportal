/** Pokale aus Duellen im Game Vault – Farben über die Klassen pokal-… in src/index.css */
/** Pokal fürs Regal: Sprint ein Becher, Memory zwei Karten auf einem Sockel */
export function Pokal({ spiel, groesse = 56 }: { spiel: 'sprint' | 'memory'; groesse?: number }) {
  return spiel === 'sprint' ? (
    <svg
      className="pokal"
      viewBox="0 0 64 70"
      width={groesse}
      height={groesse * 1.1}
      aria-hidden="true"
    >
      <path className="pokal-gold" d="M18 8h28v14a14 14 0 0 1-28 0z" />
      <path className="pokal-henkel" d="M18 12h-8a8 8 0 0 0 8 12M46 12h8a8 8 0 0 1-8 12" />
      <rect className="pokal-gold-dunkel" x="28" y="36" width="8" height="12" />
      <rect className="pokal-sockel" x="16" y="48" width="32" height="14" rx="2" />
    </svg>
  ) : (
    <svg
      className="pokal"
      viewBox="0 0 64 70"
      width={groesse}
      height={groesse * 1.1}
      aria-hidden="true"
    >
      <rect
        className="pokal-karte-a"
        x="10"
        y="14"
        width="20"
        height="28"
        rx="3"
        transform="rotate(-10 20 28)"
      />
      <rect
        className="pokal-karte-b"
        x="32"
        y="10"
        width="20"
        height="28"
        rx="3"
        transform="rotate(8 42 24)"
      />
      <rect className="pokal-gold" x="20" y="44" width="24" height="8" rx="2" />
      <rect className="pokal-sockel" x="16" y="52" width="32" height="10" rx="2" />
    </svg>
  );
}
