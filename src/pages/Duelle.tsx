import { Pfad } from '../pfad';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { Avatar } from '../avatar';
import { Ladefehler, melde } from '../dialoge';
import { HandbuchLink } from '../handbuchLink';
import { geheZu, Link, useUngespeichert } from '../router';
import { Pokal } from '../vault/pokale';
import { lesezeit } from './Lernspiele';

/**
 * Duelle im Game Vault: zwei Azubis desselben Berufs spielen dieselbe Runde (Zeit-Sprint oder Memory).
 * Freiwillig, nur unter denen, die mitmachen. Das Ergebnis sehen nur die zwei – danach ist das Duell gelöscht.
 */

type Spiel = 'sprint' | 'memory';
interface Ergebnis {
  punkte?: number;
  zuege?: number;
  ms?: number;
}
interface Duell {
  id: number;
  spiel: Spiel;
  spielName: string;
  feld: string;
  feldTitel: string;
  gegner: { id: number; name: string };
  herausgefordert: boolean;
  stand: 'einladung' | 'spielen' | 'laeuft' | 'warten' | 'ergebnis';
  restTage: number;
  ichGespielt: boolean;
  erGespielt: boolean;
  erAngenommen: boolean;
  ergebnis: {
    ich: Ergebnis | null;
    er: Ergebnis | null;
    ausgang: 'sieg' | 'gleich' | 'niederlage' | 'keiner';
    pokal: boolean;
  } | null;
}
interface Regeln {
  tropfen: number;
  maxOffen: number;
  fristTage: number;
  sekunden: number;
  paare: number;
}
interface Uebersicht {
  erlaubt: boolean;
  regal: boolean;
  dabei: boolean;
  offen?: number;
  mitspieler: {
    id: number;
    name: string;
    frei: boolean;
    grund: 'laeuft' | 'voll' | 'ichVoll' | null;
  }[];
  duelle: Duell[];
  felder: { id: string; titel: string }[];
  regeln: Regeln;
}

const vorname = (n: string) => n.split(' ')[0];
const tage = (n: number) =>
  n <= 0 ? 'heute letzter Tag' : n === 1 ? 'noch 1 Tag' : `noch ${n} Tage`;
const zeit = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function standText(d: Duell): string {
  if (d.stand === 'ergebnis') return 'Ergebnis ist da';
  if (d.stand === 'einladung') return `fordert dich heraus · ${tage(d.restTage)}`;
  if (d.stand === 'spielen')
    return d.erGespielt
      ? `${vorname(d.gegner.name)} hat schon gespielt · ${tage(d.restTage)}`
      : `du bist dran · ${tage(d.restTage)}`;
  if (d.stand === 'laeuft') return 'deine Runde läuft';
  return d.herausgefordert && !d.erAngenommen
    ? `noch nicht angenommen · ${tage(d.restTage)}`
    : `du hast gespielt · ${tage(d.restTage)}`;
}

// ---------- Übersicht ----------

