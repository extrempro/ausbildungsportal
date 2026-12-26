import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import type { BerichtListe, PlanAntwort, PlanEintrag } from '../api';
import type { Aktionen } from './hilfen';

/** Lädt Plan und Berichte eines Azubis und hakt Aufgaben ab. */
export function usePlanDaten(azubiId: number, onFehler: (text: string) => void) {
  const [d, setD] = useState<PlanAntwort | null>(null);
  const [berichte, setBerichte] = useState<BerichtListe | null>(null);
  const [ladefehler, setLadefehler] = useState('');

  const lade = useCallback(async () => {
    setD(await api<PlanAntwort>('GET', `/api/azubis/${azubiId}/plan`));
  }, [azubiId]);
  useEffect(() => {
    lade().catch((e: Error) => setLadefehler(e.message));
    api<BerichtListe>('GET', `/api/azubis/${azubiId}/berichte`).then(setBerichte, () => {});
  }, [lade, azubiId]);

  const ersetze = (x: PlanEintrag) =>
    setD((alt) =>
      alt ? { ...alt, eintraege: alt.eintraege.map((y) => (y.id === x.id ? x : y)) } : alt,
    );
  const hakeAb = async (...[e, body]: Parameters<Aktionen['hake']>) => {
    // sofort anzeigen, dann mit der Antwort des Servers abgleichen
    ersetze(
      body.unteraufgabe === undefined
        ? { ...e, erledigt: body.erledigt }
        : {
            ...e,
            unteraufgaben: e.unteraufgaben.map((u, i) =>
              i === body.unteraufgabe ? { ...u, erledigt: body.erledigt } : u,
            ),
          },
    );
    try {
      const pfad = `/api/azubis/${azubiId}/plan/${e.id}/haken`;
      ersetze((await api<{ eintrag: PlanEintrag }>('POST', pfad, body)).eintrag);
    } catch (err) {
      ersetze(e);
      onFehler(err instanceof Error ? err.message : 'Fehler');
    }
  };
  const hake: Aktionen['hake'] = (e, body) => void hakeAb(e, body);

  return { d, berichte, ladefehler, lade, hake };
}
