import { merkeAbgelehnt, merkeAnfrage } from './alarm';
import { abgelaufeneAusbildungen } from './aufbewahrung';
import { timingSafeEqual } from 'node:crypto';
import { datumOderNull, Fehler, holeBenutzer, idAus, istObjekt, koerper, text } from './api-basis';
import { ABO_ROUTEN } from './abo';
import { JAHR_ROUTEN } from './jahr';
import {
  ABTEILUNG_ROUTEN,
  abteilungAus,
  HOECHST_PERSONEN,
  personenFest,
  personenZahl,
  tragePersonEin,
} from './abteilung';
import { BILD_ROUTEN, merkeBild } from './bild';
import { EINREICHUNG_ROUTEN } from './lern-einreichung';
import { URLAUB_ROUTEN } from './urlaub';
import type { Anfrage, Antwort, Ctx, Kontext, Route } from './api-basis';
import { LERN_ROUTEN, paketVon, allgemeinesPaket } from './lernen';
import type { Config } from './config';
import type { DB } from './db';
import { transaktion } from './db';
import { heute } from './datum';
import { fehlerText, pkceChallenge, zufall } from './entra';
import { hashePasswort, pruefePasswort, pruefeRegeln, zufallsPasswort } from './passwort';
import { leseProtokoll, protokolliere } from './protokoll';
import {
  betreuung,
  darfAzubiSehen,
  darfAzubiVerwalten,
  darfKontoLoeschen,
  darfKontoSehen,
  darfKontoVerwalten,
  darfRolleVergeben,
  fruehereAzubis,
  sichtbareAzubis,
  zustaendiger,
  darfMicrosoftBindungAendern,
} from './rechte';
import {
  beendeAlleSitzungen,
  beendeEigeneSitzung,
  beendeSitzung,
  beginneSitzung,
  eigeneSitzungen,
  geraetAus,
  HOECHST_MS,
  pruefeSitzung,
  raeumeAuf,
  sitzungsEnde,
} from './sitzung';
import { AKTIVITAET_ROUTEN } from './aktivitaet';
import { BENACHRICHTIGUNG_ROUTEN } from './benachrichtigung';
import { TEAMS_ROUTEN, teamsAktiv } from './teams';
import { KLASSEN_ROUTEN } from './klassen';
import { SCHULPLAN_ROUTEN } from './schulplan';
import { BERICHTSHEFT_IMPORT_ROUTEN } from './berichtsheft-import';
import { pruefeTeamsToken, TeamsSsoFehler } from './teams-sso';
import { ANHANG_ROUTEN } from './bericht-anhang';
import { FIRMENTERMIN_ROUTEN } from './firmentermin';
import { BERICHT_ROUTEN } from './berichte';
import { BRANDING_ROUTEN } from './branding';
import { leseChangelog } from './changelog';
import { MELDUNG_ROUTEN } from './meldungen';
import { PLAN_ROUTEN } from './plan';
import { WUNSCH_ROUTEN } from './wunsch';
import { ERINNERUNG_ROUTEN } from './erinnerung';
import { SUCHE_ROUTEN } from './entra-suche';
import { BEGLEITER_ROUTEN } from './begleiter';
import { REGAL_ROUTEN, vaultErlaubt } from './regal';
import { LERNSPIEL_ROUTEN } from './lernspiele';
import { DUELL_ROUTEN } from './duelle';
import { PLANER_ROUTEN, planerFuer } from './planer';
import { azubiUebersicht, STAMMDATEN_ROUTEN } from './stammdaten';
import { alsKonto, kontoFuer, ROLLEN } from './typen';
import type { BenutzerZeile, Rolle, Zuweisung } from './typen';

const MAX_FEHLVERSUCHE = 5;
const WARTEZEIT_MS = 15 * 60 * 1000;
const PASSWORT_JE_IP = 30;
const ENTRA_JE_IP = 600;
const ANMELDEVORGANG_MS = 10 * 60 * 1000;
const FALSCH =
  'Anmeldung nicht möglich: Benutzername oder Passwort falsch, oder zu viele Fehlversuche (dann in 15 Minuten erneut versuchen).';

// ---------- Hilfen ----------

export { Fehler } from './api-basis';
export type { Anfrage, Antwort, Kontext, Route } from './api-basis';

function gleich(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** So viele Konten lassen sich höchstens auf einmal anlegen */
export const HOECHST_AUF_EINMAL = 50;

function nachAnmeldename(db: DB, name: string): BenutzerZeile | undefined {
  return db.prepare('SELECT * FROM benutzer WHERE anmeldename = ?').get(name) as
    BenutzerZeile | undefined;
}

// ---------- Cookies ----------

/** Mit HTTPS das Präfix __Host-: Der Browser nimmt das Cookie dann nur mit Secure, Path=/ und ohne Domain an. */
export function cookieName(cfg: Config, art: 'sitzung' | 'anmeldung' | 'teams'): string {
  return `${cfg.sicher ? '__Host-' : ''}ap_${art}`;
}

/**
 * Sitzung im Browser: SameSite=Lax. Sitzung in der Teams-App (eingebettet in Teams): SameSite=None und partitioniert –
 * der Browser schickt dieses Cookie nur, wenn das Portal unter Teams eingebettet ist, nie beim Aufruf im Browser.
 */
function setzeCookie(
  cfg: Config,
  art: 'sitzung' | 'anmeldung' | 'teams',
  wert: string,
  maxAlterS: number,
): string {
  const art_ = art === 'teams' ? 'SameSite=None; Partitioned' : 'SameSite=Lax';
  return `${cookieName(cfg, art)}=${wert}; Path=/; HttpOnly; ${art_}; Max-Age=${maxAlterS}${cfg.sicher || art === 'teams' ? '; Secure' : ''}`;
}

function sitzungsAntwort(
  k: Kontext,
  a: Anfrage,
  b: BenutzerZeile,
  antwort: Antwort,
  art: 'sitzung' | 'teams' = 'sitzung',
): Antwort {
  const jetzt = k.jetzt();
  raeumeAuf(k.db, jetzt);
  const geraet = geraetAus(a.headers['user-agent']);
  // erneute Anmeldung im selben Browser: die bisherige Sitzung dieses Browsers endet (ASVS 7.2.4) – andere Geräte bleiben angemeldet
  beendeSitzung(k.db, a.cookies[cookieName(k.cfg, art)]);
  const token = beginneSitzung(
    k.db,
    b.id,
    jetzt,
    art === 'teams' ? ['Teams', geraet].filter(Boolean).join(' · ') : geraet,
  );
  k.db
    .prepare(
      'UPDATE benutzer SET letzte_anmeldung = ?, fehlversuche = 0, gesperrt_bis = NULL WHERE id = ?',
    )
    .run(jetzt.toISOString(), b.id);
  return {
    ...antwort,
    cookies: [
      ...(antwort.cookies ?? []),
      setzeCookie(k.cfg, art, token, Math.floor(HOECHST_MS / 1000)),
    ],
  };
}

/**
 * Konto zu einer Microsoft-Anmeldung: über die Objekt-ID – bei der ersten Anmeldung über den Anmeldenamen, dann fest an die
 * Objekt-ID gebunden. Ein geänderter Anmeldename in Entra wird nachgezogen, ebenso der Anzeigename (Entra ist dafür die Quelle –
 * z. B. nach einer Heirat). Gilt für die Anmeldung im Browser und in Teams.
 */
function entraKonto(
  db: DB,
  jetzt: Date,
  wer: { oid: string; anmeldename: string; name?: string },
): { b: BenutzerZeile } | { fehler: 'kein_zugang' | 'gesperrt' } {
  let b = db
    .prepare("SELECT * FROM benutzer WHERE anmeldung = 'entra' AND entra_oid = ?")
    .get(wer.oid) as BenutzerZeile | undefined;
  if (!b) {
    // erste Anmeldung: vorab angelegtes Konto über den Anmeldenamen finden und fest an die Objekt-ID binden
    const neu = wer.anmeldename
      ? (db
          .prepare(
            "SELECT * FROM benutzer WHERE anmeldung = 'entra' AND entra_oid IS NULL AND anmeldename = ?",
          )
          .get(wer.anmeldename) as BenutzerZeile | undefined)
      : undefined;
    if (neu) {
      db.prepare('UPDATE benutzer SET entra_oid = ? WHERE id = ?').run(wer.oid, neu.id);
      protokolliere(db, jetzt, 'konto', 'entra_verknuepft', neu, null);
      b = neu;
    }
  } else if (
    wer.anmeldename &&
    b.anmeldename !== wer.anmeldename &&
    !nachAnmeldename(db, wer.anmeldename)
  ) {
    // Anmeldename in Entra geändert (z. B. Namenswechsel): nachziehen, der Zugang hängt an der Objekt-ID
    db.prepare('UPDATE benutzer SET anmeldename = ? WHERE id = ?').run(wer.anmeldename, b.id);
    protokolliere(
      db,
      jetzt,
      'konto',
      'konto_geaendert',
      b,
      b,
      `Anmeldename laut Entra jetzt ${wer.anmeldename}`,
    );
  }
  if (!b) {
    protokolliere(
      db,
      jetzt,
      'konto',
      'anmeldung_fehlgeschlagen',
      null,
      null,
      `Entra-Konto ${wer.anmeldename.slice(0, 120)} ohne Konto in der App`,
    );
    return { fehler: 'kein_zugang' };
  }
  if (b.status !== 'aktiv') {
    protokolliere(db, jetzt, 'konto', 'anmeldung_fehlgeschlagen', null, b, 'Konto gesperrt');
    return { fehler: 'gesperrt' };
  }
  const name = entraAnzeigename(wer.name);
  if (name && name !== b.anzeigename) {
    // Unterschriften unter alten Berichten tragen eine Kopie des Namens (bericht_signatur) und bleiben unverändert
    db.prepare('UPDATE benutzer SET anzeigename = ? WHERE id = ?').run(name, b.id);
    protokolliere(
      db,
      jetzt,
      'konto',
      'konto_geaendert',
      b,
      b,
      `Anzeigename laut Entra jetzt ${name}`,
    );
    b = { ...b, anzeigename: name };
  }
  return { b };
}

/** Anzeigename aus Microsoft: ohne Steuerzeichen, Leerraum zusammengezogen, höchstens 120 Zeichen; leer, wenn nichts Brauchbares kommt */
export function entraAnzeigename(x: unknown): string {
  if (typeof x !== 'string') return '';
  return x
    .replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

// ---------- Konten ----------

function pruefeEntraName(x: unknown): string {
  const name = text(x, 200, 'Anmeldename').toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(name)) {
    throw new Fehler(
      400,
      'Der Anmeldename muss der Entra-Anmeldename sein, z. B. vorname.nachname@firma.de',
    );
  }
  return name;
}

function pruefeLokalName(x: unknown): string {
  const name = text(x, 60, 'Benutzername').toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{2,}$/.test(name)) {
    throw new Fehler(
      400,
      'Der Benutzername braucht mindestens 3 Zeichen: Buchstaben, Ziffern, Punkt, Binde- oder Unterstrich',
    );
  }
  return name;
}

