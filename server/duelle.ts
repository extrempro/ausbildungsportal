import { randomInt } from "node:crypto";
import { Fehler, idAus, koerper } from "./api-basis";
import type { Ctx, Route } from "./api-basis";
import type { DB } from "./db";
import { merkeDuell } from "./aktivitaet";
import { paketVon } from "./lernen";
import type { Paket } from "./lernen";
import { kartenVon, mische, zufall } from "./lernen/ueben";
import { vaultErlaubt } from "./regal";

/**
 * Duelle im Game Vault: zwei Azubis desselben Ausbildungsberufs spielen dieselbe Runde (Zeit-Sprint oder Memory),
 * jeder dann, wann er will – innerhalb von 3 Tagen.
 *
 * - Freiwillig: nur wer „Ich mache bei Duellen mit“ eingeschaltet hat, sieht andere und wird gesehen.
 * - Gespeichert wird nur, solange ein Duell läuft. Haben beide das Ergebnis gesehen, ist es gelöscht; ein Duell,
 *   das nicht zu Ende gespielt wird, verfällt nach 3 Tagen, ein nicht angesehenes Ergebnis nach 14 Tagen.
 * - Tropfen fürs Mitmachen gibt es erst, wenn beide gespielt haben – so lässt sich nichts allein sammeln.
 * - Keine Liste vergangener Duelle, keine Siegquote, keine Rangliste. Fürs Regal bleiben nur die Summe der Tropfen
 *   fürs Mitmachen und die Zahl der Pokale (ohne Gegner, ohne Datum).
 * - Ausbilder, Beauftragte und Super-Admin haben keine Route hierher.
 */

export const DUELL = {
  tropfen: 3,
  maxOffen: 3,
  fristTage: 3,
  ergebnisTage: 14,
  /** so lange nach dem Start darf ein Ergebnis kommen – danach zählt die Runde als nicht beendet */
  sprintMs: 2 * 60_000,
  memoryMs: 20 * 60_000,
  sekunden: 60,
  paare: 6,
  fragen: 40,
} as const;

const SPIELE = { sprint: "Zeit-Sprint", memory: "Memory" } as const;
type Spiel = keyof typeof SPIELE;

interface DuellZeile {
  id: number;
  spiel: Spiel;
  feld: string;
  seed: number;
  von: number;
  gegen: number;
  angenommen: number;
  erstellt: string;
  von_start: string | null;
  gegen_start: string | null;
  von_ergebnis: string | null;
  gegen_ergebnis: string | null;
  von_gesehen: number;
  gegen_gesehen: number;
  gewertet: number;
}

type Seite = "von" | "gegen";
interface Ergebnis {
  punkte?: number;
  zuege?: number;
  ms?: number;
}

const TAG = 86_400_000;

// ---------- Hilfen ----------

interface RegalStand {
  an: number;
  duelle_an: number;
}
const regalVon = (db: DB, azubi: number) =>
  db
    .prepare("SELECT an, duelle_an FROM regal WHERE azubi_id = ?")
    .get(azubi) as RegalStand | undefined;

function berufVon(db: DB, azubi: number): number | null {
  return (
    (
      db
        .prepare("SELECT beruf_id AS b FROM azubi_profil WHERE benutzer_id = ?")
        .get(azubi) as { b: number | null } | undefined
    )?.b ?? null
  );
}

function meinPaket(c: Ctx): Paket {
  const p = paketVon(c.k, c.b);
  if (!p)
    throw new Fehler(
      404,
      "Für deinen Ausbildungsberuf ist kein Lernmodul eingeschaltet",
    );
  return p;
}

/** Regal angelegt und sichtbar – Voraussetzung für alles hier. */
function pruefeRegal(c: Ctx): RegalStand {
  if (!vaultErlaubt(c.k.db))
    throw new Fehler(409, "Der Game Vault ist für dieses Portal ausgeschaltet");
  const r = regalVon(c.k.db, c.b.id);
  if (!r || r.an !== 1)
    throw new Fehler(409, "Leg zuerst dein Regal im Game Vault an");
  return r;
}

