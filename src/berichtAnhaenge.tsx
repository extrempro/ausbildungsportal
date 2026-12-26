import { useRef, useState } from 'react';
import { api, ApiFehler, ladeDatei, ladeHoch } from './api';
import type { BerichtAnhang } from './api';
import { DateiAblage, DateiZeile, groesseText } from './dateiAblage';
import { melde, rueckfrage } from './dialoge';
import { Icon } from './icons';

export { groesseText };

/**
 * Anhänge an einem Bericht: Fotos und Dateien zu dem, was der Azubi gemacht hat.
 * - Tagesform: je Tag eine Liste (tag = Datum). Wochenform: eine Liste für den ganzen Bericht (tag = null).
 * - Ein Anhang wird sofort gespeichert und sofort gelöscht – unabhängig vom „Speichern“ des Berichts.
 * - Große Fotos verkleinert der Browser vor dem Hochladen, damit sie unter die Grenze passen.
 * - Dateien lassen sich auf die ganze Karte ziehen; jede bekommt eine eigene Zeile mit Stand (wartet, Prozent, Fehler).
 *   Eine Datei mit Fehler hält die anderen nicht auf.
 */
const MAX = 5 * 1024 * 1024;
const ERLAUBT = '.jpg,.jpeg,.png,.gif,.webp,.heic,.heif,.pdf,.docx,.xlsx,.pptx,.odt,.ods,.odp';
const AB_HIER_VERKLEINERN = 1.5 * 1024 * 1024;
const LANGE_SEITE = 2400;

/** Große JPEG-, PNG- und WebP-Fotos auf höchstens 2400 px an der langen Seite bringen. Klappt das nicht, bleibt die Datei, wie sie ist. */
async function verkleinere(datei: File): Promise<{ blob: Blob; name: string }> {
  const unveraendert = { blob: datei, name: datei.name };
  if (!/^image\/(jpeg|png|webp)$/.test(datei.type) || datei.size <= AB_HIER_VERKLEINERN)
    return unveraendert;
  try {
    const bild = await createImageBitmap(datei);
    const faktor = Math.min(1, LANGE_SEITE / Math.max(bild.width, bild.height));
    const flaeche = document.createElement('canvas');
    flaeche.width = Math.round(bild.width * faktor);
    flaeche.height = Math.round(bild.height * faktor);
    const stift = flaeche.getContext('2d');
    if (!stift) return unveraendert;
    // weißer Grund, falls das Bild durchsichtige Stellen hat – JPEG kennt keine
    stift.fillStyle = '#ffffff';
    stift.fillRect(0, 0, flaeche.width, flaeche.height);
    stift.drawImage(bild, 0, 0, flaeche.width, flaeche.height);
    bild.close();
    const blob = await new Promise<Blob | null>((fertig) =>
      flaeche.toBlob(fertig, 'image/jpeg', 0.85),
    );
    if (!blob || blob.size >= datei.size) return unveraendert;
    return { blob, name: datei.name.replace(/\.[^.]+$/, '') + '.jpg' };
  } catch {
    return unveraendert;
  }
}

interface Hochladen {
  id: number;
  datei: File;
  stand: 'wartet' | 'verkleinern' | 'hochladen' | 'fehler';
  anteil: number;
  fehler?: string;
  abbruch: AbortController;
}

const knopfText = (anzahl: number) =>
  anzahl > 0 ? 'Weitere Fotos oder Dateien' : 'Foto oder Datei auswählen';

