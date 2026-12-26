import type { BerichtStatus, PlanAntwort, PlanArt } from '../api';
import { tagMonat } from './hilfen';
import type { Aktionen, Woche } from './hilfen';
import { BERICHT_TUN, BerichtLink, WochenInhalt } from './wochenInhalt';

/** Karte „Diese Woche“ bzw. „Nächste Woche“ oben auf der Seite. */
export function WochenKarte({
  titel,
  woche,
  ersatz,
  gesamt,
  schule,
  daten,
  frei,
  plant,
  bericht,
  basis,
  onNeu,
  onZeigen,
  hervorheben,
  a,
}: {
  titel: string;
  woche: Woche | null;
  ersatz: string;
  gesamt: number;
  schule: boolean;
  daten: PlanAntwort;
  frei: boolean;
  plant: boolean;
  bericht?: BerichtStatus;
  basis: string;
  onNeu: (w: Woche, art?: PlanArt) => void;
  onZeigen: (montag: string) => void;
  hervorheben?: boolean;
  a: Aktionen;
}) {
  return (
    <section aria-label={titel} className={`karte wochenkarte${hervorheben ? ' hervor' : ''}`}>
      <div className="wochenkarte-kopf">
        <div>
          <span className="ueberschrift-klein">{titel}</span>
          <h2>
            {woche ? `KW ${woche.kw} · ${tagMonat(woche.montag)}–${tagMonat(woche.sonntag)}` : '—'}
          </h2>
          <p className="leise klein">
            {!woche
              ? ersatz
              : woche.nummer === 0
                ? 'außerhalb der Ausbildung'
                : `${woche.ausbildungsjahr}. Ausbildungsjahr · Woche ${woche.nummer} von ${gesamt}`}
          </p>
        </div>
        {woche && (
          <span className={`pille ${schule ? 'violett' : 'grau'}`}>
            {schule ? 'Schulwoche' : 'Betrieb'}
          </span>
        )}
      </div>
      {woche && (
        <WochenInhalt
          woche={woche}
          daten={daten}
          frei={frei}
          voll
          leer="Noch nichts eingetragen."
          a={a}
        />
      )}
      {woche && (
        <div className="wochenkarte-fuss nicht-drucken">
          {bericht && daten.eigenes && BERICHT_TUN[bericht] && (
            <BerichtLink basis={basis} montag={woche.montag} status={bericht} eigenes haupt />
          )}
          {plant && (
            <button type="button" className="knopf schlicht" onClick={() => onNeu(woche)}>
              + Eintrag
            </button>
          )}
          {daten.rechte.arten.includes('termin') && (
            <button type="button" className="knopf schlicht" onClick={() => onNeu(woche, 'termin')}>
              + Termin
            </button>
          )}
          <button type="button" className="knopf schlicht" onClick={() => onZeigen(woche.montag)}>
            Im Plan zeigen
          </button>
          {bericht && !(daten.eigenes && BERICHT_TUN[bericht]) && (
            <BerichtLink
              basis={basis}
              montag={woche.montag}
              status={bericht}
              eigenes={daten.eigenes}
            />
          )}
        </div>
      )}
    </section>
  );
}