function pruefeDabei(c: Ctx): void {
  const r = pruefeRegal(c);
  if (r.duelle_an !== 1)
    throw new Fehler(409, "Schalte zuerst „Ich mache bei Duellen mit“ ein");
}

/** Andere, die mitmachen dürfen: aktive Azubis desselben Berufs mit sichtbarem Regal und eingeschalteten Duellen. */
function mitspielerVon(db: DB, azubi: number): { id: number; name: string }[] {
  const beruf = berufVon(db, azubi);
  if (beruf === null) return [];
  return db
    .prepare(
      `SELECT b.id, b.anzeigename AS name FROM benutzer b
         JOIN azubi_profil a ON a.benutzer_id = b.id
         JOIN regal r ON r.azubi_id = b.id
        WHERE a.beruf_id = ? AND b.id <> ? AND b.rolle = 'azubi' AND b.status = 'aktiv' AND r.an = 1 AND r.duelle_an = 1
        ORDER BY b.anzeigename COLLATE NOCASE`,
    )
    .all(beruf, azubi) as unknown as { id: number; name: string }[];
}

const seiteVon = (d: DuellZeile, azubi: number): Seite =>
  d.von === azubi ? "von" : "gegen";
const andere = (s: Seite): Seite => (s === "von" ? "gegen" : "von");
const andererId = (d: DuellZeile, azubi: number) =>
  d.von === azubi ? d.gegen : d.von;

function leseErgebnis(roh: string | null): Ergebnis | null {
  if (!roh) return null;
  try {
    return JSON.parse(roh) as Ergebnis;
  } catch {
    return null;
  }
}

/** Fertig ist, wer ein Ergebnis hat – oder wer gestartet hat und dessen Zeit um ist (zählt als nicht beendet). */
function fertig(d: DuellZeile, s: Seite, jetzt: number): boolean {
  if (d[`${s}_ergebnis`]) return true;
  const start = d[`${s}_start`];
  return (
    !!start &&
    jetzt >
      Date.parse(start) +
        (d.spiel === "sprint" ? DUELL.sprintMs : DUELL.memoryMs)
  );
}

/** Wer gewinnt? Sprint: mehr richtig. Memory: beendet vor nicht beendet, dann weniger Züge, dann weniger Zeit. */
function ausgang(d: DuellZeile): { von: boolean; gegen: boolean } {
  const a = leseErgebnis(d.von_ergebnis);
  const b = leseErgebnis(d.gegen_ergebnis);
  if (d.spiel === "sprint") {
    const pa = a?.punkte ?? 0;
    const pb = b?.punkte ?? 0;
    // ein Pokal braucht mindestens eine richtige Antwort
    return { von: pa > 0 && pa >= pb, gegen: pb > 0 && pb >= pa };
  }
  if (!a && !b) return { von: false, gegen: false };
  if (!a || !b) return { von: !!a, gegen: !!b };
  const vergleich =
    (a.zuege ?? 0) - (b.zuege ?? 0) || (a.ms ?? 0) - (b.ms ?? 0);
  return { von: vergleich <= 0, gegen: vergleich >= 0 };
}

function gibPokal(db: DB, azubi: number, spiel: Spiel): void {
  const z = db
    .prepare("SELECT pokale FROM regal WHERE azubi_id = ?")
    .get(azubi) as { pokale: string } | undefined;
  if (!z) return;
  let p: Record<string, number> = {};
  try {
    p = JSON.parse(z.pokale) as Record<string, number>;
  } catch {
    p = {};
  }
  p[spiel] = (typeof p[spiel] === "number" ? p[spiel] : 0) + 1;
  db.prepare("UPDATE regal SET pokale = ? WHERE azubi_id = ?").run(
    JSON.stringify(p),
    azubi,
  );
}

/**
 * Räumt auf und wertet aus: verfallene Duelle weg, fertige werten (Pokale, Glocke für die andere Seite).
 * Läuft bei jeder Abfrage – es gibt keinen Zeitplan dafür.
 */
