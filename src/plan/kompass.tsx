import type { Abschnitt } from './berechnung';
import { jahrTitel, monatDerWoche, tagMonat } from './hilfen';
import type { Woche } from './hilfen';

/** Ein schmaler Balken pro Woche: Schule violett, Ferien gelb, heute blau; die gelesene Woche ist höher. */
function Jahresband({
  wochen,
  schule,
  abteilung,
  ferien,
  pruefung,
  heute,
  gelesen,
  onSpringe,
}: {
  wochen: Woche[];
  schule: Set<string>;
  abteilung: Map<string, string>;
  ferien: Set<string>;
  pruefung: Set<string>;
  heute?: string;
  gelesen?: string;
  onSpringe: (montag: string) => void;
}) {
  const schulAnzahl = wochen.filter((w) => schule.has(w.montag)).length;
  return (
    <div
      role="img"
      aria-label={`${wochen.length} Wochen, davon ${schulAnzahl} Schulwochen`}
      className="jahresband"
    >
      {wochen.map((w) => (
        <span
          key={w.montag}
          title={`KW ${w.kw} · ${tagMonat(w.montag)}–${tagMonat(w.sonntag)}${abteilung.has(w.montag) ? ` · ${abteilung.get(w.montag)}` : ''}`}
          onClick={() => onSpringe(w.montag)}
          className={`${pruefung.has(w.montag) ? 'pruefung' : w.montag === heute ? 'heute' : schule.has(w.montag) ? 'schule' : abteilung.has(w.montag) ? 'abteilung' : ferien.has(w.montag) ? 'ferien' : ''}${w.montag === gelesen ? ' gelesen' : ''}`}
        />
      ))}
    </div>
  );
}
/** Die Abteilungen der Reihe nach – am PC in der Seitenleiste (je Jahr), darunter in der Zeile „Inhalt“. */
export function Durchlauf({
  abschnitte,
  heute,
  onSpringe,
}: {
  abschnitte: Abschnitt[];
  heute?: string;
  onSpringe: (montag: string) => void;
}) {
  if (!abschnitte.some((x) => x.name !== null)) return null;
  const liste = (
    <ul className="abt-durchlauf">
      {abschnitte.map((x) => {
        const jetzt = !!heute && x.von <= heute && x.bis >= heute;
        return (
          <li key={x.von}>
            <button
              type="button"
              onClick={() => onSpringe(x.von)}
              aria-current={jetzt ? 'true' : undefined}
              className={x.name === null ? 'offen' : undefined}
            >
              <i aria-hidden="true" />
              <span>
                <strong>{x.name ?? 'Noch nicht geplant'}</strong>
                <span className="leise klein">
                  KW {x.kwVon}
                  {x.kwBis !== x.kwVon ? `–${x.kwBis}` : ''}
                  {jetzt && x.name !== null ? ' · läuft gerade' : ''}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
  return (
    <div>
      <span className="ueberschrift-klein abt-durchlauf-titel">Abteilungen</span>
      {liste}
    </div>
  );
}

/** Seitenleiste: wo man gerade liest, Fortschritt der Ausbildung und je Jahr ein Band aller Wochen. */
export function PlanKompass({
  jahre,
  gelesen,
  heute,
  gesamt,
  schule,
  abteilung,
  durchlauf,
  ferien,
  pruefung,
  onSpringe,
}: {
  jahre: Map<number, Woche[]>;
  gelesen: Woche | null;
  heute: Woche | null;
  gesamt: number;
  schule: Set<string>;
  abteilung: Map<string, string>;
  durchlauf: Abschnitt[];
  ferien: Set<string>;
  pruefung: Set<string>;
  onSpringe: (montag: string) => void;
}) {
  const ort = gelesen ?? heute;
  const fortschritt =
    heute && heute.nummer ? Math.min(100, Math.round((heute.nummer / gesamt) * 100)) : null;
  return (
    <nav aria-label="Übersicht Ausbildungsplan" className="kompass">
      {ort && (
        <div aria-live="polite" className="kompass-ort">
          <span className="ueberschrift-klein">Du bist hier</span>
          <strong className="gross">{jahrTitel(ort.ausbildungsjahr ?? 0)}</strong>
          <span className="klein">
            {monatDerWoche(ort)} · KW {ort.kw}
          </span>
          {ort.nummer > 0 && (
            <span className="leise klein">
              Ausbildungswoche {ort.nummer} von {gesamt}
            </span>
          )}
          <span>
            <span className={`pille ${schule.has(ort.montag) ? 'violett' : 'grau'}`}>
              {schule.has(ort.montag) ? 'Schulwoche' : 'Betrieb'}
            </span>
          </span>
          {heute && ort.montag !== heute.montag && (
            <button
              type="button"
              className="link-knopf klein"
              onClick={() => onSpringe(heute.montag)}
            >
              Zur aktuellen Woche
            </button>
          )}
        </div>
      )}

      {fortschritt !== null && heute && (
        <div className="kompass-teil">
          <div className="kompass-zeile">
            <span className="ueberschrift-klein">Ausbildung</span>
            <strong className="klein">{fortschritt} %</strong>
          </div>
          <div
            role="img"
            aria-label={`Heute Ausbildungswoche ${heute.nummer} von ${gesamt}, ${fortschritt} Prozent geschafft`}
            className="balken"
          >
            <span style={{ width: `${fortschritt}%` }} />
          </div>
          <span className="leise klein">
            Heute Woche {heute.nummer} von {gesamt}
          </span>
        </div>
      )}

      <ol className="kompass-teil kompass-jahre">
        {[...jahre.entries()].map(([jahr, ws]) => {
          const aktiv = (ort?.ausbildungsjahr ?? 0) === jahr && !!ort;
          const monate: { name: string; montag: string }[] = [];
          for (const w of ws) {
            const m = monatDerWoche(w);
            if (monate[monate.length - 1]?.name !== m) monate.push({ name: m, montag: w.montag });
          }
          const ortMonat = ort ? monatDerWoche(ort) : '';
          return (
            <li key={jahr}>
              <button
                type="button"
                className="kompass-jahr"
                onClick={() => onSpringe(ws[0].montag)}
                aria-current={aktiv ? 'location' : undefined}
              >
                <strong className="klein">{jahrTitel(jahr)}</strong>
                <span className="klein">
                  {tagMonat(ws[0].montag)}
                  {ws[0].montag.slice(2, 4)} – {tagMonat(ws[ws.length - 1].sonntag)}
                  {ws[ws.length - 1].sonntag.slice(2, 4)} ·{' '}
                  {ws.filter((w) => schule.has(w.montag)).length} Schulw.
                </span>
              </button>
              <Jahresband
                wochen={ws}
                schule={schule}
                abteilung={abteilung}
                ferien={ferien}
                pruefung={pruefung}
                heute={heute?.montag}
                gelesen={ort?.montag}
                onSpringe={onSpringe}
              />
              {aktiv && monate.length > 1 && (
                <ul className="kompass-monate">
                  {monate.map((m) => (
                    <li key={m.montag}>
                      <button
                        type="button"
                        onClick={() => onSpringe(m.montag)}
                        aria-current={m.name === ortMonat ? 'location' : undefined}
                      >
                        {m.name.replace(/ \d{2}(\d{2})$/, ' ’$1')}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {aktiv && (
                <Durchlauf
                  abschnitte={durchlauf.filter(
                    (x) => x.bis >= ws[0].montag && x.von <= ws[ws.length - 1].montag,
                  )}
                  heute={heute?.montag}
                  onSpringe={onSpringe}
                />
              )}
            </li>
          );
        })}
      </ol>

      <div className="kompass-teil kompass-legende leise klein" aria-hidden="true">
        <span>
          <i className="schule" /> Schule
        </span>
        {abteilung.size > 0 && (
          <span>
            <i className="abteilung" /> Abteilung
          </span>
        )}
        {pruefung.size > 0 && (
          <span>
            <i className="pruefung" /> Prüfung
          </span>
        )}
        {ferien.size > 0 && (
          <span>
            <i className="ferien" /> Ferien
          </span>
        )}
        <span>
          <i className="heute" /> Heute
        </span>
      </div>
    </nav>
  );
}
