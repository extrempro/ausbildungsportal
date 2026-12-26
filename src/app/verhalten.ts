import { useEffect, useRef, useState } from 'react';
import { LESESEITE, setzeLesemodus, useAnsicht } from '../ansicht';
import { pruefeAufNeueVersion } from '../api';
import type { Konto } from '../api';
import { halteFokusFrei, halteRueckmeldungSichtbar, halteTastaturFrei } from '../fokusFrei';

/** Was auf jeder Seite gleich funktioniert und selbst nichts anzeigt: Titel, Fokus, Höhe der Kopfzeile, neue Version. */
export function useSeitenverhalten(pfad: string, konto: Konto | null | undefined): void {
  // neue Version gleich bemerken, wenn man in die App zurückkehrt – am Handy liegt sie oft lange im Hintergrund
  // (auch ohne Glocke, also beim Super-Admin); „pageshow“: Rückkehr aus dem Zwischenspeicher des Browsers
  useEffect(() => {
    const sichtbar = () => document.visibilityState === 'visible' && pruefeAufNeueVersion();
    document.addEventListener('visibilitychange', sichtbar);
    window.addEventListener('pageshow', sichtbar);
    window.addEventListener('online', sichtbar);
    return () => {
      document.removeEventListener('visibilitychange', sichtbar);
      window.removeEventListener('pageshow', sichtbar);
      window.removeEventListener('online', sichtbar);
    };
  }, []);

  // angeheftete Leisten verdecken nie das Element mit dem Fokus (WCAG 2.4.11)
  useEffect(() => halteFokusFrei(), []);
  // Rückmeldungen an der Stelle rollen ins Bild, feste Meldungen stehen über der Tastatur – PC, Tablet, Handy
  useEffect(() => halteRueckmeldungSichtbar(), []);
  useEffect(() => halteTastaturFrei(), []);

  // der Lesemodus gilt nur auf Leseseiten – auf anderen Seiten endet er
  const { lesen } = useAnsicht();
  useEffect(() => {
    if (lesen && !LESESEITE.test(pfad)) setzeLesemodus(false);
  }, [pfad, lesen]);

  // Seitentitel folgt der Überschrift der Seite (Verlauf, Lesezeichen, Bildschirmleser, App-Umschalter)
  useEffect(() => {
    const inhalt = document.getElementById('inhalt');
    if (!inhalt) return;
    const setze = () => {
      const h1 = inhalt.querySelector('h1');
      const text = [...(h1?.childNodes ?? [])]
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent)
        .join('')
        .trim();
      document.title = text ? `${text} – Ausbildungsportal` : 'Ausbildungsportal';
    };
    setze();
    const beobachter = new MutationObserver(setze);
    beobachter.observe(inhalt, { childList: true, subtree: true, characterData: true });
    return () => beobachter.disconnect();
  }, [konto?.id, konto?.passwortWechsel]);

  // Nach einem Seitenwechsel steht der Fokus am Anfang des Inhalts, nicht mehr im Menü
  const ersterPfad = useRef(pfad);
  useEffect(() => {
    if (ersterPfad.current === pfad) return;
    ersterPfad.current = pfad;
    document.getElementById('inhalt')?.focus({ preventScroll: true });
  }, [pfad]);

  // Höhe der festen Kopfzeile als CSS-Variable – daran richten sich Seitenleisten und Sprungziele aus
  useEffect(() => {
    const leiste = document.querySelector('.leiste');
    if (!leiste) return;
    const setze = () =>
      document.documentElement.style.setProperty(
        '--kopf',
        `${Math.round(leiste.getBoundingClientRect().height)}px`,
      );
    setze();
    const beobachter = new ResizeObserver(setze);
    beobachter.observe(leiste);
    return () => beobachter.disconnect();
  }, [konto?.id, konto?.passwortWechsel]);
}

/** Ist man ein Stück gescrollt? Erst dann erscheint der Knopf „Nach oben“. */
export function useWeitUnten(): boolean {
  const [weitUnten, setWeitUnten] = useState(false);
  useEffect(() => {
    const pruefe = () => setWeitUnten(window.scrollY > 700);
    pruefe();
    window.addEventListener('scroll', pruefe, { passive: true });
    return () => window.removeEventListener('scroll', pruefe);
  }, []);
  return weitUnten;
}

/**
 * Android/Chrome meldet, wenn sich das Portal als App installieren lässt; iOS kennt das nicht (dort über „Teilen“).
 * Gibt die Funktion zum Installieren – oder null, solange es nicht geht.
 */
export function useInstallation(): (() => void) | null {
  const [installation, setInstallation] = useState<{ prompt: () => Promise<unknown> } | null>(null);
  useEffect(() => {
    const merke = (e: Event) => {
      e.preventDefault();
      setInstallation(e as unknown as { prompt: () => Promise<unknown> });
    };
    const fertig = () => setInstallation(null);
    window.addEventListener('beforeinstallprompt', merke);
    window.addEventListener('appinstalled', fertig);
    return () => {
      window.removeEventListener('beforeinstallprompt', merke);
      window.removeEventListener('appinstalled', fertig);
    };
  }, []);
  if (!installation) return null;
  return () => {
    void installation.prompt();
    setInstallation(null);
  };
}