function raeumeAuf(c: Ctx, azubi: number): void {
  const { db } = c.k;
  const jetzt = c.k.jetzt().getTime();
  const zeilen = db
    .prepare("SELECT * FROM duell WHERE von = ? OR gegen = ?")
    .all(azubi, azubi) as unknown as DuellZeile[];
  for (const d of zeilen) {
    const alter = jetzt - Date.parse(d.erstellt);
    if (!d.gewertet && fertig(d, "von", jetzt) && fertig(d, "gegen", jetzt)) {
      const sieg = ausgang(d);
      if (sieg.von) gibPokal(db, d.von, d.spiel);
      if (sieg.gegen) gibPokal(db, d.gegen, d.spiel);
      // Tropfen fürs Mitmachen erst jetzt: für jede Seite, die gespielt hat – egal, wie es ausgeht
      for (const s of ["von", "gegen"] as const)
        if (d[`${s}_start`])
          db.prepare(
            "UPDATE regal SET duell_tropfen = duell_tropfen + ? WHERE azubi_id = ?",
          ).run(DUELL.tropfen, d[s]);
      db.prepare("UPDATE duell SET gewertet = 1 WHERE id = ?").run(d.id);
      // „Ergebnis da“ – ohne Punkte und ohne Namen; wer gerade selbst fragt, sieht es ohnehin
      for (const id of [d.von, d.gegen])
        if (id !== c.b.id) merkeDuell(db, c.k.jetzt(), "duell_ergebnis", id);
      continue;
    }
    if (
      d.gewertet
        ? alter > DUELL.ergebnisTage * TAG
        : alter > DUELL.fristTage * TAG
    )
      db.prepare("DELETE FROM duell WHERE id = ?").run(d.id);
  }
}

function meinDuell(c: Ctx): DuellZeile {
  raeumeAuf(c, c.b.id);
  const d = c.k.db
    .prepare("SELECT * FROM duell WHERE id = ? AND (von = ? OR gegen = ?)")
    .get(idAus(c.p.id), c.b.id, c.b.id) as DuellZeile | undefined;
  // ein fremdes Duell gibt es für dich nicht
  if (!d) throw new Fehler(404, "Dieses Duell gibt es nicht (mehr)");
  return d;
}

/** offene Duelle einer Person: alle, die noch nicht gewertet sind */
const offene = (db: DB, azubi: number) =>
  (
    db
      .prepare(
        "SELECT COUNT(*) AS n FROM duell WHERE (von = ? OR gegen = ?) AND gewertet = 0",
      )
      .get(azubi, azubi) as { n: number }
  ).n;

function felderVon(p: Paket) {
  const begriffe = kartenVon(p.inhalte).filter((k) => k.art === "begriff");
  return p.inhalte.themenfelder.map((f) => ({
    id: f.id,
    titel: f.titel,
    begriffe: new Set(
      begriffe.filter((k) => k.feld === f.id).map((k) => k.vorne.toLowerCase()),
    ).size,
  }));
}

function feldTitel(p: Paket, feld: string): string {
  return feld === "alle"
    ? "Alle Themenfelder"
    : (p.inhalte.themenfelder.find((f) => f.id === feld)?.titel ?? feld);
}

/** Die Runde – für beide gleich, weil sie aus dem gespeicherten Startwert entsteht. */
function runde(p: Paket, d: Pick<DuellZeile, "spiel" | "feld" | "seed">) {
  const r = zufall(d.seed);
  const alle = kartenVon(p.inhalte).filter((k) => k.art === "begriff");
  const auswahl =
    d.feld === "alle" ? alle : alle.filter((k) => k.feld === d.feld);
  const eindeutig = mische(auswahl, r).filter(
    (k, i, l) =>
      k.hinten[0] &&
      l.findIndex((x) => x.vorne.toLowerCase() === k.vorne.toLowerCase()) === i,
  );
  if (d.spiel === "memory") {
    const paare = eindeutig.slice(0, DUELL.paare);
    const karten = mische(
      paare.flatMap((k) => [
        { paar: k.id, art: "begriff" as const, text: k.vorne },
        { paar: k.id, art: "erklaerung" as const, text: k.hinten[0] },
      ]),
      r,
    );
    return {
      karten,
      fragen: [] as {
        erklaerung: string;
        optionen: string[];
        richtig: string;
      }[],
    };
  }
  const begriffe = [...new Set(alle.map((k) => k.vorne))];
  const fragen = eindeutig.slice(0, DUELL.fragen).map((k) => {
    const falsch = mische(
      begriffe.filter((b) => b.toLowerCase() !== k.vorne.toLowerCase()),
      r,
    ).slice(0, 3);
    return {
      erklaerung: k.hinten[0],
      optionen: mische([k.vorne, ...falsch], r),
      richtig: k.vorne,
    };
  });
  return {
    karten: [] as {
      paar: string;
      art: "begriff" | "erklaerung";
      text: string;
    }[],
    fragen,
  };
}

