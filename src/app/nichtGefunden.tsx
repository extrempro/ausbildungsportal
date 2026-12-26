import { useEffect, useState } from 'react';
import { Link } from '../router';

/**
 * Planer, Lernen und Anleitungen gibt es nur, wenn sie für den Azubi freigeschaltet sind – das erfährt die App beim Laden.
 * Wird etwas freigeschaltet, während das Portal offen ist (die Glocke meldet es und führt hierher), fragt die Seite
 * einmal nach, bevor sie „nicht gefunden“ sagt. Gibt es die Seite jetzt, zeigt die App sie von selbst.
 */
export function NichtGefunden({
  start,
  nachfragen,
}: {
  start: string;
  nachfragen: (() => Promise<void>) | null;
}) {
  const [fertig, setFertig] = useState(nachfragen === null);
  useEffect(() => {
    if (!nachfragen) return;
    let da = true;
    void nachfragen().then(() => da && setFertig(true));
    return () => {
      da = false;
    };
    // nur einmal je Seite – `nachfragen` ist bei jedem Zeichnen eine neue Funktion
  }, []);
  if (!fertig) return <p className="leise">Lädt …</p>;
  return (
    <>
      <h1>Seite nicht gefunden</h1>
      <p>
        <Link zu={start}>Zur Startseite</Link>
      </p>
    </>
  );
}
