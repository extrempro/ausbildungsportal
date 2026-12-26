import type { PlanAntwort } from '../api';
import { AzubiReiter, ZurueckZuAzubis } from '../azubiReiter';
import { HandbuchLink } from '../handbuchLink';
import { Link } from '../router';
import type { BerichtStand } from './berechnung';

/** Überschrift, Reiter und ein Satz dazu, was man hier sieht und darf. */
export function PlanKopf({ daten: d }: { daten: PlanAntwort }) {
  return (
    <>
      {!d.eigenes && <ZurueckZuAzubis id={d.azubi.id} />}
      <h1>Ausbildungsplan{d.eigenes ? '' : ` von ${d.azubi.anzeigename}`}</h1>
      {!d.eigenes && <AzubiReiter id={d.azubi.id} name={d.azubi.anzeigename} />}
      <p className="leise">
        {d.beruf ? `${d.beruf} · ` : ''}
        {d.eigenes
          ? 'Deine Ausbildung Woche für Woche. Eigene Termine siehst nur du.'
          : d.rechte.arten.includes('einsatz')
            ? 'Die Ausbildung Woche für Woche.'
            : d.rechte.arten.length > 0
              ? 'Du legst Aufgaben und Notizen an; Schulblöcke und Einsätze plant der Ausbilder.'
              : 'Nur zur Ansicht.'}{' '}
        <HandbuchLink kapitel="plan">
          {d.eigenes ? 'Den Ausbildungsplan lesen' : 'Ausbildungsplan'}
        </HandbuchLink>
      </p>
    </>
  );
}

/** Was der Azubi als Nächstes tun muss, steht ganz oben und führt in genau diesen Bericht. */
export function DringendeBerichte({ stand, basis }: { stand: BerichtStand; basis: string }) {
  const { fehlend, zurueck } = stand;
  if (!zurueck.length && !fehlend.length) return null;
  return (
    <div className="plan-dringend nicht-drucken">
      {zurueck.length > 0 && (
        <Link
          zu={`${basis}/${zurueck[zurueck.length - 1].montag}`}
          className="hinweis plan-dringend-zeile"
        >
          <strong>
            {zurueck.length === 1
              ? `Bericht KW ${zurueck[0].kw} wurde zurückgegeben`
              : `${zurueck.length} Berichte wurden zurückgegeben`}
          </strong>
          <span>Überarbeiten</span>
        </Link>
      )}
      {fehlend.length > 0 && (
        <Link
          zu={`${basis}/${fehlend[fehlend.length - 1].montag}`}
          className="hinweis fehler plan-dringend-zeile"
        >
          <strong>
            {fehlend.length === 1
              ? `Bericht für KW ${fehlend[0].kw} fehlt`
              : `${fehlend.length} Berichte fehlen – der älteste: KW ${fehlend[fehlend.length - 1].kw}/${fehlend[fehlend.length - 1].jahr}`}
          </strong>
          <span>Schreiben</span>
        </Link>
      )}
    </div>
  );
}

/** Wege zu Jahreskalender, Urlaub und Einsatzwünschen. */
export function PlanVerweise({ daten: d }: { daten: PlanAntwort }) {
  return (
    <p className="aktionen links nicht-drucken">
      <Link
        zu={d.eigenes ? '/jahreskalender' : `/jahreskalender/${d.azubi.id}`}
        className="knopf schlicht"
      >
        Jahreskalender anzeigen
      </Link>
      <Link zu={d.eigenes ? '/urlaub' : `/azubis/${d.azubi.id}/urlaub`} className="knopf schlicht">
        {d.eigenes ? 'Urlaub beantragen' : 'Urlaub ansehen'}
      </Link>
      {d.eigenes && (
        <Link zu="/einsatzwuensche" className="knopf schlicht">
          Einsatz wünschen
        </Link>
      )}
    </p>
  );
}
