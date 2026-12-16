import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { ADMIN, ANNA, HANDY, inTagen, mitFoto, montagVon, oeffne, PC, PETRA, startePortal, text, ueberlauf } from './hilfe';
import type { Grunddaten, Portal } from './hilfe';

/** Kürzere Seiten: Der Plan zeigt das laufende Jahr ab dieser Woche, Dringendes steht oben; Stammdaten in Reitern. */

let p: Portal;
let g: Grunddaten;
before(async () => {
  p = await startePortal();
  g = await p.grunddaten();
});
after(() => p.stop());

test(
  'Ausbildungsplan: nur das laufende Jahr ab dieser Woche; Vergangenes und andere Jahre klappen auf; ein Sprung klappt selbst auf',
  mitFoto(() => p, 'plan-kurz', async () => {
    const s = await p.seite(ANNA, HANDY);
    await oeffne(s, p.url, '/');
    const heute = montagVon(inTagen(0));
    // Anna hat vor 400 Tagen begonnen: Das erste Jahr ist zu, das zweite offen – ab dieser Woche
    assert.equal(await s.locator('ol.kw-liste').count(), 1, 'genau ein Jahr ist aufgeklappt');
    assert.equal(await s.locator('section.plan-jahr.zu').count() >= 1, true);
    const ersteWoche = await s.locator('ol.kw-liste > li.kw').first().getAttribute('id');
    assert.equal(ersteWoche, `kw-${heute}`, 'die Liste beginnt mit dieser Woche');
    const kurz = await s.evaluate(() => document.documentElement.scrollHeight);

    // vergangene Wochen des laufenden Jahres
    await s.click('button:has-text("vergangene Woche")');
    assert.notEqual(await s.locator('ol.kw-liste > li.kw').first().getAttribute('id'), `kw-${heute}`);

    // ein anderes Jahr aufklappen und wieder zu
    const schalter = s.locator('section.plan-jahr.zu .plan-jahr-schalter').first();
    assert.equal(await schalter.getAttribute('aria-expanded'), 'false');
    await schalter.click();
    assert.equal(await s.locator('ol.kw-liste').count(), 2);
    assert.equal((await s.evaluate(() => document.documentElement.scrollHeight)) > kurz, true);
    assert.equal(await ueberlauf(s), 0);

    // Sprung über die Adresse zu einer Woche in einem eingeklappten Jahr: Sie steht da
    const frueh = montagVon(inTagen(-390));
    const t = await p.seite(ANNA, PC);
    // von einer anderen Seite aus – sonst wäre es nur ein Sprung innerhalb der schon offenen Seite
    await oeffne(t, p.url, '/urlaub');
    await oeffne(t, p.url, `/#kw-${frueh}`);
    await t.locator(`#kw-${frueh}`).waitFor();
    assert.deepEqual(p.probleme, [], 'keine Fehler in der Konsole');
  }),
);

test(
  'Ausbildungsplan des Azubis: Der fehlende Bericht steht oben und führt in genau diese Woche; „Bericht schreiben“ ist der Hauptknopf',
  mitFoto(() => p, 'plan-dringend', async () => {
    const s = await p.seite(ANNA, HANDY);
    await oeffne(s, p.url, '/');
    const zeile = s.locator('.plan-dringend-zeile.fehler');
    await zeile.waitFor();
    assert.match(await text(s, '.plan-dringend-zeile.fehler'), /Berichte fehlen|fehlt/);
    // weit oben: ohne zu rollen sichtbar
    assert.equal((await zeile.boundingBox())!.y < HANDY.hoehe, true);
    assert.equal(await s.locator('.wochenkarte.hervor a.knopf.bericht-haupt').textContent(), 'Bericht schreiben');
    await zeile.click();
    await s.waitForURL(/\/berichtsheft\/\d{4}-\d{2}-\d{2}$/);
    assert.match(await text(s, 'main h1'), /Woche \d+\/\d{4}/);
    // die Ausbilderin sieht den Hinweis nicht – er ist die Aufgabe des Azubis
    const pe = await p.seite(PETRA, PC);
    await oeffne(pe, p.url, `/azubis/${g.anna}/plan`);
    assert.equal(await pe.locator('.plan-dringend').count(), 0);
    assert.deepEqual(p.probleme, [], 'keine Fehler in der Konsole');
  }),
);

