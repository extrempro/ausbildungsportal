import { useEffect, useMemo, useRef, useState } from 'react';
import { api, ROLLE_TEXT } from '../api';
import type { Konto, Rolle } from '../api';
import { HandbuchLink } from '../handbuchLink';
import { useUngespeichert } from '../router';

/** So viele Personen höchstens auf einmal – wie auf dem Server (HOECHST_AUF_EINMAL) */
const HOECHST = 50;

interface Abteilung {
  id: number;
  name: string;
  /** für Ausbilder: Personen dort ändert nur, wer alle eingesetzten Azubis verwaltet */
  personenFest?: boolean;
}

interface Treffer {
  anmeldename: string;
  anzeigename: string;
  abteilung?: string;
}

/** Eine Zeile aus dem Eingabefeld */
interface Zeile {
  name: string;
  adresse: string;
}

/** Was der Benutzer in der Vorschau je Zeile geändert hat */
interface Wahl {
  rolle?: Rolle;
  abteilung?: string;
  konto?: string;
}

interface Pruefung {
  status: 'neu' | 'angelegt' | 'vorhanden' | 'doppelt' | 'fehler';
  grund?: string;
  konto?: Konto;
}

/**
 * Liest die eingefügten Zeilen: Name und Anmeldename, getrennt mit Semikolon, Komma oder Tabulator (zwei oder drei Spalten
 * aus Excel gehen auch – Vorname, Nachname, Adresse). Ohne Trennzeichen ist das Wort mit @ die Adresse.
 */
export function liesZeilen(text: string): Zeile[] {
  return text
    .split(/\r?\n/)
    .map((z) => z.trim())
    .filter(Boolean)
    .map((z) => {
      const teile = /[\t;,]/.test(z) ? z.split(/[\t;,]/) : z.split(/\s+/);
      const adresse = teile.map((t) => t.trim()).find((t) => t.includes('@')) ?? '';
      const name = teile
        .map((t) => t.trim())
        .filter((t) => t && t !== adresse)
        .join(' ');
      return { name, adresse };
    });
}

const schluessel = (z: Zeile, i: number) => `${i}|${z.name}|${z.adresse}`;

