import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import {
  ANNA,
  BEN,
  HANDY,
  PC,
  PETRA,
  inTagen,
  mitFoto,
  oeffne,
  startePortal,
  text,
  ueberlauf,
} from './hilfe';
import type { Grunddaten, Portal } from './hilfe';
import type { Page } from 'playwright';

/** Game Vault: Super-Admin schaltet ein, Anna legt ihr Regal an, öffnet ein Samenpaket, kauft und gibt Dünger. Andere sehen nichts. */
let p: Portal;
let g: Grunddaten;
before(async () => {
  p = await startePortal();
  g = await p.grunddaten();
});
after(() => p.stop());

/** Aufschrift einer Karte ohne zu warten – liegen alle Paare schon in der ersten Runde nebeneinander (etwa 1 von 100),
 * ist das Feld nach dem letzten Klick schon verschwunden; dann bleibt die Aufschrift leer. */
const beschriftung = (s: Page, i: number) =>
  s.evaluate(
    (n) =>
      (document.querySelectorAll('.memory-karte')[n]?.getAttribute('aria-label') ?? '').replace(
        /^(Begriff|Erklärung): /,
        '',
      ),
    i,
  );

/** Liegt die Karte nicht mehr im Feld oder ist schon gefunden? Ohne auf die Karte zu warten (sonst 10 s Zeitüberschreitung). */
const erledigt = (s: Page, i: number) =>
  s.evaluate((n) => {
    const k = document.querySelectorAll('.memory-karte')[n];
    return !k || k.classList.contains('weg');
  }, i);

test(
  'Game Vault: anfangs aus – nach dem Einschalten Regal anlegen, Samenpaket öffnen, Dünger kaufen und geben',
  mitFoto(
    () => p,
    'game-vault',
    async () => {
      const anna = await p.api().als(ANNA);
      // ohne Schalter gibt es keinen Reiter
      let s = await p.seite(ANNA, PC);
      await oeffne(s, p.url, '/lernen');
      assert.equal(await s.locator('.reiter a:has-text("Game Vault")').count(), 0);
      await (await p.api().alsAdmin()).ruf('PUT', '/api/regal/einstellung', { an: true });
      // ein gelesenes Zusatzwissen bringt einen Funken
      await anna.ruf('PATCH', '/api/lernen/zusatz/grundlagen.planen', { gelesen: true });

      s = await p.seite(ANNA, PC);
      await oeffne(s, p.url, '/lernen');
      await s.click('.reiter a:has-text("Game Vault")');
      await s.locator('h1:has-text("Game Vault")').waitFor();
      await s.click('button:has-text("Regal anlegen")');
      await s.click('a:has-text("Zum Regal")');
      await s.locator('h1:has-text("Dein Pflanzenregal")').waitFor();
      assert.match(await text(s, '.vault-regal'), /Berichtsheft 1\. Jahr/);
      await s.click('button:has-text("Samenpaket öffnen")');
      await s.locator('[role=dialog] label:has-text("Blühpflanzen")').click();
      await s.click('[role=dialog] button:has-text("Paket öffnen")');
      await s.locator('[role=dialog] .vault-neu h3').waitFor();
      await s.click('[role=dialog] button:has-text("Zum Regal")');
      assert.equal(await s.locator('.vault-pflanze').count(), 1);
      assert.match(await text(s, '.vault-seite'), /noch feucht genug/);
      assert.ok(await s.locator('.vault-seite button:has-text("Pflanze gießen")').isDisabled());
      // Gärtnerei: Dünger für einen Funken, dann im Regal geben
      await s.click('a:has-text("Gärtnerei")');
      await s.locator('h1:has-text("Gärtnerei")').waitFor();
      await s.click('button:has-text("Dünger kaufen")');
      await s.locator('.hinweis.gut:has-text("liegt im Vorrat")').waitFor();
      await s.click('nav.pfad a:has-text("Pflanzenregal")');
      await s.click('summary:has-text("Booster geben")');
      await s.click('button:has-text("Dünger (1)")');
      await s.locator('.vault-seite .hinweis.gut').waitFor();
      assert.match(await text(s, '.vault-seite'), /20 %/);
      // Üben bringt Tropfen – die Antwort sagt es, die Oberfläche zeigt es nach der Runde
      const karten = await anna.ruf('GET', '/api/lernen/karten');
      const r = await anna.ruf('PATCH', '/api/lernen/karte', {
        id: karten.karten[0].id,
        gewusst: true,
      });
      assert.equal(r.regalTropfen, 1, 'fällige Karte: +1 Tropfen fürs Regal');
      const nochmal = await anna.ruf('PATCH', '/api/lernen/karte', {
        id: karten.karten[0].id,
        gewusst: true,
      });
      assert.equal(nochmal.regalTropfen, 0, 'nicht fällig: nichts');

      // Lernspiel Memory: alle Paare finden – die erste Runde je Themenfeld bringt 2 Tropfen
      await oeffne(s, p.url, '/lernen/vault/memory');
      await s.locator('h1:has-text("Begriffe-Memory")').waitFor();
      const memory = await anna.ruf('GET', '/api/lernen/spiele/memory?feld=alle');
      const feld = s.locator('.memory-karte');
      const n = await feld.count();
      assert.equal(n, memory.paare.length * 2);
      // wie beim echten Spielen: je zwei Karten aufdecken und merken, was wo liegt – dann die Paare nehmen
      const lage = new Map<string, number>();
      for (let i = 0; i < n && !(await erledigt(s, i)); i += 2) {
        await feld.nth(i).click();
        lage.set(await beschriftung(s, i), i);
        await feld.nth(i + 1).click();
        lage.set(await beschriftung(s, i + 1), i + 1);
      }
      for (const paar of memory.paare as { begriff: string; erklaerung: string }[]) {
        const [a, b] = [lage.get(paar.begriff)!, lage.get(paar.erklaerung)!];
        // ohne Warten nachsehen: Ist das letzte Paar gefunden, verschwindet das Feld (Duell) – dann gibt es die Karte nicht mehr
        if (await erledigt(s, a)) continue;
        await feld.nth(a).click();
        await feld.nth(b).click();
      }
      await s.locator('.spiel-fertig:has-text("Alle Paare gefunden")').waitFor();
      await s.locator('.hinweis.gut:has-text("+2 Tropfen")').waitFor();
      assert.equal(
        (await anna.ruf('POST', '/api/lernen/spiele/memory', { feld: 'alle' })).regalTropfen,
        0,
        'zweite Runde: nichts mehr',
      );
      assert.equal(await ueberlauf(s), 0);
      assert.deepEqual(p.probleme, [], 'keine Fehler in der Konsole');
    },
  ),
);

