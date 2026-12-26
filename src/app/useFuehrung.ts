import { useCallback, useEffect, useState } from 'react';
import type { Konto } from '../api';

/** Interaktive Führung: läuft sie gerade, und wird sie angeboten? (einmal je Konto und Browser) */
export function useFuehrung(konto: Konto | null | undefined) {
  const [laeuft, setLaeuft] = useState(false);
  const [angebot, setAngebot] = useState(false);
  useEffect(() => {
    if (!konto || konto.passwortWechsel) return;
    try {
      setAngebot(localStorage.getItem(`fuehrung-${konto.id}`) === null);
    } catch {
      // ohne Speicher kein Angebot – die Führung bleibt über das Menü erreichbar
    }
  }, [konto?.id, konto?.passwortWechsel]);

  /** Angebot weglegen und nicht wieder zeigen */
  const spaeter = () => {
    setAngebot(false);
    try {
      if (konto) localStorage.setItem(`fuehrung-${konto.id}`, '1');
    } catch {
      // siehe oben
    }
  };
  const starte = () => {
    spaeter();
    setLaeuft(true);
  };
  const beende = useCallback(() => setLaeuft(false), []);
  return { laeuft, angebot, spaeter, starte, beende };
}
