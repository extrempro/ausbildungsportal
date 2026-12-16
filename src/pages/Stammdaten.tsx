import { AbteilungenBereich } from '../abteilungen';
import { melde, rueckfrage } from '../dialoge';
import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api, datum } from '../api';
import { Link, useEingaben } from '../router';
import type { Beruf, Berufsschule, Firmentermin, Stammdaten as Daten } from '../api';
import { HandbuchLink } from '../handbuchLink';

type Meldung = { text: string; fehler: boolean } | null;

function Zeile({ m }: { m: Meldung }) {
  if (!m) return null;
  return (
    <p className={`hinweis ${m.fehler ? 'fehler' : 'gut'}`} role={m.fehler ? 'alert' : 'status'}>
      {m.text}
    </p>
  );
}

/** Lerninhalte für alle Berufe: ein Paket, das jeder Azubi unter „Lernen“ zum Lesen sieht (z. B. Anleitungen zum Arbeiten und zur Prüfung). */
function LernAllgemein({ pakete, gewaehlt, onFertig }: { pakete: Daten['lernpakete']; gewaehlt: string | null; onFertig: (text: string) => Promise<void> }) {
  const [fehler, setFehler] = useState('');
  const [laeuft, setLaeuft] = useState(false);
  const fehlt = !!gewaehlt && !pakete.some((p) => p.id === gewaehlt);
  async function speichere(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const paket = String(new FormData(e.currentTarget).get('paket') ?? '') || null;
    setFehler('');
    setLaeuft(true);
    try {
      await api('PUT', '/api/stammdaten/lern-allgemein', { paket });
      await onFertig(paket ? 'Lerninhalte für alle Berufe gespeichert.' : 'Lerninhalte für alle Berufe ausgeschaltet.');
    } catch (f) {
      setFehler(f instanceof Error ? f.message : 'Das hat nicht geklappt.');
    } finally {
      setLaeuft(false);
    }
  }
  return (
    <form className="reihe lern-allgemein" key={gewaehlt ?? ''} onSubmit={speichere}>
      <label className="ganz">
        Lerninhalte für alle Berufe
        <select name="paket" defaultValue={gewaehlt ?? ''} disabled={pakete.length === 0 && !gewaehlt}>
          <option value="">{pakete.length === 0 && !gewaehlt ? '– nicht verfügbar –' : '– aus –'}</option>
          {pakete.map((p) => (
            <option key={p.id} value={p.id}>
              {p.titel}
            </option>
          ))}
          {fehlt && <option value={gewaehlt!}>{gewaehlt} (Inhalte fehlen auf dem Server)</option>}
        </select>
        <span className="leise klein">
          Dieses Lernmodul sehen <strong>alle Azubis</strong> unter „Lernen“ – zusätzlich zum Lernmodul ihres Berufs und nur zum Lesen, ohne Ampel und Abzeichen. Gedacht für Anleitungen, die für jeden Beruf gelten, zum Beispiel zum Arbeiten und zur Prüfung.{' '}
          {pakete.length === 0 && !gewaehlt && 'Auswählen lässt es sich, sobald Lerninhalte auf dem Server liegen. '}
          <HandbuchLink kapitel="lern-allgemein">Lerninhalte für alle Berufe</HandbuchLink>
        </span>
      </label>
      {fehler && (
        <p className="hinweis fehler ganz" role="alert">
          {fehler}
        </p>
      )}
      <p className="aktionen ganz">
        <button className="knopf schlicht" disabled={laeuft || (pakete.length === 0 && !gewaehlt)}>
          Auswahl speichern
        </button>
      </p>
    </form>
  );
}

