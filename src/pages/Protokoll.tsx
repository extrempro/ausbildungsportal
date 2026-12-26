import { useEffect, useMemo, useState } from 'react';
import { api, zeit } from '../api';
import type { ProtokollEintrag } from '../api';
import { HandbuchLink } from '../handbuchLink';

const AKTION: Record<string, string> = {
  anmeldung: 'Anmeldung',
  anmeldung_fehlgeschlagen: 'Anmeldung fehlgeschlagen',
  anmeldung_gesperrt: 'Nach Fehlversuchen vorübergehend gesperrt',
  alarm_abgelehnt: 'Alarm: viele abgelehnte Zugriffe',
  personalmail_geaendert: 'Mail-Adresse der Personalstelle geändert',
  betrieb_geaendert: 'Angaben zum Betrieb geändert',
  abmeldung: 'Abmeldung',
  konto_angelegt: 'Konto angelegt',
  konto_geaendert: 'Konto geändert',
  konto_gesperrt: 'Konto gesperrt',
  konto_entsperrt: 'Konto entsperrt',
  konto_geloescht: 'Konto gelöscht',
  rolle_geaendert: 'Rolle geändert',
  passwort_geaendert: 'Passwort geändert',
  passwort_zurueckgesetzt: 'Passwort zurückgesetzt',
  entra_verknuepft: 'Mit Microsoft-Konto verknüpft',
  entra_geloest: 'Verknüpfung gelöst',
  zuweisung_geaendert: 'Zuweisung geändert',
  planvorlage_uebernommen: 'Baustein eingefügt',
  sammelplanung_zurueckgenommen: 'Sammelplanung zurückgenommen',
  profil_geaendert: 'Azubi-Profil geändert',
  stammdaten_geaendert: 'Stammdaten geändert',
  logo_geaendert: 'Logo geändert',
  teams_paket: 'Paket der Teams-App heruntergeladen',
  logo_entfernt: 'Logo entfernt',
  begleiter_eingeschaltet: 'Begleiter für Azubis eingeschaltet',
  vault_eingeschaltet: 'Game Vault für Azubis eingeschaltet',
  vault_ausgeschaltet: 'Game Vault für Azubis ausgeschaltet',
  begleiter_ausgeschaltet: 'Begleiter für Azubis ausgeschaltet',
  kalender_link_erstellt: 'Kalender-Link erstellt',
  kalender_link_erneuert: 'Kalender-Link erneuert',
  kalender_link_geloescht: 'Kalender-Abo beendet',
};

/** So viele Einträge stehen zuerst da; „Weitere … anzeigen“ holt je so viele dazu. */
const SCHRITT = 50;

export function Protokoll() {
  const [eintraege, setEintraege] = useState<ProtokollEintrag[] | null>(null);
  const [fehler, setFehler] = useState('');
  // Suchen und Eingrenzen geschieht hier im Browser – über die geladenen Einträge
  const [suche, setSuche] = useState('');
  const [art, setArt] = useState('');
  const [gezeigt, setGezeigt] = useState(SCHRITT);

  useEffect(() => {
    api<{ eintraege: ProtokollEintrag[] }>('GET', '/api/protokoll?limit=200').then(
      (r) => setEintraege(r.eintraege),
      (e: Error) => setFehler(e.message),
    );
  }, []);

  const text = (aktion: string) => AKTION[aktion] ?? aktion;
  // nur Ereignisse, die es in den geladenen Einträgen gibt – nach ihrem Namen sortiert
  const arten = useMemo(
    () =>
      [...new Set((eintraege ?? []).map((e) => e.aktion))].sort((a, b) =>
        text(a).localeCompare(text(b), 'de'),
      ),
    [eintraege],
  );
  const wort = suche.trim().toLocaleLowerCase('de');
  const passend = (eintraege ?? []).filter(
    (e) =>
      (!art || e.aktion === art) &&
      (!wort ||
        [text(e.aktion), e.benutzer_name, e.ziel_name, e.detail, zeit(e.zeit)].some((x) =>
          (x ?? '').toLocaleLowerCase('de').includes(wort),
        )),
  );
  const sichtbar = passend.slice(0, gezeigt);
  const gefiltert = !!art || !!wort;

  return (
    <>
      <h1>Protokoll</h1>
      <p className="leise">
        Anmeldungen und Änderungen an Konten, Zuweisungen, Stammdaten und Profilen – keine Berichte,
        keine Pläne. Die neuesten 200 Einträge; nach 90 Tagen löscht das Portal sie von selbst.{' '}
        <HandbuchLink kapitel="protokoll">Protokoll</HandbuchLink>
      </p>
      {fehler && (
        <p className="hinweis fehler" role="alert">
          {fehler}
        </p>
      )}
      <form className="reihe protokoll-filter" role="search" onSubmit={(e) => e.preventDefault()}>
        <label>
          Suchen
          <input
            type="search"
            value={suche}
            placeholder="Name, Ereignis oder Einzelheit"
            onChange={(e) => {
              setSuche(e.target.value);
              setGezeigt(SCHRITT);
            }}
          />
        </label>
        <label>
          Ereignis
          <select
            value={art}
            onChange={(e) => {
              setArt(e.target.value);
              setGezeigt(SCHRITT);
            }}
          >
            <option value="">alle Ereignisse</option>
            {arten.map((a) => (
              <option key={a} value={a}>
                {text(a)}
              </option>
            ))}
          </select>
        </label>
      </form>
      <p className="leise klein" role="status">
        {eintraege === null
          ? 'Lädt …'
          : gefiltert
            ? `${passend.length === 1 ? '1 Eintrag passt' : `${passend.length} Einträge passen`} – von ${eintraege.length} geladenen.`
            : `${eintraege.length === 1 ? '1 Eintrag' : `${eintraege.length} Einträge`}, die neuesten zuerst.`}
      </p>
      <div className="karte tabelle-rahmen">
        <table className="stapel">
          <thead>
            <tr>
              <th>Zeit</th>
              <th>Ereignis</th>
              <th>Wer</th>
              <th>Betrifft</th>
              <th>Einzelheiten</th>
            </tr>
          </thead>
          <tbody>
            {sichtbar.map((e) => (
              <tr key={e.id}>
                <td className="eng" data-label="Zeit">
                  {zeit(e.zeit)}
                </td>
                <td data-label="Ereignis">{AKTION[e.aktion] ?? e.aktion}</td>
                <td data-label="Wer">{e.benutzer_name || '–'}</td>
                <td data-label="Betrifft">{e.ziel_name || '–'}</td>
                <td className="leise" data-label={e.detail ? 'Einzelheiten' : undefined}>
                  {e.detail}
                </td>
              </tr>
            ))}
            {eintraege !== null && passend.length === 0 && (
              <tr>
                <td colSpan={5} className="leise">
                  {gefiltert ? 'Kein Eintrag passt zu dieser Auswahl.' : 'Noch keine Einträge.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {passend.length > gezeigt && (
        <p className="aktionen links">
          <button
            type="button"
            className="knopf schlicht"
            onClick={() => setGezeigt(gezeigt + SCHRITT)}
          >
            Weitere {Math.min(SCHRITT, passend.length - gezeigt)} Einträge anzeigen
          </button>
          <span className="leise klein">
            {' '}
            {gezeigt} von {passend.length} zu sehen
          </span>
        </p>
      )}
    </>
  );
}
