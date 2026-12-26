import { Fehler, koerper, text } from './api-basis';
import type { Kontext, Route } from './api-basis';
import { GraphFehler } from './teams';

/**
 * Suche nach Personen in Microsoft Entra – beim Anlegen mehrerer Konten genügt dann der Name.
 *
 * - Eingeschaltet über ENTRA_SUCHE=true; braucht die Anwendungsberechtigung User.ReadBasic.All (mit Administratorzustimmung).
 * - Das Portal sucht als App (Client-Credentials), nicht mit dem Token der angemeldeten Person – die Tokens der Personen
 *   bewahrt es nicht auf.
 * - Gespeichert wird nichts: Die Treffer gehen nur an die Person, die sucht. Erst beim Anlegen entsteht das Konto wie bisher.
 * - Gastkonten (#EXT#, userType Guest) und abgeschaltete Konten erscheinen nicht, soweit Microsoft diese Angaben liefert.
 * - Stimmt ein Anzeigename genau, zählen nur diese Treffer; sonst höchstens fünf ähnliche.
 */

/** So viele Namen höchstens je Anfrage – wie beim Anlegen */
export const HOECHST_NAMEN = 50;
/** So viele Treffer je Name höchstens */
const HOECHST_TREFFER = 5;

export interface Treffer {
  anmeldename: string;
  anzeigename: string;
  /** Abteilung aus Entra, wenn Microsoft sie mit der Berechtigung liefert – nur zum Unterscheiden gleicher Namen */
  abteilung?: string;
}

interface GraphNutzer {
  displayName?: unknown;
  userPrincipalName?: unknown;
  userType?: unknown;
  accountEnabled?: unknown;
  department?: unknown;
}

/** Vergleichsform eines Namens: klein, ohne doppelte Leerzeichen */
const gleichform = (s: string) =>
  s.normalize('NFC').toLocaleLowerCase('de').replace(/\s+/g, ' ').trim();

/** Ein Wort für $search – Anführungszeichen und Rückstriche würden die Abfrage verändern */
const wort = (s: string) => s.replace(/["\\]/g, '');

const MIT_ABTEILUNG = 'displayName,userPrincipalName,userType,accountEnabled,department';
const NUR_BASIS = 'displayName,userPrincipalName';

/** Sucht einen Namen in Entra. Wirft GraphFehler, wenn Microsoft ablehnt. */
export async function sucheName(k: Kontext, name: string): Promise<Treffer[]> {
  const woerter = name
    .split(/\s+/)
    .map(wort)
    .filter((w) => w.length > 0)
    .slice(0, 4);
  if (woerter.length === 0) return [];
  const suche = woerter.map((w) => `"displayName:${w}"`).join(' AND ');
  const frage = (felder: string) =>
    `/users?$search=${encodeURIComponent(suche)}&$select=${felder}&$top=25&$count=true`;
  let antwort: unknown;
  try {
    antwort = await k.graphLesen(frage(MIT_ABTEILUNG), { ConsistencyLevel: 'eventual' });
  } catch (e) {
    // Mit der kleinsten Berechtigung liefert Microsoft womöglich nicht alle Felder – dann nur das Basisprofil
    if (!(e instanceof GraphFehler) || (e.status !== 400 && e.status !== 403)) throw e;
    antwort = await k.graphLesen(frage(NUR_BASIS), { ConsistencyLevel: 'eventual' });
  }
  const liste = (antwort as { value?: unknown })?.value;
  if (!Array.isArray(liste)) return [];
  const treffer: Treffer[] = [];
  for (const roh of liste as GraphNutzer[]) {
    if (typeof roh?.userPrincipalName !== 'string' || typeof roh.displayName !== 'string') continue;
    const upn = roh.userPrincipalName.toLowerCase();
    if (upn.includes('#ext#') || roh.userType === 'Guest' || roh.accountEnabled === false) continue;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(upn)) continue;
    treffer.push({
      anmeldename: upn,
      anzeigename: roh.displayName.slice(0, 120),
      ...(typeof roh.department === 'string' && roh.department
        ? { abteilung: roh.department.slice(0, 80) }
        : {}),
    });
  }
  const genau = treffer.filter((t) => gleichform(t.anzeigename) === gleichform(name));
  return (genau.length > 0 ? genau : treffer).slice(0, HOECHST_TREFFER);
}

/** Verständlicher Grund, wenn die Suche nicht klappt – ohne Token oder Geheimnis */
export function suchFehlertext(e: unknown): string {
  if (e instanceof GraphFehler) {
    if (e.code === 'invalid_client' || e.code === 'unauthorized_client')
      return 'Microsoft lehnt die Anmeldung des Portals ab: Client-ID oder Geheimnis (ENTRA_CLIENT_SECRET) prüfen.';
    if (e.status === 401 || e.status === 403)
      return 'Microsoft lehnt die Suche ab: Der App-Registrierung fehlt die Anwendungsberechtigung User.ReadBasic.All (mit Administratorzustimmung).';
    if (e.status === 429)
      return 'Microsoft bremst gerade (zu viele Anfragen). Später noch einmal versuchen.';
    return `Die Suche in Microsoft antwortet mit einem Fehler (Status ${e.status}).`;
  }
  if (e instanceof Error && e.name === 'TimeoutError') return 'Microsoft antwortet nicht.';
  return 'Microsoft ist nicht erreichbar. Der Server braucht ausgehend login.microsoftonline.com und graph.microsoft.com.';
}

export const SUCHE_ROUTEN: Route[] = [
  {
    // Namen in Entra suchen; je Name die Treffer (keiner, einer oder mehrere zum Auswählen)
    m: 'POST',
    p: '/api/konten/suche',
    wer: ['admin', 'ausbilder'],
    // je Aufruf bis zu 50 Namen, also höchstens 1000 Anfragen an Microsoft in 15 Minuten
    jeKonto: 20,
    h: async (c) => {
      if (!c.k.cfg.entraSuche)
        throw new Fehler(409, 'Die Suche in Microsoft ist nicht eingerichtet');
      const body = koerper(c);
      if (!Array.isArray(body.namen) || body.namen.length === 0)
        throw new Fehler(400, 'Keine Namen angegeben');
      if (body.namen.length > HOECHST_NAMEN)
        throw new Fehler(400, `Höchstens ${HOECHST_NAMEN} Namen auf einmal`);
      const namen = body.namen.map((n: unknown) => text(n, 120, 'Name'));
      const ergebnisse: Treffer[][] = [];
      try {
        // fünf Anfragen gleichzeitig – genug für 50 Namen, ohne Microsoft zu drängeln
        for (let i = 0; i < namen.length; i += 5) {
          ergebnisse.push(
            ...(await Promise.all(namen.slice(i, i + 5).map((n: string) => sucheName(c.k, n)))),
          );
        }
      } catch (e) {
        c.k.log(
          `Suche in Microsoft fehlgeschlagen: ${e instanceof GraphFehler ? e.message : e instanceof Error ? e.name : 'unbekannt'}`,
        );
        throw new Fehler(502, suchFehlertext(e));
      }
      return { status: 200, body: { ergebnisse: ergebnisse.map((treffer) => ({ treffer })) } };
    },
  },
];
