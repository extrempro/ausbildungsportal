import type { WochenAnzeige } from './useWochenAnzeige';

/** Über den Wochen: alle oder nur belegte, Ferien an oder aus, Eintrag hinzufügen. */
export function AnsichtLeiste({
  anzeige,
  onNeu,
}: {
  anzeige: WochenAnzeige;
  /** fehlt, wenn man in diesem Plan nichts eintragen darf */
  onNeu?: () => void;
}) {
  const { nurBelegt, setNurBelegt, zeigeFrei, setZeigeFrei } = anzeige;
  return (
    <section aria-label="Ansicht" className="filter nicht-drucken">
      <div role="group" aria-label="Wochen anzeigen" className="umschalter">
        <button type="button" aria-pressed={!nurBelegt} onClick={() => setNurBelegt(false)}>
          Alle Wochen
        </button>
        <button type="button" aria-pressed={nurBelegt} onClick={() => setNurBelegt(true)}>
          Nur mit Einträgen
        </button>
      </div>
      <label className="haken">
        <input
          type="checkbox"
          checked={zeigeFrei}
          onChange={(e) => setZeigeFrei(e.target.checked)}
        />
        Ferien und Feiertage
      </label>
      {onNeu && (
        <button type="button" className="knopf rechts" onClick={onNeu}>
          Eintrag hinzufügen
        </button>
      )}
    </section>
  );
}
