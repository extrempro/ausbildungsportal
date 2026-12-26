import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api, logoFuer } from '../api';
import type { Logos } from '../api';
import { AnmeldeBild } from '../anmeldeBild';

const FEHLER: Record<string, string> = {
  kein_zugang:
    'Kein Zugang: Für dieses Microsoft-Konto gibt es im Ausbildungsportal kein Konto. Bitte wende dich an deinen Ausbilder.',
  gesperrt: 'Dieses Konto ist gesperrt. Bitte wende dich an deinen Ausbilder.',
  abgelaufen:
    'Die Anmeldung ist abgelaufen oder wurde in einem anderen Fenster begonnen. Bitte noch einmal versuchen.',
  abgebrochen: 'Die Anmeldung bei Microsoft wurde abgebrochen.',
  entra_fehler:
    'Die Anmeldung über Microsoft ist fehlgeschlagen. Bitte später erneut versuchen oder den Administrator informieren.',
  entra_aus: 'Die Anmeldung über Microsoft ist noch nicht eingerichtet.',
};

/** Nach dem Abmelden steht `?abgemeldet=1` in der Adresse. */
const ausAdresse = (name: string) => new URLSearchParams(window.location.search).get(name) ?? '';

/** Hinweise aus der Adresse nehmen, damit ein Neuladen sie nicht wieder zeigt. */
function raeumeAdresseAuf() {
  const p = new URLSearchParams(window.location.search);
  if (!p.has('abgemeldet') && !p.has('fehler')) return;
  p.delete('abgemeldet');
  p.delete('fehler');
  const rest = p.toString();
  window.history.replaceState(
    window.history.state,
    '',
    `${window.location.pathname}${rest ? `?${rest}` : ''}${window.location.hash}`,
  );
}

/**
 * Anmeldeseite: links das Bild des Portals auf dunkler Fläche, rechts die Anmeldung (unter 820 px als Band darüber).
 * Unter /super steht statt der Microsoft-Anmeldung die lokale Anmeldung des Super-Admins.
 * `abgelaufen`: Die Sitzung ist abgelaufen, während das Portal offen war.
 */
