import { useState } from 'react';
import { NaviKnopf } from '../ansicht';
import { ART_TEXT } from '../api';
import type { PlanAntwort } from '../api';
import type { Zeitraum } from './berechnung';
import { jahrTitel, REIHENFOLGE } from './hilfen';
import type { Woche } from './hilfen';
import { Durchlauf, PlanKompass } from './kompass';

/** Was die Farben bedeuten – am PC über den Wochen, darunter in der Zeile „Inhalt“. */
export function Legende({ daten: d, frei }: { daten: PlanAntwort; frei: boolean }) {
  return (
    <>
      <span>
        <i className="streifen" /> Schulwoche
      </span>
      {REIHENFOLGE.filter((art) => art !== 'termin' || d.rechte.arten.includes('termin')).map(
        (art) => (
          <span key={art} className={`legende-art ${art}`}>
            {ART_TEXT[art]}
          </span>
        ),
      )}
      {d.pruefungen.length > 0 && <span className="legende-art pruefung">Prüfung</span>}
      {frei && <span className="pille ferien">Schulferien</span>}
      {frei && <span className="pille umrandet">Feiertag</span>}
    </>
  );
}

/** Seitenleiste am PC: der Kompass oder, eingeklappt, nur die Nummern der Ausbildungsjahre. */
export function Seitenleiste({
  zeitraum,
  ferienWochen,
  gelesen,
  schmal,
  onSpringe,
}: {
  zeitraum: Zeitraum;
  ferienWochen: Set<string>;
  gelesen: Woche | null;
  schmal: boolean;
  onSpringe: (montag: string) => void;
}) {
  const { jahre, aktuelle } = zeitraum;
  const ort = gelesen ?? aktuelle;
  if (schmal)
    return (
      <aside
        className="karte plan-seite schmal nicht-drucken"
        aria-label="Übersicht Ausbildungsplan"
      >
        <NaviKnopf was="Inhalt" />
        <ul className="lern-navi-schmal">
          {[...jahre.entries()].map(([j, ws]) => (
            <li key={j}>
              <button
                type="button"
                className="lern-navi-nr"
                title={jahrTitel(j)}
                aria-label={jahrTitel(j)}
                aria-current={(ort?.ausbildungsjahr ?? 0) === j ? 'location' : undefined}
                onClick={() => onSpringe(ws[0].montag)}
              >
                {j === 0 ? '–' : j}
              </button>
            </li>
          ))}
        </ul>
      </aside>
    );
  return (
    <aside className="karte plan-seite nicht-drucken">
      <div className="navi-kopf">
        <h2>Inhalt</h2>
        <NaviKnopf was="Inhalt" />
      </div>
      <PlanKompass
        jahre={zeitraum.jahre}
        gelesen={gelesen}
        heute={zeitraum.aktuelle}
        gesamt={zeitraum.gesamt}
        schule={zeitraum.schulWochen}
        abteilung={zeitraum.abteilungsWochen}
        durchlauf={zeitraum.durchlauf}
        ferien={ferienWochen}
        pruefung={zeitraum.pruefungsWochen}
        onSpringe={onSpringe}
      />
    </aside>
  );
}

/** Unter 1024 px statt der Seitenleiste: die Zeile „Inhalt“ – bleibt beim Rollen stehen und zeigt, wo man liest. */
export function InhaltZeile({
  daten,
  zeitraum,
  frei,
  gelesen,
  onSpringe,
}: {
  daten: PlanAntwort;
  zeitraum: Zeitraum;
  frei: boolean;
  gelesen: Woche | null;
  onSpringe: (montag: string) => void;
}) {
  const { jahre, aktuelle, durchlauf } = zeitraum;
  const ort = gelesen ?? aktuelle;
  const [offen, setOffen] = useState(false);
  // klappt nach einer Auswahl wieder zu
  const springe = (montag: string) => {
    setOffen(false);
    onSpringe(montag);
  };
  return (
    <details
      className="karte lern-navi-klapp plan-inhalt nicht-drucken"
      open={offen}
      onToggle={(e) => setOffen(e.currentTarget.open)}
    >
      <summary>
        <span className="handbuch-kopf">
          <span>Inhalt</span>
          {!offen && ort && (
            <span className="handbuch-wo">
              {jahrTitel(ort.ausbildungsjahr ?? 0)} · KW {ort.kw}
            </span>
          )}
        </span>
      </summary>
      <nav aria-label="Übersicht Ausbildungsplan">
        <ul className="lern-navi-liste">
          {[...jahre.entries()].map(([j, ws]) => (
            <li key={j}>
              <button
                type="button"
                className="lern-navi-feld"
                aria-current={(ort?.ausbildungsjahr ?? 0) === j ? 'location' : undefined}
                onClick={() => springe(ws[0].montag)}
              >
                <span className="lern-navi-titel">{jahrTitel(j)}</span>
                <span className="lern-navi-prozent">
                  KW {ws[0].kw}/{ws[0].montag.slice(2, 4)} – {ws[ws.length - 1].kw}/
                  {ws[ws.length - 1].sonntag.slice(2, 4)}
                </span>
              </button>
            </li>
          ))}
          {aktuelle && (
            <li>
              <button
                type="button"
                className="lern-navi-feld"
                onClick={() => springe(aktuelle.montag)}
              >
                <span className="lern-navi-titel">Diese Woche</span>
                <span className="lern-navi-prozent">KW {aktuelle.kw}</span>
              </button>
            </li>
          )}
        </ul>
        <Durchlauf abschnitte={durchlauf} heute={aktuelle?.montag} onSpringe={springe} />
        <p className="lern-navi-zwischen">Farben</p>
        <div className="plan-inhalt-legende leise klein">
          <Legende daten={daten} frei={frei} />
        </div>
      </nav>
    </details>
  );
}
