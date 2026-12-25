import { useEffect, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { Icon } from './icons';
import type { IconName } from './icons';

/**
 * Dateiablage – der eine Baustein für alle Uploads im Portal (siehe docs/gestaltung.md).
 * - Am PC: Datei hineinziehen oder „… auswählen“. Am Handy (grober Zeiger) steht nur der Knopf, „hierher ziehen“ entfällt.
 * - Prüft Format und Größe schon im Browser – mit denselben Grenzen wie der Server – und sagt an der Stelle, was nicht passt.
 * - Gesperrt bleibt die Ablage sichtbar und erklärt, was fehlt (Einrichtungs-Schalter nie ausblenden).
 * - Ziehen ist nie der einzige Weg: Es gibt immer einen Knopf (WCAG 2.5.7).
 * Was nach der Wahl passiert (hochladen, lesen), entscheidet die Seite über `onDateien`; den Stand zeigt sie mit `<DateiZeile>` als `children`.
 */

export const groesseText = (bytes: number) =>
  bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** Passt die Datei zum accept-Text des Dateifelds (Endungen, „bild/*“, genaue Typen)? */
export function passtZu(datei: File, accept: string): boolean {
  const name = datei.name.toLowerCase();
  const typ = datei.type.toLowerCase();
  return accept
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean)
    .some((t) =>
      t.startsWith('.')
        ? name.endsWith(t)
        : t.endsWith('/*')
          ? typ.startsWith(t.slice(0, -1))
          : typ === t,
    );
}

const hatDateien = (e: DragEvent) =>
  !!e.dataTransfer && [...e.dataTransfer.types].includes('Files');

/**
 * Daneben fallen gelassen, öffnet der Browser die Datei selbst – und alles Ungespeicherte auf der Seite ist weg.
 * Solange eine Ablage zu sehen ist, fängt das Fenster solche Würfe ab.
 */
let waechter = 0;
const neben = (e: DragEvent) => {
  if (!hatDateien(e) || (e.target instanceof Element && e.target.closest('[data-ablage]'))) return;
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'none';
};
function wacheUeberWuerfe(): () => void {
  if (waechter++ === 0) {
    window.addEventListener('dragover', neben);
    window.addEventListener('drop', neben);
  }
  return () => {
    if (--waechter === 0) {
      window.removeEventListener('dragover', neben);
      window.removeEventListener('drop', neben);
    }
  };
}

export function DateiAblage({
  accept,
  typen,
  maxBytes,
  pruefe,
  titel,
  knopf,
  hinweis,
  mehrere = false,
  kamera,
  gesperrt,
  beschaeftigt = false,
  kompakt = false,
  fehler,
  wozu,
  bereich,
  zusatz,
  onDateien,
  children,
}: {
  /** accept des Dateifelds, z. B. „application/pdf“ oder „.zip,application/zip“ */
  accept: string;
  /** erlaubte Formate in Worten, für Fehler: „PDF“, „PNG, JPEG oder WebP“ */
  typen: string;
  maxBytes?: number;
  /** eigene Prüfung je Datei: Fehlertext oder null */
  pruefe?: (datei: File) => string | null;
  /** am PC über dem Knopf: „PDF hierher ziehen“ */
  titel: string;
  /** Knopf: „PDF auswählen“ */
  knopf: string;
  /** was erlaubt ist: „Nur PDF · höchstens 10 MB, 40 Seiten“ */
  hinweis?: ReactNode;
  mehrere?: boolean;
  /** Beschriftung für „Foto aufnehmen“ – öffnet die Kamera, nur am Handy und Tablet zu sehen */
  kamera?: string;
  /** Grund, warum es gerade nicht geht – die Ablage bleibt sichtbar, Knopf und Feld sind aus */
  gesperrt?: ReactNode;
  /** es läuft schon etwas – nichts Neues annehmen */
  beschaeftigt?: boolean;
  /** eine Zeile statt der großen Fläche (Formulare, Fenster) */
  kompakt?: boolean;
  /** Fehler der Seite (z. B. vom Server) – steht in der Ablage */
  fehler?: ReactNode;
  /** für Vorleseprogramme, wozu die Datei gehört: „für Montag“ */
  wozu?: string;
  /** größere Fläche, die ebenfalls Dateien annimmt (z. B. die ganze Karte „Anhänge“) */
  bereich?: RefObject<HTMLElement | null>;
  /** weitere Knöpfe neben „auswählen“ */
  zusatz?: ReactNode;
  onDateien: (dateien: File[]) => void;
  /** statt der leeren Ablage: gewählte Datei, Fortschritt, Ergebnis */
  children?: ReactNode;
}) {
  const [darueber, setDarueber] = useState(false);
  const [eigeneFehler, setEigeneFehler] = useState<string[]>([]);
  const feld = useRef<HTMLInputElement>(null);
  const foto = useRef<HTMLInputElement>(null);
  const flaeche = useRef<HTMLDivElement>(null);
  const aus = !!gesperrt || beschaeftigt;

  // die neuesten Werte für die Ereignisse am Element, ohne sie bei jeder Darstellung neu anzuhängen
  const stand = useRef({ aus, nimm: (_: File[]) => {} });
  const nimm = (liste: File[]) => {
    if (liste.length === 0) return;
    const gewaehlt = mehrere ? liste : liste.slice(0, 1);
    const fehlerTexte: string[] = [];
    if (!mehrere && liste.length > 1)
      fehlerTexte.push('Hier geht nur eine Datei auf einmal – genommen wurde die erste.');
    const gut = gewaehlt.filter((d) => {
      const text = !passtZu(d, accept)
        ? `„${d.name}“ geht hier nicht. Erlaubt: ${typen}.`
        : maxBytes !== undefined && d.size > maxBytes
          ? `„${d.name}“ ist ${groesseText(d.size)} groß. Erlaubt sind höchstens ${groesseText(maxBytes)}.`
          : (pruefe?.(d) ?? null);
      if (text) fehlerTexte.push(text);
      return !text;
    });
    setEigeneFehler(fehlerTexte);
    if (gut.length > 0) onDateien(gut);
  };
  stand.current = { aus, nimm };

  useEffect(() => wacheUeberWuerfe(), []);

  useEffect(() => {
    const el = bereich?.current ?? flaeche.current;
    if (!el) return;
    let tiefe = 0; // dragenter/dragleave kommen auch für jedes Kind-Element – erst bei 0 ist man wirklich draußen
    const rein = (e: DragEvent) => {
      if (!hatDateien(e)) return;
      e.preventDefault();
      tiefe++;
      if (!stand.current.aus) setDarueber(true);
    };
    const drueber = (e: DragEvent) => {
      if (!hatDateien(e)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = stand.current.aus ? 'none' : 'copy';
    };
    const raus = (e: DragEvent) => {
      if (!hatDateien(e)) return;
      tiefe = Math.max(0, tiefe - 1);
      if (tiefe === 0) setDarueber(false);
    };
    const fallen = (e: DragEvent) => {
      if (!hatDateien(e)) return;
      e.preventDefault();
      tiefe = 0;
      setDarueber(false);
      if (!stand.current.aus) stand.current.nimm([...(e.dataTransfer?.files ?? [])]);
    };
    el.setAttribute('data-ablage', '');
    el.addEventListener('dragenter', rein);
    el.addEventListener('dragover', drueber);
    el.addEventListener('dragleave', raus);
    el.addEventListener('drop', fallen);
    return () => {
      el.removeAttribute('data-ablage');
      el.removeEventListener('dragenter', rein);
      el.removeEventListener('dragover', drueber);
      el.removeEventListener('dragleave', raus);
      el.removeEventListener('drop', fallen);
    };
  }, [bereich]);

  useEffect(() => {
    if (aus) setDarueber(false);
  }, [aus]);

  const gewaehlt = (el: HTMLInputElement) => {
    const liste = [...(el.files ?? [])];
    el.value = ''; // dieselbe Datei soll sich noch einmal wählen lassen
    nimm(liste);
  };
  const vorleser = wozu ? <span className="nur-vorleser"> {wozu}</span> : null;
  const art = [
    'ablage',
    kompakt ? 'kompakt' : '',
    darueber ? 'darueber' : '',
    gesperrt ? 'gesperrt' : '',
    fehler || eigeneFehler.length ? 'mit-fehler' : '',
    children ? 'belegt' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div ref={flaeche} className={art}>
      <input
        ref={feld}
        className="nur-vorleser"
        type="file"
        accept={accept}
        multiple={mehrere}
        disabled={aus}
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => gewaehlt(e.target)}
      />
      {kamera && (
        <input
          ref={foto}
          className="nur-vorleser"
          type="file"
          accept="image/*"
          capture="environment"
          disabled={aus}
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => gewaehlt(e.target)}
        />
      )}
      {(fehler || eigeneFehler.length > 0) && (
        <div className="ablage-fehler" role="alert">
          <Icon name="warnung" />
          <div>
            {eigeneFehler.map((t) => (
              <p key={t}>{t}</p>
            ))}
            {fehler && <p>{fehler}</p>}
          </div>
        </div>
      )}
      {children}
      {gesperrt ? (
        <div className="ablage-leer">
          <span className="ablage-symbol" aria-hidden="true">
            <Icon name="schloss" groesse={22} />
          </span>
          <div className="ablage-grund">{gesperrt}</div>
          <button type="button" className="knopf schlicht klein" disabled>
            {knopf}
            {vorleser}
          </button>
        </div>
      ) : darueber ? (
        <div className="ablage-leer" aria-hidden="true">
          <span className="ablage-symbol">
            <Icon name="hochladen" groesse={22} />
          </span>
          <p className="ablage-titel">
            {mehrere ? 'Loslassen zum Ablegen – auch mehrere Dateien' : 'Loslassen zum Ablegen'}
          </p>
        </div>
      ) : (
        <div className="ablage-leer">
          <span className="ablage-symbol" aria-hidden="true">
            <Icon name="hochladen" groesse={22} />
          </span>
          {!children && <p className="ablage-titel ablage-ziehen">{titel}</p>}
          <div className="ablage-knoepfe">
            {kamera && (
              <button
                type="button"
                className="knopf klein ablage-kamera"
                disabled={aus}
                onClick={() => foto.current?.click()}
              >
                <Icon name="kamera" />
                {kamera}
                {vorleser}
              </button>
            )}
            <button
              type="button"
              className="knopf schlicht klein"
              disabled={aus}
              onClick={() => feld.current?.click()}
            >
              {knopf}
              {vorleser}
            </button>
            {zusatz}
          </div>
          {hinweis && !children && <p className="leise klein ablage-hinweis">{hinweis}</p>}
        </div>
      )}
    </div>
  );
}

