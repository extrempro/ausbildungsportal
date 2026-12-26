import { useEffect, useState } from 'react';
import { api } from '../api';
import type { Konto, Theme } from '../api';

function wendeThemeAn(theme: Theme): boolean {
  const dunkel =
    theme === 'dark' ||
    (theme === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dunkel);
  // Farbe der Browser- und Statusleiste (Android) passend zur Kopfzeile – die ist hell und dunkel Indigo (--c-kopf)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#1e1b4b');
  // fürs nächste Laden merken, damit die Seite nicht erst hell aufblitzt (siehe main.tsx)
  try {
    localStorage.setItem('theme', theme);
  } catch {
    // ohne Speicher gilt das Schema erst nach dem Laden des Kontos
  }
  return dunkel;
}

/** Hell oder dunkel – gemerkt am Konto. `lade` holt das Konto nach dem Wechsel neu. */
export function useDarstellung(konto: Konto | null | undefined, lade: () => Promise<void>) {
  const [dunkel, setDunkel] = useState(false);
  useEffect(() => {
    if (konto) setDunkel(wendeThemeAn(konto.theme));
  }, [konto]);

  // Schalter in der Kopfzeile: wechselt fest auf hell oder dunkel; „automatisch“ gibt es unter Konto
  const wechsle = async () => {
    const theme: Theme = dunkel ? 'light' : 'dark';
    setDunkel(wendeThemeAn(theme));
    await api('PUT', '/api/ich/theme', { theme }).catch(() => {});
    await lade();
  };
  return { dunkel, wechsle };
}