test(
  'Stammdaten: sechs Reiter, je Abschnitt eine eigene Adresse; „Verwaltung“ bleibt als Bereich markiert',
  mitFoto(() => p, 'stammdaten-reiter', async () => {
    const s = await p.seite(PETRA, PC);
    await oeffne(s, p.url, '/verwaltung/stammdaten');
    assert.deepEqual(await s.locator('main section.karte > h2').allTextContents(), ['Betrieb']);
    assert.equal(await s.locator('nav.reiter a').count(), 6);
    for (const [reiter, pfad, titel] of [
      ['Abteilungen', 'abteilungen', 'Abteilungen'],
      ['Ausbildungsberufe', 'berufe', 'Ausbildungsberufe'],
      ['Berufsschulen', 'schulen', 'Berufsschulen'],
      ['Firmentermine', 'firmentermine', 'Firmentermine'],
      ['Lerninhalte', 'lerninhalte', 'Lerninhalte'],
    ]) {
      await s.click(`nav.reiter a:has-text("${reiter}")`);
      await s.waitForURL(new RegExp(`/verwaltung/stammdaten/${pfad}$`));
      await s.locator(`main h2:has-text("${titel}")`).first().waitFor();
      assert.equal(await s.locator('nav.reiter a[aria-current="page"]').count(), 1, reiter);
      assert.equal(await s.locator('main h1').count(), 1);
    }
    // neu laden bleibt im Abschnitt; eine erfundene Adresse gibt es nicht
    await s.reload();
    await s.locator('main h2:has-text("Lerninhalte")').first().waitFor();
    await oeffne(s, p.url, '/verwaltung/stammdaten/gibtsnicht');
    assert.match(await text(s, 'main h1'), /nicht gefunden|gibt es nicht/i);
    assert.deepEqual(p.probleme, [], 'keine Fehler in der Konsole');
  }),
);

test(
  'Start der Ausbilderin: Kacheln für fehlende und zurückgegebene Berichte; Planbausteine: Export und Import eingeklappt',
  mitFoto(() => p, 'start-kacheln', async () => {
    const s = await p.seite(PETRA, PC);
    await oeffne(s, p.url, '/');
    const kacheln = await s.locator('.kacheln .kachel .kachel-text').allTextContents();
    assert.equal(kacheln.length, 4);
    assert.match(kacheln[2], /^Berichte? fehl/);
    assert.match(kacheln[3], /zurückgegeben$/);
    // Anna hat vor 400 Tagen begonnen und noch nichts geschrieben: Die Zahl ist nicht 0 und hebt die Kachel hervor
    assert.equal(Number(await s.locator('.kacheln .kachel').nth(2).locator('.kachel-wert').textContent()) > 0, true);
    assert.equal(await s.locator('.kacheln .kachel.warnung').count() >= 1, true);

    await oeffne(s, p.url, '/planung/bausteine');
    assert.equal(await s.locator('details.vorlage-datei').getAttribute('open'), null);
    assert.equal(await s.locator('details.vorlage-datei .ablage').isVisible(), false);
    await s.click('details.vorlage-datei > summary');
    assert.equal(await s.locator('details.vorlage-datei button:has-text("Alle exportieren")').isVisible(), true);
    assert.deepEqual(p.probleme, [], 'keine Fehler in der Konsole');
  }),
);

test(
  'Protokoll: suchen, nach Ereignis eingrenzen, „Weitere anzeigen“',
  mitFoto(() => p, 'protokoll-filter', async () => {
    // genug Einträge für mehr als eine Portion: Petra ändert die Stammdaten 60-mal
    const petra = await p.api().als(PETRA);
    for (let i = 0; i < 60; i++) await petra.ruf('PUT', '/api/stammdaten/betrieb', { name: `Muster GmbH ${i}`, bundesland: 'BB' });
    const s = await p.seite(ADMIN.name, HANDY);
    await oeffne(s, p.url, '/verwaltung/protokoll');
    const zeilen = s.locator('main table tbody tr');
    assert.equal(await zeilen.count(), 50, 'zuerst 50 Einträge');
    await s.click('button:has-text("Weitere")');
    assert.equal((await zeilen.count()) > 50, true);
    // Suche über Name und Ereignis
    await s.getByLabel('Suchen').fill('gibt-es-nicht-xyz');
    assert.match(await text(s, 'main table tbody'), /Kein Eintrag passt/);
    assert.match(await text(s, 'main p[role=status]'), /^0 Einträge passen/);
    await s.getByLabel('Suchen').fill('petra');
    assert.equal((await zeilen.count()) > 0, true);
    assert.doesNotMatch(await text(s, 'main table tbody'), /Kein Eintrag passt/);
    // Auswahl nach Ereignis: nur noch dieses
    await s.getByLabel('Suchen').fill('');
    const wahl = s.getByLabel('Ereignis');
    const werte = await wahl.locator('option').evaluateAll((o) => o.map((x) => [(x as HTMLOptionElement).value, x.textContent]));
    const [wert, name] = werte.find(([w]) => w === 'anmeldung') ?? werte[1];
    await wahl.selectOption(wert!);
    const ereignisse = await s.locator('main table tbody tr td[data-label="Ereignis"]').allTextContents();
    assert.equal(ereignisse.length > 0 && ereignisse.every((e) => e === name), true, ereignisse.slice(0, 3).join());
    assert.equal(await ueberlauf(s), 0);
    assert.deepEqual(p.probleme, [], 'keine Fehler in der Konsole');
  }),
);
