import { ART_TEXT, plusTage, STATUS_FARBE, STATUS_TEXT } from '../api';
import type { BerichtStatus, PlanAntwort, PlanEintrag } from '../api';
import { Avatar } from '../avatar';
import { Icon } from '../icons';
import { Link } from '../router';
import { d2, REIHENFOLGE, TAG_LANG, tagKurz, tagMonat, wtVon } from './hilfen';
import type { Aktionen, Woche } from './hilfen';

/** Ein Plan-Eintrag als Kästchen: links die Art, daneben Titel, darunter Zeitraum, Zuständigkeit, Beschreibung und Unteraufgaben. */
function EintragKarte({
  e,
  woche,
  voll,
  eigenes,
  a,
}: {
  e: PlanEintrag;
  woche: Woche;
  voll?: boolean;
  eigenes: boolean;
  a: Aktionen;
}) {
  const wochen = Math.round((Date.parse(e.bis) - Date.parse(e.von)) / 604800000) + 1;
  const nr = Math.round((Date.parse(woche.montag) - Date.parse(e.von)) / 604800000) + 1;
  // Beschreibung und Unteraufgaben stehen in der ersten Woche (in den Karten oben immer)
  const ausfuehrlich = voll || e.von === woche.montag;
  const erledigt = e.unteraufgaben.filter((u) => u.erledigt).length;
  const uhr = e.zeitVon ? ` · ${e.zeitVon}${e.zeitBis ? `–${e.zeitBis}` : ''} Uhr` : '';
  // Schule ist taggenau: in einer angebrochenen Woche steht dabei, an welchen Tagen
  const erster = e.art === 'schule' ? (e.ersterTag ?? e.von) : null;
  const letzter = e.art === 'schule' ? (e.letzterTag ?? plusTage(e.bis, 4)) : null;
  const abTag = erster && erster !== e.von && woche.montag === e.von ? erster : null;
  const bisTag =
    letzter && letzter !== plusTage(e.bis, 4) && woche.montag === e.bis ? letzter : null;
  const schultageText =
    abTag && bisTag
      ? abTag === bisTag
        ? `nur ${TAG_LANG[wtVon(abTag)]}`
        : `${TAG_LANG[wtVon(abTag)]} bis ${TAG_LANG[wtVon(bisTag)]}`
      : abTag
        ? `ab ${TAG_LANG[wtVon(abTag)]}`
        : bisTag
          ? `bis ${TAG_LANG[wtVon(bisTag)]}`
          : '';
  const meta = [
    schultageText,
    erster && letzter
      ? wochen > 1 || erster !== e.von || letzter !== plusTage(e.bis, 4)
        ? `${wochen > 1 ? `Woche ${nr} von ${wochen} ` : ''}(${erster === letzter ? tagKurz(erster) : `${tagKurz(erster)} – ${tagKurz(letzter)}`})`
        : false
      : wochen > 1 &&
        `Woche ${nr} von ${wochen} (${tagMonat(e.von)}–${tagMonat(plusTage(e.bis, 6))})`,
    e.zustaendig && `Zuständig: ${e.zustaendig}`,
    e.unteraufgaben.length > 0 &&
      `${erledigt} von ${e.unteraufgaben.length} Unteraufgaben erledigt`,
    // Termine sieht nur der Azubi selbst – das steht dabei, damit er es nicht vergisst
    e.art === 'termin'
      ? 'nur für dich sichtbar'
      : e.vomAzubi && (eigenes ? 'von dir eingetragen' : 'vom Azubi eingetragen'),
    e.klasse && `Klasse ${e.klasse}`,
  ].filter(Boolean);
  // Einsatz in einer Abteilung: in der ersten Woche (und in den Karten oben) ausführlich mit Ansprechpersonen, danach eine Zeile
  if (e.art === 'einsatz' && e.abteilungId !== null) {
    const leute = e.abteilungLeute ?? { beauftragte: [], stellvertretung: [] };
    const erste = e.von === woche.montag;
    const zeitraum = `${tagMonat(e.von)}–${tagMonat(plusTage(e.bis, 6))}`;
    const stand = wochen > 1 && (
      <span className="abt-stand">
        {wochen <= 12 ? (
          <span className="abt-schritte" aria-hidden="true">
            {Array.from({ length: wochen }, (_, i) => (
              <i key={i} className={i < nr ? 'voll' : undefined} />
            ))}
          </span>
        ) : (
          <span className="abt-schritte lang" aria-hidden="true">
            <i className="voll" style={{ width: `${Math.round((nr / wochen) * 100)}%` }} />
          </span>
        )}
        Woche {nr} von {wochen}
      </span>
    );
    const bearbeiten = e.bearbeitbar && (
      <button
        type="button"
        className="link-knopf nicht-drucken"
        onClick={() => a.bearbeite(e)}
        aria-label={`„${e.titel}“ bearbeiten`}
      >
        Bearbeiten
      </button>
    );
    if (!ausfuehrlich)
      return (
        <div className="eintrag einsatz abt-kurz">
          <div className="eintrag-kopf">
            <span className="eintrag-art">{ART_TEXT.einsatz}</span>
            <span className="eintrag-titel">{e.titel}</span>
            <span className="eintrag-zusatz">
              {stand}
              {leute.beauftragte.length > 0 && <span> · {leute.beauftragte.join(', ')}</span>}
            </span>
            {bearbeiten}
          </div>
        </div>
      );
    return (
      <>
        {erste && (
          <div className="abt-wechsel">
            <strong>Neue Abteilung: {e.abteilung || e.titel}</strong>
            <span>
              {wochen === 1 ? '1 Woche' : `${wochen} Wochen`}, bis {tagMonat(plusTage(e.bis, 6))}
            </span>
          </div>
        )}
        <div className="eintrag einsatz">
          <div className="eintrag-kopf">
            <span className="eintrag-art">{ART_TEXT.einsatz}</span>
            <span className="eintrag-titel">{e.titel}</span>
            <span className="abt-marke">
              <Icon name="stammdaten" groesse={14} />
              {e.abteilung && e.abteilung !== e.titel ? e.abteilung : 'Abteilung'}
            </span>
            {bearbeiten}
          </div>
          {leute.beauftragte.length + leute.stellvertretung.length > 0 ? (
            <ul
              className="abt-personen"
              aria-label={eigenes ? 'Deine Ansprechpersonen' : 'Zuständig in der Abteilung'}
            >
              {leute.beauftragte.map((n) => (
                <li key={n}>
                  <Avatar name={n} />
                  {n}
                </li>
              ))}
              {leute.stellvertretung.map((n) => (
                <li key={n} className="stv">
                  <Avatar name={n} />
                  {n} <span className="leise klein">(Stellvertretung)</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="eintrag-meta">In dieser Abteilung ist niemand hinterlegt.</div>
          )}
          <div className="eintrag-meta">
            {stand}
            {wochen > 1 ? ' · ' : ''}
            {zeitraum}
            {e.zustaendig ? ` · Zuständig: ${e.zustaendig}` : ''}
          </div>
          {e.text && <div className="eintrag-text mehrzeilig">{e.text}</div>}
        </div>
      </>
    );
  }
  return (
    <div className={`eintrag ${e.art}`}>
      <div className="eintrag-kopf">
        <span className="eintrag-art">{ART_TEXT[e.art]}</span>
        {e.art === 'aufgabe' && (
          <label className="haken nur-haken">
            <input
              type="checkbox"
              aria-label={`„${e.titel}“ erledigt`}
              checked={e.erledigt}
              onChange={(ev) => a.hake(e, { erledigt: ev.target.checked })}
            />
          </label>
        )}
        <span className={`eintrag-titel${e.erledigt ? ' erledigt' : ''}`}>{e.titel}</span>
        {e.art === 'termin' && e.tag && (
          <span className="eintrag-zusatz">
            {tagKurz(e.tag)}
            {uhr}
          </span>
        )}
        {e.bearbeitbar && (
          <button
            type="button"
            className="link-knopf nicht-drucken"
            onClick={() => a.bearbeite(e)}
            aria-label={`„${e.titel}“ bearbeiten`}
          >
            Bearbeiten
          </button>
        )}
      </div>
      {meta.length > 0 && <div className="eintrag-meta">{meta.join(' · ')}</div>}
      {ausfuehrlich && e.text && <div className="eintrag-text mehrzeilig">{e.text}</div>}
      {ausfuehrlich && e.unteraufgaben.length > 0 && (
        <ul className="unterliste">
          {e.unteraufgaben.map((u, i) => (
            <li key={i}>
              <label className="haken">
                <input
                  type="checkbox"
                  checked={u.erledigt}
                  onChange={(ev) => a.hake(e, { unteraufgabe: i, erledigt: ev.target.checked })}
                />
                <span className={u.erledigt ? 'erledigt' : undefined}>{u.text}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Feste Zeile ohne Bearbeitung: Prüfung, Beginn oder Ende der Ausbildung. */
function Marke({
  art,
  klasse,
  titel,
  zusatz,
}: {
  art: string;
  klasse: string;
  titel: string;
  zusatz: string;
}) {
  return (
    <div className={`eintrag ${klasse}`}>
      <div className="eintrag-kopf">
        <span className="eintrag-art">{art}</span>
        <span className="eintrag-titel">{titel}</span>
        <span className="eintrag-zusatz">{zusatz}</span>
      </div>
    </div>
  );
}

/**
 * Alles, was in einer Woche ansteht – in fester Reihenfolge: Prüfungen, Beginn/Ende, Schule, Einsatz, Aufgaben, Notizen,
 * zuletzt Ferien und Feiertage. `voll` zeigt Beschreibung und Unteraufgaben immer (Karten oben).
 */
export function WochenInhalt({
  woche,
  daten,
  frei,
  voll,
  leer,
  a,
}: {
  woche: Woche;
  daten: PlanAntwort;
  frei: boolean;
  voll?: boolean;
  leer?: string;
  a: Aktionen;
}) {
  const eintraege = daten.eintraege
    .filter((e) => e.von <= woche.montag && e.bis >= woche.montag)
    .sort(
      (x, y) =>
        REIHENFOLGE.indexOf(x.art) - REIHENFOLGE.indexOf(y.art) ||
        x.von.localeCompare(y.von) ||
        (x.tag ?? '').localeCompare(y.tag ?? '') ||
        x.zeitVon.localeCompare(y.zeitVon) ||
        x.id - y.id,
    );
  const pruefungen = daten.pruefungen.filter((p) => d2(p.datum, woche));
  const ferien = frei
    ? daten.ferien.filter((f) => f.von <= woche.sonntag && f.bis >= woche.montag)
    : [];
  const feiertage = frei
    ? daten.feiertage.filter((f) => f.datum >= woche.montag && f.datum <= woche.sonntag)
    : [];
  // Termine des Betriebs für alle stehen immer da – auch wenn Ferien und Feiertage ausgeblendet sind
  const firma = daten.firmentermine.filter((t) => t.von <= woche.sonntag && t.bis >= woche.montag);
  const beginnt = d2(daten.beginn, woche);
  const endet = d2(daten.ende, woche);
  if (
    !eintraege.length &&
    !pruefungen.length &&
    !ferien.length &&
    !feiertage.length &&
    !firma.length &&
    !beginnt &&
    !endet
  )
    return leer ? <p className="leise klein">{leer}</p> : null;
  return (
    <>
      {pruefungen.map((p) => (
        <Marke
          key={p.bezeichnung + p.datum}
          art={p.planer ? 'Prüfungstermin' : 'Prüfung'}
          klasse="pruefung"
          titel={p.bezeichnung}
          zusatz={tagKurz(p.datum)}
        />
      ))}
      {firma.map((t) => (
        <Marke
          key={`firma-${t.id}`}
          art="Firmentermin"
          klasse="firma"
          titel={t.hinweis ? `${t.titel} – ${t.hinweis}` : t.titel}
          zusatz={t.von === t.bis ? tagKurz(t.von) : `${tagMonat(t.von)}–${tagMonat(t.bis)}`}
        />
      ))}
      {beginnt && (
        <Marke
          art="Start"
          klasse="marke"
          titel="Ausbildungsbeginn"
          zusatz={tagKurz(daten.beginn!)}
        />
      )}
      {endet && (
        <Marke
          art="Ende"
          klasse="marke"
          titel="Ende der Ausbildung"
          zusatz={tagKurz(daten.ende!)}
        />
      )}
      {eintraege.map((e) => (
        <EintragKarte key={e.id} e={e} woche={woche} voll={voll} eigenes={daten.eigenes} a={a} />
      ))}
      {(ferien.length > 0 || feiertage.length > 0) && (
        <div className="frei-zeile">
          {ferien.map((f) => (
            <span className="pille ferien" key={f.name + f.von}>
              {f.name} {tagMonat(f.von)}–{tagMonat(f.bis)}
            </span>
          ))}
          {feiertage.map((f) => (
            <span className="pille umrandet" key={f.datum}>
              Feiertag: {f.name} · {tagKurz(f.datum)}
            </span>
          ))}
        </div>
      )}
    </>
  );
}

/** Was der Azubi am Bericht der laufenden Woche als Nächstes tut – dann ist der Verweis der Hauptknopf der Karte. */
export const BERICHT_TUN: Partial<Record<BerichtStatus, string>> = {
  fehlt: 'Bericht schreiben',
  entwurf: 'Bericht weiterschreiben',
  zurueck: 'Bericht überarbeiten',
};

export function BerichtLink({
  basis,
  montag,
  status,
  eigenes,
  haupt,
}: {
  basis: string;
  montag: string;
  status: BerichtStatus;
  eigenes: boolean;
  haupt?: boolean;
}) {
  if (haupt && eigenes && BERICHT_TUN[status]) {
    return (
      <Link zu={`${basis}/${montag}`} className="knopf bericht-haupt">
        {BERICHT_TUN[status]}
      </Link>
    );
  }
  return (
    <Link zu={`${basis}/${montag}`} className={`pille ${STATUS_FARBE[status]} bericht-link`}>
      {status === 'fehlt' && eigenes ? '+ Bericht schreiben' : `Bericht: ${STATUS_TEXT[status]}`}
    </Link>
  );
}
