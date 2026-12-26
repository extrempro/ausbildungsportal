/** Angebot der Führung beim ersten Besuch, über dem Inhalt. */
export function FuehrungAngebot({
  onStarten,
  onSpaeter,
}: {
  onStarten: () => void;
  onSpaeter: () => void;
}) {
  return (
    <aside className="hinweis fuehrung-angebot nicht-drucken" aria-label="Führung durch das Portal">
      <span>
        <strong>Neu hier?</strong> Eine kurze Führung zeigt dir in einer Minute das Wichtigste.
      </span>
      <span className="fuehrung-rechts">
        <button type="button" className="knopf klein" onClick={onStarten}>
          Führung starten
        </button>
        <button type="button" className="knopf schlicht klein" onClick={onSpaeter}>
          Später
        </button>
      </span>
    </aside>
  );
}
