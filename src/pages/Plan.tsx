import { useCallback, useMemo, useState } from 'react';
import { useAnsicht } from '../ansicht';
import { berichtsheftPfad, datum } from '../api';
import type { PlanArt } from '../api';
import { melde } from '../dialoge';
import { AnsichtLeiste } from '../plan/ansichtLeiste';
import { BausteinLeiste } from '../plan/bausteinLeiste';
import { berechneBerichtStand, berechneZeitraum, findeFerienWochen } from '../plan/berechnung';
import { EintragFormular } from '../plan/eintragFormular';
import { entwurfAus, neuerEntwurf } from '../plan/entwurf';
import type { Entwurf } from '../plan/entwurf';
import type { Aktionen, Woche } from '../plan/hilfen';
import { InhaltZeile, Legende, Seitenleiste } from '../plan/inhalt';
import { Kennzahlen } from '../plan/kennzahlen';
import { DringendeBerichte, PlanKopf, PlanVerweise } from '../plan/kopf';
import { PlanJahr } from '../plan/planJahr';
import { usePlanDaten } from '../plan/usePlanDaten';
import { useWochenAnzeige } from '../plan/useWochenAnzeige';
import { WochenKarte } from '../plan/wochenKarte';
import { Link } from '../router';

/**
 * Ausbildungsplan eines Azubis: oben diese und nächste Woche, links die Übersicht, rechts alle Kalenderwochen.
 *
 * Die Seite setzt nur zusammen; die Teile liegen in src/plan/: `usePlanDaten` lädt, `berechnung` rechnet,
 * `useWochenAnzeige` weiß, welche Wochen zu sehen sind.
 */