/** Reicht das Themenfeld für ein Duell? */
function genugBegriffe(p: Paket, spiel: Spiel, feld: string): boolean {
  const r = runde(p, { spiel, feld, seed: 1 });
  return spiel === "memory" ? r.karten.length >= 8 : r.fragen.length >= 4;
}

/** Memory nachspielen: Stimmen die Züge, und sind am Ende alle Paare gefunden? Ergibt die Zahl der Züge. */
export function pruefeMemory(
  karten: { paar: string; art: string }[],
  zuege: unknown,
): number {
  if (!Array.isArray(zuege) || zuege.length > 500)
    throw new Fehler(400, "Ungültige Züge");
  const gefunden = new Set<string>();
  for (const z of zuege) {
    if (!Array.isArray(z) || z.length !== 2)
      throw new Fehler(400, "Ungültige Züge");
    const [i, j] = z as unknown[];
    if (
      typeof i !== "number" ||
      typeof j !== "number" ||
      i === j ||
      !karten[i] ||
      !karten[j]
    )
      throw new Fehler(400, "Ungültige Züge");
    const a = karten[i];
    const b = karten[j];
    if (gefunden.has(a.paar) || gefunden.has(b.paar))
      throw new Fehler(400, "Ungültige Züge");
    if (a.paar === b.paar && a.art !== b.art) gefunden.add(a.paar);
  }
  if (gefunden.size * 2 !== karten.length)
    throw new Fehler(400, "Es sind noch nicht alle Paare gefunden");
  return zuege.length;
}

/** Wie es einem Duell aus Sicht einer Person geht. */
function sicht(c: Ctx, p: Paket, d: DuellZeile, namen: Map<number, string>) {
  const jetzt = c.k.jetzt().getTime();
  const ich = seiteVon(d, c.b.id);
  const er = andere(ich);
  const ichFertig = fertig(d, ich, jetzt);
  const erFertig = fertig(d, er, jetzt);
  const gegnerId = andererId(d, c.b.id);
  const stand = d.gewertet
    ? "ergebnis"
    : ich === "gegen" && !d.angenommen
      ? "einladung"
      : !d[`${ich}_start`]
        ? "spielen"
        : !ichFertig
          ? "laeuft"
          : "warten";
  const rest = Math.max(
    0,
    Math.ceil((Date.parse(d.erstellt) + DUELL.fristTage * TAG - jetzt) / TAG),
  );
  const basis = {
    id: d.id,
    spiel: d.spiel,
    spielName: SPIELE[d.spiel],
    feld: d.feld,
    feldTitel: feldTitel(p, d.feld),
    gegner: { id: gegnerId, name: namen.get(gegnerId) ?? "Azubi" },
    herausgefordert: ich === "von",
    stand,
    restTage: rest,
    ichGespielt: ichFertig,
    erGespielt: erFertig,
    erAngenommen: d.angenommen === 1,
  };
  if (!d.gewertet) return { ...basis, ergebnis: null };
  const sieg = ausgang(d);
  return {
    ...basis,
    ergebnis: {
      ich: leseErgebnis(d[`${ich}_ergebnis`]),
      er: leseErgebnis(d[`${er}_ergebnis`]),
      ausgang:
        sieg[ich] && sieg[er]
          ? "gleich"
          : sieg[ich]
            ? "sieg"
            : sieg[er]
              ? "niederlage"
              : "keiner",
      pokal: sieg[ich],
    },
  };
}

