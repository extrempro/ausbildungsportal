import { useEffect, useState } from 'react';
import { api, zeit } from './api';
import type { Konto } from './api';
import { melde, rueckfrage } from './dialoge';
import { HandbuchLink } from './handbuchLink';

interface Abo {
  aktiv: boolean;
  url?: string;
  erstellt?: string;
  letzterAbruf?: string | null;
  azubis?: { id: number; anzeigename: string }[];
}

/** Kalender-Abo auf der Kontoseite: persönlichen Link erstellen, kopieren, erneuern, abschalten. */
export function KalenderAbo({ konto }: { konto: Konto }) {
  const [abo, setAbo] = useState<Abo | null>(null);
  const [fehler, setFehler] = useState('');
  const [laeuft, setLaeuft] = useState(false);
  const [nur, setNur] = useState('');

  useEffect(() => {
    api<Abo>('GET', '/api/ich/kalender').then(setAbo, (e: Error) => setFehler(e.message));
  }, []);

  const tue = async (methode: 'POST' | 'DELETE', bestaetigung: string) => {
    setLaeuft(true);
    setFehler('');
    try {
      setAbo(await api<Abo>(methode, '/api/ich/kalender'));
      melde(bestaetigung);
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Fehler');
    } finally {
      setLaeuft(false);
    }
  };

  const betreut = konto.rolle !== 'azubi';
  // nur eine Kennung aus Ziffern kommt in den Link; geöffnet wird nur eine Adresse mit http(s)
  const url = abo?.url ? abo.url + (/^\d{1,12}$/.test(nur) ? `?azubi=${nur}` : '') : '';
  const webcal = /^https?:\/\//.test(url) ? `webcal:${url.replace(/^https?:/, '')}` : '';

  const kopiere = async () => {
    try {
      await navigator.clipboard.writeText(url);
      melde('Link kopiert.');
    } catch {
      setFehler(
        'Kopieren hat nicht geklappt. Bitte den Link im Feld markieren und von Hand kopieren.',
      );
    }
  };

  return (
    <>
      <p>
        {betreut
          ? 'Zeigt Berufsschule, Einsätze und Prüfungstermine deiner Azubis in deinem Kalender – zum Beispiel in Outlook oder auf dem Handy.'
          : 'Zeigt Berufsschule, Einsätze, Prüfungstermine und deine eigenen Termine aus dem Ausbildungsplan in deinem Kalender – zum Beispiel auf dem Handy oder in Outlook.'}{' '}
        Dafür bekommst du einen persönlichen Link, den du einmal im Kalenderprogramm einträgst.
      </p>
      {fehler && (
        <p className="hinweis fehler" role="alert">
          {fehler}
        </p>
      )}
      {abo === null && !fehler && <p className="leise">Lädt …</p>}

      {abo && !abo.aktiv && (
        <div className="aktionen links">
          <button
            type="button"
            className="knopf"
            disabled={laeuft}
            onClick={() => void tue('POST', 'Kalender-Link erstellt.')}
          >
            Kalender-Link erstellen
          </button>
        </div>
      )}

      {abo?.aktiv && (
        <>
          {betreut && (abo.azubis?.length ?? 0) > 1 && (
            <label>
              Welche Azubis
              <select value={nur} onChange={(e) => setNur(e.target.value)}>
                <option value="">Alle meine Azubis (mit Namen im Termin)</option>
                {abo.azubis!.map((a) => (
                  <option key={a.id} value={a.id}>
                    Nur {a.anzeigename}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Dein Kalender-Link
            <input className="abo-link" readOnly value={url} onFocus={(e) => e.target.select()} />
          </label>
          <div className="aktionen links">
            <button type="button" className="knopf" onClick={() => void kopiere()}>
              Link kopieren
            </button>
            {webcal && (
              <a className="knopf schlicht" href={webcal}>
                Im Kalenderprogramm öffnen
              </a>
            )}
          </div>
          <p className="hinweis">
            <strong>Der Link ist wie ein Passwort.</strong> Wer ihn kennt, kann diese Termine lesen
            – ohne Anmeldung. Gib ihn nicht weiter. Ist er in falsche Hände geraten, erneuere ihn.
          </p>
          <p className="leise klein">
            Erstellt am {zeit(abo.erstellt ?? null)} ·{' '}
            {abo.letzterAbruf
              ? `zuletzt von einem Kalenderprogramm abgerufen am ${zeit(abo.letzterAbruf)}`
              : 'noch von keinem Kalenderprogramm abgerufen'}
          </p>

          <p className="hilfe-zeile">
            Änderungen am Plan kommen im Kalender mit Verzögerung an.{' '}
            <HandbuchLink kapitel="kalender">So trägst du den Link ein</HandbuchLink>
          </p>

          <div className="aktionen links">
            <button
              type="button"
              className="knopf schlicht"
              disabled={laeuft}
              onClick={() =>
                void rueckfrage(
                  'Kalender-Link erneuern?\n\nDer bisherige Link gilt dann sofort nicht mehr. Du musst den neuen Link in jedem Kalenderprogramm neu eintragen.',
                  { ja: 'Link erneuern' },
                ).then((ja) => {
                  if (ja)
                    void tue('POST', 'Neuer Kalender-Link erstellt. Der alte gilt nicht mehr.');
                })
              }
            >
              Link erneuern
            </button>
            <button
              type="button"
              className="knopf schlicht gefahr"
              disabled={laeuft}
              onClick={() =>
                void rueckfrage(
                  'Kalender-Abo beenden?\n\nDer Link gilt dann nicht mehr; abonnierte Kalender bekommen keine Termine mehr. Du kannst jederzeit einen neuen Link erstellen.',
                  { ja: 'Abo beenden', gefahr: true },
                ).then((ja) => {
                  if (ja) void tue('DELETE', 'Kalender-Abo beendet. Der Link gilt nicht mehr.');
                })
              }
            >
              Abo beenden
            </button>
          </div>
        </>
      )}
    </>
  );
}
