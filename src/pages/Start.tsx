import { useEffect, useState } from 'react';
import { api, ROLLE_TEXT } from '../api';
import { AzubiKarte } from '../AzubiKarte';
import type { AzubiKurz, Konto, OffenerBericht } from '../api';
import { Icon } from '../icons';
import { Link } from '../router';

export function Start({ konto }: { konto: Konto }) {
  const [azubis, setAzubis] = useState<AzubiKurz[] | null>(null);
  const [wartend, setWartend] = useState<number | null>(null);
  const [urlaub, setUrlaub] = useState<number | null>(null);
  const betreut = konto.rolle === 'ausbilder' || konto.rolle === 'beauftragter';

  useEffect(() => {
    if (betreut)
      api<{ azubis: AzubiKurz[] }>('GET', '/api/azubis').then(
        (r) => setAzubis(r.azubis),
        () => setAzubis([]),
      );
    if (betreut)
      api<{ offen: OffenerBericht[] }>('GET', '/api/abzeichnen').then(
        (r) => setWartend(r.offen.length),
        () => {},
      );
    if (betreut)
      api<{ zuTun: number }>('GET', '/api/urlaub').then(
        (r) => setUrlaub(r.zuTun),
        () => {},
      );
  }, [betreut, konto.rolle, konto.id]);

  // Summen über alle Azubis, die das Konto sieht
  const fehlend = azubis ? azubis.reduce((n, a) => n + a.berichte.fehlend, 0) : null;
  const mitFehlenden = azubis ? azubis.filter((a) => a.berichte.fehlend > 0).length : 0;
  const zurueck = azubis ? azubis.reduce((n, a) => n + a.berichte.zurueck, 0) : null;

  return (
    <>
      <h1>Hallo {konto.anzeigename}</h1>
      <p className="leise">Angemeldet als {ROLLE_TEXT[konto.rolle]}.</p>
      {betreut && (
        <div className="kacheln">
          <Link zu="/abzeichnen" className={`kachel${wartend ? ' warnung' : ''}`}>
            <span className="kachel-symbol gelb" aria-hidden="true">
              <Icon name="heft" />
            </span>
            <span className="kachel-wert">{wartend ?? '–'}</span>
            <span className="kachel-text">
              {wartend === 1 ? 'Bericht wartet' : 'Berichte warten'}
            </span>
            <span className="kachel-zusatz">auf deine Unterschrift</span>
          </Link>
          <Link zu="/urlaub" className={`kachel${urlaub ? ' warnung' : ''}`}>
            <span className="kachel-symbol rosa" aria-hidden="true">
              <Icon name="urlaub" />
            </span>
            <span className="kachel-wert">{urlaub ?? '–'}</span>
            <span className="kachel-text">
              {urlaub === 1 ? 'Urlaubsantrag wartet' : 'Urlaubsanträge warten'}
            </span>
            <span className="kachel-zusatz">
              {konto.rolle === 'ausbilder' ? 'auf deine Entscheidung' : 'auf deine Bestätigung'}
            </span>
          </Link>
          {/* was bei den Azubis liegen geblieben ist – daran lässt sich etwas tun */}
          <Link zu="/azubis" className={`kachel${fehlend ? ' warnung' : ''}`}>
            <span className="kachel-symbol lila" aria-hidden="true">
              <Icon name="azubis" />
            </span>
            <span className="kachel-wert">{fehlend ?? '–'}</span>
            <span className="kachel-text">
              {fehlend === 1 ? 'Bericht fehlt' : 'Berichte fehlen'}
            </span>
            <span className="kachel-zusatz">
              {azubis === null
                ? 'für vergangene Wochen'
                : `für vergangene Wochen · ${mitFehlenden === 1 ? '1 Azubi' : `${mitFehlenden} Azubis`}`}
            </span>
          </Link>
          <Link zu="/azubis" className={`kachel${zurueck ? ' warnung' : ''}`}>
            <span className="kachel-symbol himmel" aria-hidden="true">
              <Icon name="uebersicht" />
            </span>
            <span className="kachel-wert">{zurueck ?? '–'}</span>
            <span className="kachel-text">
              {zurueck === 1 ? 'Bericht zurückgegeben' : 'Berichte zurückgegeben'}
            </span>
            <span className="kachel-zusatz">noch nicht überarbeitet</span>
          </Link>
        </div>
      )}

      {betreut && (
        <section className="start-azubis">
          <h2 className="abschnitt-titel">
            {konto.rolle !== 'ausbilder'
              ? 'Mir zugewiesene Azubis'
              : konto.alleAzubis
                ? 'Alle Azubis'
                : 'Meine Azubis'}
          </h2>
          {azubis === null ? (
            <p className="leise">Lädt …</p>
          ) : azubis.length === 0 ? (
            <p className="karte leise">
              {konto.rolle === 'ausbilder' ? (
                <>
                  {konto.alleAzubis
                    ? 'Noch keine Azubis.'
                    : 'Du bist noch für keinen Azubi zuständig.'}{' '}
                  Unter <Link zu="/verwaltung/konten">Konten</Link> lassen sich Azubis anlegen.
                </>
              ) : (
                'Dir ist noch kein Azubi zugewiesen.'
              )}
            </p>
          ) : (
            <ul className="azubi-karten">
              {azubis.map((a) => (
                <AzubiKarte key={a.id} a={a} />
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}