export function Duelle() {
  const [d, setD] = useState<Uebersicht | null>(null);
  const [fehler, setFehler] = useState('');
  const [fehlerAktion, setFehlerAktion] = useState('');
  const [fehlerFordern, setFehlerFordern] = useState('');
  const [gefordert, setGefordert] = useState('');
  const [laeuft, setLaeuft] = useState(false);
  const [spiel, setSpiel] = useState<Spiel>('sprint');
  const [feld, setFeld] = useState('alle');
  const lade = useCallback(
    () => api<Uebersicht>('GET', '/api/duelle').then(setD, (e: Error) => setFehler(e.message)),
    [],
  );
  useEffect(() => {
    void lade();
  }, [lade]);
  if (fehler) return <Ladefehler titel="Duelle" text={fehler} />;
  if (!d) return <p className="leise">Lädt …</p>;

  const tu = (
    methode: string,
    pfad: string,
    body: unknown,
    ok: (x: Uebersicht & { neu?: number }) => void,
    wo: 'aktion' | 'fordern' = 'aktion',
    zurueck?: () => void,
  ) => {
    setLaeuft(true);
    setFehlerAktion('');
    setFehlerFordern('');
    setGefordert('');
    api<Uebersicht & { neu?: number }>(methode, pfad, body)
      .then(
        (x) => {
          if ('duelle' in x) setD(x);
          ok(x);
        },
        (e: Error) => {
          zurueck?.();
          (wo === 'fordern' ? setFehlerFordern : setFehlerAktion)(e.message);
        },
      )
      .finally(() => setLaeuft(false));
  };
  const einladungen = d.duelle.filter((x) => x.stand === 'einladung');
  const laufend = d.duelle.filter((x) => x.stand !== 'einladung');

  return (
    <>
      <Pfad
        schritte={[
          { zu: '/lernen', text: 'Lernen' },
          { zu: '/lernen/vault', text: 'Game Vault' },
        ]}
      />
      <h1>Duelle</h1>
      <p className="leise">
        Fordere andere Azubis aus deinem Ausbildungsberuf heraus. Ihr bekommt dieselbe Runde und
        spielt, wann ihr wollt. Das Ergebnis seht nur ihr zwei – danach ist das Duell gelöscht.{' '}
        <HandbuchLink kapitel="duelle">Duelle</HandbuchLink>
      </p>
      {!d.erlaubt ? (
        <p className="hinweis">Der Game Vault ist im Moment ausgeschaltet.</p>
      ) : !d.regal ? (
        <p className="hinweis">
          Für Duelle brauchst du ein Pflanzenregal – dorthin kommen die Pokale.{' '}
          <Link zu="/lernen/vault">Regal im Game Vault anlegen</Link>
        </p>
      ) : (
        <>
          {fehlerAktion && (
            <p className="hinweis fehler" role="alert">
              {fehlerAktion}
            </p>
          )}
          <section className="karte">
            <label className="haken">
              <input
                type="checkbox"
                checked={d.dabei}
                disabled={laeuft}
                onChange={(e) => {
                  const an = e.target.checked;
                  // der Haken folgt sofort; klappt es nicht, steht der alte Stand wieder da
                  setD({ ...d, dabei: an });
                  tu(
                    'PUT',
                    '/api/duelle/teilnahme',
                    { an },
                    () =>
                      melde(
                        an
                          ? 'Du machst bei Duellen mit.'
                          : 'Du machst nicht mehr mit. Deine Duelle sind gelöscht.',
                      ),
                    'aktion',
                    () => setD({ ...d, dabei: !an }),
                  );
                }}
              />
              Ich mache bei Duellen mit
            </label>
            <p className="leise klein">
              {d.dabei
                ? 'Andere aus deinem Beruf, die auch mitmachen, sehen dich und können dich herausfordern. Abschalten geht jederzeit – laufende Duelle sind dann gelöscht.'
                : 'Du machst gerade nicht mit. Niemand kann dich herausfordern, und du siehst keine anderen.'}
            </p>
          </section>

          {d.dabei && (
            <>
              {einladungen.map((x) => (
                <section
                  key={x.id}
                  className="karte duell-einladung"
                  aria-label={`Herausforderung von ${x.gegner.name}`}
                >
                  <div className="duell-wer">
                    <Avatar name={x.gegner.name} />
                    <div>
                      <strong>{vorname(x.gegner.name)} fordert dich heraus</strong>
                      <div className="leise klein">
                        {x.spielName} · {x.feldTitel} · {tage(x.restTage)}
                      </div>
                    </div>
                  </div>
                  <p className="aktionen links">
                    <button
                      type="button"
                      className="knopf"
                      disabled={laeuft}
                      onClick={() =>
                        tu('POST', `/api/duelle/${x.id}/annehmen`, {}, () =>
                          geheZu(`/lernen/vault/duelle/${x.id}`),
                        )
                      }
                    >
                      Duell annehmen
                    </button>
                    <button
                      type="button"
                      className="knopf schlicht"
                      disabled={laeuft}
                      onClick={() =>
                        tu('DELETE', `/api/duelle/${x.id}`, undefined, () =>
                          melde(
                            `Abgelehnt. ${vorname(x.gegner.name)} sieht nur, dass das Duell nicht stattfindet.`,
                          ),
                        )
                      }
                    >
                      Duell ablehnen
                    </button>
                  </p>
                </section>
              ))}

              <section className="karte">
                <h2>Deine Duelle</h2>
                {laufend.length === 0 ? (
                  <p className="leise">Gerade läuft kein Duell.</p>
                ) : (
                  <ul className="duell-liste">
                    {laufend.map((x) => (
                      <li key={x.id}>
                        <div className="duell-wer">
                          <Avatar name={x.gegner.name} />
                          <div>
                            <strong>gegen {vorname(x.gegner.name)}</strong>
                            <div className="leise klein">
                              {x.spielName} · {x.feldTitel} · {standText(x)}
                            </div>
                          </div>
                        </div>
                        {x.stand === 'ergebnis' ? (
                          <Link zu={`/lernen/vault/duelle/${x.id}`} className="knopf klein">
                            Ergebnis ansehen
                          </Link>
                        ) : x.stand === 'spielen' ? (
                          <Link zu={`/lernen/vault/duelle/${x.id}`} className="knopf klein">
                            Runde spielen
                          </Link>
                        ) : x.herausgefordert && !x.erAngenommen && !x.ichGespielt ? (
                          <button
                            type="button"
                            className="knopf klein schlicht"
                            disabled={laeuft}
                            onClick={() =>
                              tu('DELETE', `/api/duelle/${x.id}`, undefined, () =>
                                melde('Herausforderung zurückgezogen.'),
                              )
                            }
                          >
                            Herausforderung zurückziehen
                          </button>
                        ) : (
                          <span className="pille grau">wartet auf {vorname(x.gegner.name)}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="leise klein">
                  Höchstens {d.regeln.maxOffen} Duelle gleichzeitig. Wer nicht innerhalb von{' '}
                  {d.regeln.fristTage} Tagen spielt, verliert nichts – das Duell verfällt.
                </p>
              </section>

              <section className="karte">
                <h2>Jemanden herausfordern</h2>
                <p className="leise">Nur Azubis aus deinem Beruf, die auch mitmachen.</p>
                <div className="filter" role="group" aria-label="Spiel wählen">
                  {(['sprint', 'memory'] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      className="knopf schlicht"
                      aria-pressed={spiel === s}
                      onClick={() => setSpiel(s)}
                    >
                      {s === 'sprint' ? 'Zeit-Sprint' : 'Memory'}
                    </button>
                  ))}
                </div>
                <p className="leise klein">
                  {spiel === 'sprint'
                    ? `Dieselben Fragen für beide. Wer in ${d.regeln.sekunden} Sekunden mehr richtig hat, gewinnt.`
                    : `Dasselbe Feld mit ${d.regeln.paare} Paaren für beide. Wer weniger Züge braucht, gewinnt – bei Gleichstand entscheidet die Zeit.`}
                </p>
                <label className="spiel-feld">
                  Themenfeld
                  <select value={feld} onChange={(e) => setFeld(e.target.value)}>
                    <option value="alle">Alle Themenfelder</option>
                    {d.felder.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.titel}
                      </option>
                    ))}
                  </select>
                </label>
                {gefordert && (
                  <p className="hinweis gut" role="status">
                    {gefordert}
                  </p>
                )}
                {fehlerFordern && (
                  <p className="hinweis fehler" role="alert">
                    {fehlerFordern}
                  </p>
                )}
                {d.mitspieler.length === 0 ? (
                  <p className="leise">Gerade macht sonst niemand aus deinem Beruf mit.</p>
                ) : (
                  <ul className="duell-liste">
                    {d.mitspieler.map((m) => (
                      <li key={m.id}>
                        <div className="duell-wer">
                          <Avatar name={m.name} />
                          <strong>{m.name}</strong>
                        </div>
                        {m.frei ? (
                          <button
                            type="button"
                            className="knopf klein schlicht"
                            disabled={laeuft}
                            onClick={() =>
                              tu(
                                'POST',
                                '/api/duelle',
                                { gegen: m.id, spiel, feld },
                                () =>
                                  setGefordert(
                                    `${vorname(m.name)} ist zu ${spiel === 'memory' ? 'einem Memory' : 'einem Zeit-Sprint'} herausgefordert und bekommt eine Nachricht in der Glocke. Du kannst deine Runde schon spielen.`,
                                  ),
                                'fordern',
                              )
                            }
                          >
                            {vorname(m.name)} herausfordern
                          </button>
                        ) : (
                          <span className="pille grau">
                            {m.grund === 'laeuft'
                              ? 'Duell läuft schon'
                              : m.grund === 'voll'
                                ? `hat ${d.regeln.maxOffen} Duelle offen`
                                : `du hast ${d.regeln.maxOffen} Duelle offen`}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="karte">
                <h2>Was es gibt</h2>
                <ul className="punkte">
                  <li>
                    Fürs Mitmachen bekommt ihr beide <strong>{d.regeln.tropfen} Tropfen</strong>,
                    sobald ihr beide gespielt habt – egal, wie es ausgeht.
                  </li>
                  <li>Wer gewinnt, bekommt einen Pokal fürs Regal. Bei Gleichstand beide.</li>
                  <li>
                    Ausbilder, Beauftragte und Admin sehen nichts davon. Es gibt keine Liste
                    vergangener Duelle und keine Rangliste.
                  </li>
                </ul>
              </section>
            </>
          )}
        </>
      )}
    </>
  );
}

// ---------- Runde spielen ----------

interface MemoryKarte {
  paar: string;
  art: 'begriff' | 'erklaerung';
  text: string;
}
interface Frage {
  erklaerung: string;
  optionen: string[];
  richtig: string;
}

function MemoryRunde({
  karten,
  onFertig,
}: {
  karten: MemoryKarte[];
  onFertig: (zuege: number[][]) => void;
}) {
  const [offen, setOffen] = useState<number[]>([]);
  const [gefunden, setGefunden] = useState<string[]>([]);
  const [zuege, setZuege] = useState<number[][]>([]);
  const [hinweis, setHinweis] = useState('');
  const uhr = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(uhr.current), []);
  const paare = karten.length / 2;
  const dreh = (i: number) => {
    if (gefunden.includes(karten[i].paar)) return;
    // eine offene Karte noch einmal antippen tut nichts – außer zwei liegen offen: dann beginnt mit ihr der nächste Zug
    if (offen.length < 2 && offen.includes(i)) return;
    const vorher = offen.length === 2 ? [] : offen;
    if (offen.length === 2) window.clearTimeout(uhr.current);
    const neu = [...vorher, i];
    if (neu.length < 2) {
      setOffen(neu);
      setHinweis('');
      return;
    }
    const [a, b] = [karten[neu[0]], karten[neu[1]]];
    const alle = [...zuege, neu];
    setZuege(alle);
    if (a.paar === b.paar && a.art !== b.art) {
      const g = [...gefunden, a.paar];
      setGefunden(g);
      setOffen([]);
      setHinweis(`Paar gefunden: ${a.art === 'begriff' ? a.text : b.text}.`);
      if (g.length === paare) onFertig(alle);
      return;
    }
    setOffen(neu);
    setHinweis('Kein Paar – merk dir, wo die Karten liegen.');
    uhr.current = window.setTimeout(() => setOffen([]), lesezeit(a.text, b.text));
  };
  return (
    <>
      <p className="vault-marken">
        <span className="pille grau">
          {gefunden.length} von {paare} Paaren
        </span>
        <span className="pille grau">{zuege.length} Züge</span>
      </p>
      <p className="nur-vorleser" role="status">
        {hinweis}
      </p>
      <div className="memory-feld">
        {karten.map((k, i) => {
          const weg = gefunden.includes(k.paar);
          const auf = weg || offen.includes(i);
          return (
            <button
              key={i}
              type="button"
              className={`memory-karte${auf ? ' auf' : ''}${weg ? ' weg' : ''}`}
              onClick={() => dreh(i)}
              aria-disabled={weg}
              aria-label={
                auf
                  ? `${k.art === 'begriff' ? 'Begriff' : 'Erklärung'}: ${k.text}`
                  : `Verdeckte Karte ${i + 1}`
              }
            >
              {auf ? (
                <>
                  <span className="memory-art">
                    {k.art === 'begriff' ? 'Begriff' : 'Erklärung'}
                  </span>
                  <span className={k.art === 'begriff' ? 'memory-begriff' : ''}>{k.text}</span>
                </>
              ) : (
                <span className="memory-ruecken" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
    </>
  );
}

function SprintRunde({
  fragen,
  sekunden,
  onFertig,
}: {
  fragen: Frage[];
  sekunden: number;
  onFertig: (antworten: string[]) => void;
}) {
  const [rest, setRest] = useState(sekunden);
  const [antworten, setAntworten] = useState<string[]>([]);
  const [rueck, setRueck] = useState<{ ok: boolean; text: string } | null>(null);
  const stand = useRef<string[]>([]);
  const fertig = useRef(false);
  const ende = useCallback(() => {
    if (fertig.current) return;
    fertig.current = true;
    onFertig(stand.current);
  }, [onFertig]);
  useEffect(() => {
    const start = Date.now();
    const uhr = window.setInterval(() => {
      const r = sekunden - Math.floor((Date.now() - start) / 1000);
      if (r <= 0) {
        window.clearInterval(uhr);
        ende();
      } else setRest(r);
    }, 250);
    return () => window.clearInterval(uhr);
  }, [sekunden, ende]);
  const nr = antworten.length;
  const frage = fragen[nr];
  const richtig = antworten.filter((a, i) => a === fragen[i].richtig).length;
  const waehle = (b: string) => {
    const neu = [...stand.current, b];
    stand.current = neu;
    setAntworten(neu);
    const ok = b === frage.richtig;
    setRueck({ ok, text: ok ? 'Richtig!' : `Gesucht war: ${frage.richtig}` });
    if (neu.length >= fragen.length) ende();
  };
  if (!frage) return <p className="leise">Alle Fragen beantwortet – einen Moment …</p>;
  return (
    <section className="karte sprint" aria-label="Sprint läuft">
      <div className="sprint-stand">
        <span>
          <strong>{richtig}</strong> richtig
        </span>
        <span className={`sprint-uhr${rest <= 10 ? ' knapp' : ''}`}>{rest} s</span>
      </div>
      <div className="balken">
        <span style={{ width: `${(rest / sekunden) * 100}%` }} />
      </div>
      <p className="sprint-frage">{frage.erklaerung}</p>
      <div className="sprint-optionen">
        {frage.optionen.map((o) => (
          <button
            key={`${nr}-${o}`}
            type="button"
            className="knopf schlicht"
            onClick={() => waehle(o)}
          >
            {o}
          </button>
        ))}
      </div>
      <p className={`klein sprint-rueck${rueck && !rueck.ok ? ' falsch' : ''}`} role="status">
        {rueck?.text ?? ''}
      </p>
    </section>
  );
}

function Ergebnisansicht({
  d,
  onRevanche,
  laeuft,
}: {
  d: Duell;
  onRevanche: () => void;
  laeuft: boolean;
}) {
  const e = d.ergebnis;
  if (!e) return null;
  const er = vorname(d.gegner.name);
  const sprint = d.spiel === 'sprint';
  const titel =
    e.ausgang === 'sieg'
      ? 'Du hast gewonnen!'
      : e.ausgang === 'gleich'
        ? 'Gleichstand'
        : e.ausgang === 'niederlage'
          ? `Diesmal war ${er} vorn`
          : 'Keiner hat gewonnen';
  const text =
    e.ausgang === 'gleich'
      ? 'Ihr seid gleich gut – beide bekommen einen Pokal.'
      : e.ausgang === 'niederlage'
        ? 'Kein Problem: Die Tropfen fürs Mitmachen hast du trotzdem. Unter „Üben“ kannst du die Begriffe wiederholen.'
        : e.ausgang === 'keiner'
          ? 'Keiner von euch hat die Runde geschafft. Die Tropfen fürs Mitmachen gibt es trotzdem.'
          : sprint
            ? 'Stark gespielt.'
            : 'Gutes Gedächtnis.';
  const wert = (x: Ergebnis | null) =>
    sprint ? String(x?.punkte ?? 0) : x?.zuege !== undefined ? String(x.zuege) : '–';
  return (
    <>
      <section className="karte duell-ergebnis" role="status">
        <div className={`duell-tafel${sprint ? ' zwei' : ''}`}>
          <span />
          <strong className="leise klein">{sprint ? 'richtig' : 'Züge'}</strong>
          {!sprint && <strong className="leise klein">Zeit</strong>}
          <span className="duell-wer">
            <span className="avatar" aria-hidden="true">
              Du
            </span>
            Du
          </span>
          <strong className="duell-zahl">{wert(e.ich)}</strong>
          {!sprint && <span>{e.ich?.ms !== undefined ? zeit(e.ich.ms) : 'nicht beendet'}</span>}
          <span className="duell-wer">
            <Avatar name={d.gegner.name} />
            {er}
          </span>
          <strong className="duell-zahl">{wert(e.er)}</strong>
          {!sprint && <span>{e.er?.ms !== undefined ? zeit(e.er.ms) : 'nicht beendet'}</span>}
        </div>
        <p className="duell-titel">
          <strong>{titel}</strong>
          <span className="leise">{text}</span>
        </p>
      </section>
      {e.pokal && (
        <section className="hinweis gut duell-pokal">
          <Pokal spiel={d.spiel} />
          <span>
            <strong>{sprint ? 'Sprint-Pokal' : 'Memory-Pokal'} fürs Regal</strong>
            <br />
            Er steht ab jetzt in deinem <Link zu="/lernen/vault/regal">Pflanzenregal</Link>.
          </span>
        </section>
      )}
      <p className="leise klein">
        Dieses Ergebnis siehst nur du und {er}. Wenn ihr es beide angesehen habt, ist das Duell
        gelöscht.
      </p>
      <p className="aktionen links">
        <button type="button" className="knopf" disabled={laeuft} onClick={onRevanche}>
          Revanche anbieten
        </button>
        <Link zu="/lernen/vault/duelle" className="knopf schlicht">
          Zu den Duellen
        </Link>
      </p>
    </>
  );
}

export function DuellSpielen({ id }: { id: string }) {
  const [d, setD] = useState<Duell | null>(null);
  const [fehler, setFehler] = useState('');
  const [fehlerAktion, setFehlerAktion] = useState('');
  const [laeuft, setLaeuft] = useState(false);
  const [runde, setRunde] = useState<{
    spiel: Spiel;
    sekunden: number;
    karten: MemoryKarte[];
    fragen: Frage[];
    tropfen: number;
  } | null>(null);
  const [eigenes, setEigenes] = useState<string>('');
  const gesehen = useRef(false);
  useUngespeichert(!!runde);

  useEffect(() => {
    setD(null);
    setRunde(null);
    setEigenes('');
    gesehen.current = false;
    api<Duell>('GET', `/api/duelle/${encodeURIComponent(id)}`).then(setD, (e: Error) =>
      setFehler(e.message),
    );
  }, [id]);
  // Ergebnis angesehen: Haben es beide gesehen, löscht das Portal das Duell
  useEffect(() => {
    if (d?.stand === 'ergebnis' && !gesehen.current) {
      gesehen.current = true;
      api('POST', `/api/duelle/${d.id}/gesehen`, {}).catch(() => undefined);
    }
  }, [d]);

  const fertig = useCallback(
    (body: unknown, text: string) => {
      setRunde(null);
      setEigenes(text);
      api<Duell>('POST', `/api/duelle/${id}/ergebnis`, body).then(setD, (e: Error) =>
        setFehlerAktion(e.message),
      );
    },
    [id],
  );
  const memoryFertig = useCallback(
    (zuege: number[][]) => fertig({ zuege }, `Alle Paare in ${zuege.length} Zügen gefunden.`),
    [fertig],
  );
  const sprintFertig = useCallback(
    (antworten: string[]) => {
      const n = runde ? antworten.filter((a, i) => a === runde.fragen[i]?.richtig).length : 0;
      fertig({ antworten }, `${n} richtig in ${runde?.sekunden ?? 60} Sekunden.`);
    },
    [fertig, runde],
  );

  if (fehler) return <Ladefehler titel="Duell" text={fehler} />;
  if (!d) return <p className="leise">Lädt …</p>;
  const er = vorname(d.gegner.name);

  const starte = () => {
    setLaeuft(true);
    setFehlerAktion('');
    api<NonNullable<typeof runde>>('POST', `/api/duelle/${d.id}/start`, {})
      .then(setRunde, (e: Error) => setFehlerAktion(e.message))
      .finally(() => setLaeuft(false));
  };
  const revanche = () => {
    setLaeuft(true);
    setFehlerAktion('');
    api<{ neu: number }>('POST', '/api/duelle', {
      gegen: d.gegner.id,
      spiel: d.spiel,
      feld: d.feld,
    }).then(
      (x) => {
        melde(`${er} ist zur Revanche herausgefordert.`);
        geheZu(`/lernen/vault/duelle/${x.neu}`);
      },
      (e: Error) => {
        setFehlerAktion(e.message);
        setLaeuft(false);
      },
    );
  };

  return (
    <>
      <Pfad
        schritte={[
          { zu: '/lernen', text: 'Lernen' },
          { zu: '/lernen/vault', text: 'Game Vault' },
          { zu: '/lernen/vault/duelle', text: 'Duelle' },
        ]}
      />
      <h1>
        {d.spiel === 'memory' ? 'Memory-Duell' : 'Duell'} gegen {er}
      </h1>
      {fehlerAktion && (
        <p className="hinweis fehler" role="alert">
          {fehlerAktion}
        </p>
      )}
      {runde ? (
        runde.spiel === 'memory' ? (
          <MemoryRunde karten={runde.karten} onFertig={memoryFertig} />
        ) : (
          <SprintRunde fragen={runde.fragen} sekunden={runde.sekunden} onFertig={sprintFertig} />
        )
      ) : d.stand === 'ergebnis' ? (
        <Ergebnisansicht d={d} onRevanche={revanche} laeuft={laeuft} />
      ) : d.stand === 'einladung' || d.stand === 'spielen' ? (
        <>
          <div className="duell-gegen" aria-hidden="true">
            <span className="duell-gross">
              <span className="avatar">Du</span>
              Du
            </span>
            <strong className="leise">gegen</strong>
            <span className="duell-gross">
              <Avatar name={d.gegner.name} />
              {er}
            </span>
          </div>
          <ul className="punkte karte">
            <li>
              {d.spielName}
              {d.spiel === 'sprint' ? ', 60 Sekunden' : ', 6 Paare'} · {d.feldTitel}
            </li>
            <li>
              {d.spiel === 'sprint'
                ? 'Ihr bekommt beide dieselben Fragen.'
                : 'Ihr bekommt beide dasselbe Feld. Weniger Züge gewinnen, bei Gleichstand die schnellere Zeit.'}
            </li>
            <li>
              {d.erGespielt
                ? `${er} hat schon gespielt – das Ergebnis siehst du, sobald du fertig bist.`
                : `${er} hat noch nicht gespielt – das Ergebnis seht ihr, wenn ihr beide fertig seid.`}
            </li>
            <li>
              Einmal gestartet, zählt die Runde. Lässt du sie liegen, zählt sie als nicht beendet.
            </li>
          </ul>
          <p className="aktionen links">
            <button type="button" className="knopf" disabled={laeuft} onClick={starte}>
              {d.spiel === 'sprint' ? 'Sprint starten' : 'Memory starten'}
            </button>
            {d.stand === 'einladung' && (
              <button
                type="button"
                className="knopf schlicht"
                disabled={laeuft}
                onClick={() =>
                  api('DELETE', `/api/duelle/${d.id}`).then(
                    () => {
                      melde(`Abgelehnt. ${er} sieht nur, dass das Duell nicht stattfindet.`);
                      geheZu('/lernen/vault/duelle');
                    },
                    (e: Error) => setFehlerAktion(e.message),
                  )
                }
              >
                Duell ablehnen
              </button>
            )}
          </p>
        </>
      ) : (
        <section className="karte" role="status">
          <h2>
            {eigenes
              ? 'Deine Runde ist gespielt'
              : d.stand === 'laeuft'
                ? 'Deine Runde wurde gestartet'
                : 'Du hast schon gespielt'}
          </h2>
          {eigenes && <p className="sprint-ergebnis">{eigenes}</p>}
          {d.stand === 'laeuft' && !eigenes && (
            <p>
              Die Runde ist nicht zu Ende gespielt worden. Sie zählt als nicht beendet, sobald ihre
              Zeit um ist.
            </p>
          )}
          <p className="leise">
            Jetzt ist {er} dran ({tage(d.restTage)}). Sobald {er} gespielt hat, siehst du das
            Ergebnis unter „Duelle“ – und die Glocke sagt Bescheid.
          </p>
          <p className="hinweis gut">
            Fürs Mitmachen gibt es 3 Tropfen, sobald ihr beide gespielt habt – egal, wie es ausgeht.
          </p>
          <p className="aktionen links">
            <Link zu="/lernen/vault/duelle" className="knopf schlicht">
              Zu den Duellen
            </Link>
          </p>
        </section>
      )}
    </>
  );
}