function pruefeRolle(x: unknown): Rolle {
  if (typeof x !== 'string' || !ROLLEN.includes(x as Rolle))
    throw new Fehler(400, 'Unbekannte Rolle');
  return x as Rolle;
}

/** Trägt den zuständigen Ausbilder ein; legt das Profil an, wenn es noch keins gibt. */
function setzeZustaendig(
  db: Kontext['db'],
  jetzt: Date,
  azubiId: number,
  ausbilderId: number,
): void {
  db.prepare(
    `INSERT INTO azubi_profil (benutzer_id, ausbilder_id, geaendert, geaendert_von) VALUES (?, ?, ?, ?)
     ON CONFLICT(benutzer_id) DO UPDATE SET ausbilder_id = excluded.ausbilder_id, geaendert = excluded.geaendert, geaendert_von = excluded.geaendert_von`,
  ).run(azubiId, ausbilderId, jetzt.toISOString(), ausbilderId);
}

/** Konto, das der Aufrufer verwalten darf – sonst 404 (nicht sichtbar) bzw. 403 (sichtbar, aber nicht verwaltbar). */
function verwaltbaresKonto(c: Ctx): BenutzerZeile {
  const ziel = holeBenutzer(c.k.db, idAus(c.p.id));
  if (!ziel || !darfKontoSehen(c.k.db, c.b, ziel)) throw new Fehler(404, 'Konto nicht gefunden');
  if (!darfKontoVerwalten(c.k.db, c.b, ziel))
    throw new Fehler(403, 'Dieses Konto darf nur der Super-Admin ändern');
  return ziel;
}

/** Legt beim ersten Start den Super-Admin an; ein erzeugtes Startpasswort steht einmalig im Log. */
export async function ersterStart(k: Kontext): Promise<void> {
  const anzahl = (k.db.prepare('SELECT COUNT(*) AS n FROM benutzer').get() as { n: number }).n;
  if (anzahl > 0) return;
  const name = k.cfg.adminBenutzer || 'admin';
  let passwort = k.cfg.adminPasswort;
  const erzeugt = !passwort;
  if (erzeugt) passwort = zufallsPasswort();
  const jetzt = k.jetzt();
  k.db
    .prepare(
      `INSERT INTO benutzer (anmeldung, anmeldename, anzeigename, rolle, passwort_hash, passwort_wechsel, erstellt)
     VALUES ('lokal', ?, 'Super-Admin', 'admin', ?, 1, ?)`,
    )
    .run(name, await hashePasswort(passwort), jetzt.toISOString());
  protokolliere(
    k.db,
    jetzt,
    'konto',
    'konto_angelegt',
    null,
    null,
    `Super-Admin „${name}“ beim ersten Start`,
  );
  k.log(`Super-Admin „${name}“ angelegt.`);
  if (erzeugt) {
    k.log(`Startpasswort (wird nur dieses eine Mal angezeigt): ${passwort}`);
  }
  k.log('Bei der ersten Anmeldung muss das Passwort geändert werden.');
}

// ---------- Routen ----------

