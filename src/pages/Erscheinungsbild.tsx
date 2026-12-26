import { BegleiterSchalter } from '../begleiter';
import { VaultSchalter } from './GameVault';
import { melde, rueckfrage } from '../dialoge';
import { useState } from 'react';
import { api } from '../api';
import type { Logos } from '../api';
import { DateiAblage } from '../dateiAblage';
import { HandbuchLink } from '../handbuchLink';
import { TeamsApp } from '../teamsApp';
import { BetriebAngaben, Personalstelle } from '../betriebEinrichtung';
import { Link } from '../router';

const MAX = 150 * 1024;
type Schema = 'hell' | 'dunkel';

function LogoFeld({
  schema,
  logo,
  ersatz,
  onGeaendert,
}: {
  schema: Schema;
  logo: string | null;
  ersatz: string | null;
  onGeaendert: (l: Logos) => void;
}) {
  const [meldung, setMeldung] = useState<{ text: string; fehler: boolean } | null>(null);
  const name = schema === 'hell' ? 'helle' : 'dunkle';

  const waehle = (datei: File) => {
    setMeldung(null);
    const leser = new FileReader();
    leser.onerror = () => setMeldung({ text: 'Die Datei ließ sich nicht lesen.', fehler: true });
    leser.onload = async () => {
      try {
        onGeaendert(await api<Logos>('PUT', '/api/branding/logo', { daten: leser.result, schema }));
        setMeldung(null);
        melde(`Logo für die ${name} Darstellung gespeichert.`);
      } catch (err) {
        setMeldung({ text: err instanceof Error ? err.message : 'Fehler', fehler: true });
      }
    };
    leser.readAsDataURL(datei);
  };
  const entferne = async () => {
    if (
      !(await rueckfrage(
        `Das Logo für die ${name} Darstellung entfernen?\n\nIn der Kopfzeile und auf der Anmeldeseite steht dann wieder das Zeichen des Portals.`,
        { ja: 'Logo entfernen', gefahr: true },
      ))
    )
      return;
    try {
      onGeaendert(await api<Logos>('DELETE', `/api/branding/logo?schema=${schema}`));
      setMeldung(null);
      melde('Logo entfernt.');
    } catch (err) {
      setMeldung({ text: err instanceof Error ? err.message : 'Fehler', fehler: true });
    }
  };

  return (
    <section className="karte">
      <h2>Logo für die {name} Darstellung</h2>
      <div
        className={`logo-vorschau ${schema}`}
        aria-label={`Vorschau auf ${schema === 'hell' ? 'hellem' : 'dunklem'} Hintergrund`}
      >
        {logo ? (
          <img src={logo} alt={`Logo für die ${name} Darstellung`} />
        ) : ersatz ? (
          <>
            <img src={ersatz} alt="Logo der hellen Darstellung" />
            <span>Kein eigenes Logo – hier wird das Logo der hellen Darstellung gezeigt.</span>
          </>
        ) : (
          <span>Kein Logo hinterlegt – es wird das Standard-Symbol gezeigt.</span>
        )}
      </div>
      <DateiAblage
        accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
        typen="PNG, JPEG oder WebP"
        maxBytes={MAX}
        titel="Bild hierher ziehen"
        knopf={logo ? 'Anderes Bild wählen' : 'Bild wählen'}
        hinweis="PNG, JPEG oder WebP · höchstens 150 KB – größere Bilder bitte vorher verkleinern"
        kompakt
        wozu={`für die ${name} Darstellung`}
        fehler={meldung?.fehler ? meldung.text : undefined}
        onDateien={([d]) => waehle(d)}
      />
      <p className="leise klein">
        {schema === 'hell'
          ? 'Für hellen Hintergrund – die Anmeldeseite in heller Darstellung: am besten dunkle Schrift oder ein farbiges Logo.'
          : 'Für dunklen Hintergrund – die Kopfzeile und die dunkle Darstellung: am besten die helle oder weiße Fassung des Logos. Ohne eigenes Bild steht das helle Logo dort auf einem weißen Schild.'}
      </p>
      {logo && (
        <button type="button" className="knopf schlicht gefahr" onClick={() => void entferne()}>
          Logo entfernen
        </button>
      )}
    </section>
  );
}

/** Die Abschnitte der Einrichtung – jeder eine eigene Seite unter /verwaltung/einrichtung/…, „betrieb“ ist die erste. */
export const EINRICHTUNG_ABSCHNITTE = [
  'betrieb',
  'personalstelle',
  'logo',
  'azubis',
  'teams',
] as const;
export type EinrichtungAbschnitt = (typeof EINRICHTUNG_ABSCHNITTE)[number];

/**
 * Einrichtung des Portals – nur für den Super-Admin: Betrieb (Name, Anschrift, Bundesland), Personalstelle, Logo (je eines
 * für die helle und die dunkle Darstellung), Schalter für die Azubis (Begleiter, Game Vault) und die Teams-App.
 */
export function Einrichtung({
  abschnitt = 'betrieb',
  logos,
  onGeaendert,
}: {
  abschnitt?: EinrichtungAbschnitt;
  logos: Logos;
  onGeaendert: (l: Logos) => void;
}) {
  return (
    <>
      <h1>Einrichtung</h1>
      <p className="leise">
        Was für das ganze Portal gilt und einmal festgelegt wird. Nur du kannst es ändern.
      </p>
      {/* gleichrangige Seiten: je Abschnitt eine */}
      <nav className="reiter nicht-drucken" aria-label="Abschnitte der Einrichtung">
        <Link zu="/verwaltung/einrichtung">Betrieb</Link>
        <Link zu="/verwaltung/einrichtung/personalstelle">Personalstelle</Link>
        <Link zu="/verwaltung/einrichtung/logo">Logo</Link>
        <Link zu="/verwaltung/einrichtung/azubis">Für Azubis</Link>
        <Link zu="/verwaltung/einrichtung/teams">Teams-App</Link>
      </nav>
      {abschnitt === 'betrieb' && <BetriebAngaben />}
      {abschnitt === 'personalstelle' && <Personalstelle />}
      {abschnitt === 'logo' && (
        <>
          <p className="leise">
            Das Logo des Betriebs steht in der Kopfzeile und auf der Anmeldeseite, 32 Pixel hoch;
            der Name „Ausbildungsportal“ bleibt klein daneben. Die Kopfzeile ist immer dunkel – dort
            steht das Logo für die dunkle Darstellung.{' '}
            <HandbuchLink kapitel="logo">Logo</HandbuchLink>
          </p>
          <LogoFeld schema="hell" logo={logos.logo} ersatz={null} onGeaendert={onGeaendert} />
          <LogoFeld
            schema="dunkel"
            logo={logos.logoDunkel}
            ersatz={logos.logo}
            onGeaendert={onGeaendert}
          />
        </>
      )}
      {abschnitt === 'azubis' && (
        <>
          <BegleiterSchalter />
          <VaultSchalter />
        </>
      )}
      {abschnitt === 'teams' && <TeamsApp />}
    </>
  );
}
