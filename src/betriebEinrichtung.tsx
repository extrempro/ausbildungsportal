import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from './api';
import { melde } from './dialoge';
import { HandbuchLink } from './handbuchLink';
import { useEingaben } from './router';

/** Was der Super-Admin über den Betrieb festlegt – gilt für das ganze Portal. */
interface BetriebDaten {
  betrieb: {
    name: string;
    anschrift: string;
    bundesland: string;
    personalMail: string;
    personalAnrede: string;
  };
  mailversand: boolean;
  bundeslaender: { kuerzel: string; name: string }[];
}

function useBetrieb() {
  const [daten, setDaten] = useState<BetriebDaten | null>(null);
  const [fehler, setFehler] = useState('');
  const lade = useCallback(
    () =>
      api<BetriebDaten>('GET', '/api/betrieb').then(setDaten, (e: Error) => setFehler(e.message)),
    [],
  );
  useEffect(() => {
    void lade();
  }, [lade]);
  return { daten, fehler, setFehler, lade };
}

function Fehler({ text }: { text: string }) {
  return text ? (
    <p className="hinweis fehler ganz" role="alert">
      {text}
    </p>
  ) : null;
}

/** Name, Anschrift und Bundesland des Betriebs – nur für den Super-Admin (Einrichtung). */
export function BetriebAngaben() {
  const { daten, fehler, setFehler, lade } = useBetrieb();
  const [laeuft, setLaeuft] = useState(false);
  const eingaben = useEingaben();
  const speichere = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setFehler('');
    setLaeuft(true);
    try {
      await api('PUT', '/api/betrieb', {
        name: f.get('name'),
        anschrift: f.get('anschrift'),
        bundesland: f.get('bundesland'),
      });
      eingaben.gespeichert();
      await lade();
      melde('Angaben zum Betrieb gespeichert.');
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Fehler');
    } finally {
      setLaeuft(false);
    }
  };
  return (
    <section className="karte">
      <h2>Betrieb</h2>
      <p className="leise">
        Der Name steht auf gedruckten Berichtsheften und in Mails. Nach dem Bundesland richten sich
        die Feiertage – im Plan, im Jahreskalender und beim Zählen der Urlaubstage aller Azubis.{' '}
        <HandbuchLink kapitel="betrieb">Angaben zum Betrieb</HandbuchLink>
      </p>
      {!daten && !fehler && <p className="leise">Lädt …</p>}
      {!daten && <Fehler text={fehler} />}
      {daten && (
        <form className="reihe" onSubmit={(e) => void speichere(e)} onInput={eingaben.merke}>
          <label>
            Name
            <input name="name" defaultValue={daten.betrieb.name} maxLength={150} />
          </label>
          <label>
            Anschrift
            <input
              name="anschrift"
              defaultValue={daten.betrieb.anschrift}
              maxLength={300}
              placeholder="Straße, PLZ Ort"
            />
          </label>
          <label>
            Bundesland (für die Feiertage)
            <select name="bundesland" defaultValue={daten.betrieb.bundesland}>
              <option value="">– bitte wählen –</option>
              {daten.bundeslaender.map((b) => (
                <option key={b.kuerzel} value={b.kuerzel}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <Fehler text={fehler} />
          <div className="ganz">
            <button className="knopf" disabled={laeuft}>
              Betrieb speichern
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

/**
 * Die Personalstelle – nur für den Super-Admin (Einrichtung): Adresse und Anrede der Urlaubsmails, dazu eine Testmail.
 * Dorthin gehen die Urlaubsmails aller Azubis; deshalb trägt sie nur der Super-Admin ein.
 */
export function Personalstelle() {
  const { daten, fehler, setFehler, lade } = useBetrieb();
  const [laeuft, setLaeuft] = useState(false);
  const [test, setTest] = useState<{ text: string; fehler: boolean } | null>(null);
  const [testLaeuft, setTestLaeuft] = useState(false);
  const eingaben = useEingaben();
  const speichere = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setFehler('');
    setLaeuft(true);
    try {
      await api('PUT', '/api/betrieb', {
        personalMail: f.get('mail'),
        personalAnrede: f.get('anrede'),
      });
      eingaben.gespeichert();
      await lade();
      melde('Angaben zur Personalstelle gespeichert.');
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Fehler');
    } finally {
      setLaeuft(false);
    }
  };
  // Testmail an die gespeicherte Adresse – Erfolg und Fehler stehen direkt am Knopf
  const sendeTestmail = async () => {
    setTestLaeuft(true);
    setTest(null);
    try {
      const r = await api<{ an: string }>('POST', '/api/urlaub/mail-test');
      setTest({
        text: `Die Testmail ist an ${r.an} gegangen. Bitte dort nachsehen, ob sie angekommen ist (auch im Spam-Ordner).`,
        fehler: false,
      });
    } catch (err) {
      setTest({ text: err instanceof Error ? err.message : 'Fehler', fehler: true });
    } finally {
      setTestLaeuft(false);
    }
  };
  return (
    <section className="karte">
      <h2>Personalstelle</h2>
      <p className="leise">
        An diese Adresse schickt das Portal eine kurze Mail, sobald ein Urlaub genehmigt oder
        storniert wurde – mit Name und Zeitraum. Nur du kannst sie ändern; Ausbilder sehen die
        Adresse in den Stammdaten.{' '}
        <HandbuchLink kapitel="personalstelle">Die Personalstelle eintragen</HandbuchLink>
      </p>
      {!daten && !fehler && <p className="leise">Lädt …</p>}
      {!daten && <Fehler text={fehler} />}
      {daten && (
        <>
          <form className="reihe" onSubmit={(e) => void speichere(e)} onInput={eingaben.merke}>
            <label className="ganz">
              Mail-Adresse
              <input
                name="mail"
                type="email"
                defaultValue={daten.betrieb.personalMail}
                maxLength={120}
                placeholder="personal@firma.de"
                autoComplete="off"
              />
              <span className="leise klein">
                Genau eine Adresse, am besten ein Sammelpostfach. Leer heißt: Es gehen keine
                Urlaubsmails raus.
              </span>
            </label>
            <label className="ganz">
              Anrede in der Mail
              <input
                name="anrede"
                defaultValue={daten.betrieb.personalAnrede}
                maxLength={80}
                placeholder="Guten Tag"
                autoComplete="off"
              />
              <span className="leise klein">
                So beginnt die Mail, zum Beispiel „Hallo Kim“ oder „Guten Tag Frau Beispiel“. Leer
                heißt „Guten Tag“.
              </span>
            </label>
            <Fehler text={fehler} />
            <div className="ganz">
              <button className="knopf" disabled={laeuft}>
                Personalstelle speichern
              </button>
            </div>
          </form>
          {!daten.mailversand && (
            <p className="hinweis" role="note">
              <strong>Im Portal ist noch kein Mailversand eingerichtet</strong> – deshalb gehen im
              Moment keine Mails raus. Den Mailserver trägst du in der Datei <code>.env</code> ein
              (beschrieben in der README).
            </p>
          )}
          <p className="aktionen links">
            <button
              type="button"
              className="knopf schlicht"
              disabled={!daten.mailversand || !daten.betrieb.personalMail || testLaeuft}
              onClick={() => void sendeTestmail()}
            >
              {testLaeuft ? 'Sendet …' : 'Testmail an die Personalstelle senden'}
            </button>
            {daten.mailversand && !daten.betrieb.personalMail && (
              <span className="leise klein"> Erst die Adresse eintragen und speichern.</span>
            )}
          </p>
          {test && (
            <p
              className={`hinweis ${test.fehler ? 'fehler' : 'gut'}`}
              role={test.fehler ? 'alert' : 'status'}
            >
              {test.text}
            </p>
          )}
        </>
      )}
    </section>
  );
}
