import { useEffect, useState } from 'react';

export type Menue = 'verwaltung' | 'planung' | 'ich' | 'mehr' | 'glocke' | null;

/** Welches Menü offen ist – höchstens eines. Es schließt sich beim Seitenwechsel, mit Escape und bei einem Klick daneben. */
export function useMenue(pfad: string) {
  const [menue, setMenue] = useState<Menue>(null);
  useEffect(() => setMenue(null), [pfad]);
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
  const schalte = (m: Menue) => setMenue((alt) => (alt === m ? null : m));
  const schliesse = () => setMenue(null);
  return { menue, schalte, schliesse };
}