export function Anhaenge({
  pfad,
  liste,
  tag,
  schreibbar,
  wo,
  vorher,
  onGeaendert,
}: {
  /** /api/azubis/<id>/berichte/<montag> */
  pfad: string;
  /** alle Anhänge des Berichts – gezeigt werden die zu `tag` */
  liste: BerichtAnhang[];
  tag: string | null;
  schreibbar: boolean;
  /** wozu die Anhänge gehören, für Vorleseprogramme und Meldungen: „Montag“ oder „diesem Bericht“ */
  wo: string;
  /** vor dem Hochladen: Bericht speichern, falls nötig; false bricht ab */
  vorher?: () => Promise<boolean>;
  onGeaendert?: (liste: BerichtAnhang[]) => void;
}) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState('');
  /** Dateien, die gerade dran sind oder warten – und solche, die nicht angehängt wurden */
  const [warteschlange, setWarteschlange] = useState<Hochladen[]>([]);
  const karte = useRef<HTMLDivElement>(null);
  const zaehler = useRef(0);
  const eigene = liste.filter((a) => a.tag === tag);
  const adresse = (a: BerichtAnhang) => `${pfad}/anhaenge/${a.id}`;
  const aendere = (id: number, teil: Partial<Hochladen>) =>
    setWarteschlange((w) => w.map((x) => (x.id === id ? { ...x, ...teil } : x)));
  const weg = (id: number) => setWarteschlange((w) => w.filter((x) => x.id !== id));

  const ladeHochAlle = async (dateien: File[]) => {
    setFehler('');
    const neu: Hochladen[] = dateien.map((d) => ({
      id: ++zaehler.current,
      datei: d,
      stand: 'wartet',
      anteil: 0,
      abbruch: new AbortController(),
    }));
    setWarteschlange((w) => [...w.filter((x) => x.stand === 'fehler'), ...neu]);
    setLaeuft(true);
    let gespeichert = 0;
    try {
      if (vorher && !(await vorher())) {
        setWarteschlange((w) => w.filter((x) => !neu.includes(x)));
        return;
      }
      for (const h of neu) {
        if (h.abbruch.signal.aborted) continue;
        try {
          aendere(h.id, { stand: 'verkleinern' });
          const { blob, name } = await verkleinere(h.datei);
          if (blob.size > MAX)
            throw new ApiFehler(
              413,
              `Zu groß: ${groesseText(blob.size)}. Je Datei gehen höchstens 5 MB.`,
            );
          if (h.abbruch.signal.aborted) continue;
          aendere(h.id, { stand: 'hochladen', anteil: 0 });
          const antwort = await ladeHoch<{ anhaenge: BerichtAnhang[] }>(
            `${pfad}/anhaenge?name=${encodeURIComponent(name)}${tag ? `&tag=${tag}` : ''}`,
            blob,
            'application/octet-stream',
            {
              fortschritt: (anteil) => aendere(h.id, { anteil }),
              abbruch: h.abbruch.signal,
            },
          );
          onGeaendert?.(antwort.anhaenge);
          weg(h.id);
          gespeichert++;
        } catch (e) {
          if (e instanceof ApiFehler && e.code === 'abgebrochen') weg(h.id);
          else
            aendere(h.id, {
              stand: 'fehler',
              fehler: e instanceof Error ? e.message : 'Der Anhang wurde nicht gespeichert.',
            });
        }
      }
      if (gespeichert > 0)
        melde(gespeichert === 1 ? 'Anhang gespeichert.' : `${gespeichert} Anhänge gespeichert.`);
    } catch (e) {
      setWarteschlange((w) => w.filter((x) => !neu.includes(x)));
      setFehler(e instanceof Error ? e.message : 'Der Anhang wurde nicht gespeichert.');
    } finally {
      setLaeuft(false);
    }
  };

  const abbrechen = (h: Hochladen) => {
    h.abbruch.abort();
    weg(h.id);
  };

  const loesche = async (a: BerichtAnhang) => {
    if (
      !(await rueckfrage(`Anhang löschen?\n\n„${a.name}“ wird sofort und endgültig entfernt.`, {
        ja: 'Anhang löschen',
        gefahr: true,
      }))
    )
      return;
    setFehler('');
    setLaeuft(true);
    try {
      onGeaendert?.((await api<{ anhaenge: BerichtAnhang[] }>('DELETE', adresse(a))).anhaenge);
      melde('Anhang gelöscht.');
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Der Anhang wurde nicht gelöscht.');
    } finally {
      setLaeuft(false);
    }
  };

  const hole = async (a: BerichtAnhang) => {
    setFehler('');
    try {
      await ladeDatei(adresse(a));
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Die Datei ließ sich nicht herunterladen.');
    }
  };

  if (!schreibbar && eigene.length === 0) return null;
  return (
    <div className="anhaenge" ref={karte}>
      {eigene.length > 0 && (
        <ul className="anhang-liste" aria-label={`Anhänge zu ${wo}`}>
          {eigene.map((a) => (
            <li key={a.id}>
              {a.vorschau ? (
                <a
                  className="anhang-bild"
                  href={adresse(a)}
                  target="_blank"
                  rel="noreferrer"
                  title={`${a.name} in neuem Fenster öffnen`}
                >
                  <img src={adresse(a)} alt={`Foto: ${a.name}`} loading="lazy" />
                </a>
              ) : (
                <span className="anhang-symbol" aria-hidden="true">
                  <Icon name={a.art === 'bild' ? 'bild' : 'pdf'} groesse={28} />
                </span>
              )}
              <span className="anhang-text">
                <span className="anhang-name">{a.name}</span>
                <span className="leise klein">{groesseText(a.groesse)}</span>
              </span>
              <span className="anhang-knoepfe">
                {!a.vorschau && (
                  <button
                    type="button"
                    className="knopf schlicht klein"
                    onClick={() => void hole(a)}
                  >
                    Herunterladen<span className="nur-vorleser">: {a.name}</span>
                  </button>
                )}
                {schreibbar && (
                  <button
                    type="button"
                    className="knopf schlicht klein gefahr"
                    disabled={laeuft}
                    onClick={() => void loesche(a)}
                  >
                    Löschen<span className="nur-vorleser">: {a.name}</span>
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {fehler && (
        <p className="hinweis fehler" role="alert">
          {fehler}
        </p>
      )}
      {warteschlange.length > 0 && (
        <ul className="anhang-warteschlange" aria-label={`Neue Anhänge zu ${wo}`}>
          {warteschlange.map((h) => (
            <li key={h.id}>
              <DateiZeile
                name={h.datei.name}
                symbol={h.datei.type.startsWith('image/') ? 'bild' : 'datei'}
                stand={
                  h.stand === 'wartet'
                    ? 'Wartet …'
                    : h.stand === 'verkleinern'
                      ? 'Wird verkleinert …'
                      : h.stand === 'hochladen'
                        ? 'Wird hochgeladen …'
                        : undefined
                }
                anteil={h.stand === 'hochladen' ? h.anteil : undefined}
                fehler={
                  h.stand === 'fehler' ? `Nicht angehängt. ${h.fehler ?? ''}`.trim() : undefined
                }
                entfernen={h.stand === 'fehler' ? 'Hinweis schließen' : 'Hochladen abbrechen'}
                onEntfernen={() => abbrechen(h)}
              />
            </li>
          ))}
        </ul>
      )}
      {schreibbar && (
        <DateiAblage
          accept={ERLAUBT}
          typen="Bilder, PDF und Office-Dateien (Word, Excel, PowerPoint, OpenDocument)"
          titel="Fotos oder Dateien hierher ziehen"
          knopf={knopfText(eigene.length)}
          kamera="Foto aufnehmen"
          hinweis="Bilder, PDF, Word, Excel, PowerPoint, OpenDocument · je höchstens 5 MB · große Fotos werden verkleinert"
          mehrere
          kompakt
          wozu={`für ${wo}`}
          bereich={karte}
          beschaeftigt={laeuft}
          onDateien={(d) => void ladeHochAlle(d)}
        />
      )}
    </div>
  );
}
