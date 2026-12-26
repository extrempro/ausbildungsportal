import type React from 'react';
import { datum } from '../api';
import type { PlanAntwort } from '../api';
import { Link } from '../router';
import type { BerichtStand, Zeitraum } from './berechnung';
import { montagVon, tagKurz } from './hilfen';

function Kennzahl({
  wert,
  einheit,
  text,
  warnung,
  children,
}: {
  wert: number | string;
  einheit: string;
  text: string;
  warnung?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className="kennzahl">
      <div>
        <span className="kennzahl-wert">{wert}</span> <strong>{einheit}</strong>
      </div>
      <span className={warnung ? 'kennzahl-warnung klein' : 'leise klein'}>{text}</span>
      {children}
    </div>
  );
}

/** Oben rechts: Wochen bis zur Prüfung (oder bis zum Ende), fehlende Berichte, offene Aufgaben. */
export function Kennzahlen({
  daten: d,
  zeitraum,
  berichte,
  basis,
}: {
  daten: PlanAntwort;
  zeitraum: Zeitraum;
  berichte: BerichtStand | null;
  basis: string;
}) {
  const { aktuelle, dieseWoche, gesamt } = zeitraum;
  const offen = d.eintraege.filter((e) => e.art === 'aufgabe' && !e.erledigt);
  const ueberfaellig = offen.filter((e) => dieseWoche && e.bis < dieseWoche);
  const rest = aktuelle && aktuelle.nummer ? gesamt - aktuelle.nummer : null;
  // nächste eingetragene Prüfung; ohne Prüfungstermin zählt die Kachel bis zum Ende der Ausbildung
  const pruefung = d.pruefungen.find((p) => !p.planer && p.datum >= d.heute) ?? null;
  const bisPruefung = pruefung
    ? Math.round(
        (Date.parse(montagVon(pruefung.datum)) - Date.parse(montagVon(d.heute))) / 604800000,
      )
    : 0;

  return (
    <div className="karte kennzahlen">
      {pruefung ? (
        <Kennzahl
          wert={bisPruefung}
          einheit={bisPruefung === 1 ? 'Woche' : 'Wochen'}
          text={`bis zur Prüfung „${pruefung.bezeichnung}“ (${tagKurz(pruefung.datum)}${pruefung.datum.slice(0, 4)})`}
        >
          {d.pruefungen
            .filter((p) => p !== pruefung && !p.planer && p.datum > d.heute)
            .map((p) => (
              <span className="leise klein" key={p.bezeichnung + p.datum}>
                danach: {p.bezeichnung} am {datum(p.datum)}
              </span>
            ))}
          <span className="leise klein">Ende der Ausbildung: {datum(d.ende)}</span>
        </Kennzahl>
      ) : (
        <Kennzahl
          wert={rest ?? '–'}
          einheit={rest === null ? '' : rest === 1 ? 'Woche' : 'Wochen'}
          text={
            rest === null
              ? 'Die laufende Woche liegt außerhalb der Ausbildung'
              : `bis zum Ende der Ausbildung (${datum(d.ende)})`
          }
        >
          {d.rechte.zuweisen && (
            <Link zu={`/azubis/${d.azubi.id}`} className="klein">
              Prüfungstermine im Profil eintragen
            </Link>
          )}
        </Kennzahl>
      )}
      {berichte && (
        <Kennzahl
          wert={berichte.fehlend.length}
          einheit={berichte.fehlend.length === 1 ? 'Bericht fehlt' : 'Berichte fehlen'}
          text={`${berichte.faellig.length - berichte.fehlend.length} von ${berichte.faellig.length} fälligen Wochen geschrieben`}
          warnung={berichte.fehlend.length > 0}
        >
          {berichte.zurueck.length > 0 && !d.eigenes && (
            <span className="kennzahl-warnung klein">
              {berichte.zurueck.length}{' '}
              {berichte.zurueck.length === 1 ? 'Bericht wurde' : 'Berichte wurden'} zurückgegeben –
              bitte überarbeiten
            </span>
          )}
          <Link zu={basis} className="klein">
            Zum Berichtsheft
          </Link>
        </Kennzahl>
      )}
      <Kennzahl
        wert={offen.length}
        einheit={offen.length === 1 ? 'offene Aufgabe' : 'offene Aufgaben'}
        text={ueberfaellig.length ? `davon ${ueberfaellig.length} überfällig` : 'nichts überfällig'}
        warnung={ueberfaellig.length > 0}
      />
    </div>
  );
}
