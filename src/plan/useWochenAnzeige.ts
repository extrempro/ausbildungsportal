import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { PlanAntwort } from '../api';
import type { Zeitraum } from './berechnung';
import { d2, lies, merke, obenBelegt } from './hilfen';
import type { Woche } from './hilfen';

/**
 * Welche Wochen gerade zu sehen sind – und der Sprung zu einer Woche, die dafür erst aufgeklappt werden muss.
 *
 * Die Seite zeigt von sich aus nur, was ansteht: das laufende Ausbildungsjahr ab dieser Woche. Andere Jahre und die
 * vergangenen Wochen klappt man auf.
 */
export function useWochenAnzeige(d: PlanAntwort | null, zeitraum: Zeitraum) {
  const { wochen, dieseWoche, laufendesJahr, pruefungsWochen } = zeitraum;
  const [nurBelegt, setNurBelegtRoh] = useState(() => lies('plan-nur-belegt') === '1');
  const [zeigeFrei, setZeigeFreiRoh] = useState(() => lies('plan-ferien') !== '0');
  // null = noch nichts gewählt: das laufende Jahr ist offen
  const [jahreOffen, setJahreOffen] = useState<Set<number> | null>(null);
  const [frueherOffen, setFrueherOffen] = useState(false);
  const offeneJahre = jahreOffen ?? new Set([laufendesJahr]);

  // beim Drucken steht der ganze Plan da
  useEffect(() => {
    const alles = () =>
      flushSync(() => {
        setJahreOffen(new Set([0, 1, 2, 3, 4, 5]));
        setFrueherOffen(true);
      });
    window.addEventListener('beforeprint', alles);
    return () => window.removeEventListener('beforeprint', alles);
  }, []);

  const setNurBelegt = (x: boolean) => {
    setNurBelegtRoh(x);
    merke('plan-nur-belegt', x ? '1' : '0');
  };
  const setZeigeFrei = (x: boolean) => {
    setZeigeFreiRoh(x);
    merke('plan-ferien', x ? '1' : '0');
  };
  const schalteJahr = (jahr: number) => {
    const neu = new Set(offeneJahre);
    if (neu.has(jahr)) neu.delete(jahr);
    else neu.add(jahr);
    setJahreOffen(neu);
  };

  /** Bleibt die Woche bei „Nur mit Einträgen“ stehen? Die laufende, die erste und die letzte immer. */
  const istBelegt = (w: Woche) =>
    !!d &&
    (w.montag === dieseWoche ||
      w.nummer === 1 ||
      d2(d.ende, w) ||
      pruefungsWochen.has(w.montag) ||
      d.eintraege.some((e) => e.von <= w.montag && e.bis >= w.montag));

  const zeige = (montag: string) => {
    // die Woche kann in einem eingeklappten Jahr oder unter den vergangenen Wochen liegen – erst aufklappen
    const ziel = wochen.find((w) => w.montag === montag);
    if (ziel) {
      const jahr = ziel.ausbildungsjahr ?? 0;
      if (!offeneJahre.has(jahr)) setJahreOffen(new Set([...offeneJahre, jahr]));
      if (jahr === laufendesJahr && dieseWoche && montag < dieseWoche) setFrueherOffen(true);
    }
    if (nurBelegt && ziel && !istBelegt(ziel)) setNurBelegt(false);
    requestAnimationFrame(() => requestAnimationFrame(() => rolleZu(montag)));
  };

  // Sprung zu einer Woche über die Adresse (…/plan#kw-2027-01-04), z. B. aus der Zeitleiste – einmal nach dem Laden
  const gesprungen = useRef(false);
  useEffect(() => {
    if (!d || gesprungen.current) return;
    gesprungen.current = true;
    const m = /^#kw-(\d{4}-\d{2}-\d{2})$/.exec(window.location.hash);
    if (m) zeige(m[1]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d]);

  // die Woche, die gerade oben im Fenster steht
  const sichtbar = nurBelegt ? wochen.filter(istBelegt) : wochen;
  const gelesenId = useAktiverAbschnitt(sichtbar.map((w) => `kw-${w.montag}`));
  const gelesen = sichtbar.find((w) => `kw-${w.montag}` === gelesenId) ?? null;

  return {
    nurBelegt,
    setNurBelegt,
    zeigeFrei,
    setZeigeFrei,
    offeneJahre,
    schalteJahr,
    frueherOffen,
    zeigeFruehere: () => setFrueherOffen(true),
    istBelegt,
    gelesen,
    zeige,
  };
}

export type WochenAnzeige = ReturnType<typeof useWochenAnzeige>;

function rolleZu(montag: string): void {
  const el = document.getElementById(`kw-${montag}`);
  if (!el) return;
  // knapp unter Kopfzeile und Legende, die beide stehen bleiben
  const ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({
    top: window.scrollY + el.getBoundingClientRect().top - obenBelegt() - 12,
    behavior: ruhig ? 'auto' : 'smooth',
  });
}

/** Welche Woche steht gerade oben im Fenster? */
function useAktiverAbschnitt(ids: string[]): string | null {
  const [aktiv, setAktiv] = useState<string | null>(null);
  const schluessel = ids.join('|');
  useEffect(() => {
    if (!ids.length) return;
    let frame = 0;
    const pruefe = () => {
      frame = 0;
      let akt: string | null = null;
      // knapp unter der festen Kopfzeile
      const grenze = obenBelegt() + 40;
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= grenze) akt = id;
      }
      setAktiv(akt);
    };
    const anstossen = () => {
      if (!frame) frame = requestAnimationFrame(pruefe);
    };
    anstossen();
    window.addEventListener('scroll', anstossen, { passive: true });
    window.addEventListener('resize', anstossen);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', anstossen);
      window.removeEventListener('resize', anstossen);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schluessel]);
  return aktiv;
}