function BerufFormular({ beruf, pakete, onFertig }: { beruf?: Beruf; pakete: Daten['lernpakete']; onFertig: (text: string) => Promise<void> }) {
  const eingaben = useEingaben();
  const [fehler, setFehler] = useState('');
  const sende = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const body = { bezeichnung: f.get('bezeichnung'), fachrichtung: f.get('fachrichtung'), regeldauerMonate: f.get('regeldauer'), lernpaket: f.get('lernpaket') || null };
    try {
      if (beruf) await api('PATCH', `/api/stammdaten/berufe/${beruf.id}`, body);
      else await api('POST', '/api/stammdaten/berufe', body);
      if (!beruf) form.reset();
      eingaben.gespeichert();
      setFehler('');
      await onFertig(beruf ? 'Beruf gespeichert.' : 'Beruf angelegt.');
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Fehler');
    }
  };
  const loesche = async () => {
    if (!beruf || !(await rueckfrage(`Beruf „${beruf.bezeichnung}“ für das ganze Portal löschen?\n\nEr steht dann auch anderen Ausbildern nicht mehr zur Auswahl.`, { ja: 'Beruf löschen', gefahr: true }))) return;
    try {
      await api('DELETE', `/api/stammdaten/berufe/${beruf.id}`);
      await onFertig('Beruf gelöscht.');
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Fehler');
    }
  };
  return (
    <form className="reihe" onSubmit={sende} onInput={eingaben.merke}>
      <label>
        Bezeichnung
        <input name="bezeichnung" defaultValue={beruf?.bezeichnung} maxLength={150} placeholder="z. B. Fachinformatiker/-in" required />
      </label>
      <label>
        Fachrichtung (falls vorhanden)
        <input name="fachrichtung" defaultValue={beruf?.fachrichtung} maxLength={100} placeholder="z. B. Systemintegration" />
      </label>
      <label>
        Regeldauer in Monaten
        <input name="regeldauer" type="number" min={12} max={60} step={1} defaultValue={beruf?.regeldauer_monate ?? 36} list="regeldauern" required />
      </label>
      <label>
        Lernmodul
        <select name="lernpaket" defaultValue={beruf?.lernpaket ?? ''} disabled={pakete.length === 0 && !beruf?.lernpaket}>
          <option value="">{pakete.length === 0 && !beruf?.lernpaket ? '– nicht verfügbar –' : '– aus –'}</option>
          {pakete.map((p) => (
            <option key={p.id} value={p.id}>
              {p.titel} ({p.themenfelder} Themenfelder{p.fehler > 0 ? `, ${p.fehler} Fehler` : ''})
            </option>
          ))}
          {beruf?.lernpaket && !pakete.some((p) => p.id === beruf.lernpaket) && <option value={beruf.lernpaket}>{beruf.lernpaket} (Inhalte fehlen auf dem Server)</option>}
        </select>
      </label>
      <div className="aktionen links">
        <button className={beruf ? 'knopf schlicht' : 'knopf'}>{beruf ? 'Beruf speichern' : 'Beruf anlegen'}</button>
        {beruf && (
          <button type="button" className="knopf schlicht gefahr" onClick={() => void loesche()}>
            Beruf löschen
          </button>
        )}
      </div>
      {fehler && (
        <p className="hinweis fehler ganz" role="alert">
          {fehler}
        </p>
      )}
    </form>
  );
}

