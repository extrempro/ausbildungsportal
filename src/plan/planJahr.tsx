import { Fragment } from 'react';
import { datum } from '../api';
import type { BerichtStatus, PlanAntwort } from '../api';
import type { Zeitraum } from './berechnung';
import { jahrTitel, monatDerWoche, tagMonat } from './hilfen';
import type { Aktionen, Woche } from './hilfen';
import type { WochenAnzeige } from './useWochenAnzeige';
import { BerichtLink, WochenInhalt } from './wochenInhalt';

/** Ein Ausbildungsjahr zum Auf- und Einklappen mit seinen Wochen. */
export function PlanJahr({
  jahr,
  wochen: ws,
  daten,
  zeitraum,
  anzeige,
  berichtStatus,
  basis,
  onNeu,
  a,
}: {
  jahr: number;
  wochen: Woche[];
  daten: PlanAntwort;
  zeitraum: Zeitraum;
  anzeige: WochenAnzeige;
  berichtStatus: Map<string, BerichtStatus>;
  basis: string;
  onNeu: (w: Woche) => void;
  a: Aktionen;
}) {
  const { aktuelle, dieseWoche, laufendesJahr, schulWochen } = zeitraum;
  const offen = anzeige.offeneJahre.has(jahr);
  const belegt = anzeige.nurBelegt ? ws.filter(anzeige.istBelegt) : ws;
  // im laufenden Jahr stehen die vergangenen Wochen hinter einem Knopf
  const frueher =
    jahr === laufendesJahr && dieseWoche && !anzeige.frueherOffen
      ? belegt.filter((w) => w.montag < dieseWoche).length
      : 0;
  const liste = frueher ? belegt.filter((w) => w.montag >= dieseWoche) : belegt;
  return (
    <section
      className={`karte plan-jahr${offen ? '' : ' zu'}`}
      aria-labelledby={`jahr-${jahr}-titel`}
    >
      <div className="plan-jahr-kopf">
        <h2 id={`jahr-${jahr}-titel`}>
          {jahrTitel(jahr)}
          {jahr === laufendesJahr && aktuelle ? <span className="pille voll">läuft</span> : null}
        </h2>
        <span className="leise klein">
          {datum(ws[0].montag)} – {datum(ws[ws.length - 1].sonntag)} · {ws.length}{' '}
          {ws.length === 1 ? 'Woche' : 'Wochen'} ·{' '}
          {ws.filter((w) => schulWochen.has(w.montag)).length} in der Schule
        </span>
        <button
          type="button"
          className="knopf schlicht klein nicht-drucken plan-jahr-schalter"
          aria-expanded={offen}
          aria-controls={`jahr-${jahr}-wochen`}
          onClick={() => anzeige.schalteJahr(jahr)}
        >
          {offen ? 'Einklappen' : 'Anzeigen'}
          <span className="nur-vorleser">: {jahrTitel(jahr)}</span>
        </button>
      </div>
      {!offen
        ? null
        : frueher > 0 && (
            <p className="nicht-drucken plan-frueher">
              <button
                type="button"
                className="knopf schlicht klein"
                onClick={anzeige.zeigeFruehere}
              >
                {frueher === 1
                  ? '1 vergangene Woche anzeigen'
                  : `${frueher} vergangene Wochen anzeigen`}
              </button>
            </p>
          )}
      {!offen ? null : liste.length === 0 ? (
        <p className="leise klein plan-leer">In diesem Jahr ist noch nichts eingetragen.</p>
      ) : (
        <ol className="kw-liste" id={`jahr-${jahr}-wochen`}>
          {liste.map((w, i) => {
            const monat = monatDerWoche(w);
            const neuerMonat = i === 0 || monatDerWoche(liste[i - 1]) !== monat;
            return (
              <Fragment key={w.montag}>
                {neuerMonat && (
                  <li aria-hidden="true" className="kw-monat ueberschrift-klein">
                    {monat}
                  </li>
                )}
                <WochenZeile
                  woche={w}
                  daten={daten}
                  zeitraum={zeitraum}
                  frei={anzeige.zeigeFrei}
                  status={berichtStatus.get(w.montag)}
                  basis={basis}
                  onNeu={onNeu}
                  a={a}
                />
              </Fragment>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/** Eine Kalenderwoche: links KW und Datum, daneben Bericht und „+“, darunter die Einträge. */
function WochenZeile({
  woche: w,
  daten: d,
  zeitraum,
  frei,
  status,
  basis,
  onNeu,
  a,
}: {
  woche: Woche;
  daten: PlanAntwort;
  zeitraum: Zeitraum;
  frei: boolean;
  status?: BerichtStatus;
  basis: string;
  onNeu: (w: Woche) => void;
  a: Aktionen;
}) {
  const { dieseWoche } = zeitraum;
  const aktuell = w.montag === dieseWoche;
  const schule = zeitraum.schulWochen.has(w.montag);
  const plant = d.rechte.arten.length > 0;
  return (
    <li
      id={`kw-${w.montag}`}
      aria-current={aktuell ? 'date' : undefined}
      className={`kw${aktuell ? ' heute' : ''}${schule ? ' schule' : ''}`}
    >
      <div className={`kw-kopf${dieseWoche && w.montag < dieseWoche ? ' vergangen' : ''}`}>
        <strong>
          KW {w.kw}
          {schule && <span className="nur-vorleser"> (Schulwoche)</span>}
        </strong>
        <span className="leise klein">
          {tagMonat(w.montag)}–{tagMonat(w.sonntag)}
        </span>
        {aktuell && <span className="pille voll">Diese Woche</span>}
      </div>
      <div className="kw-aktionen nicht-drucken">
        {status && (status !== 'fehlt' || d.eigenes) && (
          <BerichtLink basis={basis} montag={w.montag} status={status} eigenes={d.eigenes} />
        )}
        {plant && (
          <button
            type="button"
            className="plus"
            onClick={() => onNeu(w)}
            aria-label={`Eintrag in KW ${w.kw} hinzufügen`}
            title="Eintrag hinzufügen"
          >
            +
          </button>
        )}
      </div>
      <div className="kw-inhalt">
        <WochenInhalt woche={w} daten={d} frei={frei} a={a} />
      </div>
    </li>
  );
}