function namenVon(db: DB, ids: number[]): Map<number, string> {
  if (!ids.length) return new Map();
  const z = db
    .prepare(
      `SELECT id, anzeigename AS name FROM benutzer WHERE id IN (${ids.map(() => "?").join(",")})`,
    )
    .all(...ids) as unknown as { id: number; name: string }[];
  return new Map(z.map((x) => [x.id, x.name]));
}

function uebersicht(c: Ctx) {
  const { db } = c.k;
  if (!vaultErlaubt(db))
    return {
      erlaubt: false,
      regal: false,
      dabei: false,
      mitspieler: [],
      duelle: [],
      felder: [],
      regeln: DUELL,
    };
  const r = regalVon(db, c.b.id);
  const p = paketVon(c.k, c.b);
  if (!r || r.an !== 1 || !p)
    return {
      erlaubt: true,
      regal: false,
      dabei: false,
      mitspieler: [],
      duelle: [],
      felder: [],
      regeln: DUELL,
    };
  if (r.duelle_an !== 1)
    return {
      erlaubt: true,
      regal: true,
      dabei: false,
      mitspieler: [],
      duelle: [],
      felder: [],
      regeln: DUELL,
    };
  raeumeAuf(c, c.b.id);
  const zeilen = db
    .prepare("SELECT * FROM duell WHERE von = ? OR gegen = ? ORDER BY id DESC")
    .all(c.b.id, c.b.id) as unknown as DuellZeile[];
  const mit = mitspielerVon(db, c.b.id);
  const namen = namenVon(db, [
    ...new Set([
      ...zeilen.map((d) => andererId(d, c.b.id)),
      ...mit.map((m) => m.id),
    ]),
  ]);
  const ichOffen = zeilen.filter((d) => !d.gewertet).length;
  return {
    erlaubt: true,
    regal: true,
    dabei: true,
    offen: ichOffen,
    mitspieler: mit.map((m) => {
      const schon = zeilen.some(
        (d) => !d.gewertet && andererId(d, c.b.id) === m.id,
      );
      const voll = !schon && offene(db, m.id) >= DUELL.maxOffen;
      return {
        id: m.id,
        name: m.name,
        frei: !schon && !voll && ichOffen < DUELL.maxOffen,
        grund: schon
          ? "laeuft"
          : voll
            ? "voll"
            : ichOffen >= DUELL.maxOffen
              ? "ichVoll"
              : null,
      };
    }),
    duelle: zeilen.map((d) => sicht(c, p, d, namen)),
    felder: felderVon(p)
      .filter((f) => f.begriffe >= 4)
      .map(({ id, titel }) => ({ id, titel })),
    regeln: DUELL,
  };
}

const jetztIso = (c: Ctx) => c.k.jetzt().toISOString();

