import { PasswortFormular } from '../pages/Konto';

/** Erste Anmeldung mit Startpasswort: Erst ein eigenes Passwort, dann das Portal. */
export function PasswortWechsel({
  onFertig,
  onAbmelden,
}: {
  onFertig: () => Promise<void>;
  onAbmelden: () => void;
}) {
  return (
    <main className="schmal">
      <h1>Passwort ändern</h1>
      <p className="leise">
        Das Startpasswort gilt nur für die erste Anmeldung. Bitte jetzt ein eigenes Passwort
        vergeben.
      </p>
      <div className="karte">
        <PasswortFormular onFertig={onFertig} />
      </div>
      <button className="knopf schlicht" onClick={onAbmelden}>
        Abmelden
      </button>
    </main>
  );
}
