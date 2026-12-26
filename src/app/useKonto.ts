import { useCallback, useEffect, useRef, useState } from 'react';
import { api, eingebettet, setzeAbmeldung } from '../api';
import type { Konto } from '../api';
import { geheZu, hatUngespeichertes } from '../router';

/** Was für das angemeldete Konto freigeschaltet ist, dazu die Version des Portals. */
export interface Freigaben {
  /** Lernmodul: nur für Azubis, deren Ausbildungsberuf ein Inhaltspaket hat */
  lernen: boolean;
  /** Game Vault (Pflanzenregal): nur Azubis mit Lernmodul, wenn der Super-Admin ihn eingeschaltet hat */
  vault: boolean;
  /** Titel des Lernpakets für alle Berufe (Anleitungen) – null, wenn es keins gibt; nur Azubis */
  anleitungen: string | null;
  /** Titel des Planers für das Prüfungsvorhaben (z. B. „Abschlussprojekt“) – null, solange er für den Azubi nicht freigeschaltet ist */
  planer: string | null;
  /** holt das Portal Profilbilder aus Microsoft? (Schalter unter „Konto“) */
  profilbild: boolean;
  version: string;
}

/** Das angemeldete Konto: laden, abgelaufene Anmeldung bemerken, abmelden. */
export function useKonto() {
  const [konto, setKonto] = useState<Konto | null | undefined>(undefined); // undefined = lädt
  const [freigaben, setFreigaben] = useState<Freigaben>({
    lernen: false,
    vault: false,
    anleitungen: null,
    planer: null,
    profilbild: false,
    version: '',
  });
  // abgelaufen, während ungespeicherte Eingaben auf der Seite stehen: Seite stehen lassen, nicht gleich zur Anmeldung
  const [abgemeldet, setAbgemeldet] = useState(false);
  // Sitzung abgelaufen, während das Portal offen war: Die Anmeldeseite sagt es dazu
  const [abgelaufen, setAbgelaufen] = useState(false);
  const kontoDa = useRef(false);

  // `still`: Nachfragen im laufenden Betrieb – ein Fehler (z. B. kurz kein Netz) meldet dabei niemanden ab
  const hole = useCallback(async (still: boolean) => {
    try {
      const r = await api<{ konto: Konto; version: string } & Partial<Freigaben>>(
        'GET',
        '/api/ich',
      );
      setKonto(r.konto);
      kontoDa.current = true;
      setAbgelaufen(false);
      setFreigaben({
        lernen: r.lernen === true,
        vault: r.vault === true,
        anleitungen: r.anleitungen ?? null,
        planer: r.planer ?? null,
        profilbild: r.profilbild === true,
        version: r.version,
      });
    } catch {
      if (!still) setKonto(null);
    }
  }, []);
  const lade = useCallback(() => hole(false), [hole]);
  const frageNach = useCallback(() => hole(true), [hole]);

  useEffect(() => {
    setzeAbmeldung(() => {
      if (hatUngespeichertes()) return setAbgemeldet(true);
      if (kontoDa.current) setAbgelaufen(true);
      setKonto(null);
    });
    void lade();
  }, [lade]);

  const abmelden = async () => {
    await api('POST', '/api/auth/abmelden').catch(() => {});
    // in der Teams-App zurück zum Einstieg – dort steht „Wieder anmelden“
    if (eingebettet()) return window.location.replace('/teams/app?abgemeldet=1');
    const ziel = konto?.rolle === 'admin' ? '/super' : '/anmelden';
    kontoDa.current = false;
    setAbgelaufen(false);
    setKonto(null);
    geheZu(`${ziel}?abgemeldet=1`);
  };
  /** nach abgelaufener Anmeldung: wieder angemeldet, die Seite steht noch */
  const wiederDa = () => setAbgemeldet(false);
  /** nach abgelaufener Anmeldung: Eingaben aufgeben, zur Anmeldeseite */
  const verwirf = () => {
    setAbgemeldet(false);
    setAbgelaufen(true);
    setKonto(null);
  };

  return {
    konto,
    freigaben,
    abgemeldet,
    abgelaufen,
    lade,
    frageNach,
    abmelden,
    wiederDa,
    verwirf,
  };
}
