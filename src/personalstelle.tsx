import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from './api';
import { melde } from './dialoge';
import { HandbuchLink } from './handbuchLink';
import { useEingaben } from './router';

/**
 * Mail-Adresse der Personalstelle – nur für den Super-Admin (Erscheinungsbild).
 * Dorthin gehen die Urlaubsmails aller Azubis; Ausbilder sehen die Adresse in den Stammdaten, ändern sie aber nicht.
 */
export function Personalstelle() {
  const [mail, setMail] = useState<string | null>(null);
  const [fehler, setFehler] = useState('');
  const [laeuft, setLaeuft] = useState(false);
  const eingaben = useEingaben();
  useEffect(() => {
    api<{ mail: string }>('GET', '/api/personalstelle').then((r) => setMail(r.mail), (e: Error) => setFehler(e.message));
  }, []);
  const speichere = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFehler('');
    setLaeuft(true);
    try {
      const r = await api<{ mail: string }>('PUT', '/api/personalstelle', { mail: new FormData(e.currentTarget).get('mail') });
      setMail(r.mail);
      eingaben.gespeichert();
      melde(r.mail ? 'Mail-Adresse der Personalstelle gespeichert.' : 'Mail-Adresse der Personalstelle entfernt.');
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Fehler');
    } finally {
      setLaeuft(false);
    }
  };
  return (
    <section className="karte">
      <h2>Mail-Adresse der Personalstelle</h2>
      <p className="leise">
        An diese Adresse schickt das Portal eine kurze Mail, sobald ein Urlaub genehmigt oder storniert wurde – mit Name und Zeitraum. Ausbilder sehen die Adresse, ändern kannst sie nur du. <HandbuchLink kapitel="personalstelle">Mail-Adresse der Personalstelle</HandbuchLink>
      </p>
      {mail !== null && (
        <form className="formular" onSubmit={(e) => void speichere(e)} onInput={eingaben.merke}>
          <label className="ganz">
            Mail-Adresse
            <input name="mail" type="email" defaultValue={mail} maxLength={200} placeholder="personal@firma.de" autoComplete="off" />
          </label>
          {fehler && (
            <p className="hinweis fehler ganz" role="alert">
              {fehler}
            </p>
          )}
          <div>
            <button className="knopf" disabled={laeuft}>Adresse speichern</button>
          </div>
        </form>
      )}
      {mail === null && fehler && (
        <p className="hinweis fehler" role="alert">
          {fehler}
        </p>
      )}
      {mail === null && !fehler && <p className="leise">Lädt …</p>}
    </section>
  );
}