test(
  'Game Vault am Handy und dunkel: Regal ohne Überlauf, Gärtnerei und Tropfen-Seite',
  mitFoto(
    () => p,
    'game-vault-handy',
    async () => {
      const s = await p.seite(ANNA, { ...HANDY, dunkel: true });
      for (const pfad of [
        '/lernen/vault/regal',
        '/lernen/vault/gaertnerei',
        '/lernen/vault/tropfen',
      ]) {
        await oeffne(s, p.url, pfad);
        await s.locator('h1').waitFor();
        assert.equal(await ueberlauf(s), 0, pfad);
      }
      assert.deepEqual(p.probleme, []);
    },
  ),
);

test(
  'Duelle: Anna macht mit, fordert Ben zum Memory heraus und spielt; Ben spielt; nur die zwei sehen das Ergebnis, Ben bekommt einen Pokal',
  mitFoto(
    () => p,
    'duelle',
    async () => {
      const petra = await p.api().als(PETRA);
      // Ben im selben Beruf, mit Regal und bei Duellen dabei
      await petra.ruf('PUT', `/api/azubis/${g.ben}/profil`, {
        ausbildungsbeginn: inTagen(-200),
        berufId: g.beruf,
        ausbilderId: g.petra,
        urlaubstage: 30,
      });
      const ben = await p.api().als(BEN);
      await ben.ruf('POST', '/api/regal', {});
      await ben.ruf('PUT', '/api/duelle/teilnahme', { an: true });
      const anna = await p.api().als(ANNA);

      const s = await p.seite(ANNA, PC);
      await oeffne(s, p.url, '/lernen/vault');
      await s.click('a:has-text("Zu den Duellen")');
      await s.locator('h1:has-text("Duelle")').waitFor();
      assert.match(await text(s, 'main'), /Du machst gerade nicht mit/);
      await s.locator('label:has-text("Ich mache bei Duellen mit") input').check();
      await s.locator('button:has-text("Ben herausfordern")').waitFor();
      await s.click('.filter button:has-text("Memory")');
      await s.click('button:has-text("Ben herausfordern")');
      await s
        .locator('.hinweis.gut[role=status]:has-text("Ben ist zu einem Memory herausgefordert")')
        .waitFor();
      // Ben hat eine Nachricht in der Glocke – ohne Namen
      const glocke = (await ben.ruf('GET', '/api/aktivitaeten')).gruppen as {
        art: string;
        akteurName: string;
      }[];
      assert.deepEqual(
        glocke.filter((x) => x.art.startsWith('duell')).map((x) => [x.art, x.akteurName]),
        [['duell_neu', '']],
      );

      // Anna spielt ihre Runde: erst alle Karten einmal ansehen, dann die Paare nehmen
      await s.click('a:has-text("Runde spielen")');
      await s.click('button:has-text("Memory starten")');
      const paare = (await anna.ruf('GET', '/api/lernen/spiele/memory?feld=alle')).paare as {
        begriff: string;
        erklaerung: string;
      }[];
      const feld = s.locator('.memory-karte');
      await feld.first().waitFor();
      const n = await feld.count();
      assert.equal(
        n,
        paare.length * 2,
        'im Test-Lernpaket gibt es so viele Paare – alle liegen im Feld',
      );
      const lage = new Map<string, number>();
      for (let i = 0; i < n && !(await erledigt(s, i)); i += 2) {
        await feld.nth(i).click();
        lage.set(await beschriftung(s, i), i);
        await feld.nth(i + 1).click();
        lage.set(await beschriftung(s, i + 1), i + 1);
      }
      for (const paar of paare) {
        const [a, b] = [lage.get(paar.begriff)!, lage.get(paar.erklaerung)!];
        // ohne Warten nachsehen: Ist das letzte Paar gefunden, verschwindet das Feld (Duell) – dann gibt es die Karte nicht mehr
        if (await erledigt(s, a)) continue;
        await feld.nth(a).click();
        await feld.nth(b).click();
      }
      await s.locator('h2:has-text("Deine Runde ist gespielt")').waitFor();
      assert.match(await text(s, 'main'), /Jetzt ist Ben dran/);

      // Ben nimmt an und spielt fehlerfrei
      const id = ((await ben.ruf('GET', '/api/duelle')).duelle as { id: number }[])[0].id;
      await ben.ruf('POST', `/api/duelle/${id}/annehmen`, {});
      const karten = (await ben.ruf('POST', `/api/duelle/${id}/start`, {})).karten as {
        paar: string;
        art: string;
      }[];
      const zuege = [...new Set(karten.map((k) => k.paar))].map((paar) => [
        karten.findIndex((k) => k.paar === paar && k.art === 'begriff'),
        karten.findIndex((k) => k.paar === paar && k.art === 'erklaerung'),
      ]);
      const bens = await ben.ruf('POST', `/api/duelle/${id}/ergebnis`, { zuege });
      assert.equal(bens.ergebnis.ausgang, 'sieg');

      // Anna sieht das Ergebnis
      await oeffne(s, p.url, '/lernen/vault/duelle');
      await s.click('a:has-text("Ergebnis ansehen")');
      await s.locator('.duell-ergebnis:has-text("Diesmal war Ben vorn")').waitFor();
      assert.equal(await ueberlauf(s), 0);

      // Ben am Handy und dunkel: Ergebnis, Pokal im Regal, ohne Überlauf
      const h = await p.seite(BEN, { ...HANDY, dunkel: true });
      await oeffne(h, p.url, `/lernen/vault/duelle/${id}`);
      await h.locator('.duell-pokal:has-text("Memory-Pokal")').waitFor();
      assert.equal(await ueberlauf(h), 0);
      await oeffne(h, p.url, '/lernen/vault/regal');
      await h.locator('.vault-pokal:has-text("Memory-Pokal")').waitFor();
      assert.equal(await ueberlauf(h), 0);
      await oeffne(h, p.url, '/lernen/vault/duelle');
      await h.locator('h1:has-text("Duelle")').waitFor();
      assert.equal(await ueberlauf(h), 0);
      // beide haben es gesehen: das Duell ist gelöscht
      await assert.rejects(ben.ruf('GET', `/api/duelle/${id}`));
      assert.deepEqual(p.probleme, [], 'keine Fehler in der Konsole');
    },
  ),
);

test('Game Vault ist privat: Ausbilder kommt weder an die Seite noch an die Daten', async () => {
  const petra = await p.api().als(PETRA);
  await assert.rejects(petra.ruf('GET', '/api/regal'));
  await assert.rejects(petra.ruf('GET', '/api/duelle'));
  const s = await p.seite(PETRA, PC);
  await oeffne(s, p.url, '/lernen/vault/regal');
  assert.equal(await s.locator('h1:has-text("Dein Pflanzenregal")').count(), 0);
  void g;
});