export const DUELL_ROUTEN: Route[] = [
  {
    m: "GET",
    p: "/api/duelle",
    wer: ["azubi"],
    h: (c) => ({ status: 200, body: uebersicht(c) }),
  },

  {
    // mitmachen oder nicht – wer aufhört, dessen laufende Duelle sind sofort gelöscht
    m: "PUT",
    p: "/api/duelle/teilnahme",
    wer: ["azubi"],
    h: (c) => {
      const an = koerper(c).an;
      if (typeof an !== "boolean") throw new Fehler(400, "Angabe „an“ fehlt");
      pruefeRegal(c);
      if (an) meinPaket(c);
      c.k.db
        .prepare("UPDATE regal SET duelle_an = ? WHERE azubi_id = ?")
        .run(an ? 1 : 0, c.b.id);
      if (!an)
        c.k.db
          .prepare("DELETE FROM duell WHERE von = ? OR gegen = ?")
          .run(c.b.id, c.b.id);
      return { status: 200, body: uebersicht(c) };
    },
  },

  {
    m: "POST",
    p: "/api/duelle",
    wer: ["azubi"],
    h: (c) => {
      pruefeDabei(c);
      const p = meinPaket(c);
      const b = koerper(c);
      const { db } = c.k;
      const spiel = b.spiel;
      const feld = b.feld;
      if (spiel !== "sprint" && spiel !== "memory")
        throw new Fehler(400, "Dieses Spiel gibt es nicht");
      if (
        typeof feld !== "string" ||
        (feld !== "alle" && !p.inhalte.themenfelder.some((f) => f.id === feld))
      )
        throw new Fehler(400, "Dieses Themenfeld gibt es nicht");
      raeumeAuf(c, c.b.id);
      const gegen = typeof b.gegen === "number" ? b.gegen : NaN;
      // nur wer mitmacht und denselben Beruf hat – alle anderen gibt es hier nicht
      const er = mitspielerVon(db, c.b.id).find((m) => m.id === gegen);
      if (!er)
        throw new Fehler(404, "Diese Person kannst du nicht herausfordern");
      raeumeAuf(c, er.id);
      if (!genugBegriffe(p, spiel, feld))
        throw new Fehler(
          409,
          "In diesem Themenfeld gibt es zu wenige Begriffe für ein Duell",
        );
      if (offene(db, c.b.id) >= DUELL.maxOffen)
        throw new Fehler(409, `Du hast schon ${DUELL.maxOffen} Duelle offen`);
      const schon = db
        .prepare(
          "SELECT 1 FROM duell WHERE gewertet = 0 AND ((von = ? AND gegen = ?) OR (von = ? AND gegen = ?))",
        )
        .get(c.b.id, er.id, er.id, c.b.id);
      if (schon)
        throw new Fehler(
          409,
          `Mit ${er.name.split(" ")[0]} läuft schon ein Duell`,
        );
      if (offene(db, er.id) >= DUELL.maxOffen)
        throw new Fehler(
          409,
          `${er.name.split(" ")[0]} hat gerade schon ${DUELL.maxOffen} Duelle offen`,
        );
      const neu = db
        .prepare(
          "INSERT INTO duell (spiel, feld, seed, von, gegen, erstellt) VALUES (?, ?, ?, ?, ?, ?)",
        )
        .run(
          spiel,
          feld,
          randomInt(1, 2 ** 31 - 1),
          c.b.id,
          er.id,
          jetztIso(c),
        );
      merkeDuell(db, c.k.jetzt(), "duell_neu", er.id);
      return {
        status: 200,
        body: { ...uebersicht(c), neu: Number(neu.lastInsertRowid) },
      };
    },
  },

  {
    m: "GET",
    p: "/api/duelle/:id",
    wer: ["azubi"],
    h: (c) => {
      pruefeDabei(c);
      const p = meinPaket(c);
      const d = meinDuell(c);
      return {
        status: 200,
        body: sicht(c, p, d, namenVon(c.k.db, [andererId(d, c.b.id)])),
      };
    },
  },

  {
    m: "POST",
    p: "/api/duelle/:id/annehmen",
    wer: ["azubi"],
    h: (c) => {
      pruefeDabei(c);
      const p = meinPaket(c);
      const d = meinDuell(c);
      if (d.gegen !== c.b.id)
        throw new Fehler(409, "Diese Herausforderung hast du selbst geschickt");
      c.k.db.prepare("UPDATE duell SET angenommen = 1 WHERE id = ?").run(d.id);
      const neu = meinDuell(c);
      return {
        status: 200,
        body: sicht(c, p, neu, namenVon(c.k.db, [andererId(neu, c.b.id)])),
      };
    },
  },

  {
    // ablehnen (ohne Grund) oder die eigene Herausforderung zurückziehen – solange sie nicht angenommen ist
    m: "DELETE",
    p: "/api/duelle/:id",
    wer: ["azubi"],
    h: (c) => {
      pruefeRegal(c);
      const d = meinDuell(c);
      if (d.angenommen)
        throw new Fehler(
          409,
          "Das Duell läuft schon – es endet von selbst nach 3 Tagen",
        );
      c.k.db.prepare("DELETE FROM duell WHERE id = ?").run(d.id);
      return { status: 200, body: uebersicht(c) };
    },
  },

  {
    // Runde holen und starten: ab jetzt zählt sie. Ein zweiter Start geht nicht.
    m: "POST",
    p: "/api/duelle/:id/start",
    wer: ["azubi"],
    h: (c) => {
      pruefeDabei(c);
      const p = meinPaket(c);
      const d = meinDuell(c);
      const ich = seiteVon(d, c.b.id);
      if (d.gewertet)
        throw new Fehler(409, "Dieses Duell ist schon ausgewertet");
      if (d[`${ich}_start`])
        throw new Fehler(
          409,
          "Deine Runde hast du schon gestartet – sie zählt so, wie sie war",
        );
      if (berufVon(c.k.db, d.von) !== berufVon(c.k.db, d.gegen))
        throw new Fehler(409, "Ihr seid nicht mehr im selben Ausbildungsberuf");
      const { db } = c.k;
      // wer spielt, nimmt damit auch an
      db.prepare(
        `UPDATE duell SET ${ich}_start = ?, angenommen = CASE WHEN ? = 'gegen' THEN 1 ELSE angenommen END WHERE id = ?`,
      ).run(jetztIso(c), ich, d.id);
      const r = runde(p, d);
      return {
        status: 200,
        body: {
          spiel: d.spiel,
          sekunden: DUELL.sekunden,
          karten: r.karten,
          fragen: r.fragen,
          tropfen: DUELL.tropfen,
        },
      };
    },
  },

  {
    // Ergebnis: das Portal rechnet es selbst aus den Antworten bzw. Zügen aus; die Zeit misst der Server
    m: "POST",
    p: "/api/duelle/:id/ergebnis",
    wer: ["azubi"],
    h: (c) => {
      pruefeDabei(c);
      const p = meinPaket(c);
      const d = meinDuell(c);
      const ich = seiteVon(d, c.b.id);
      const start = d[`${ich}_start`];
      if (!start) throw new Fehler(409, "Starte zuerst deine Runde");
      if (d[`${ich}_ergebnis`] || fertig(d, ich, c.k.jetzt().getTime()))
        throw new Fehler(409, "Deine Runde ist schon vorbei");
      const r = runde(p, d);
      const b = koerper(c);
      let ergebnis: Ergebnis;
      if (d.spiel === "sprint") {
        const antworten = b.antworten;
        if (
          !Array.isArray(antworten) ||
          antworten.length > r.fragen.length ||
          antworten.some((a) => typeof a !== "string")
        )
          throw new Fehler(400, "Ungültige Antworten");
        ergebnis = {
          punkte: (antworten as string[]).filter(
            (a, i) => a === r.fragen[i].richtig,
          ).length,
        };
      } else {
        const zuege = pruefeMemory(r.karten, b.zuege);
        ergebnis = { zuege, ms: c.k.jetzt().getTime() - Date.parse(start) };
      }
      c.k.db
        .prepare(`UPDATE duell SET ${ich}_ergebnis = ? WHERE id = ?`)
        .run(JSON.stringify(ergebnis), d.id);
      const neu = meinDuell(c);
      return {
        status: 200,
        body: sicht(c, p, neu, namenVon(c.k.db, [andererId(neu, c.b.id)])),
      };
    },
  },

  {
    // Ergebnis angesehen: Haben es beide gesehen, ist das Duell gelöscht.
    m: "POST",
    p: "/api/duelle/:id/gesehen",
    wer: ["azubi"],
    h: (c) => {
      pruefeRegal(c);
      const d = meinDuell(c);
      if (!d.gewertet) throw new Fehler(409, "Das Ergebnis ist noch nicht da");
      const ich = seiteVon(d, c.b.id);
      const { db } = c.k;
      db.prepare(`UPDATE duell SET ${ich}_gesehen = 1 WHERE id = ?`).run(d.id);
      db.prepare(
        "DELETE FROM duell WHERE id = ? AND von_gesehen = 1 AND gegen_gesehen = 1",
      ).run(d.id);
      return { status: 200, body: { ok: true } };
    },
  },
];