export const ROUTEN: Route[] = [
  { m: 'GET', p: '/api/health', wer: 'offen', h: () => ({ status: 200, body: { ok: true } }) },

  {
    m: 'GET',
    p: '/api/auth/status',
    wer: 'offen',
    h: (c) => ({ status: 200, body: { entra: !!c.k.entra, dev: c.k.cfg.devAnmeldung } }),
  },

  {
    m: 'POST',
    p: '/api/auth/lokal',
    wer: 'offen',
    begrenzt: PASSWORT_JE_IP,
    h: async (c) => {
      const body = koerper(c);
      const name =
        typeof body.benutzername === 'string'
          ? body.benutzername.trim().toLowerCase().slice(0, 200)
          : '';
      const passwort = typeof body.passwort === 'string' ? body.passwort : '';
      const jetzt = c.k.jetzt();
      const b = name ? nachAnmeldename(c.k.db, name) : undefined;
      const lokal = b && b.anmeldung === 'lokal' && b.passwort_hash ? b : null;
      // immer rechnen, damit die Antwortzeit nicht verrät, ob es das Konto gibt
      const stimmt = await pruefePasswort(lokal?.passwort_hash ?? c.k.dummyHash, passwort);
      const wartet = !!lokal?.gesperrt_bis && lokal.gesperrt_bis > jetzt.toISOString();
      if (!lokal || !stimmt || wartet || lokal.status !== 'aktiv') {
        if (lokal && !wartet && !stimmt) {
          const n = lokal.fehlversuche + 1;
          if (n >= MAX_FEHLVERSUCHE) {
            c.k.db
              .prepare('UPDATE benutzer SET fehlversuche = 0, gesperrt_bis = ? WHERE id = ?')
              .run(new Date(jetzt.getTime() + WARTEZEIT_MS).toISOString(), lokal.id);
            protokolliere(
              c.k.db,
              jetzt,
              'konto',
              'anmeldung_gesperrt',
              null,
              lokal,
              `nach ${MAX_FEHLVERSUCHE} Fehlversuchen für ${Math.round(WARTEZEIT_MS / 60000)} Minuten`,
            );
          } else {
            c.k.db.prepare('UPDATE benutzer SET fehlversuche = ? WHERE id = ?').run(n, lokal.id);
          }
        }
        protokolliere(
          c.k.db,
          jetzt,
          'konto',
          'anmeldung_fehlgeschlagen',
          null,
          lokal,
          `lokal, IP ${c.a.ip}`,
        );
        throw new Fehler(401, FALSCH);
      }
      protokolliere(c.k.db, jetzt, 'konto', 'anmeldung', lokal, null, 'lokal');
      return sitzungsAntwort(c.k, c.a, lokal, { status: 200, body: { ok: true } });
    },
  },

  {
    m: 'GET',
    p: '/api/auth/entra/login',
    wer: 'offen',
    begrenzt: ENTRA_JE_IP,
    h: async (c) => {
      if (!c.k.entra) return { status: 302, redirect: '/anmelden?fehler=entra_aus' };
      const state = zufall();
      const nonce = zufall();
      const verifier = zufall(48);
      let url: string;
      try {
        url = await c.k.entra.anmeldeUrl({ state, nonce, challenge: pkceChallenge(verifier) });
      } catch (e) {
        c.k.log(`Entra-Anmeldung nicht möglich: ${fehlerText(e)}`);
        return { status: 302, redirect: '/anmelden?fehler=entra_fehler' };
      }
      c.k.db
        .prepare(
          'INSERT INTO anmeldevorgang (state, nonce, code_verifier, erstellt) VALUES (?, ?, ?, ?)',
        )
        .run(state, nonce, verifier, c.k.jetzt().toISOString());
      // state zusätzlich an den Browser binden: Der Rückruf zählt nur in dem Browser, der die Anmeldung begonnen hat
      return {
        status: 302,
        redirect: url,
        cookies: [setzeCookie(c.k.cfg, 'anmeldung', state, ANMELDEVORGANG_MS / 1000)],
      };
    },
  },

  {
    m: 'GET',
    p: '/api/auth/entra/callback',
    wer: 'offen',
    begrenzt: ENTRA_JE_IP,
    h: async (c) => {
      const { db, cfg } = c.k;
      const jetzt = c.k.jetzt();
      const zurueck = (fehler: string): Antwort => ({
        status: 302,
        redirect: `/anmelden?fehler=${fehler}`,
        cookies: [setzeCookie(cfg, 'anmeldung', '', 0)],
      });
      if (!c.k.entra) return zurueck('entra_aus');
      const state = c.a.query.get('state') ?? '';
      const imBrowser = c.a.cookies[cookieName(cfg, 'anmeldung')] ?? '';
      if (!state || !imBrowser || !gleich(state, imBrowser)) return zurueck('abgelaufen');
      const v = db
        .prepare('SELECT nonce, code_verifier, erstellt FROM anmeldevorgang WHERE state = ?')
        .get(state) as { nonce: string; code_verifier: string; erstellt: string } | undefined;
      db.prepare('DELETE FROM anmeldevorgang WHERE state = ?').run(state); // einmalig verwendbar
      if (!v || new Date(v.erstellt).getTime() < jetzt.getTime() - ANMELDEVORGANG_MS)
        return zurueck('abgelaufen');
      const code = c.a.query.get('code') ?? '';
      if (c.a.query.get('error') || !code) {
        c.k.log(`Entra meldet: ${(c.a.query.get('error') ?? 'kein Code').slice(0, 80)}`);
        return zurueck('abgebrochen');
      }
      let wer;
      try {
        wer = await c.k.entra.loeseEin({ code, state, verifier: v.code_verifier, nonce: v.nonce });
      } catch (e) {
        c.k.log(`Entra-Anmeldung abgelehnt: ${fehlerText(e)}`);
        return zurueck('entra_fehler');
      }

      const konto = entraKonto(db, jetzt, wer);
      if ('fehler' in konto) return zurueck(konto.fehler);
      const b = konto.b;
      if (wer.bildFehler) c.k.log(`Profilbild nicht geladen: ${wer.bildFehler}`);
      merkeBild(db, b, wer, jetzt);
      protokolliere(db, jetzt, 'konto', 'anmeldung', b, null, 'Entra');
      return sitzungsAntwort(c.k, c.a, b, {
        status: 302,
        redirect: '/',
        cookies: [setzeCookie(cfg, 'anmeldung', '', 0)],
      });
    },
  },

  {
    // Anmeldung in der Teams-App: Teams gibt dem Reiter ein Token der angemeldeten Person (Single Sign-on), das Portal prüft es
    // und legt eine Sitzung mit dem Cookie für Teams an (SameSite=None, partitioniert). Ohne Profilbild – dafür bräuchte es Graph.
    m: 'POST',
    p: '/api/auth/teams',
    wer: 'offen',
    begrenzt: ENTRA_JE_IP,
    h: async (c) => {
      const { db, cfg } = c.k;
      const jetzt = c.k.jetzt();
      if (!cfg.entra || !teamsAktiv(c.k))
        throw new Fehler(404, 'Die Teams-App ist in diesem Portal nicht eingerichtet');
      const kopf = String(c.a.headers.authorization ?? '');
      const token = kopf.startsWith('Bearer ') ? kopf.slice(7).trim() : '';
      if (!token) throw new Fehler(400, 'Kein Token von Teams erhalten');
      let wer;
      try {
        wer = await pruefeTeamsToken(
          token,
          { tenantId: cfg.entra.tenantId, clientId: cfg.entra.clientId, appUrl: cfg.appUrl },
          c.k.teamsSchluessel,
          jetzt,
        );
      } catch (e) {
        const grund =
          e instanceof TeamsSsoFehler
            ? e.message
            : 'Die Schlüssel von Microsoft sind nicht erreichbar.';
        c.k.log(`Teams-Anmeldung abgelehnt: ${grund}`);
        protokolliere(
          db,
          jetzt,
          'konto',
          'anmeldung_fehlgeschlagen',
          null,
          null,
          `Teams: ${grund}`,
        );
        throw new Fehler(
          401,
          'Teams konnte dich nicht anmelden. Öffne das Portal im Browser oder wende dich an deinen Ausbilder.',
        );
      }
      const konto = entraKonto(db, jetzt, wer);
      if ('fehler' in konto)
        throw new Fehler(
          403,
          konto.fehler === 'gesperrt'
            ? 'Dein Konto ist gesperrt.'
            : 'Für dein Microsoft-Konto gibt es kein Konto im Portal. Wende dich an deinen Ausbilder.',
          konto.fehler,
        );
      protokolliere(db, jetzt, 'konto', 'anmeldung', konto.b, null, 'Teams');
      return sitzungsAntwort(c.k, c.a, konto.b, { status: 200, body: { ok: true } }, 'teams');
    },
  },

  {
    // nur für die Entwicklung: als vorhandenes Entra-Konto anmelden, ohne Entra zu fragen
    m: 'POST',
    p: '/api/auth/dev',
    wer: 'offen',
    begrenzt: PASSWORT_JE_IP,
    h: (c) => {
      if (!c.k.cfg.devAnmeldung || c.k.cfg.production) throw new Fehler(404, 'Nicht gefunden');
      const name = text(koerper(c).anmeldename, 200, 'Anmeldename').toLowerCase();
      const b = nachAnmeldename(c.k.db, name);
      if (!b || b.anmeldung !== 'entra' || b.status !== 'aktiv')
        throw new Fehler(401, 'Kein aktives Entra-Konto mit diesem Anmeldenamen');
      protokolliere(c.k.db, c.k.jetzt(), 'konto', 'anmeldung', b, null, 'Entwicklungsanmeldung');
      return sitzungsAntwort(c.k, c.a, b, { status: 200, body: { ok: true } });
    },
  },

  {
    m: 'POST',
    p: '/api/auth/abmelden',
    wer: 'alle',
    trotzWechsel: true,
    h: (c) => {
      beendeSitzung(c.k.db, c.token);
      protokolliere(c.k.db, c.k.jetzt(), 'konto', 'abmeldung', c.b);
      return {
        status: 200,
        body: { ok: true },
        cookies: [setzeCookie(c.k.cfg, 'sitzung', '', 0), setzeCookie(c.k.cfg, 'teams', '', 0)],
      };
    },
  },

  {
    m: 'GET',
    p: '/api/ich',
    wer: 'alle',
    trotzWechsel: true,
    h: (c) => ({
      status: 200,
      body: {
        konto: { ...alsKonto(c.b), versionshinweis: c.b.versionshinweis === 1 },
        version: c.k.version,
        lernen: paketVon(c.k, c.b) !== null,
        vault: c.b.rolle === 'azubi' && paketVon(c.k, c.b) !== null && vaultErlaubt(c.k.db),
        anleitungen: c.b.rolle === 'azubi' ? (allgemeinesPaket(c.k)?.titel ?? null) : null,
        planer: c.b.rolle === 'azubi' ? (planerFuer(c.k, c.b.id)?.planer.titel ?? null) : null,
        profilbild: c.k.cfg.entraProfilbild,
      },
    }),
  },

  {
    m: 'PUT',
    p: '/api/ich/passwort',
    wer: ['admin'],
    trotzWechsel: true,
    h: async (c) => {
      const body = koerper(c);
      if (c.b.anmeldung !== 'lokal' || !c.b.passwort_hash)
        throw new Fehler(400, 'Dieses Konto meldet sich über Microsoft an');
      if (
        !(await pruefePasswort(c.b.passwort_hash, typeof body.alt === 'string' ? body.alt : ''))
      ) {
        // auch in einer offenen Sitzung nicht beliebig oft raten lassen: nach fünf Fehlversuchen endet die Sitzung
        protokolliere(
          c.k.db,
          c.k.jetzt(),
          'konto',
          'anmeldung_fehlgeschlagen',
          null,
          c.b,
          `bisheriges Passwort beim Ändern, IP ${c.a.ip}`,
        );
        if (zuVieleVersuche(c.k, `altes-passwort ${c.b.id}`, MAX_FEHLVERSUCHE - 1)) {
          beendeSitzung(c.k.db, c.token);
          throw new Fehler(401, 'Zu viele Fehlversuche – bitte neu anmelden', 'anmeldung');
        }
        throw new Fehler(400, 'Das bisherige Passwort stimmt nicht');
      }
      const fehler = pruefeRegeln(body.neu, c.b.anmeldename);
      if (fehler) throw new Fehler(400, fehler);
      if (body.neu === body.alt)
        throw new Fehler(400, 'Das neue Passwort muss sich vom bisherigen unterscheiden');
      c.k.db
        .prepare('UPDATE benutzer SET passwort_hash = ?, passwort_wechsel = 0 WHERE id = ?')
        .run(await hashePasswort(body.neu as string), c.b.id);
      beendeAlleSitzungen(c.k.db, c.b.id, c.token); // andere Geräte abmelden
      protokolliere(c.k.db, c.k.jetzt(), 'konto', 'passwort_geaendert', c.b);
      return { status: 200, body: { ok: true } };
    },
  },

  // „Angemeldete Geräte“ unter Konto: nur die eigenen Sitzungen, für jede Rolle
  {
    m: 'GET',
    p: '/api/ich/sitzungen',
    wer: 'alle',
    h: (c) => ({
      status: 200,
      body: { sitzungen: eigeneSitzungen(c.k.db, c.b.id, c.token, c.k.jetzt()) },
    }),
  },
  {
    m: 'DELETE',
    p: '/api/ich/sitzungen/:id',
    wer: 'alle',
    h: (c) => {
      // fremde, unbekannte und die eigene aktuelle Sitzung sehen gleich aus – die aktuelle beendet „Abmelden“
      if (!beendeEigeneSitzung(c.k.db, c.b.id, c.p.id, c.token))
        throw new Fehler(404, 'Nicht gefunden');
      protokolliere(
        c.k.db,
        c.k.jetzt(),
        'konto',
        'abmeldung',
        c.b,
        c.b,
        'anderes Gerät abgemeldet',
      );
      return {
        status: 200,
        body: { sitzungen: eigeneSitzungen(c.k.db, c.b.id, c.token, c.k.jetzt()) },
      };
    },
  },
  {
    m: 'POST',
    p: '/api/ich/sitzungen/andere-abmelden',
    wer: 'alle',
    h: (c) => {
      beendeAlleSitzungen(c.k.db, c.b.id, c.token);
      protokolliere(
        c.k.db,
        c.k.jetzt(),
        'konto',
        'abmeldung',
        c.b,
        c.b,
        'alle anderen Geräte abgemeldet',
      );
      return {
        status: 200,
        body: { sitzungen: eigeneSitzungen(c.k.db, c.b.id, c.token, c.k.jetzt()) },
      };
    },
  },

  {
    m: 'PUT',
    p: '/api/ich/theme',
    wer: 'alle',
    h: (c) => {
      const theme = koerper(c).theme;
      if (theme !== 'auto' && theme !== 'light' && theme !== 'dark')
        throw new Fehler(400, 'Unbekanntes Farbschema');
      c.k.db.prepare('UPDATE benutzer SET theme = ? WHERE id = ?').run(theme, c.b.id);
      return { status: 200, body: { ok: true } };
    },
  },

  {
    m: 'PUT',
    p: '/api/ich/versionshinweis',
    wer: 'alle',
    h: (c) => {
      const an = koerper(c).an;
      if (typeof an !== 'boolean') throw new Fehler(400, 'Bitte an oder aus angeben');
      c.k.db
        .prepare('UPDATE benutzer SET versionshinweis = ? WHERE id = ?')
        .run(an ? 1 : 0, c.b.id);
      return { status: 200, body: { ok: true } };
    },
  },

  {
    // Versionshinweise aus CHANGELOG.md – für alle angemeldeten Konten
    m: 'GET',
    p: '/api/versionshinweise',
    wer: 'alle',
    trotzWechsel: true,
    h: (c) => ({ status: 200, body: { version: c.k.version, eintraege: leseChangelog() } }),
  },

  {
    m: 'GET',
    p: '/api/konten',
    wer: ['admin', 'ausbilder'],
    h: (c) => {
      const alle = c.k.db
        .prepare('SELECT * FROM benutzer ORDER BY anzeigename COLLATE NOCASE')
        .all() as unknown as BenutzerZeile[];
      // Ausbildung vor mindestens 30 Tagen beendet: Hinweis „Konto löschen?“ (aufbewahrung.ts)
      // nur für Ausbilder – der Super-Admin sieht keine Ausbildungsdaten
      const beendet = new Map(
        (c.b.rolle === 'ausbilder' ? abgelaufeneAusbildungen(c.k.db, heute(c.k.jetzt())) : []).map(
          (a) => [a.azubiId, { ende: a.ende, loeschenAb: a.loeschenAb }],
        ),
      );
      return {
        status: 200,
        body: {
          konten: alle
            .filter((z) => darfKontoSehen(c.k.db, c.b, z))
            .map((z) => ({
              ...kontoFuer(c.b, z),
              verwaltbar: darfKontoVerwalten(c.k.db, c.b, z) && z.id !== c.b.id,
              bindungAenderbar: darfMicrosoftBindungAendern(c.k.db, c.b, z) && z.id !== c.b.id,
              loeschbar: darfKontoLoeschen(c.k.db, c.b, z) && z.id !== c.b.id,
              ...(beendet.has(z.id) ? { ausbildungBeendet: beendet.get(z.id) } : {}),
            })),
          rollen: ROLLEN.filter((r) => darfRolleVergeben(c.b, r)),
          // Suche nach Personen in Microsoft beim Anlegen mehrerer Konten (ENTRA_SUCHE)
          suche: c.k.cfg.entraSuche,
        },
      };
    },
  },

  {
    m: 'POST',
    p: '/api/konten',
    wer: ['admin', 'ausbilder'],
    h: async (c) => {
      const body = koerper(c);
      const rolle = pruefeRolle(body.rolle);
      if (!darfRolleVergeben(c.b, rolle))
        throw new Fehler(403, 'Konten mit dieser Rolle legt nur der Super-Admin an');
      const lokal = rolle === 'admin';
      const anmeldename = lokal
        ? pruefeLokalName(body.anmeldename)
        : pruefeEntraName(body.anmeldename);
      const anzeigename = text(body.anzeigename, 120, 'Anzeigename');
      if (nachAnmeldename(c.k.db, anmeldename))
        throw new Fehler(409, 'Es gibt schon ein Konto mit diesem Anmeldenamen');
      // weitere Super-Admins bekommen ein Startpasswort, das genau einmal zurückgegeben wird
      const startpasswort = lokal ? zufallsPasswort() : null;
      const hash = startpasswort ? await hashePasswort(startpasswort) : null;
      const jetzt = c.k.jetzt();
      const r = c.k.db
        .prepare(
          `INSERT INTO benutzer (anmeldung, anmeldename, anzeigename, rolle, passwort_hash, passwort_wechsel, erstellt, erstellt_von)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          lokal ? 'lokal' : 'entra',
          anmeldename,
          anzeigename,
          rolle,
          hash,
          lokal ? 1 : 0,
          jetzt.toISOString(),
          c.b.id,
        );
      const neu = holeBenutzer(c.k.db, Number(r.lastInsertRowid))!;
      // Wer als Ausbilder einen Azubi anlegt, ist gleich für ihn zuständig – sonst sähen ihn zunächst alle Ausbilder
      if (rolle === 'azubi' && c.b.rolle === 'ausbilder')
        setzeZustaendig(c.k.db, jetzt, neu.id, c.b.id);
      protokolliere(c.k.db, jetzt, 'konto', 'konto_angelegt', c.b, neu, `Rolle ${rolle}`);
      return {
        status: 201,
        body: { konto: kontoFuer(c.b, neu), ...(startpasswort ? { startpasswort } : {}) },
      };
    },
  },

  {
    // Mehrere Microsoft-Konten auf einmal anlegen (Ausbilder: Azubis und Ausbildungsbeauftragte). Mit pruefen: true wird nur geprüft –
    // für die Vorschau. Fehlerhafte, doppelte und schon vorhandene Zeilen werden übersprungen; jede gültige Zeile wird für sich
    // gespeichert (Konto und Abteilung zusammen oder gar nicht).
    m: 'POST',
    p: '/api/konten/mehrere',
    wer: ['admin', 'ausbilder'],
    h: (c) => {
      const body = koerper(c);
      if (!Array.isArray(body.zeilen) || body.zeilen.length === 0)
        throw new Fehler(400, 'Keine Personen angegeben');
      if (body.zeilen.length > HOECHST_AUF_EINMAL)
        throw new Fehler(400, `Höchstens ${HOECHST_AUF_EINMAL} Personen auf einmal`);
      const nurPruefen = body.pruefen === true;
      const { db } = c.k;
      const gesehen = new Map<string, number>();
      const ergebnis = body.zeilen.map((roh: unknown, i: number) => {
        try {
          const z = istObjekt(roh) ? roh : {};
          const rolle = pruefeRolle(z.rolle);
          if (rolle === 'admin') throw new Fehler(400, 'Super-Admins einzeln anlegen');
          if (!darfRolleVergeben(c.b, rolle))
            throw new Fehler(400, 'Diese Rolle vergibt nur der Super-Admin');
          const anzeigename = text(z.anzeigename, 120, 'Name');
          const anmeldename = pruefeEntraName(z.anmeldename);
          const abteilung = abteilungAus(db, z.abteilung);
          const art = z.als === 'stellvertretung' ? 'stellvertretung' : 'beauftragt';
          if (abteilung) {
            if (c.b.rolle !== 'ausbilder')
              throw new Fehler(400, 'Abteilungen legen Ausbilder in den Stammdaten fest');
            if (rolle !== 'beauftragter' && rolle !== 'ausbilder')
              throw new Fehler(400, 'Eine Abteilung gibt es nur für Ausbildungsbeauftragte');
            if (personenFest(db, c.b, abteilung.id))
              throw new Fehler(
                400,
                `„${abteilung.name}“ ist gesperrt: Dort haben Azubis Einsätze, für die du nicht zuständig bist`,
              );
          }
          const frueher = gesehen.get(anmeldename);
          if (frueher !== undefined)
            return { status: 'doppelt', grund: `steht schon in Zeile ${frueher + 1}` };
          gesehen.set(anmeldename, i);
          if (nachAnmeldename(db, anmeldename))
            return { status: 'vorhanden', grund: 'gibt es schon' };
          if (abteilung && personenZahl(db, abteilung.id, art) >= HOECHST_PERSONEN)
            throw new Fehler(
              400,
              `In „${abteilung.name}“ sind schon ${HOECHST_PERSONEN} Personen hinterlegt`,
            );
          if (nurPruefen) return { status: 'neu' };
          const jetzt = c.k.jetzt();
          const neu = transaktion(db, () => {
            const r = db
              .prepare(
                `INSERT INTO benutzer (anmeldung, anmeldename, anzeigename, rolle, passwort_wechsel, erstellt, erstellt_von) VALUES ('entra', ?, ?, ?, 0, ?, ?)`,
              )
              .run(anmeldename, anzeigename, rolle, jetzt.toISOString(), c.b.id);
            const konto = holeBenutzer(db, Number(r.lastInsertRowid))!;
            // wie beim einzelnen Anlegen: Wer als Ausbilder einen Azubi anlegt, ist gleich für ihn zuständig
            if (rolle === 'azubi' && c.b.rolle === 'ausbilder')
              setzeZustaendig(db, jetzt, konto.id, c.b.id);
            protokolliere(db, jetzt, 'konto', 'konto_angelegt', c.b, konto, `Rolle ${rolle}`);
            if (abteilung) {
              tragePersonEin(db, abteilung.id, konto.id, art);
              protokolliere(
                db,
                jetzt,
                'fach',
                'abteilung_geaendert',
                c.b,
                konto,
                `${abteilung.name}: ${art === 'beauftragt' ? 'Beauftragte' : 'Stellvertretung'}`,
              );
            }
            return konto;
          });
          return { status: 'angelegt', konto: kontoFuer(c.b, neu) };
        } catch (e) {
          if (e instanceof Fehler) return { status: 'fehler', grund: e.message };
          // z. B. dasselbe Konto wurde gerade parallel angelegt (eindeutiger Anmeldename)
          if (e instanceof Error && /UNIQUE/i.test(e.message))
            return { status: 'vorhanden', grund: 'gibt es inzwischen schon' };
          throw e;
        }
      });
      const angelegt = ergebnis.filter((z: { status: string }) => z.status === 'angelegt').length;
      return {
        status: nurPruefen || angelegt === 0 ? 200 : 201,
        body: { zeilen: ergebnis, angelegt },
      };
    },
  },

  {
    m: 'PATCH',
    p: '/api/konten/:id',
    wer: ['admin', 'ausbilder'],
    h: (c) => {
      const ziel = verwaltbaresKonto(c);
      const body = koerper(c);
      const { db } = c.k;
      const jetzt = c.k.jetzt();
      const selbst = ziel.id === c.b.id;
      transaktion(db, () => {
        if (body.anzeigename !== undefined) {
          const name = text(body.anzeigename, 120, 'Anzeigename');
          if (name !== ziel.anzeigename) {
            db.prepare('UPDATE benutzer SET anzeigename = ? WHERE id = ?').run(name, ziel.id);
            protokolliere(
              db,
              jetzt,
              'konto',
              'konto_geaendert',
              c.b,
              ziel,
              `Anzeigename jetzt ${name}`,
            );
          }
        }
        if (body.anmeldename !== undefined) {
          const name =
            ziel.anmeldung === 'lokal'
              ? pruefeLokalName(body.anmeldename)
              : pruefeEntraName(body.anmeldename);
          if (name !== ziel.anmeldename) {
            // nach der ersten Anmeldung kommt der Name aus Entra; vorher darf ein Tippfehler korrigiert werden
            if (ziel.anmeldung === 'entra' && ziel.entra_oid)
              throw new Fehler(
                400,
                'Der Anmeldename kommt aus Entra und wird bei der Anmeldung übernommen',
              );
            if (ziel.anmeldung === 'entra' && !darfMicrosoftBindungAendern(db, c.b, ziel))
              throw new Fehler(403, 'Den Anmeldenamen dieses Kontos ändert nur der Super-Admin');
            if (nachAnmeldename(db, name))
              throw new Fehler(409, 'Es gibt schon ein Konto mit diesem Anmeldenamen');
            db.prepare('UPDATE benutzer SET anmeldename = ? WHERE id = ?').run(name, ziel.id);
            protokolliere(
              db,
              jetzt,
              'konto',
              'konto_geaendert',
              c.b,
              ziel,
              `Anmeldename jetzt ${name}`,
            );
          }
        }
        if (body.rolle !== undefined) {
          const rolle = pruefeRolle(body.rolle);
          if (rolle !== ziel.rolle) {
            if (selbst) throw new Fehler(400, 'Die eigene Rolle lässt sich nicht ändern');
            if (rolle === 'admin' || ziel.rolle === 'admin')
              throw new Fehler(
                400,
                'Super-Admin-Konten sind lokal; ein Wechsel von oder zu dieser Rolle ist nicht möglich',
              );
            if (!darfRolleVergeben(c.b, rolle))
              throw new Fehler(403, 'Diese Rolle vergibt nur der Super-Admin');
            // Als Azubi gälte das Konto für jeden Ausbilder als eigener Azubi ohne Ausbilder – und damit wäre die Bindung an
            // Microsoft lösbar (darfMicrosoftBindungAendern). Den Weg zurück zur Ausbildungsbeauftragten gibt es deshalb nur beim Super-Admin.
            if (c.b.rolle !== 'admin' && ziel.rolle !== 'azubi' && rolle === 'azubi')
              throw new Fehler(
                403,
                'Ein Konto, das schon eine andere Rolle hat, macht nur der Super-Admin zum Azubi',
              );
            db.prepare('UPDATE benutzer SET rolle = ?, alle_azubis = 0 WHERE id = ?').run(
              rolle,
              ziel.id,
            );
            // Azubis gehören keiner Abteilung an – Einträge als Beauftragte oder Stellvertretung entfallen
            if (rolle === 'azubi')
              db.prepare('DELETE FROM abteilung_person WHERE benutzer_id = ?').run(ziel.id);
            // Erinnerungen ans Löschen gehören zur Rolle Ausbilder
            if (ziel.rolle === 'ausbilder')
              db.prepare(
                "DELETE FROM aktivitaet WHERE azubi_id = ? AND art = 'aufbewahrung_faellig'",
              ).run(ziel.id);
            // Zuweisungen und Zuständigkeit passen nur zur alten Rolle
            db.prepare('DELETE FROM zuweisung WHERE azubi_id = ? OR beauftragter_id = ?').run(
              ziel.id,
              ziel.id,
            );
            db.prepare('UPDATE azubi_profil SET ausbilder_id = NULL WHERE ausbilder_id = ?').run(
              ziel.id,
            );
            beendeAlleSitzungen(db, ziel.id);
            protokolliere(
              db,
              jetzt,
              'konto',
              'rolle_geaendert',
              c.b,
              ziel,
              `${ziel.rolle} → ${rolle}`,
            );
          }
        }
        if (body.alleAzubis !== undefined) {
          // Gesamtsicht: nur der Super-Admin, nur für Ausbilder
          if (c.b.rolle !== 'admin')
            throw new Fehler(403, 'Die Gesamtsicht vergibt nur der Super-Admin');
          if (typeof body.alleAzubis !== 'boolean')
            throw new Fehler(400, 'Ungültige Angabe zur Gesamtsicht');
          const jetztRolle = holeBenutzer(db, ziel.id)!.rolle;
          if (body.alleAzubis && jetztRolle !== 'ausbilder')
            throw new Fehler(400, 'Die Gesamtsicht gibt es nur für Konten mit der Rolle Ausbilder');
          if (jetztRolle === 'ausbilder' && body.alleAzubis !== (ziel.alle_azubis === 1)) {
            db.prepare('UPDATE benutzer SET alle_azubis = ? WHERE id = ?').run(
              body.alleAzubis ? 1 : 0,
              ziel.id,
            );
            protokolliere(
              db,
              jetzt,
              'konto',
              'konto_geaendert',
              c.b,
              ziel,
              body.alleAzubis
                ? 'Gesamtsicht über alle Azubis eingeschaltet'
                : 'Gesamtsicht über alle Azubis ausgeschaltet',
            );
          }
        }
        if (body.status !== undefined) {
          if (body.status !== 'aktiv' && body.status !== 'gesperrt')
            throw new Fehler(400, 'Unbekannter Status');
          if (body.status !== ziel.status) {
            if (selbst) throw new Fehler(400, 'Das eigene Konto lässt sich nicht sperren');
            db.prepare(
              'UPDATE benutzer SET status = ?, fehlversuche = 0, gesperrt_bis = NULL WHERE id = ?',
            ).run(body.status, ziel.id);
            if (body.status === 'gesperrt') beendeAlleSitzungen(db, ziel.id); // wirkt sofort
            protokolliere(
              db,
              jetzt,
              'konto',
              body.status === 'gesperrt' ? 'konto_gesperrt' : 'konto_entsperrt',
              c.b,
              ziel,
            );
          }
        }
      });
      return { status: 200, body: { konto: kontoFuer(c.b, holeBenutzer(db, ziel.id)!) } };
    },
  },

  {
    // falls sich beim ersten Mal die falsche Person angemeldet hat oder das Entra-Konto neu angelegt wurde
    m: 'POST',
    p: '/api/konten/:id/entra-loesen',
    // nur der Super-Admin: Wer löst, bestimmt, welches Microsoft-Konto dieses Konto beim nächsten Anmelden bekommt
    wer: ['admin'],
    h: (c) => {
      const ziel = verwaltbaresKonto(c);
      if (ziel.anmeldung !== 'entra')
        throw new Fehler(400, 'Lokale Konten haben keine Entra-Verknüpfung');
      c.k.db.prepare('UPDATE benutzer SET entra_oid = NULL WHERE id = ?').run(ziel.id);
      beendeAlleSitzungen(c.k.db, ziel.id);
      protokolliere(c.k.db, c.k.jetzt(), 'konto', 'entra_geloest', c.b, ziel);
      return { status: 200, body: { konto: kontoFuer(c.b, holeBenutzer(c.k.db, ziel.id)!) } };
    },
  },

  {
    m: 'POST',
    p: '/api/konten/:id/passwort-zuruecksetzen',
    wer: ['admin'],
    h: async (c) => {
      const ziel = verwaltbaresKonto(c);
      if (ziel.anmeldung !== 'lokal')
        throw new Fehler(400, 'Passwörter von Entra-Konten verwaltet Microsoft');
      if (ziel.id === c.b.id)
        throw new Fehler(400, 'Das eigene Passwort bitte unter „Konto“ ändern');
      const startpasswort = zufallsPasswort();
      c.k.db
        .prepare(
          'UPDATE benutzer SET passwort_hash = ?, passwort_wechsel = 1, fehlversuche = 0, gesperrt_bis = NULL WHERE id = ?',
        )
        .run(await hashePasswort(startpasswort), ziel.id);
      beendeAlleSitzungen(c.k.db, ziel.id);
      protokolliere(c.k.db, c.k.jetzt(), 'konto', 'passwort_zurueckgesetzt', c.b, ziel);
      return { status: 200, body: { startpasswort } };
    },
  },

  {
    m: 'DELETE',
    p: '/api/konten/:id',
    wer: ['admin', 'ausbilder'],
    h: (c) => {
      const ziel = verwaltbaresKonto(c);
      if (!darfKontoLoeschen(c.k.db, c.b, ziel))
        throw new Fehler(403, 'Dieses Konto darf nur der Super-Admin löschen');
      if (ziel.id === c.b.id) throw new Fehler(400, 'Das eigene Konto lässt sich nicht löschen');
      // Sitzungen und Zuweisungen fallen über ON DELETE CASCADE weg; das Protokoll behält die Namen
      c.k.db.prepare('DELETE FROM benutzer WHERE id = ?').run(ziel.id);
      protokolliere(
        c.k.db,
        c.k.jetzt(),
        'konto',
        'konto_geloescht',
        c.b,
        ziel,
        `Rolle ${ziel.rolle}, ${ziel.anmeldename}`,
      );
      return { status: 200, body: { ok: true } };
    },
  },

  {
    m: 'GET',
    p: '/api/azubis',
    wer: ['ausbilder', 'beauftragter'],
    h: (c) => {
      const ids = sichtbareAzubis(c.k.db, c.b, heute(c.k.jetzt()));
      const tag = heute(c.k.jetzt());
      const azubis = ids.map((id) => ({
        ...azubiUebersicht(c.k.db, holeBenutzer(c.k.db, id)!, tag),
        betreuung: betreuung(c.k.db, c.b, id),
      }));
      // Zuweisung beendet: Von diesen Azubis bleiben nur die Berichte aus der eigenen Zeit – deshalb nur Name und letzter Tag
      const fruehere = fruehereAzubis(c.k.db, c.b, tag).map((a) => ({
        id: a.id,
        anzeigename: holeBenutzer(c.k.db, a.id)!.anzeigename,
        bis: a.bis,
      }));
      return { status: 200, body: { azubis, fruehere } };
    },
  },

  {
    // Einen Azubi ohne zuständigen Ausbilder übernehmen (mit Gesamtsicht auch von einem anderen Ausbilder)
    m: 'POST',
    p: '/api/azubis/:id/uebernehmen',
    wer: ['ausbilder'],
    h: (c) => {
      const { db } = c.k;
      const id = idAus(c.p.id);
      if (!darfAzubiVerwalten(db, c.b, id)) throw new Fehler(404, 'Nicht gefunden');
      const azubi = holeBenutzer(db, id)!;
      if (zustaendiger(db, id) !== c.b.id) {
        transaktion(db, () => {
          setzeZustaendig(db, c.k.jetzt(), id, c.b.id);
          // eine eigene Vertretungs-Zuweisung ist damit überflüssig
          db.prepare(
            'DELETE FROM zuweisung WHERE azubi_id = ? AND beauftragter_id = ? AND einsatz_id IS NULL',
          ).run(id, c.b.id);
          protokolliere(
            db,
            c.k.jetzt(),
            'fach',
            'profil_geaendert',
            c.b,
            azubi,
            `zuständig jetzt ${c.b.anzeigename}`,
          );
        });
      }
      return { status: 200, body: { ok: true } };
    },
  },

  {
    m: 'GET',
    p: '/api/azubis/:id/zuweisungen',
    wer: ['ausbilder', 'beauftragter', 'azubi'],
    h: (c) => {
      const id = idAus(c.p.id);
      // fremde und unbekannte IDs sehen gleich aus
      if (!darfAzubiSehen(c.k.db, c.b, id, heute(c.k.jetzt())))
        throw new Fehler(404, 'Nicht gefunden');
      const zeilen = c.k.db
        .prepare(
          `SELECT z.id, z.azubi_id, z.beauftragter_id, z.von, z.bis, b.anzeigename AS beauftragter, b.rolle
             FROM zuweisung z JOIN benutzer b ON b.id = z.beauftragter_id WHERE z.azubi_id = ? AND z.einsatz_id IS NULL ORDER BY z.von IS NOT NULL, z.von`,
        )
        .all(id) as unknown as (Zuweisung & { beauftragter: string })[];
      // Zuweisungen, die aus einem Einsatz in einer Abteilung entstanden sind – nur zur Ansicht, geändert wird im Plan oder an der Abteilung
      const automatisch = (
        c.k.db
          .prepare(
            `SELECT z.beauftragter_id, z.von, z.bis, b.anzeigename AS beauftragter, a.name AS abteilung, p.art
               FROM zuweisung z JOIN benutzer b ON b.id = z.beauftragter_id JOIN plan_eintrag e ON e.id = z.einsatz_id
               LEFT JOIN abteilung a ON a.id = e.abteilung_id LEFT JOIN abteilung_person p ON p.abteilung_id = e.abteilung_id AND p.benutzer_id = z.beauftragter_id
              WHERE z.azubi_id = ? ORDER BY z.von, b.anzeigename COLLATE NOCASE`,
          )
          .all(id) as unknown as {
          beauftragter_id: number;
          von: string;
          bis: string;
          beauftragter: string;
          abteilung: string | null;
          art: string | null;
        }[]
      ).map((z) => ({
        beauftragterId: z.beauftragter_id,
        beauftragter: z.beauftragter,
        von: z.von,
        bis: z.bis,
        abteilung: z.abteilung ?? '',
        stellvertretung: z.art === 'stellvertretung',
      }));
      // Beauftragte und vertretende Ausbilder sehen nur ihre eigene Zuweisung
      const alles = c.b.rolle === 'azubi' || darfAzubiVerwalten(c.k.db, c.b, id);
      return {
        status: 200,
        body: {
          zuweisungen: alles ? zeilen : zeilen.filter((z) => z.beauftragter_id === c.b.id),
          ausAbteilungen: alles
            ? automatisch
            : automatisch.filter((z) => z.beauftragterId === c.b.id),
          // wer sich zuweisen lässt: Ausbildungsbeauftragte, dazu andere Ausbilder als Vertretung
          ...(c.b.rolle === 'ausbilder' && alles
            ? {
                personen: (
                  c.k.db
                    .prepare(
                      "SELECT id, anzeigename, rolle FROM benutzer WHERE rolle IN ('ausbilder', 'beauftragter') AND status = 'aktiv' ORDER BY anzeigename COLLATE NOCASE",
                    )
                    .all() as unknown as { id: number; anzeigename: string; rolle: Rolle }[]
                ).filter((p) => p.id !== zustaendiger(c.k.db, id)),
              }
            : {}),
        },
      };
    },
  },

  {
    m: 'PUT',
    p: '/api/azubis/:id/zuweisungen',
    wer: ['ausbilder'],
    h: (c) => {
      const { db } = c.k;
      const id = idAus(c.p.id);
      if (!darfAzubiVerwalten(db, c.b, id)) throw new Fehler(404, 'Nicht gefunden');
      const liste = koerper(c).zuweisungen;
      if (!Array.isArray(liste) || liste.length > 50)
        throw new Fehler(400, 'Liste der Zuweisungen fehlt');
      const neu = liste.map((x) => {
        if (!istObjekt(x)) throw new Fehler(400, 'Ungültige Zuweisung');
        const b = holeBenutzer(db, Number(x.beauftragterId));
        if (!b || (b.rolle !== 'beauftragter' && b.rolle !== 'ausbilder'))
          throw new Fehler(
            400,
            'Zuweisen lassen sich nur Ausbildungsbeauftragte und – als Vertretung – Ausbilder',
          );
        if (b.id === c.b.id)
          throw new Fehler(
            400,
            'Du hast bei diesem Azubi schon alle Rechte und brauchst keine Zuweisung',
          );
        if (b.id === zustaendiger(db, id))
          throw new Fehler(
            400,
            `${b.anzeigename} ist für diesen Azubi schon zuständig und braucht keine Zuweisung`,
          );
        const von = datumOderNull(x.von, 'Beginn');
        const bis = datumOderNull(x.bis, 'Ende');
        if (von && bis && bis < von)
          throw new Fehler(400, 'Das Ende einer Zuweisung liegt vor dem Beginn');
        return { b, von, bis };
      });
      const azubi = holeBenutzer(db, id)!;
      transaktion(db, () => {
        // nur die von Hand angelegten – Zuweisungen aus Abteilungen gehören zu ihrem Einsatz
        db.prepare('DELETE FROM zuweisung WHERE azubi_id = ? AND einsatz_id IS NULL').run(id);
        const einfuegen = db.prepare(
          'INSERT INTO zuweisung (azubi_id, beauftragter_id, von, bis) VALUES (?, ?, ?, ?)',
        );
        for (const z of neu) einfuegen.run(id, z.b.id, z.von, z.bis);
        protokolliere(
          db,
          c.k.jetzt(),
          'fach',
          'zuweisung_geaendert',
          c.b,
          azubi,
          neu.map((z) => `${z.b.anzeigename} ${z.von ?? '…'}–${z.bis ?? '…'}`).join('; '),
        );
      });
      return { status: 200, body: { ok: true } };
    },
  },

  {
    m: 'GET',
    p: '/api/protokoll',
    // nur der Super-Admin – vollständig, auch fachliche Ereignisse (wer hat wann abgezeichnet, zugewiesen, geändert);
    // Inhalte von Berichten und Plänen stehen nie im Protokoll
    wer: ['admin'],
    h: (c) => ({
      status: 200,
      body: { eintraege: leseProtokoll(c.k.db, false, Number(c.a.query.get('limit')) || 200) },
    }),
  },

  ...SUCHE_ROUTEN,
  ...STAMMDATEN_ROUTEN,
  ...BERICHT_ROUTEN,
  ...PLAN_ROUTEN,
  ...BRANDING_ROUTEN,
  ...AKTIVITAET_ROUTEN,
  ...MELDUNG_ROUTEN,
  ...ABO_ROUTEN,
  ...LERN_ROUTEN,
  ...JAHR_ROUTEN,
  ...URLAUB_ROUTEN,
  ...BILD_ROUTEN,
  ...ABTEILUNG_ROUTEN,
  ...EINREICHUNG_ROUTEN,
  ...BENACHRICHTIGUNG_ROUTEN,
  ...TEAMS_ROUTEN,
  ...KLASSEN_ROUTEN,
  ...SCHULPLAN_ROUTEN,
  ...BERICHTSHEFT_IMPORT_ROUTEN,
  ...ANHANG_ROUTEN,
  ...FIRMENTERMIN_ROUTEN,
  ...PLANER_ROUTEN,
  ...WUNSCH_ROUTEN,
  ...ERINNERUNG_ROUTEN,
  ...BEGLEITER_ROUTEN,
  ...REGAL_ROUTEN,
  ...LERNSPIEL_ROUTEN,
  ...DUELL_ROUTEN,
];

// ---------- Verteiler ----------

function finde(
  methode: string,
  pfad: string,
): { route: Route; p: Record<string, string> } | 'methode' | null {
  const teile = pfad.split('/');
  let andereMethode = false;
  for (const route of ROUTEN) {
    const muster = route.p.split('/');
    if (muster.length !== teile.length) continue;
    const p: Record<string, string> = {};
    if (
      !muster.every((m, i) =>
        m.startsWith(':') ? ((p[m.slice(1)] = teile[i]), teile[i] !== '') : m === teile[i],
      )
    )
      continue;
    if (route.m === methode) return { route, p };
    andereMethode = true;
  }
  return andereMethode ? 'methode' : null;
}

function zuVieleVersuche(k: Kontext, ip: string, grenze: number): boolean {
  const jetzt = k.jetzt().getTime();
  if (k.versuche.size > 10_000)
    for (const [key, v] of k.versuche) if (v.bis < jetzt) k.versuche.delete(key);
  const schluessel = `${grenze}|${ip}`;
  const v = k.versuche.get(schluessel);
  if (!v || v.bis < jetzt) {
    k.versuche.set(schluessel, { anzahl: 1, bis: jetzt + WARTEZEIT_MS });
    return false;
  }
  v.anzahl++;
  return v.anzahl > grenze;
}

/** Einziger Einstieg: prüft Herkunft, Sitzung, Rolle und ausstehenden Passwortwechsel und ruft dann die Route auf. */
export async function behandle(k: Kontext, a: Anfrage): Promise<Antwort> {
  const angemeldet: { id: number | null } = { id: null };
  const antwort = await behandleRoute(k, a, angemeldet);
  // Messwerte und Alarm (alarm.ts): abgelehnte Zugriffe eines angemeldeten Kontos – Hinweis auf Durchprobieren fremder Kennungen
  merkeAnfrage(k, antwort.status);
  if ((antwort.status === 403 || antwort.status === 404) && angemeldet.id !== null)
    merkeAbgelehnt(k, angemeldet.id);
  return antwort;
}

async function behandleRoute(
  k: Kontext,
  a: Anfrage,
  angemeldet: { id: number | null },
): Promise<Antwort> {
  try {
    const treffer = finde(a.methode, a.pfad);
    if (treffer === 'methode') throw new Fehler(405, 'Methode nicht erlaubt');
    if (!treffer) throw new Fehler(404, 'Nicht gefunden');
    const { route, p } = treffer;

    // Schutz vor fremden Seiten, die im Namen des angemeldeten Nutzers schreiben wollen (CSRF)
    if (a.methode !== 'GET' && a.headers.origin !== new URL(k.cfg.appUrl).origin) {
      // Häufigste Ursache ist keine fremde Seite, sondern eine APP_URL, die nicht zur Adresse im Browser passt
      // (z. B. eigener Port oder eigene IP in docker-compose.override.yml). Deshalb beide Adressen nennen.
      const von = a.headers.origin ?? '';
      const lesbar = /^https?:\/\/[A-Za-z0-9.\-:[\]]{1,200}$/.test(von) ? von : '';
      if (lesbar && !k.gemeldeteHerkunft.has(lesbar) && k.gemeldeteHerkunft.size < 20) {
        k.gemeldeteHerkunft.add(lesbar);
        k.log(
          `Anfrage von ${lesbar} abgelehnt: Die App ist für ${k.cfg.appUrl} eingerichtet. Wird sie unter ${lesbar} aufgerufen, muss APP_URL=${lesbar} in der .env stehen.`,
        );
      }
      throw new Fehler(
        403,
        lesbar
          ? `Die App ist für die Adresse ${k.cfg.appUrl} eingerichtet, aufgerufen wurde sie über ${lesbar}. Bitte APP_URL in der .env auf die Adresse im Browser setzen und die App neu starten.`
          : 'Anfrage von fremder Herkunft abgelehnt',
        'herkunft',
      );
    }
    if (route.begrenzt && zuVieleVersuche(k, a.ip, route.begrenzt))
      throw new Fehler(429, 'Zu viele Anmeldeversuche – bitte später erneut versuchen');

    // im Browser das normale Cookie, in der Teams-App das partitionierte Cookie für Teams
    const token = a.cookies[cookieName(k.cfg, 'sitzung')] ?? a.cookies[cookieName(k.cfg, 'teams')];
    let b: BenutzerZeile | null = null;
    if (route.wer !== 'offen') {
      b = pruefeSitzung(k.db, token, k.jetzt());
      if (!b) throw new Fehler(401, 'Nicht angemeldet', 'anmeldung');
      angemeldet.id = b.id;
      if (route.wer !== 'alle' && !route.wer.includes(b.rolle))
        throw new Fehler(403, 'Dafür fehlt die Berechtigung', 'rolle');
      if (b.passwort_wechsel === 1 && !route.trotzWechsel)
        throw new Fehler(403, 'Bitte zuerst das Passwort ändern', 'passwort_wechsel');
      if (route.jeKonto && zuVieleVersuche(k, `konto ${b.id} ${route.m} ${route.p}`, route.jeKonto))
        throw new Fehler(
          429,
          'Das war zu oft hintereinander – bitte in einer Viertelstunde noch einmal versuchen',
        );
    }
    const antwort = await route.h({ k, a, b: b as BenutzerZeile, token, p });
    // mit jeder Antwort erfährt die Oberfläche, wann die Sitzung endet – so kann sie vorher warnen
    const ende = b ? sitzungsEnde(k.db, token) : null;
    return ende
      ? { ...antwort, sitzungEnde: ende.fest ? `${ende.ende};fest` : ende.ende }
      : antwort;
  } catch (e) {
    if (e instanceof Fehler)
      return { status: e.status, body: { fehler: e.message, ...(e.code ? { code: e.code } : {}) } };
    k.log(
      `Fehler bei ${a.methode} ${a.pfad}: ${e instanceof Error ? (e.stack ?? e.message) : String(e)}`,
    );
    return { status: 500, body: { fehler: 'Interner Fehler' } };
  }
}
