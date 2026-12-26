/** Kleine Strich-Symbole für die Navigation – selbst gezeichnet, keine Abhängigkeit. Immer zusätzlich zu einem Text, nie allein. */
const PFADE = {
  start: 'M3 11.5 12 4l9 7.5M5.5 10v10h13V10M10 20v-5h4v5',
  heft: 'M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5zM5 19.5A1.5 1.5 0 0 0 6.5 21H19M9 7.5h6M9 11h4',
  plan: 'M4 6h16v14H4zM4 10.5h16M8 3.5v4M16 3.5v4M8 14.5h3M13 14.5h3',
  azubis:
    'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.2A6.5 6.5 0 0 1 21.5 20',
  abzeichnen: 'M4 4h16v16H4zM8 12.5l3 3 5-6.5',
  uebersicht: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  mehr: 'M4 6.5h16M4 12h16M4 17.5h16',
  konten: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2.5 19a5.5 5.5 0 0 1 11 0M17.5 8v6M14.5 11h6',
  konto: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 21a7.5 7.5 0 0 1 15 0',
  stammdaten: 'M5 21V4h10v17M15 9h4.5v12M3 21h18M8 8h4M8 12h4M8 16h4',
  vorlagen: 'M8.5 8.5H20V20H8.5zM4 15.5V4h11.5',
  protokoll: 'M8.5 6.5H20M8.5 12H20M8.5 17.5H20M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01',
  hilfe:
    'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.6 9.2a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.2 1-1.2 1.8M12 16.8h.01',
  versionen:
    'M12 3v4M12 17v4M3 12h4M17 12h4M5.8 5.8l2.7 2.7M15.5 15.5l2.7 2.7M18.2 5.8l-2.7 2.7M8.5 15.5l-2.7 2.7',
  sonne:
    'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  mond: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  abmelden: 'M14.5 4H19v16h-4.5M10 8l-4 4 4 4M6 12h9.5',
  fuehrung: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5l-2 5-5 2 2-5z',
  oben: 'M6 14.5l6-6 6 6',
  laden: 'M12 4v11M7.5 10.5 12 15l4.5-4.5M5 20h14',
  unten: 'M6 9.5l6 6 6-6',
  zu: 'M6 6l12 12M18 6 6 18',
  lernen:
    'M4 5.5A1.5 1.5 0 0 1 5.5 4H11v15H5.5A1.5 1.5 0 0 0 4 20.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v15h5.5a1.5 1.5 0 0 1 1.5 1.5zM7 8h1.5M7 11h1.5M15.5 8H17M15.5 11H17',
  kaefer:
    'M9 8a3 3 0 0 1 6 0M7.5 10.5h9V15a4.5 4.5 0 0 1-9 0zM12 10.5v9M3.5 13.5h4M16.5 13.5h4M5 19.5l3-2.2M19 19.5l-3-2.2M5 7.5l3 3M19 7.5l-3 3',
  baustein: 'M4 9.5h7V4h9v7h-5.5v9H4zM11 9.5V15h3.5',
  planung: 'M6 4h12v17H6zM9 2.5h6v3H9zM9 10h2M13 10h2M9 14h2M13 14h2M9 18h2M13 18h2',
  verwaltung: 'M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1M15 4v4M9 10v4M17 16v4',
  schule:
    'M2.5 9.5 12 5l9.5 4.5L12 14zM6.5 11.6V16c1.6 1.5 3.6 2.2 5.5 2.2s3.9-.7 5.5-2.2v-4.4M20.5 10v5.5',
  sammel: 'M4 5h5v5H4zM4 14h5v5H4zM12.5 6h8M12.5 9.5h5M12.5 15h8M12.5 18.5h5',
  bild: 'M4 5h16v14H4zM4 15.5l4.5-4.5 4 4 3-3 4.5 4.5M15 9.5h.01',
  pdf: 'M12 3.5v10M7.5 9.5 12 14l4.5-4.5M5 17v3h14v-3',
  stern: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.3 2.8 1-5.9-4.3-4.1 5.9-.8z',
  haken: 'M5 12.5l4.5 4.5L19 7.5',
  // Dateiablage: Pfeil nach oben in eine Schale, Blatt mit Ecke, Schloss, Kamera, Ausrufezeichen im Kreis
  hochladen: 'M12 15V3.5M7.5 8 12 3.5 16.5 8M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4',
  datei: 'M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM14 3v5h5',
  schloss: 'M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3',
  kamera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  warnung: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5v6M12 16.5h.01',
  urlaub: 'M4 8.5h16V19H4zM9 8.5V5.5h6v3M4 13h16M12 12v2',
  glocke: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2.2 2.2 0 0 0 4 0',
  // Volle Breite: Pfeile nach links und rechts
  'navi-zu': 'M4 4h16v16H4zM9 4v16M16 9.5 13.5 12l2.5 2.5',
  // Zeitleiste eines Azubis: versetzte Balken wie ein Wasserfall
  zeitleiste: 'M3 4v16M6 6.5h6M9 10.5h7M13 14.5h7M7 18.5h5',
  'navi-auf': 'M4 4h16v16H4zM9 4v16M13.5 9.5 16 12l-2.5 2.5',
  suche: 'M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM15.5 15.5 20.5 20.5',
  breit: 'M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4',
  // Lesemodus: ein offenes Buch mit Lesezeichen
  lesen: 'M3 5.5C5.5 4.5 9 4.5 12 6.5c3-2 6.5-2 9-1v13c-2.5-1-6-1-9 1-3-2-6.5-2-9-1zM12 6.5v13',
  // Rückmeldung geben: Daumen hoch und Daumen runter – selbst gezeichnet (für etwa 30 px gedacht)
  ruf: 'M1 8.5h2.2V14H1zM3.2 9l2.4-4.6a1.4 1.4 0 0 1 1.5 1.4v2.4h2.6a1.3 1.3 0 0 1 1.3 1.6l-.7 3.2a1.5 1.5 0 0 1-1.5 1.2H3.2M23 15.5h-2.2V10H23zM20.8 15l-2.4 4.6a1.4 1.4 0 0 1-1.5-1.4v-2.4h-2.6a1.3 1.3 0 0 1-1.3-1.6l.7-3.2a1.5 1.5 0 0 1 1.5-1.2h5.6',
} as const;

export type IconName = keyof typeof PFADE;

export function Icon({ name, groesse = 20 }: { name: IconName; groesse?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={groesse}
      height={groesse}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PFADE[name]} />
    </svg>
  );
}
