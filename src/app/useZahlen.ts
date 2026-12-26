import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import type { Konto } from '../api';

/** Holt eine Zahl; ohne Antwort bleibt die alte stehen. */
function holeZahl(pfad: string, feld: string, setze: (n: number) => void): void {
  api<Record<string, number>>('GET', pfad).then(
    (r) => setze(r[feld]),
    () => {},
  );
}

/**
 * Die Zahlen an den Menüpunkten: was für die angemeldete Person offen ist. Bei jedem Seitenwechsel neu geholt;
 * Seiten, auf denen sich eine Zahl ändert, melden sie über die `setze…`-Funktionen gleich selbst.
 * `melden`: Das Fenster „Rückmeldung geben“ ist offen – die eigenen Meldungen werden erst danach geholt.
 */
export function useZahlen(konto: Konto | null | undefined, pfad: string, melden: boolean) {
  // Super-Admin: offene Fehler und Ideen; eingereichte Lerninhalte, die auf die Prüfung warten
  const [meldungen, setzeMeldungen] = useState(0);
  const [einreichungen, setzeEinreichungen] = useState(0);
  // Ausbilder: offene Wünsche der Azubis zu den Lerninhalten; offene Einsatzwünsche
  const [lernwuensche, setzeLernwuensche] = useState(0);
  const [einsatzwuensche, setzeEinsatzwuensche] = useState(0);
  // Ausbilder und Beauftragte: Urlaubsanträge, bei denen sie selbst etwas tun müssen; fällige eigene Erinnerungen
  const [urlaub, setUrlaub] = useState(0);
  const [erinnerungen, setzeErinnerungen] = useState(0);
  // eigene Fehlermeldungen und Ideen: ob es welche gibt (dann „Meine Meldungen“ im Menü) und wie viele neue Antworten
  const [meine, setMeine] = useState<{ da: boolean; neu: number }>({ da: false, neu: 0 });
  const ladeUrlaub = useCallback(() => holeZahl('/api/urlaub', 'zuTun', setUrlaub), []);

  const rolle = konto?.rolle;
  useEffect(() => {
    if (rolle !== 'admin' || konto?.passwortWechsel) return;
    holeZahl('/api/fehlermeldungen', 'offen', setzeMeldungen);
    holeZahl('/api/lernpakete/einreichungen', 'offen', setzeEinreichungen);
  }, [rolle, konto?.passwortWechsel, pfad]);
  useEffect(() => {
    if (!konto || konto.passwortWechsel || melden) return;
    api<{ meldungen: unknown[]; neu: number }>('GET', '/api/meine-meldungen').then(
      (r) => setMeine({ da: r.meldungen.length > 0, neu: r.neu }),
      () => {},
    );
  }, [konto, pfad, melden]);
  useEffect(() => {
    if (rolle !== 'ausbilder' && rolle !== 'beauftragter') return;
    ladeUrlaub();
    if (rolle === 'ausbilder') {
      holeZahl('/api/rueckmeldungen', 'offen', setzeLernwuensche);
      holeZahl('/api/wuensche', 'offen', setzeEinsatzwuensche);
    }
    holeZahl('/api/erinnerungen', 'faellig', setzeErinnerungen);
  }, [rolle, pfad, ladeUrlaub]);

  return {
    meldungen,
    einreichungen,
    lernwuensche,
    einsatzwuensche,
    urlaub,
    erinnerungen,
    meine,
    setzeMeldungen,
    setzeEinreichungen,
    setzeLernwuensche,
    setzeEinsatzwuensche,
    setzeErinnerungen,
    setzeMeine: (neu: number) => setMeine({ da: true, neu }),
    ladeUrlaub,
  };
}
export type Zahlen = ReturnType<typeof useZahlen>;