/** Eine Datei in der Ablage: gewählt, wird hochgeladen (mit Prozent), wartet oder hat einen Fehler. */
export function DateiZeile({
  name,
  groesse,
  anteil,
  stand,
  fehler,
  symbol = 'datei',
  entfernen,
  onEntfernen,
}: {
  name: string;
  groesse?: number;
  /** 0 bis 1 – zeigt den Balken */
  anteil?: number;
  /** z. B. „Wird hochgeladen …“, „Wartet …“, „Wird geprüft …“ */
  stand?: string;
  fehler?: string;
  symbol?: IconName;
  /** Beschriftung des Knopfs mit dem Kreuz, z. B. „Datei entfernen“ oder „Hochladen abbrechen“ */
  entfernen?: string;
  onEntfernen?: () => void;
}) {
  const prozent = anteil === undefined ? null : Math.round(anteil * 100);
  return (
    <div
      className={`ablage-datei${fehler ? ' fehler' : ''}`}
      {...(stand || fehler ? { 'data-rueckmeldung': '' } : {})}
    >
      <span className="ablage-datei-symbol" aria-hidden="true">
        <Icon name={fehler ? 'warnung' : symbol} groesse={22} />
      </span>
      <span className="ablage-datei-text">
        <span className="ablage-datei-name">{name}</span>
        {fehler ? (
          <span className="klein" role="alert">
            {fehler}
          </span>
        ) : stand ? (
          <>
            <span className="leise klein" aria-hidden="true">
              {stand}
              {prozent !== null && ` ${prozent} %`}
            </span>
            <span className="nur-vorleser" role="status">
              {name}: {stand}
            </span>
          </>
        ) : (
          groesse !== undefined && <span className="leise klein">{groesseText(groesse)}</span>
        )}
        {prozent !== null && !fehler && (
          <span
            className="ablage-balken"
            role="progressbar"
            aria-label={`Fortschritt für ${name}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={prozent}
          >
            <span style={{ width: `${prozent}%` }} />
          </span>
        )}
      </span>
      {onEntfernen && entfernen && (
        <button
          type="button"
          className="ablage-weg"
          aria-label={`${entfernen}: ${name}`}
          title={entfernen}
          onClick={onEntfernen}
        >
          <Icon name="zu" />
        </button>
      )}
    </div>
  );
}
