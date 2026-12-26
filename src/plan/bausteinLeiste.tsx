import { useState } from 'react';
import { api, datum, plusTage } from '../api';
import type { PlanAntwort } from '../api';
import { melde, rueckfrage } from '../dialoge';
import { Link } from '../router';

/** Einen Planbaustein ab einer Woche in diesen Plan einfügen. */
export function BausteinLeiste({
  daten: d,
  onEingefuegt,
  onFehler,
  onZeigen,
}: {
  daten: PlanAntwort;
  onEingefuegt: () => Promise<void>;
  onFehler: (text: string) => void;
  onZeigen: (montag: string) => void;
}) {
  const [vorlage, setVorlage] = useState('');
  // gewählte Startwoche; leer = Vorschlag (laufende Woche bzw. erste Woche der Ausbildung)
  const [gewaehlt, setGewaehlt] = useState('');
  const vorschlag =
    d.beginn && d.ende && d.heute >= d.beginn && d.heute <= d.ende ? d.heute : (d.beginn ?? '');

  const uebernimm = async () => {
    const v = d.vorlagen.find((x) => String(x.id) === vorlage);
    const ab = gewaehlt || vorschlag;
    if (!v || !ab) return;
    const kw = d.wochen.find((w) => w.montag <= ab && plusTage(w.montag, 6) >= ab);
    if (
      !(await rueckfrage(
        `Baustein „${v.titel}“ ab ${kw ? `KW ${kw.kw}/${kw.jahr}` : datum(ab)} in diesen Plan einfügen?\n\nDie Einträge kommen zu den vorhandenen dazu.`,
        { ja: 'Baustein einfügen' },
      ))
    )
      return;
    try {
      const r = await api<{ uebernommen: number }>(
        'POST',
        `/api/azubis/${d.azubi.id}/plan/vorlage`,
        {
          vorlageId: v.id,
          ab,
        },
      );
      await onEingefuegt();
      melde(
        `${r.uebernommen === 1 ? '1 Eintrag' : `${r.uebernommen} Einträge`} aus dem Baustein eingefügt.`,
      );
      if (kw) onZeigen(kw.montag);
    } catch (err) {
      onFehler(err instanceof Error ? err.message : 'Fehler');
    }
  };

  return (
    <div className="filter nicht-drucken baustein-leiste">
      <select aria-label="Baustein" value={vorlage} onChange={(e) => setVorlage(e.target.value)}>
        <option value="">– Baustein wählen –</option>
        {d.vorlagen.map((v) => (
          <option key={v.id} value={v.id}>
            {v.titel}
            {v.passt ? '' : ' (anderer Beruf)'}
          </option>
        ))}
      </select>
      <label className="baustein-ab">
        ab der Woche vom
        <input
          type="date"
          value={gewaehlt || vorschlag}
          min={d.beginn ?? undefined}
          max={d.ende ?? undefined}
          onChange={(e) => setGewaehlt(e.target.value)}
        />
      </label>
      <button
        type="button"
        className="knopf schlicht"
        disabled={!vorlage}
        onClick={() => void uebernimm()}
      >
        Baustein einfügen
      </button>
      <Link zu="/planung/bausteine" className="klein">
        Bausteine verwalten
      </Link>
    </div>
  );
}
