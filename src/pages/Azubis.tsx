import { useEffect, useState } from 'react';
import { api } from '../api';
import type { AzubiKurz, Konto } from '../api';
import { AzubiKarte } from '../AzubiKarte';
import { Link } from '../router';
import { HandbuchLink } from '../handbuchLink';

export function Azubis({ ich }: { ich: Konto }) {
  const [azubis, setAzubis] = useState<AzubiKurz[] | null>(null);
  // Zuweisung beendet: nur noch die Berichte aus der eigenen Zeit
  const [fruehere, setFruehere] = useState<{ id: number; anzeigename: string; bis: string }[]>([]);
  const [fehler, setFehler] = useState('');
  const [suche, setSuche] = useState('');

  useEffect(() => {
    api<{ azubis: AzubiKurz[]; fruehere?: { id: number; anzeigename: string; bis: string }[] }>(
      'GET',
      '/api/azubis',
    ).then(
      (r) => {
        setAzubis(r.azubis);
        setFruehere(r.fruehere ?? []);
      },
      (e: Error) => setFehler(e.message),
    );
  }, []);

  const wort = suche.trim().toLowerCase();
  const sichtbar = (azubis ?? []).filter(
    (a) => !wort || `${a.anzeigename} ${a.beruf}`.toLowerCase().includes(wort),
  );

  return (
    <>
      <h1>Azubis</h1>
      <p className="leise">
        {ich.rolle !== 'ausbilder'
          ? 'Die Auszubildenden, die dir zugewiesen sind.'
          : ich.alleAzubis
            ? 'Alle Auszubildenden des Betriebs.'
            : 'Die Auszubildenden, für die du zuständig bist oder die du vertrittst – und alle, die noch keinen Ausbilder haben.'}{' '}
        Je Azubi siehst du den Stand der Ausbildung und der Berichte; darunter geht es direkt zu
        Profil, Ausbildungsplan, Berichtsheft und Urlaub.{' '}
        <HandbuchLink kapitel={ich.rolle === 'ausbilder' ? 'zustaendig' : 'aufgabe'}>
          {ich.rolle === 'ausbilder' ? 'Meine Azubis, Übernehmen, Vertretung' : 'Deine Aufgaben'}
        </HandbuchLink>
      </p>
      {fehler && (
        <p className="hinweis fehler" role="alert">
          {fehler}
        </p>
      )}
      {azubis === null && !fehler && <p className="leise">Lädt …</p>}
      {azubis?.length === 0 && (
        <p className="karte leise">
          {ich.rolle === 'ausbilder' ? (
            <>
              {ich.alleAzubis ? 'Noch keine Azubis.' : 'Du bist noch für keinen Azubi zuständig.'}{' '}
              Unter <Link zu="/verwaltung/konten">Konten</Link> lassen sich Azubis anlegen.
            </>
          ) : fruehere.length > 0 ? (
            'Dir ist gerade kein Azubi zugewiesen.'
          ) : (
            'Dir ist noch kein Azubi zugewiesen.'
          )}
        </p>
      )}
      {azubis && azubis.length > 4 && (
        <label className="suche">
          Azubi suchen
          <input
            type="search"
            value={suche}
            onChange={(e) => setSuche(e.target.value)}
            placeholder="Name oder Beruf"
          />
        </label>
      )}
      {azubis?.some((a) => a.betreuung === 'ohne') && (
        <p className="hinweis">
          <strong>Ohne Ausbilder:</strong> Diese Azubis sehen alle Ausbilder, bis jemand sie
          übernimmt. Das geht im Profil des Azubis mit „Azubi übernehmen“.
        </p>
      )}
      {sichtbar.length > 0 && (
        <ul className="azubi-karten">
          {sichtbar.map((a) => (
            <AzubiKarte key={a.id} a={a} />
          ))}
        </ul>
      )}
      {azubis && azubis.length > 0 && sichtbar.length === 0 && (
        <p className="karte leise">Kein Azubi passt zu „{suche}“.</p>
      )}
      {fruehere.length > 0 && (
        <section className="karte">
          <h2>Frühere Azubis</h2>
          <p className="leise">
            Deine Zuweisung ist beendet. Du siehst noch die Berichte der Wochen aus deiner Zeit und
            kannst sie abzeichnen – sonst nichts mehr von diesen Azubis.
          </p>
          <ul className="liste">
            {fruehere.map((a) => (
              <li key={a.id}>
                <Link zu={`/azubis/${a.id}/berichtsheft`}>Berichtsheft von {a.anzeigename}</Link>{' '}
                <span className="leise klein">
                  zugewiesen bis {a.bis.split('-').reverse().join('.')}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
