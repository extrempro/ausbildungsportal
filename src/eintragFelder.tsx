import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { ART_TEXT, ROLLE_TEXT } from './api';
import { useAbteilungen } from './abteilungen';
import { HandbuchLink } from './handbuchLink';
import type { PlanArt, Rolle, Unteraufgabe } from './api';

/**
 * Die Felder eines Plan-Eintrags – dieselben im Fenster des Ausbildungsplans und in der Sammelplanung,
 * damit ein Eintrag überall gleich aussieht und gleich heißt.
 */
export interface EintragWerte {
  art: PlanArt;
  titel: string;
  von: string;
  bis: string;
  text: string;
  zustaendigId: number | null;
  /** nur Einsätze: Abteilung, deren Beauftragte für die Dauer automatisch zuständig sind */
  abteilungId?: number | null;
  unteraufgaben: Unteraufgabe[];
  /** nur Termine */
  tag?: string;
  zeitVon?: string;
  zeitBis?: string;
}

/** Samstag oder Sonntag? (Schultage sind Montag bis Freitag) */
const wochenende = (iso: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(iso) && [0, 6].includes(new Date(`${iso}T00:00:00Z`).getUTCDay());

/**
 * Was ein Schulblock an die Schnittstelle schickt: Bei Schule sind „von“ und „bis“ im Formular der erste und der
 * letzte Schultag (taggenau) – alle anderen Einträge gelten für ganze Wochen.
 */
export const schultage = (w: Pick<EintragWerte, 'art' | 'von' | 'bis'>) =>
  w.art === 'schule' ? { ersterTag: w.von, letzterTag: w.bis } : {};

const BEISPIEL: Record<PlanArt, string> = {
  schule: 'z. B. Berufsschule Block 2',
  einsatz: 'z. B. IT-Support',
  aufgabe: 'z. B. Arbeitsplatz einrichten',
  notiz: '',
  termin: 'z. B. JAV-Sitzung',
};

export function EintragFelder({
  wert,
  setze,
  arten,
  personen,
  nachZustaendig,
  autoFokus = false,
}: {
  wert: EintragWerte;
  setze: (teil: Partial<EintragWerte>) => void;
  arten: readonly PlanArt[];
  personen: { id: number; anzeigename: string; rolle: Rolle }[];
  /** z. B. der Haken „dem Azubi zuweisen“ im Plan */
  nachZustaendig?: ReactNode;
  autoFokus?: boolean;
}) {
  const termin = wert.art === 'termin';
  const schule = wert.art === 'schule';
  // Schultage sind Montag bis Freitag: Das Formular lässt sich mit einem Samstag oder Sonntag nicht absenden
  const vonFeld = useRef<HTMLInputElement>(null);
  const bisFeld = useRef<HTMLInputElement>(null);
  const vonFalsch = schule && wochenende(wert.von);
  const bisFalsch = schule && wochenende(wert.bis);
  useEffect(() => {
    vonFeld.current?.setCustomValidity(
      vonFalsch ? 'Bitte einen Tag von Montag bis Freitag wählen.' : '',
    );
    bisFeld.current?.setCustomValidity(
      bisFalsch ? 'Bitte einen Tag von Montag bis Freitag wählen.' : '',
    );
  }, [vonFalsch, bisFalsch, termin]);
  // Abteilungen gibt es nur für Einsätze – und Einsätze plant nur, wer diese Art anlegen darf
  const abteilungen = useAbteilungen(arten.includes('einsatz'));
  const mitAbteilung = wert.art === 'einsatz' && abteilungen.length > 0;
  const abteilung = mitAbteilung ? abteilungen.find((a) => a.id === wert.abteilungId) : undefined;
  // mit einer Abteilung stehen die Zuständigen fest – das Feld „Zuständig“ wäre dann nur verwirrend
  const mitPerson =
    (wert.art === 'einsatz' || wert.art === 'aufgabe') &&
    personen.length > 0 &&
    !(wert.art === 'einsatz' && !!wert.abteilungId);
  return (
    <>
      <label>
        Art
        <select value={wert.art} onChange={(ev) => setze({ art: ev.target.value as PlanArt })}>
          {arten.map((a) => (
            <option key={a} value={a}>
              {ART_TEXT[a]}
            </option>
          ))}
        </select>
      </label>
      {mitAbteilung && (
        <label>
          Abteilung
          <select
            value={wert.abteilungId ?? ''}
            onChange={(ev) => {
              const neu = abteilungen.find((a) => a.id === Number(ev.target.value));
              // der Titel folgt der Abteilung, solange er leer ist oder noch der alten Abteilung entspricht
              setze({
                abteilungId: neu?.id ?? null,
                ...(neu ? { zustaendigId: null } : {}),
                ...(neu && (wert.titel.trim() === '' || wert.titel === abteilung?.name)
                  ? { titel: neu.name }
                  : {}),
              });
            }}
          >
            <option value="">– ohne Abteilung –</option>
            {abteilungen.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="ganz">
        Titel
        <input
          value={wert.titel}
          maxLength={120}
          required
          autoFocus={autoFokus}
          onChange={(ev) => setze({ titel: ev.target.value })}
          placeholder={BEISPIEL[wert.art]}
        />
      </label>
      {abteilung && (
        <p className="ganz hilfe-zeile">
          {abteilung.beauftragte.length + abteilung.stellvertretung.length === 0 ? (
            <>In dieser Abteilung ist niemand hinterlegt – es wird niemand zugewiesen.</>
          ) : (
            <>
              <strong>Für diese Zeit automatisch zuständig:</strong>{' '}
              {[...abteilung.beauftragte, ...abteilung.stellvertretung]
                .map((p) => p.anzeigename)
                .join(', ')}
              .
            </>
          )}{' '}
          <HandbuchLink kapitel="abteilungen">Abteilungen und Einsätze</HandbuchLink>
        </p>
      )}
      {termin ? (
        <>
          <p className="ganz hilfe-zeile">
            <strong>Termine siehst nur du.</strong>{' '}
            <HandbuchLink kapitel="termine">Wofür sind Termine?</HandbuchLink>
          </p>
          <label>
            Datum
            <input
              type="date"
              value={wert.tag ?? ''}
              required
              onChange={(ev) => setze({ tag: ev.target.value })}
            />
          </label>
          <label>
            Beginn (leer = ganzer Tag)
            <input
              type="time"
              value={wert.zeitVon ?? ''}
              onChange={(ev) =>
                setze({ zeitVon: ev.target.value, ...(ev.target.value ? {} : { zeitBis: '' }) })
              }
            />
          </label>
          <label>
            Ende (freiwillig)
            <input
              type="time"
              value={wert.zeitBis ?? ''}
              disabled={!wert.zeitVon}
              min={wert.zeitVon || undefined}
              onChange={(ev) => setze({ zeitBis: ev.target.value })}
            />
          </label>
        </>
      ) : (
        <>
          <label>
            {schule ? 'Erster Schultag' : 'Von (Woche mit diesem Tag)'}
            <input
              ref={vonFeld}
              type="date"
              value={wert.von}
              required
              onChange={(ev) => setze({ von: ev.target.value })}
            />
          </label>
          <label>
            {schule ? 'Letzter Schultag' : 'Bis (leer = eine Woche)'}
            <input
              ref={bisFeld}
              type="date"
              value={wert.bis}
              min={wert.von || undefined}
              onChange={(ev) => setze({ bis: ev.target.value })}
            />
          </label>
          {schule && (
            <p
              className={`ganz ${vonFalsch || bisFalsch ? 'hinweis fehler' : 'hilfe-zeile'}`}
              role={vonFalsch || bisFalsch ? 'alert' : undefined}
            >
              {vonFalsch || bisFalsch ? (
                <>
                  Samstag und Sonntag sind keine Schultage – bitte einen Tag von Montag bis Freitag
                  wählen.
                </>
              ) : (
                <>
                  Ein Schulblock gilt genau für diese Tage; ohne letzten Schultag endet er am
                  Freitag derselben Woche.{' '}
                  <HandbuchLink kapitel="schulbloecke">Schulblöcke</HandbuchLink>
                </>
              )}
            </p>
          )}
        </>
      )}
      {mitPerson && (
        <label>
          Zuständig
          <select
            value={wert.zustaendigId ?? ''}
            onChange={(ev) =>
              setze({ zustaendigId: ev.target.value ? Number(ev.target.value) : null })
            }
          >
            <option value="">– niemand –</option>
            {personen.map((p) => (
              <option key={p.id} value={p.id}>
                {p.anzeigename} ({ROLLE_TEXT[p.rolle]})
              </option>
            ))}
          </select>
        </label>
      )}
      {mitPerson && nachZustaendig}
      <label className="ganz">
        {termin ? 'Ort oder Anmerkung (freiwillig)' : 'Beschreibung'}
        <textarea
          rows={termin ? 2 : 3}
          maxLength={2000}
          value={wert.text}
          onChange={(ev) => setze({ text: ev.target.value })}
        />
      </label>
      {wert.art === 'aufgabe' && (
        <div className="ganz">
          <strong className="klein">Unteraufgaben</strong>
          {wert.unteraufgaben.map((u, i) => (
            <div className="zeile zwei" key={i}>
              <input
                aria-label={`Unteraufgabe ${i + 1}`}
                value={u.text}
                maxLength={200}
                onChange={(ev) =>
                  setze({
                    unteraufgaben: wert.unteraufgaben.map((x, j) =>
                      j === i ? { ...x, text: ev.target.value } : x,
                    ),
                  })
                }
              />
              <button
                type="button"
                className="knopf schlicht"
                onClick={() =>
                  setze({ unteraufgaben: wert.unteraufgaben.filter((_, j) => j !== i) })
                }
              >
                Entfernen
              </button>
            </div>
          ))}
          <div>
            <button
              type="button"
              className="knopf schlicht"
              disabled={wert.unteraufgaben.length >= 30}
              onClick={() =>
                setze({ unteraufgaben: [...wert.unteraufgaben, { text: '', erledigt: false }] })
              }
            >
              Unteraufgabe hinzufügen
            </button>
          </div>
        </div>
      )}
    </>
  );
}