export function PlanSeite({ azubiId }: { azubiId: number }) {
  const [entwurf, setEntwurf] = useState<Entwurf | null>(null);
  const [fehler, setFehler] = useState('');
  const { d, berichte, ladefehler, lade, hake } = usePlanDaten(azubiId, setFehler);
  const zeitraum = useMemo(() => berechneZeitraum(d), [d]);
  const anzeige = useWochenAnzeige(d, zeitraum);
  const { zeigeFrei, gelesen, zeige } = anzeige;
  const ferienWochen = useMemo(
    () => (d && zeigeFrei ? findeFerienWochen(d, zeitraum.wochen) : new Set<string>()),
    [d, zeitraum, zeigeFrei],
  );
  const { naviZu } = useAnsicht();
  const schliesse = useCallback(() => setEntwurf(null), []);

  if (ladefehler) {
    return (
      <>
        <h1>Ausbildungsplan nicht gefunden</h1>
        <p className="leise">{ladefehler}</p>
      </>
    );
  }
  if (!d) return <p className="leise">Lädt …</p>;

  const { wochen, jahre, aktuelle, naechste } = zeitraum;
  const plant = d.rechte.arten.length > 0;
  const basis = berichtsheftPfad(azubiId, d.eigenes);
  const berichtStand = berechneBerichtStand(berichte, zeitraum.dieseWoche);
  const berichtStatus = new Map((berichte?.wochen ?? []).map((w) => [w.montag, w.status]));

  const oeffne = (e: Entwurf) => {
    setFehler('');
    setEntwurf(e);
  };
  const oeffneNeu = (w: Woche | null, art?: PlanArt) => oeffne(neuerEntwurf(d, w, art));
  const aktionen: Aktionen = { bearbeite: (e) => oeffne(entwurfAus(e)), hake };
  const ladeNeu = async () => {
    await lade();
    setFehler('');
  };
  const nachSpeichern = async (text: string) => {
    await ladeNeu();
    setEntwurf(null);
    melde(text);
  };

  // für beide Wochenkarten gleich
  const karte = {
    gesamt: zeitraum.gesamt,
    daten: d,
    frei: zeigeFrei,
    plant,
    basis,
    onNeu: oeffneNeu,
    onZeigen: zeige,
    a: aktionen,
  };

  return (
    <>
      <PlanKopf daten={d} />
      {d.eigenes && berichtStand && <DringendeBerichte stand={berichtStand} basis={basis} />}
      <PlanVerweise daten={d} />

      {d.beginnFehlt && (
        <p className="hinweis">
          {d.eigenes
            ? 'Für dich ist noch kein Ausbildungsbeginn eingetragen. Bitte wende dich an deinen Ausbilder.'
            : 'Für diesen Azubi ist noch kein Ausbildungsbeginn eingetragen. Er steht im Profil – erst dann gibt es Wochen zum Planen.'}
        </p>
      )}
      {fehler && (
        <p className="hinweis fehler" role="alert">
          {fehler}
        </p>
      )}

      {entwurf && (
        <EintragFormular
          key={`${entwurf.id}-${entwurf.von}`}
          daten={d}
          start={entwurf}
          onAbbruch={schliesse}
          onFertig={nachSpeichern}
        />
      )}

      {wochen.length > 0 && (
        <>
          <section className="plan-oben">
            <WochenKarte
              titel="Diese Woche"
              woche={aktuelle}
              ersatz={
                wochen[0].montag > d.heute
                  ? 'Die Ausbildung hat noch nicht begonnen.'
                  : 'Die laufende Woche liegt außerhalb der Ausbildung.'
              }
              schule={!!aktuelle && zeitraum.schulWochen.has(aktuelle.montag)}
              bericht={aktuelle ? berichtStatus.get(aktuelle.montag) : undefined}
              hervorheben
              {...karte}
            />
            <WochenKarte
              titel="Nächste Woche"
              woche={naechste}
              ersatz="Die nächste Woche liegt außerhalb der Ausbildung."
              schule={!!naechste && zeitraum.schulWochen.has(naechste.montag)}
              {...karte}
            />
            <Kennzahlen daten={d} zeitraum={zeitraum} berichte={berichtStand} basis={basis} />
          </section>

          <div className={`plan-bereich${naviZu ? ' navi-zu' : ''}`}>
            <Seitenleiste
              zeitraum={zeitraum}
              ferienWochen={ferienWochen}
              gelesen={gelesen}
              schmal={naviZu}
              onSpringe={zeige}
            />
            <div className="plan-wochen">
              <AnsichtLeiste
                anzeige={anzeige}
                onNeu={plant ? () => oeffneNeu(aktuelle) : undefined}
              />
              <InhaltZeile
                daten={d}
                zeitraum={zeitraum}
                frei={zeigeFrei}
                gelesen={gelesen}
                onSpringe={zeige}
              />

              {d.vorlagen.length > 0 && !d.beginnFehlt && (
                <BausteinLeiste
                  daten={d}
                  onEingefuegt={ladeNeu}
                  onFehler={setFehler}
                  onZeigen={zeige}
                />
              )}
              {d.vorlagen.length === 0 && d.rechte.zuweisen && (
                <p className="leise klein nicht-drucken">
                  Was immer wieder vorkommt, lässt sich als{' '}
                  <Link zu="/planung/bausteine">Planbaustein</Link> anlegen und hier ab einer Woche
                  deiner Wahl einfügen.
                </p>
              )}

              <div className="plan-legende leise klein" aria-label="Legende">
                <Legende daten={d} frei={zeigeFrei} />
              </div>
              {zeigeFrei && !d.ferienVorhanden && !d.beginnFehlt && (
                <p className="leise klein">
                  Für das Bundesland der Berufsschule sind keine Schulferien hinterlegt.
                </p>
              )}

              {[...jahre.entries()].map(([jahr, ws]) => (
                <PlanJahr
                  key={jahr}
                  jahr={jahr}
                  wochen={ws}
                  daten={d}
                  zeitraum={zeitraum}
                  anzeige={anzeige}
                  berichtStatus={berichtStatus}
                  basis={basis}
                  onNeu={oeffneNeu}
                  a={aktionen}
                />
              ))}
              <p className="leise klein">
                Stand {datum(d.heute)} · {d.eintraege.length} Einträge im ganzen Plan
              </p>
            </div>
          </div>
        </>
      )}
    </>
  );
}
