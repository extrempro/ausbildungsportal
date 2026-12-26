import { useCallback, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../api';
import type { PlanAntwort } from '../api';
import { rueckfrage, useFensterFokus } from '../dialoge';
import { EintragFelder, schultage } from '../eintragFelder';
import { HandbuchLink } from '../handbuchLink';
import { useUngespeichert } from '../router';
import type { Entwurf } from './entwurf';

/** Das Fenster zum Anlegen und Bearbeiten eines Eintrags. */
export function EintragFormular({
  daten,
  start,
  onFertig,
  onAbbruch,
}: {
  daten: PlanAntwort;
  start: Entwurf;
  onFertig: (text: string) => Promise<void>;
  onAbbruch: () => void;
}) {
  const [e, setE] = useState<Entwurf>(start);
  const [fehler, setFehler] = useState('');
  const basis = `/api/azubis/${daten.azubi.id}/plan`;
  const setze = (teil: Partial<Entwurf>) => setE((alt) => ({ ...alt, ...teil }));
  const mitPerson = (e.art === 'einsatz' || e.art === 'aufgabe') && daten.personen.length > 0;
  const person = daten.personen.find((p) => p.id === e.zustaendigId);
  const kannZuweisen =
    daten.rechte.zuweisen && e.art === 'einsatz' && person?.rolle === 'beauftragter';

  // Schließen fragt nach, wenn schon etwas eingegeben wurde
  const flaeche = useRef<HTMLElement>(null);
  const geaendert = useRef(false);
  geaendert.current = JSON.stringify(e) !== JSON.stringify(start);
  useUngespeichert(geaendert.current);
  const schliesse = useCallback(() => {
    if (!geaendert.current) onAbbruch();
    else
      void rueckfrage(
        'Eingaben verwerfen?\n\nWas du in diesem Fenster eingetragen hast, ist noch nicht gespeichert.',
        { ja: 'Verwerfen', gefahr: true },
      ).then((ja) => ja && onAbbruch());
  }, [onAbbruch]);

  // Dialog: Escape schließt, Tab bleibt im Dialog, die Seite dahinter scrollt nicht mit,
  // und nach dem Schließen steht der Fokus wieder dort, wo er vorher war
  useFensterFokus(flaeche, schliesse, { sperren: true });

  const sende = async (ev: FormEvent) => {
    ev.preventDefault();
    const body = {
      art: e.art,
      titel: e.titel,
      von: e.von,
      bis: e.bis || e.von,
      ...schultage(e),
      ...(e.art === 'termin' ? { tag: e.tag, zeitVon: e.zeitVon, zeitBis: e.zeitBis } : {}),
      text: e.text,
      // mit Abteilung gibt es keine einzelne zuständige Person und keine Zuweisung von Hand
      zustaendigId: mitPerson && !(e.art === 'einsatz' && e.abteilungId) ? e.zustaendigId : null,
      abteilungId: e.art === 'einsatz' ? e.abteilungId : null,
      zuweisen: kannZuweisen && e.zuweisen && !(e.art === 'einsatz' && e.abteilungId),
      erledigt: e.erledigt,
      unteraufgaben: e.unteraufgaben,
    };
    try {
      const r =
        e.id === null
          ? await api<{ zugewiesen: boolean }>('POST', basis, body)
          : await api<{ zugewiesen: boolean }>('PUT', `${basis}/${e.id}`, body);
      await onFertig(
        `${e.art === 'termin' ? 'Termin' : 'Eintrag'} gespeichert.${r.zugewiesen ? ` ${person?.anzeigename} ist dem Azubi für diesen Zeitraum zugewiesen.` : ''}`,
      );
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Fehler');
    }
  };
  const loesche = async () => {
    if (
      e.id === null ||
      !(await rueckfrage(
        e.art === 'termin'
          ? `Termin „${e.titel}“ löschen?\n\nEr verschwindet aus deinem Plan und aus deinem abonnierten Kalender.`
          : `„${e.titel}“ aus dem Plan löschen?\n\nDer Eintrag verschwindet aus allen Wochen, in denen er steht.`,
        { ja: 'Eintrag löschen', gefahr: true },
      ))
    )
      return;
    try {
      await api('DELETE', `${basis}/${e.id}`);
      await onFertig('Eintrag gelöscht.');
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Fehler');
    }
  };

  return (
    <div
      className="dialog-hintergrund"
      onMouseDown={(ev) => ev.target === ev.currentTarget && schliesse()}
    >
      <section
        ref={flaeche}
        className="karte dialog"
        id="plan-formular"
        role="dialog"
        aria-modal="true"
        aria-labelledby="plan-formular-titel"
      >
        <h2 id="plan-formular-titel">{e.id === null ? 'Neuer Eintrag' : 'Eintrag bearbeiten'}</h2>
        <form className="reihe" onSubmit={(ev) => void sende(ev)}>
          <EintragFelder
            wert={e}
            setze={setze}
            arten={daten.rechte.arten}
            personen={daten.personen}
            autoFokus
            nachZustaendig={
              kannZuweisen && (
                <label className="haken ganz">
                  <input
                    type="checkbox"
                    checked={e.zuweisen}
                    onChange={(ev) => setze({ zuweisen: ev.target.checked })}
                  />
                  {person?.anzeigename} dem Azubi für diesen Zeitraum zuweisen (darf dann Berichte
                  dieser Wochen abzeichnen)
                </label>
              )
            }
          />
          {e.klasse && (
            <p className="ganz hilfe-zeile">
              <strong>Schulblock der Klasse {e.klasse}.</strong> Änderst oder löschst du ihn hier,
              gilt das nur für {daten.eigenes ? 'dich' : 'diesen Azubi'} – spätere Änderungen an der
              Klasse kommen hier dann nicht mehr an.{' '}
              <HandbuchLink kapitel="schulbloecke">Schulblöcke der Klassen</HandbuchLink>
            </p>
          )}
          {fehler && (
            <p className="hinweis fehler ganz" role="alert">
              {fehler}
            </p>
          )}
          <div className="aktionen links ganz">
            <button className="knopf">Eintrag speichern</button>
            <button type="button" className="knopf schlicht" onClick={schliesse}>
              Abbrechen
            </button>
            {e.id !== null && (
              <button
                type="button"
                className="knopf schlicht gefahr"
                onClick={() => void loesche()}
              >
                Eintrag löschen
              </button>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}