export function Anmelden({
  superAdmin = false,
  abgelaufen = false,
}: {
  superAdmin?: boolean;
  abgelaufen?: boolean;
}) {
  const [status, setStatus] = useState<{ entra: boolean; dev: boolean } | null>(null);
  // nur eigene Einträge: „?fehler=__proto__“ fände sonst ein Objekt und die Seite bliebe leer
  const [fehler, setFehler] = useState(() => {
    const code = ausAdresse('fehler');
    return Object.hasOwn(FEHLER, code) ? FEHLER[code] : '';
  });
  const [abgemeldet] = useState(() => !abgelaufen && ausAdresse('abgemeldet') === '1');
  const [laeuft, setLaeuft] = useState(false);
  const [logos, setLogos] = useState<Logos>({ logo: null, logoDunkel: null });
  // die Darstellung steht schon fest, bevor jemand angemeldet ist (letzter Besuch oder Einstellung des Geräts)
  const logo = logoFuer(logos, document.documentElement.classList.contains('dark'));

  useEffect(() => {
    raeumeAdresseAuf();
    api<{ entra: boolean; dev: boolean }>('GET', '/api/auth/status').then(setStatus, () =>
      setStatus({ entra: false, dev: false }),
    );
    api<Logos>('GET', '/api/branding').then(setLogos, () => {});
  }, []);

  const sende =
    (pfad: string, daten: (f: FormData) => unknown) => async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      setLaeuft(true);
      setFehler('');
      try {
        await api('POST', pfad, daten(new FormData(e.currentTarget)));
        window.location.assign('/');
      } catch (err) {
        setFehler(err instanceof Error ? err.message : 'Anmeldung fehlgeschlagen');
        setLaeuft(false);
      }
    };

  const titel = superAdmin
    ? 'Anmeldung für den Super-Admin'
    : abgelaufen
      ? 'Erneut anmelden'
      : abgemeldet
        ? 'Du bist abgemeldet'
        : 'Anmelden';

  return (
    <div className="anmelde-seite">
      {/* Rein schmückend: Name und Bereiche stehen auch rechts bzw. im Portal. */}
      <div className="anmelde-seite-bild" aria-hidden="true">
        <div className="anmelde-marke">
          <img src="/favicon.svg" alt="" width={40} height={40} />
          <span>Ausbildungsportal</span>
        </div>
        <div className="anmelde-bild-rahmen">
          <AnmeldeBild />
        </div>
        <div className="anmelde-leitsatz">
          <p className="anmelde-leitsatz-gross">Deine Ausbildung an einem Ort.</p>
          <p>
            Plan, Berichtsheft, Urlaub und Lernen – für Azubis, Ausbildungsbeauftragte und
            Ausbilder.
          </p>
        </div>
      </div>

      <main className="anmelde-haupt">
        <div className="anmelde-karte">
          {logo && <img src={logo} alt="Logo des Betriebs" className="anmelde-logo" />}
          <div>
            <h1 className="anmelde-titel">Ausbildungsportal</h1>
            <p className="anmelde-unter">
              {superAdmin ? 'Verwaltung' : 'Ausbildungsplan, Berichtsheft und Lernen'}
            </p>
          </div>
          <h2 className="anmelde-h2">{titel}</h2>

          {abgelaufen && (
            <p className="hinweis" role="alert">
              <strong>Deine Sitzung ist abgelaufen.</strong> Melde dich erneut an.
            </p>
          )}
          {abgemeldet && (
            <p className="hinweis gut" role="status">
              <strong>Deine Sitzung im Ausbildungsportal ist beendet.</strong>
              {!superAdmin &&
                ' Bei Microsoft bist du weiterhin angemeldet. An einem gemeinsam genutzten Gerät meldest du dich dort auch ab.'}
            </p>
          )}
          {fehler && (
            <p className="hinweis fehler" role="alert">
              {fehler}
            </p>
          )}

          {superAdmin ? (
            <>
              <form
                className="anmelde-formular"
                onSubmit={sende('/api/auth/lokal', (f) => ({
                  benutzername: f.get('benutzername'),
                  passwort: f.get('passwort'),
                }))}
              >
                <label>
                  Benutzername
                  <input
                    name="benutzername"
                    autoComplete="username"
                    autoCapitalize="none"
                    required
                  />
                </label>
                <label>
                  Passwort
                  <input name="passwort" type="password" autoComplete="current-password" required />
                </label>
                <button className="knopf gross" disabled={laeuft}>
                  Anmelden
                </button>
              </form>
              <p className="leise klein">
                Azubis, Ausbildungsbeauftragte und Ausbilder melden sich{' '}
                <a href="/">auf der Startseite mit Microsoft</a> an.
              </p>
            </>
          ) : status?.entra ? (
            <>
              {!abgelaufen && !abgemeldet && !fehler && (
                <p className="leise">Melde dich mit deinem Firmenkonto an.</p>
              )}
              <a className="knopf gross anmelde-knopf" href="/api/auth/entra/login">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />
                  <path d="M10 16l4-4-4-4" />
                  <path d="M14 12H4" />
                </svg>
                {abgemeldet ? 'Wieder anmelden' : 'Mit Microsoft anmelden'}
              </a>
              <p className="leise klein">
                Du wirst zu Microsoft weitergeleitet und danach automatisch zurückgebracht. Das
                Ausbildungsportal sieht dein Passwort nie.
              </p>
            </>
          ) : (
            <p className="leise">
              {status ? (
                <>
                  Die Anmeldung über Microsoft ist noch nicht eingerichtet. Der Super-Admin meldet
                  sich unter <a href="/super">/super</a> an.
                </>
              ) : (
                'Lädt …'
              )}
            </p>
          )}

          {status?.dev && (
            <details className="klapp">
              <summary>Entwicklung: als Testkonto anmelden</summary>
              <form
                className="anmelde-formular"
                onSubmit={sende('/api/auth/dev', (f) => ({ anmeldename: f.get('anmeldename') }))}
              >
                <label>
                  Entra-Anmeldename eines vorhandenen Kontos
                  <input name="anmeldename" type="email" required />
                </label>
                <button className="knopf" disabled={laeuft}>
                  Ohne Microsoft anmelden
                </button>
              </form>
            </details>
          )}
        </div>
        {!superAdmin && (
          <p className="anmelde-fuss leise klein">
            Zugang nur mit einem Konto im Ausbildungsportal – das legt dein Ausbilder an.
          </p>
        )}
      </main>
    </div>
  );
}