export function MehrereKonten({
  ich,
  rollen,
  suche,
  onAngelegt,
}: {
  ich: Konto;
  rollen: Rolle[];
  suche: boolean;
  onAngelegt: () => void;
}) {
  const waehlbar = rollen.filter((r) => r !== 'admin');
  const mitAbteilung = ich.rolle === 'ausbilder';
  const [text, setText] = useState('');
  const [rolle, setRolle] = useState<Rolle>('azubi');
  const [abteilung, setAbteilung] = useState('');
  const [als, setAls] = useState<'beauftragt' | 'stellvertretung'>('beauftragt');
  const [abteilungen, setAbteilungen] = useState<Abteilung[]>([]);
  const [wahl, setWahl] = useState<Record<string, Wahl>>({});
  const [treffer, setTreffer] = useState<Record<string, Treffer[]>>({});
  const [suchFehler, setSuchFehler] = useState('');
  const [pruefung, setPruefung] = useState<Pruefung[] | null>(null);
  const [fehler, setFehler] = useState('');
  const [laeuft, setLaeuft] = useState(false);
  const [ergebnis, setErgebnis] = useState<{
    angelegt: { konto: Konto; rolle: Rolle; abteilung: string }[];
    uebersprungen: { name: string; grund: string }[];
  } | null>(null);
  const [gesendet, setGesendet] = useState(false);
  useUngespeichert(text.trim() !== '');

  useEffect(() => {
    if (!mitAbteilung) return;
    api<{ abteilungen: Abteilung[] }>('GET', '/api/abteilungen')
      .then((r) => setAbteilungen(r.abteilungen))
      .catch(() => setAbteilungen([]));
  }, [mitAbteilung]);

  const zeilen = useMemo(() => liesZeilen(text), [text]);
  const zuViele = zeilen.length > HOECHST;

  /** Was für jede Zeile gilt: Vorgabe, darüber die Wahl in der Vorschau, dazu der Treffer der Suche */
  const wirksam = zeilen.map((z, i) => {
    const w = wahl[schluessel(z, i)] ?? {};
    const r = w.rolle ?? rolle;
    const abt = mitAbteilung && r === 'beauftragter' ? (w.abteilung ?? abteilung) : '';
    const gefunden = !z.adresse && suche ? treffer[z.name] : undefined;
    const konto = z.adresse || w.konto || (gefunden?.length === 1 ? gefunden[0].anmeldename : '');
    // kommt das Konto aus der Suche, gilt der Name aus Microsoft – so, wie er auch bei jeder Anmeldung übernommen wird
    const ausEntra = gefunden?.find((t) => t.anmeldename === konto)?.anzeigename ?? '';
    return {
      ...z,
      i,
      w,
      rolle: r,
      abteilung: abt,
      konto,
      gefunden,
      anzeigename: ausEntra || z.name,
    };
  });

  // Suche in Microsoft für Namen ohne Adresse – kurz nach dem Tippen, jeder Name nur einmal
  const gesucht = useRef(new Set<string>());
  const ergebnisRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!suche || zuViele) return;
    const offen = [
      ...new Set(
        zeilen
          .filter((z) => !z.adresse && z.name.length >= 2 && !gesucht.current.has(z.name))
          .map((z) => z.name),
      ),
    ];
    if (offen.length === 0) return;
    const t = window.setTimeout(() => {
      for (const n of offen) gesucht.current.add(n);
      setSuchFehler('');
      api<{ ergebnisse: { treffer: Treffer[] }[] }>('POST', '/api/konten/suche', { namen: offen })
        .then((r) =>
          setTreffer((alt) => ({
            ...alt,
            ...Object.fromEntries(offen.map((n, i) => [n, r.ergebnisse[i]?.treffer ?? []])),
          })),
        )
        .catch((e: unknown) => {
          for (const n of offen) gesucht.current.delete(n);
          setSuchFehler(
            e instanceof Error ? e.message : 'Die Suche in Microsoft hat nicht geklappt.',
          );
        });
    }, 500);
    return () => window.clearTimeout(t);
  }, [zeilen, suche, zuViele]);

  const anfrage = wirksam.map((z) => ({
    anzeigename: z.anzeigename,
    anmeldename: z.konto,
    rolle: z.rolle,
    abteilung: z.abteilung ? Number(z.abteilung) : null,
    als,
  }));
  const anfrageText = JSON.stringify(anfrage);

  // Prüfen auf dem Server, sobald sich etwas ändert – speichert nichts
  useEffect(() => {
    setGesendet(false);
    if (anfrage.length === 0 || zuViele) {
      setPruefung(null);
      return;
    }
    let ab = false;
    const t = window.setTimeout(() => {
      api<{ zeilen: Pruefung[] }>('POST', '/api/konten/mehrere', { pruefen: true, zeilen: anfrage })
        .then((r) => !ab && (setPruefung(r.zeilen), setFehler('')))
        .catch((e: unknown) => !ab && setFehler(e instanceof Error ? e.message : 'Fehler'));
    }, 300);
    return () => {
      ab = true;
      window.clearTimeout(t);
    };
  }, [anfrageText, zuViele]);

  /** Stand je Zeile für die Vorschau – Entscheidungen der Suche gehen vor der Prüfung */
  const stand = wirksam.map(
    (
      z,
      i,
    ): {
      art: 'neu' | 'warten' | 'waehlen' | 'fehlt' | 'weg' | 'fehler';
      text: string;
      zusatz?: string;
    } => {
      if (!z.konto && suche && !z.adresse) {
        if (!z.gefunden)
          return {
            art: 'warten',
            text: suchFehler ? 'nicht gesucht' : 'wird gesucht …',
            zusatz: suchFehler ? 'Adresse eintragen' : undefined,
          };
        if (z.gefunden.length > 1)
          return { art: 'waehlen', text: `${z.gefunden.length} Treffer`, zusatz: 'bitte wählen' };
        return { art: 'fehlt', text: 'nicht gefunden', zusatz: 'Adresse eintragen' };
      }
      if (!z.konto) return { art: 'fehlt', text: 'Anmeldename fehlt', zusatz: 'oben ergänzen' };
      const p = pruefung?.[i];
      if (!p) return { art: 'warten', text: 'wird geprüft …' };
      if (p.status === 'neu')
        return {
          art: 'neu',
          text: z.gefunden ? 'gefunden' : 'neu',
          zusatz: z.adresse && suche ? 'deine Adresse, nicht gesucht' : undefined,
        };
      if (p.status === 'vorhanden')
        return { art: 'weg', text: 'gibt es schon', zusatz: 'wird übersprungen' };
      if (p.status === 'doppelt') return { art: 'weg', text: 'doppelt', zusatz: p.grund };
      return { art: 'fehler', text: 'nicht möglich', zusatz: p.grund };
    },
  );
  const anzahl = {
    neu: stand.filter((s) => s.art === 'neu').length,
    dich: stand.filter((s) => s.art === 'waehlen' || s.art === 'fehlt').length,
  };
  const weg = stand.length - anzahl.neu - anzahl.dich;
  const gesperrt = abteilungen.filter((a) => a.personenFest);

  const setze = (z: (typeof wirksam)[number], w: Wahl) =>
    setWahl((alt) => ({ ...alt, [schluessel(z, z.i)]: { ...alt[schluessel(z, z.i)], ...w } }));
  const abteilungName = (id: string) => abteilungen.find((a) => String(a.id) === id)?.name ?? '';

  const anlegen = async () => {
    setLaeuft(true);
    setFehler('');
    try {
      const r = await api<{ zeilen: Pruefung[]; angelegt: number }>('POST', '/api/konten/mehrere', {
        zeilen: anfrage,
      });
      const angelegt = r.zeilen.flatMap((p, i) =>
        p.status === 'angelegt' && p.konto
          ? [
              {
                konto: p.konto,
                rolle: wirksam[i].rolle,
                abteilung: abteilungName(wirksam[i].abteilung),
              },
            ]
          : [],
      );
      const uebersprungen = r.zeilen.flatMap((p, i) =>
        p.status === 'angelegt'
          ? []
          : [
              {
                name: wirksam[i].anzeigename || wirksam[i].konto || `Zeile ${i + 1}`,
                grund: !wirksam[i].konto
                  ? 'kein Anmeldename'
                  : p.status === 'vorhanden'
                    ? 'gibt es schon'
                    : (p.grund ?? 'Fehler'),
              },
            ],
      );
      setErgebnis({ angelegt, uebersprungen });
      // nur die übersprungenen Zeilen bleiben zum Korrigieren stehen
      const roh = text.split(/\r?\n/).filter((z) => z.trim());
      setText(roh.filter((_, i) => r.zeilen[i]?.status !== 'angelegt').join('\n'));
      setWahl({});
      setGesendet(true);
      if (r.angelegt > 0) onAngelegt();
      // der Knopf verschwindet, wenn alles angelegt ist – der Fokus geht zum Ergebnis
      window.setTimeout(() => ergebnisRef.current?.focus(), 0);
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Fehler');
    } finally {
      setLaeuft(false);
    }
  };

  return (
    <div className="mehrere-konten">
      {ergebnis && (
        <div
          ref={ergebnisRef}
          tabIndex={-1}
          className={`hinweis${ergebnis.angelegt.length > 0 ? ' gut' : ''}`}
          role="status"
        >
          <p>
            <strong>
              {ergebnis.angelegt.length === 1
                ? '1 Konto angelegt.'
                : `${ergebnis.angelegt.length} Konten angelegt.`}
            </strong>{' '}
            {ergebnis.angelegt.length > 0 &&
              'Es wurde keine E-Mail verschickt – gib den Personen Bescheid, dass sie sich mit ihrem Microsoft-Konto anmelden können.'}
          </p>
          {ergebnis.angelegt.length > 0 && (
            <ul>
              {ergebnis.angelegt.map((a) => (
                <li key={a.konto.id}>
                  <strong>{a.konto.anzeigename}</strong> – {ROLLE_TEXT[a.rolle]}
                  {a.abteilung && ` · ${a.abteilung}`}
                </li>
              ))}
            </ul>
          )}
          {ergebnis.uebersprungen.length > 0 && (
            <details className="klapp">
              <summary>{ergebnis.uebersprungen.length} übersprungen</summary>
              <ul>
                {ergebnis.uebersprungen.map((u, i) => (
                  <li key={i}>
                    {u.name} – {u.grund}
                  </li>
                ))}
              </ul>
              <p className="leise klein">
                Die übersprungenen Zeilen stehen noch im Eingabefeld, damit du sie korrigieren
                kannst.
              </p>
            </details>
          )}
        </div>
      )}

      <fieldset className="mehrere-vorgabe">
        <legend>
          Vorgabe für alle Zeilen <span className="leise">– in der Vorschau je Zeile änderbar</span>
        </legend>
        <div className="mehrere-felder">
          <label>
            Rolle
            <select value={rolle} onChange={(e) => setRolle(e.target.value as Rolle)}>
              {waehlbar.map((r) => (
                <option key={r} value={r}>
                  {ROLLE_TEXT[r]}
                </option>
              ))}
            </select>
          </label>
          {mitAbteilung && (
            <>
              <label>
                Abteilung{' '}
                <span className="leise klein">freiwillig, nur Ausbildungsbeauftragte</span>
                <select value={abteilung} onChange={(e) => setAbteilung(e.target.value)}>
                  <option value="">keine</option>
                  {abteilungen.map((a) => (
                    <option key={a.id} value={a.id} disabled={a.personenFest}>
                      {a.name}
                      {a.personenFest ? ' – gesperrt' : ''}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Eintragen als <span className="leise klein">in der Abteilung</span>
                <select
                  value={als}
                  onChange={(e) => setAls(e.target.value as typeof als)}
                  disabled={!abteilung && !wirksam.some((z) => z.abteilung)}
                >
                  <option value="beauftragt">Beauftragte</option>
                  <option value="stellvertretung">Stellvertretung</option>
                </select>
              </label>
            </>
          )}
        </div>
        {gesperrt.length > 0 && (
          <p className="leise klein">
            <strong>Gesperrt: {gesperrt.map((a) => a.name).join(', ')}.</strong> Dort haben Azubis
            Einsätze, für die du nicht zuständig bist. Die Personen dort ändert, wer alle diese
            Azubis verwaltet.
          </p>
        )}
      </fieldset>

      {!suche && (
        <p className="hinweis" role="note">
          <strong>Die Suche in Microsoft ist nicht eingerichtet.</strong> Gib deshalb zu jedem Namen
          den Microsoft-Anmeldenamen mit an. Nur den Namen eingeben geht, sobald der Betreiber die
          Suche einschaltet.{' '}
          <HandbuchLink kapitel="mehrere-konten">Mehrere Konten anlegen</HandbuchLink>
        </p>
      )}

      <label className="mehrere-text">
        {suche
          ? 'Personen – eine je Zeile: der Name genügt'
          : 'Personen – eine je Zeile: Name und Microsoft-Anmeldename'}
        <textarea
          rows={6}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setErgebnis(null);
          }}
          placeholder={
            suche
              ? 'Anna Azubi\nBen Beispiel'
              : 'Anna Azubi; anna.azubi@firma.de\nBen Beispiel; ben.beispiel@firma.de'
          }
          spellCheck={false}
          autoCapitalize="none"
        />
      </label>
      <p className="leise klein">
        {suche
          ? 'Das Portal sucht jeden Namen in Microsoft Entra. Steht eine Adresse dabei, wird nicht gesucht. '
          : 'Trennen mit Semikolon, Komma oder Tabulator – Spalten aus Excel lassen sich direkt einfügen. '}
        Höchstens {HOECHST} Personen auf einmal. Es wird keine E-Mail verschickt.
      </p>
      {zuViele && (
        <p className="hinweis fehler" role="alert">
          Das sind {zeilen.length} Personen – höchstens {HOECHST} gehen auf einmal. Teile die Liste
          auf.
        </p>
      )}
      {suchFehler && (
        <p className="hinweis fehler" role="alert">
          {suchFehler} Trag die Adressen solange von Hand ein.
        </p>
      )}
      {fehler && (
        <p className="hinweis fehler" role="alert">
          {fehler}
        </p>
      )}

      {zeilen.length > 0 && !zuViele && (
        <>
          <div className="mehrere-kopf">
            <h3>Vorschau</h3>
            <p className="klein" aria-live="polite">
              <strong>
                {anzahl.neu === 1 ? '1 wird angelegt' : `${anzahl.neu} werden angelegt`}
              </strong>
              {weg > 0 && ` · ${weg} ${weg === 1 ? 'wird' : 'werden'} übersprungen`}
              {anzahl.dich > 0 && (
                <>
                  {' · '}
                  <strong className="warn-text">
                    {anzahl.dich === 1 ? '1 braucht dich' : `${anzahl.dich} brauchen dich`}
                  </strong>
                </>
              )}
            </p>
          </div>
          <div className="tabelle-rahmen">
            <table className="stapel mehrere-tabelle">
              <thead>
                <tr>
                  <th>Zeile</th>
                  <th>Name</th>
                  <th>Microsoft-Konto</th>
                  <th>Rolle</th>
                  {mitAbteilung && <th>Abteilung</th>}
                  <th>Stand</th>
                </tr>
              </thead>
              <tbody>
                {wirksam.map((z, i) => {
                  const s = stand[i];
                  const aus = s.art === 'weg';
                  return (
                    <tr
                      key={schluessel(z, i)}
                      className={
                        s.art === 'waehlen' || s.art === 'fehlt' ? 'braucht-dich' : undefined
                      }
                    >
                      <td data-label="Zeile" className="leise nur-breit">
                        {i + 1}
                      </td>
                      <td className="kopf mehrere-name">
                        <strong>{z.anzeigename || '(ohne Name)'}</strong>
                        {z.anzeigename !== z.name && z.name && (
                          <span className="leise klein"> (eingegeben: {z.name})</span>
                        )}
                      </td>
                      <td data-label="Microsoft-Konto">
                        {z.adresse ? (
                          z.adresse.toLowerCase()
                        ) : z.gefunden && z.gefunden.length > 1 ? (
                          <select
                            aria-label={`Microsoft-Konto von ${z.name}`}
                            value={z.w.konto ?? ''}
                            onChange={(e) => setze(z, { konto: e.target.value })}
                          >
                            <option value="" disabled>
                              Bitte wählen …
                            </option>
                            {z.gefunden.map((t) => (
                              <option key={t.anmeldename} value={t.anmeldename}>
                                {t.anmeldename}
                                {t.abteilung ? ` · ${t.abteilung}` : ''}
                              </option>
                            ))}
                          </select>
                        ) : z.gefunden?.length === 1 ? (
                          z.gefunden[0].anmeldename
                        ) : suche && !z.gefunden && !suchFehler ? (
                          <span className="leise">…</span>
                        ) : (
                          <input
                            type="email"
                            aria-label={`Microsoft-Anmeldename von ${z.name}`}
                            placeholder="Adresse eintragen"
                            value={z.w.konto ?? ''}
                            onChange={(e) => setze(z, { konto: e.target.value.trim() })}
                            autoCapitalize="none"
                          />
                        )}
                      </td>
                      <td data-label="Rolle">
                        <select
                          className="mehrere-rolle"
                          aria-label={`Rolle von ${z.name}`}
                          value={z.rolle}
                          disabled={aus}
                          onChange={(e) => setze(z, { rolle: e.target.value as Rolle })}
                        >
                          {waehlbar.map((r) => (
                            <option key={r} value={r}>
                              {ROLLE_TEXT[r]}
                            </option>
                          ))}
                        </select>
                      </td>
                      {mitAbteilung && (
                        <td data-label="Abteilung">
                          {z.rolle === 'beauftragter' ? (
                            <select
                              aria-label={`Abteilung von ${z.name}`}
                              value={z.abteilung}
                              disabled={aus}
                              onChange={(e) => setze(z, { abteilung: e.target.value })}
                            >
                              <option value="">keine</option>
                              {abteilungen.map((a) => (
                                <option key={a.id} value={a.id} disabled={a.personenFest}>
                                  {a.name}
                                  {a.personenFest ? ' – gesperrt' : ''}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="leise klein">nur für Beauftragte</span>
                          )}
                        </td>
                      )}
                      <td data-label="Stand">
                        <span>
                          <span
                            className={`pille ${s.art === 'neu' ? 'gruen' : s.art === 'weg' ? 'gelb' : s.art === 'fehler' || s.art === 'fehlt' ? 'rot' : s.art === 'waehlen' ? 'gelb' : 'grau'}`}
                          >
                            {s.text}
                          </span>
                          {s.zusatz && <span className="leise klein"> {s.zusatz}</span>}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="aktionen links">
            <button
              type="button"
              className="knopf"
              disabled={laeuft || gesendet || anzahl.neu === 0}
              onClick={() => void anlegen()}
            >
              {laeuft
                ? 'Wird angelegt …'
                : anzahl.neu === 1
                  ? '1 Konto anlegen'
                  : `${anzahl.neu} Konten anlegen`}
            </button>
            <button
              type="button"
              className="knopf schlicht"
              onClick={() => {
                setText('');
                setWahl({});
                setErgebnis(null);
              }}
            >
              Liste leeren
            </button>
          </div>
          <p className="leise klein">
            Zeilen, die übersprungen werden oder bei denen du noch nicht gewählt hast, werden nicht
            angelegt und bleiben stehen.
            {mitAbteilung && ' Konto und Abteilung werden zusammen gespeichert.'}{' '}
            {ich.rolle === 'ausbilder' && 'Für neue Azubis bist du gleich zuständig.'}
          </p>
        </>
      )}
    </div>
  );
}