function SchulFormular({ schule, daten, onFertig }: { schule?: Berufsschule; daten: Daten; onFertig: (text: string) => Promise<void> }) {
  const eingaben = useEingaben();
  const [fehler, setFehler] = useState('');
  const sende = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const body = { name: f.get('name'), ort: f.get('ort'), bundesland: f.get('bundesland'), form: f.get('form') };
    try {
      if (schule) await api('PATCH', `/api/stammdaten/berufsschulen/${schule.id}`, body);
      else await api('POST', '/api/stammdaten/berufsschulen', body);
      if (!schule) form.reset();
      eingaben.gespeichert();
      setFehler('');
      await onFertig(schule ? 'Berufsschule gespeichert.' : 'Berufsschule angelegt.');
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Fehler');
    }
  };
  const loesche = async () => {
    if (!schule || !(await rueckfrage(`Berufsschule „${schule.name}“ für das ganze Portal löschen?\n\nSie steht dann auch anderen Ausbildern nicht mehr zur Auswahl.`, { ja: 'Berufsschule löschen', gefahr: true }))) return;
    try {
      await api('DELETE', `/api/stammdaten/berufsschulen/${schule.id}`);
      await onFertig('Berufsschule gelöscht.');
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Fehler');
    }
  };
  return (
    <form className="reihe" onSubmit={sende} onInput={eingaben.merke}>
      <label>
        Name
        <input name="name" defaultValue={schule?.name} maxLength={150} required />
      </label>
      <label>
        Ort
        <input name="ort" defaultValue={schule?.ort} maxLength={100} />
      </label>
      <label>
        Bundesland (für die Ferien)
        <select name="bundesland" defaultValue={schule?.bundesland ?? daten.betrieb.bundesland} required>
          <option value="">– bitte wählen –</option>
          {daten.bundeslaender.map((b) => (
            <option key={b.kuerzel} value={b.kuerzel}>
              {b.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Unterricht
        <select name="form" defaultValue={schule?.form ?? 'block'}>
          <option value="block">Blockunterricht</option>
          <option value="teilzeit">Teilzeit (feste Wochentage)</option>
        </select>
      </label>
      <div className="aktionen links">
        <button className={schule ? 'knopf schlicht' : 'knopf'}>{schule ? 'Berufsschule speichern' : 'Berufsschule anlegen'}</button>
        {schule && (
          <button type="button" className="knopf schlicht gefahr" onClick={() => void loesche()}>
            Berufsschule löschen
          </button>
        )}
      </div>
      {fehler && (
        <p className="hinweis fehler ganz" role="alert">
          {fehler}
        </p>
      )}
    </form>
  );
}

function FirmenterminFormular({ termin, onFertig }: { termin?: Firmentermin; onFertig: (text: string) => Promise<void> }) {
  const eingaben = useEingaben();
  const [fehler, setFehler] = useState('');
  const sende = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const body = { titel: f.get('titel'), von: f.get('von'), bis: f.get('bis'), hinweis: f.get('hinweis') };
    try {
      if (termin) await api('PATCH', `/api/stammdaten/firmentermine/${termin.id}`, body);
      else await api('POST', '/api/stammdaten/firmentermine', body);
      if (!termin) form.reset();
      eingaben.gespeichert();
      setFehler('');
      await onFertig(termin ? 'Firmentermin gespeichert.' : 'Firmentermin angelegt.');
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Fehler');
    }
  };
  const loesche = async () => {
    if (!termin || !(await rueckfrage(`Firmentermin „${termin.titel}“ löschen?\n\nEr verschwindet für alle aus dem Ausbildungsplan und dem Jahreskalender.`, { ja: 'Firmentermin löschen', gefahr: true }))) return;
    try {
      await api('DELETE', `/api/stammdaten/firmentermine/${termin.id}`);
      await onFertig('Firmentermin gelöscht.');
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Fehler');
    }
  };
  return (
    <form className="reihe" onSubmit={sende} onInput={eingaben.merke}>
      <label>
        Titel
        <input name="titel" defaultValue={termin?.titel} maxLength={100} placeholder="z. B. Betrieb geschlossen" required />
      </label>
      <label>
        Erster Tag
        <input name="von" type="date" defaultValue={termin?.von} required />
      </label>
      <label>
        Letzter Tag (leer = nur ein Tag)
        <input name="bis" type="date" defaultValue={termin && termin.bis !== termin.von ? termin.bis : ''} />
      </label>
      <label className="ganz">
        Hinweis (freiwillig)
        <input name="hinweis" defaultValue={termin?.hinweis} maxLength={200} placeholder="z. B. Notdienst über die Zentrale" />
      </label>
      <div className="aktionen links ganz">
        <button className={termin ? 'knopf schlicht' : 'knopf'}>{termin ? 'Firmentermin speichern' : 'Firmentermin anlegen'}</button>
        {termin && (
          <button type="button" className="knopf schlicht gefahr" onClick={() => void loesche()}>
            Firmentermin löschen
          </button>
        )}
      </div>
      {fehler && (
        <p className="hinweis fehler ganz" role="alert">
          {fehler}
        </p>
      )}
    </form>
  );
}

/** Eine Klasse an der Berufsschule: Name und – wenn es hilft – der Beruf. An ihr hängen die Schulblöcke (Planung → Schulblöcke). */
function KlasseFormular({ klasse, schuleId, daten, onFertig }: { klasse?: Daten['klassen'][number]; schuleId: number; daten: Daten; onFertig: (text: string) => Promise<void> }) {
  const eingaben = useEingaben();
  const [fehler, setFehler] = useState('');
  const sende = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const body = { berufsschuleId: schuleId, name: f.get('name'), berufId: f.get('berufId') || null };
    try {
      if (klasse) await api('PATCH', `/api/stammdaten/klassen/${klasse.id}`, body);
      else await api('POST', '/api/stammdaten/klassen', body);
      if (!klasse) form.reset();
      eingaben.gespeichert();
      setFehler('');
      await onFertig(klasse ? 'Klasse gespeichert.' : 'Klasse angelegt.');
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Fehler');
    }
  };
  const loesche = async () => {
    if (!klasse || !(await rueckfrage(`Klasse „${klasse.name}“ löschen?

Ihre Schulblöcke verschwinden damit auch aus den Plänen.`, { ja: 'Klasse löschen', gefahr: true }))) return;
    try {
      await api('DELETE', `/api/stammdaten/klassen/${klasse.id}`);
      await onFertig('Klasse gelöscht.');
    } catch (err) {
      setFehler(err instanceof Error ? err.message : 'Fehler');
    }
  };
  return (
    <form className="reihe" onSubmit={sende} onInput={eingaben.merke}>
      <label>
        {klasse ? 'Klasse' : 'Neue Klasse'}
        <input name="name" defaultValue={klasse?.name} maxLength={40} placeholder="z. B. FI-25a" required />
      </label>
      <label>
        Beruf (freiwillig)
        <select name="berufId" defaultValue={klasse?.berufId ?? ''}>
          <option value="">– alle –</option>
          {daten.berufe.map((b) => (
            <option key={b.id} value={b.id}>
              {[b.bezeichnung, b.fachrichtung].filter(Boolean).join(' – ')}
            </option>
          ))}
        </select>
      </label>
      <div className="aktionen links">
        <button className={klasse ? 'knopf schlicht' : 'knopf'}>{klasse ? 'Klasse speichern' : 'Klasse anlegen'}</button>
        {klasse && (
          <button type="button" className="knopf schlicht gefahr" onClick={() => void loesche()}>
            Klasse löschen
          </button>
        )}
      </div>
      {fehler && (
        <p className="hinweis fehler ganz" role="alert">
          {fehler}
        </p>
      )}
    </form>
  );
}

function Klassen({ schuleId, daten, onFertig }: { schuleId: number; daten: Daten; onFertig: (text: string) => Promise<void> }) {
  const klassen = daten.klassen.filter((k) => k.berufsschuleId === schuleId);
  return (
    <details className="klapp">
      <summary>Klassen ({klassen.length})</summary>
      <p className="leise klein">
        Jeder Azubi gehört zu einer Klasse – das trägst du im Profil ein. Die Schulblöcke einer Klasse pflegst du unter <Link zu="/planung/schulbloecke">Schulblöcke</Link>.
      </p>
      {klassen.map((k) => (
        <KlasseFormular key={`${k.id}-${k.name}-${k.berufId}`} klasse={k} schuleId={schuleId} daten={daten} onFertig={onFertig} />
      ))}
      <KlasseFormular schuleId={schuleId} daten={daten} onFertig={onFertig} />
    </details>
  );
}

/** Die Abschnitte der Stammdaten – jeder eine eigene Seite unter /verwaltung/stammdaten/…, „betrieb“ ist die erste. */
export const STAMMDATEN_ABSCHNITTE = ['betrieb', 'abteilungen', 'berufe', 'schulen', 'firmentermine', 'lerninhalte'] as const;
export type StammdatenAbschnitt = (typeof STAMMDATEN_ABSCHNITTE)[number];

export function Stammdaten({ abschnitt = 'betrieb' }: { abschnitt?: StammdatenAbschnitt }) {
  const eingaben = useEingaben();
  const [daten, setDaten] = useState<Daten | null>(null);
  const [meldung, setMeldung] = useState<Meldung>(null);
  const [test, setTest] = useState<Meldung>(null);
  const [testLaeuft, setTestLaeuft] = useState(false);

  const lade = useCallback(async () => setDaten(await api<Daten>('GET', '/api/stammdaten')), []);
  useEffect(() => {
    lade().catch((e: Error) => setMeldung({ text: e.message, fehler: true }));
  }, [lade]);

  const fertig = async (text: string) => {
    await lade();
    setMeldung(null);
    melde(text);
  };

  const speichereBetrieb = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await api('PUT', '/api/stammdaten/betrieb', { name: f.get('name'), anschrift: f.get('anschrift'), bundesland: f.get('bundesland'), personalAnrede: f.get('personalAnrede'), berichtForm: f.get('berichtForm') });
      eingaben.gespeichert();
      await fertig('Angaben zum Betrieb gespeichert.');
    } catch (err) {
      setMeldung({ text: err instanceof Error ? err.message : 'Fehler', fehler: true });
    }
  };

  // Testmail an die gespeicherte Adresse – Erfolg und Fehler stehen direkt am Feld
  const sendeTestmail = async () => {
    setTestLaeuft(true);
    setTest(null);
    try {
      const r = await api<{ an: string }>('POST', '/api/urlaub/mail-test');
      setTest({ text: `Die Testmail ist an ${r.an} gegangen. Bitte dort nachsehen, ob sie angekommen ist (auch im Spam-Ordner).`, fehler: false });
    } catch (err) {
      setTest({ text: err instanceof Error ? err.message : 'Fehler', fehler: true });
    } finally {
      setTestLaeuft(false);
    }
  };

  if (!daten) return meldung ? <Zeile m={meldung} /> : <p className="leise">Lädt …</p>;
  // Firmentermine: was noch kommt (oder läuft) steht offen da, Vergangenes eingeklappt – das Neueste zuerst
  const heuteIso = new Date().toLocaleDateString('sv-SE');
  const kommende = daten.firmentermine.filter((t) => t.bis >= heuteIso);
  const vergangene = daten.firmentermine.filter((t) => t.bis < heuteIso).reverse();

  return (
    <>
      <h1>Stammdaten</h1>
      <p className="leise">
        Gelten für das ganze Portal – für alle Azubis und alle Ausbilder, nicht nur für deine. Bitte nichts ändern oder löschen, nur weil du es selbst gerade nicht brauchst. <HandbuchLink kapitel="stammdaten">Stammdaten pflegen</HandbuchLink>
      </p>
      {/* gleichrangige Seiten: je Abschnitt eine, mit der Zahl dessen, was schon angelegt ist */}
      <nav className="reiter nicht-drucken" aria-label="Abschnitte der Stammdaten">
        <Link zu="/verwaltung/stammdaten">Betrieb</Link>
        <Link zu="/verwaltung/stammdaten/abteilungen">Abteilungen</Link>
        <Link zu="/verwaltung/stammdaten/berufe">Ausbildungsberufe ({daten.berufe.length})</Link>
        <Link zu="/verwaltung/stammdaten/schulen">Berufsschulen ({daten.berufsschulen.length})</Link>
        <Link zu="/verwaltung/stammdaten/firmentermine">Firmentermine ({kommende.length})</Link>
        <Link zu="/verwaltung/stammdaten/lerninhalte">Lerninhalte ({daten.lernpakete.length})</Link>
      </nav>
      <Zeile m={meldung} />
      <datalist id="regeldauern">
        <option value="24" />
        <option value="36" />
        <option value="42" />
      </datalist>

      {abschnitt === 'betrieb' && (
      <section className="karte">
        <h2>Betrieb</h2>
        <form className="reihe" onSubmit={speichereBetrieb} onInput={eingaben.merke}>
          <label>
            Name
            <input name="name" defaultValue={daten.betrieb.name} maxLength={150} />
          </label>
          <label>
            Anschrift
            <input name="anschrift" defaultValue={daten.betrieb.anschrift} maxLength={300} placeholder="Straße, PLZ Ort" />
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
          <label className="ganz">
            Form des Berichtshefts
            <select name="berichtForm" defaultValue={daten.betrieb.berichtForm}>
              <option value="woche">Wochenbericht – Tätigkeiten der ganzen Woche</option>
              <option value="tag">Wochenbericht mit Einträgen je Tag</option>
            </select>
            <span className="leise klein">Gilt für Berichte, die ab jetzt begonnen werden. Schon gespeicherte Berichte behalten ihre Form. Für einzelne Azubis stellst du es im Profil des Azubis anders ein.</span>
          </label>
          <div className="ganz">
            <strong>Mail-Adresse der Personalstelle (für genehmigten Urlaub)</strong>
            <p>{daten.betrieb.personalMail || 'Noch keine Adresse eingetragen.'}</p>
            <p className="leise klein">Die Adresse trägt der Super-Admin ein und ändert sie – dorthin gehen die Urlaubsmails aller Azubis. Du siehst sie hier und kannst unten eine Testmail senden.</p>
          </div>
          <label className="ganz">
            Anrede in der Mail an die Personalstelle (freiwillig)
            <input name="personalAnrede" defaultValue={daten.betrieb.personalAnrede} maxLength={80} placeholder="Guten Tag" autoComplete="off" />
            <span className="leise klein">So beginnt die Mail, zum Beispiel „Hallo Kim“ oder „Guten Tag Frau Beispiel“. Leer heißt „Guten Tag“.</span>
          </label>
          <div>
            <button className="knopf">Betrieb speichern</button>
          </div>
        </form>
        <p className="leise klein">
          An diese Adresse schickt das Portal eine kurze Mail, sobald ein Urlaub genehmigt oder storniert wurde. <HandbuchLink kapitel="urlaub">Urlaubsanträge</HandbuchLink>
        </p>
        {!daten.mailversand && (
          <p className="hinweis" role="note">
            <strong>Im Portal ist noch kein Mailversand eingerichtet</strong> – deshalb gehen im Moment keine Mails raus. Das richtet der Betreiber des Portals ein (Mailserver in der Datei <code>.env</code>, beschrieben in der README). 
          </p>
        )}
        <p className="aktionen links">
          <button type="button" className="knopf schlicht" disabled={!daten.mailversand || !daten.betrieb.personalMail || testLaeuft} onClick={() => void sendeTestmail()}>
            Testmail an die Personalstelle senden
          </button>
          {daten.mailversand && !daten.betrieb.personalMail && <span className="leise klein"> Erst muss der Super-Admin die Adresse eintragen.</span>}
        </p>
        {test && (
          <p className={`hinweis${test.fehler ? ' fehler' : ' gut'}`} role={test.fehler ? 'alert' : 'status'}>
            {test.text}
          </p>
        )}
      </section>
      )}

      {abschnitt === 'abteilungen' && <AbteilungenBereich />}

      {abschnitt === 'lerninhalte' && (
      <section className="karte">
        <h2>Lerninhalte</h2>
        <p className="leise">
          Unter <Link zu="/verwaltung/stammdaten/berufe">Ausbildungsberufe</Link> schaltest du mit dem Feld <strong>Lernmodul</strong> für einen Beruf Lerninhalte ein. Azubis dieses Berufs sehen dann den Menüpunkt „Lernen“. Ihren Lernstand sehen nur sie selbst. Lerninhalte für weitere Berufe kannst du selbst schreiben; den fertigen Ordner gibst du dem Betreiber des Portals. <HandbuchLink kapitel="lerninhalte">Lerninhalte für einen Beruf erstellen</HandbuchLink>
        </p>
        {daten.lernpakete.length === 0 ? (
          <p className="hinweis">
            <strong>Auf dem Server liegen noch keine Lerninhalte</strong> – deshalb lässt sich das Lernmodul noch nicht auswählen. Wer das Portal betreibt, bindet sie als Ordner ein; wie das geht, steht in der Datei <code>lerninhalte/README.md</code> des Portals. Danach erscheinen
            sie hier von selbst.
          </p>
        ) : (
          <>
            <p className="leise klein">
              Vorhandene Lerninhalte: {daten.lernpakete.map((p) => `${p.titel} (${p.themenfelder} Themenfelder, ${p.unterthemen} Unterthemen${p.stand ? `, Stand ${datum(p.stand)}` : ''})`).join(' · ')}
            </p>
            {daten.lernpakete
              .filter((p) => p.fehler > 0)
              .map((p) => (
                <div key={p.id} className="hinweis fehler" role="alert">
                  <p>
                    <strong>
                      „{p.titel}“: {p.fehler} Fehler in den Lerninhalten
                      {p.themenfelder === 0 && ' – so lässt sich das Lernmodul nicht nutzen'}
                    </strong>
                  </p>
                  <ul className="punkte">
                    {p.meldungen.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                    {p.fehler > 5 && <li>… und weitere. Alle Fehler stehen im Log des Portals.</li>}
                  </ul>
                  <p className="klein">Die Inhalte liegen auf dem Server im Ordner lerninhalte/{p.id}. Nach dem Beheben liest das Portal sie innerhalb weniger Sekunden neu ein – diese Seite dann neu laden.</p>
                </div>
              ))}
          </>
        )}
        <LernAllgemein pakete={daten.lernpakete} gewaehlt={daten.lernAllgemein} onFertig={fertig} />
      </section>
      )}

      {abschnitt === 'berufe' && (
      <section className="karte">
        <h2>Ausbildungsberufe</h2>
        <p className="leise">
          Bezeichnung, Regeldauer und – wenn es Lerninhalte gibt – das Lernmodul des Berufs. Was auf dem Server an Lerninhalten liegt, steht unter <Link zu="/verwaltung/stammdaten/lerninhalte">Lerninhalte</Link>.
        </p>
        {daten.berufe.length === 0 && <p className="leise">Noch kein Beruf angelegt.</p>}
        {daten.berufe.map((b) => (
          <BerufFormular key={`${b.id}-${b.bezeichnung}-${b.fachrichtung}-${b.regeldauer_monate}-${b.lernpaket}`} beruf={b} pakete={daten.lernpakete} onFertig={fertig} />
        ))}
        <h3>Neuer Beruf</h3>
        <BerufFormular pakete={daten.lernpakete} onFertig={fertig} />
      </section>
      )}

      {abschnitt === 'schulen' && (
      <section className="karte">
        <h2>Berufsschulen</h2>
        {daten.berufsschulen.length === 0 && <p className="leise">Noch keine Berufsschule angelegt.</p>}
        {daten.berufsschulen.map((s) => (
          <div key={s.id}>
            <SchulFormular key={`${s.id}-${s.name}-${s.ort}-${s.bundesland}-${s.form}`} schule={s} daten={daten} onFertig={fertig} />
            <Klassen schuleId={s.id} daten={daten} onFertig={fertig} />
          </div>
        ))}
        <h3>Neue Berufsschule</h3>
        {/* key: Bundesland des Betriebs als Vorbelegung übernehmen, sobald es gespeichert ist */}
        <SchulFormular key={`neu-${daten.betrieb.bundesland}`} daten={daten} onFertig={fertig} />
      </section>
      )}

      {abschnitt === 'firmentermine' && (
      <section className="karte" id="firmentermine">
        <h2>Firmentermine</h2>
        <p>
          Ganztägige Termine, die für alle im Betrieb gelten – zum Beispiel eine Betriebsschließung oder eine Betriebsversammlung. Alle sehen sie im Ausbildungsplan und im Jahreskalender. <HandbuchLink kapitel="firmentermine">Firmentermine</HandbuchLink>
        </p>
        {kommende.length === 0 && <p className="leise">Kein kommender Firmentermin eingetragen.</p>}
        {kommende.map((t) => (
          <FirmenterminFormular key={`${t.id}-${t.titel}-${t.von}-${t.bis}-${t.hinweis}`} termin={t} onFertig={fertig} />
        ))}
        {vergangene.length > 0 && (
          <details className="klapp">
            <summary>Vergangene Firmentermine ({vergangene.length})</summary>
            {vergangene.map((t) => (
              <FirmenterminFormular key={`${t.id}-${t.titel}-${t.von}-${t.bis}-${t.hinweis}`} termin={t} onFertig={fertig} />
            ))}
          </details>
        )}
        <h3>Neuer Firmentermin</h3>
        <FirmenterminFormular key={`neu-${daten.firmentermine.length}`} onFertig={fertig} />
      </section>
      )}
    </>
  );
}
