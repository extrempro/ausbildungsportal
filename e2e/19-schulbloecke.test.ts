import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import {
  ANNA,
  HANDY,
  PC,
  PETRA,
  inTagen,
  mitFoto,
  montagVon,
  oeffne,
  startePortal,
  text,
  ueberlauf,
} from './hilfe';
import type { Grunddaten, Portal } from './hilfe';

/** Klassen und Schulblöcke: Klasse in den Stammdaten, im Profil gewählt, Block an der Klasse – steht im Plan des Azubis. */
let p: Portal;
let g: Grunddaten;
before(async () => {
  p = await startePortal();
  g = await p.grunddaten();
  const petra = await p.api().als(PETRA);
  const schule = (
    await petra.ruf('POST', '/api/stammdaten/berufsschulen', {
      name: 'Berufliche Schule Musterstadt',
      ort: 'Musterstadt',
      bundesland: 'BB',
      form: 'block',
    })
  ).berufsschule.id as number;
  const profil = (await petra.ruf('GET', `/api/azubis/${g.anna}/profil`)).profil;
  await petra.ruf('PUT', `/api/azubis/${g.anna}/profil`, { ...profil, berufsschuleId: schule });
});
after(() => p.stop());

test(
  'Schulblöcke: Klasse anlegen, im Profil wählen, Block eintragen – er steht im Plan des Azubis',
  mitFoto(
    () => p,
    'schulbloecke',
    async () => {
      const s = await p.seite(PETRA, PC);
      // Stammdaten: Klasse bei der Berufsschule anlegen
      await oeffne(s, p.url, '/verwaltung/stammdaten/schulen');
      await s.locator('summary:has-text("Klassen (0)")').click();
      await s.getByLabel('Neue Klasse').fill('FI-25a');
      await s.click('button:has-text("Klasse anlegen")');
      await s.locator('summary:has-text("Klassen (1)")').waitFor();

      // Profil: Klasse wählen
      await oeffne(s, p.url, `/azubis/${g.anna}`);
      await s
        .locator('label', { hasText: /^Klasse/ })
        .locator('select')
        .selectOption({ label: 'FI-25a' });
      await s.click('button:has-text("Profil speichern")');
      await s.locator('text=Gespeichert.').waitFor();

      // Planung → Schulblöcke: Block eintragen
      await oeffne(s, p.url, '/planung/schulbloecke');
      assert.match(await text(s, 'details.karte summary'), /FI-25a · 0 Schulblöcke · 1 Azubi/);
      await s.locator('details.karte summary').click();
      // der Block beginnt an einem Mittwoch und endet zwei Wochen später an einem Mittwoch – taggenau
      const plus = (iso: string, n: number) =>
        new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
      const de = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;
      const erster = plus(montagVon(inTagen(21)), 2);
      const letzter = plus(montagVon(inTagen(35)), 2);
      await s.getByLabel('Titel').fill('Blockunterricht');
      // Samstag ist kein Schultag: Hinweis an der Stelle, das Formular geht nicht ab
      await s.getByLabel('Erster Schultag').fill(plus(erster, 3));
      await s
        .locator('form [role=alert]', { hasText: 'Samstag und Sonntag sind keine Schultage' })
        .waitFor();
      await s.click('button:has-text("Schulblock eintragen")');
      assert.equal(await s.locator('text=Schulblock eingetragen').count(), 0);
      await s.getByLabel('Erster Schultag').fill(erster);
      await s.getByLabel('Letzter Schultag').fill(letzter);
      assert.equal(await s.locator('form [role=alert]').count(), 0);
      await s.click('button:has-text("Schulblock eintragen")');
      await s
        .locator('text=Schulblock eingetragen – er steht jetzt im Plan von einem Azubi.')
        .waitFor();
      assert.match(await text(s, 'details.karte .liste'), /Blockunterricht · KW \d+–\d+/);
      // die echten Tage, nicht Montag bis Freitag
      assert.ok(
        (await text(s, 'details.karte .liste')).includes(`${de(erster)} – ${de(letzter)}`),
        await text(s, 'details.karte .liste'),
      );
      assert.equal(await ueberlauf(s), 0);
      // beim Ändern stehen dieselben Tage wieder in den Feldern
      await s.click('button:has-text("Schulblock ändern")');
      const aendern = s.locator('details.karte .liste form');
      assert.equal(await aendern.getByLabel('Erster Schultag').inputValue(), erster);
      assert.equal(await aendern.getByLabel('Letzter Schultag').inputValue(), letzter);
      await aendern.locator('button:has-text("Abbrechen")').click();

      // im Plan steht in der ersten und letzten Woche, an welchen Tagen Schule ist
      await oeffne(s, p.url, `/azubis/${g.anna}/plan`);
      await s.locator('.eintrag.schule', { hasText: 'ab Mittwoch' }).first().waitFor();
      await s
        .locator('.eintrag.schule', { hasText: 'bis Mittwoch' })
        .first()
        .waitFor({ state: 'attached' });
      assert.equal(await ueberlauf(s), 0);
      const dunkel = await p.seite(PETRA, { ...HANDY, dunkel: true });
      await oeffne(dunkel, p.url, `/azubis/${g.anna}/plan`);
      await dunkel
        .locator('.eintrag.schule', { hasText: 'ab Mittwoch' })
        .first()
        .waitFor({ state: 'attached' });
      assert.equal(await ueberlauf(dunkel), 0);

      // im Plan von Anna – mit Hinweis auf die Klasse
      const a = await p.seite(ANNA, HANDY);
      await oeffne(a, p.url, '/');
      await a.locator('text=Klasse FI-25a').first().waitFor({ state: 'attached' });
      assert.ok((await a.locator('main').textContent())?.includes('Blockunterricht'));
      assert.equal(await ueberlauf(a), 0);
      assert.deepEqual(p.probleme, [], 'keine Fehler in der Konsole');
    },
  ),
);

test(
  'Plan der Schule einlesen: ohne Dienst Text einfügen, nur angelegte Klassen in der Vorschau, übernehmen',
  mitFoto(
    () => p,
    'schulplan-einlesen',
    async () => {
      const s = await p.seite(PETRA, HANDY);
      await oeffne(s, p.url, '/planung/schulbloecke');
      await s.click('a:has-text("Plan der Schule einlesen")');
      await s.locator('h1:has-text("Plan der Schule einlesen")').waitFor();
      // ohne Dienst ist die PDF gesperrt – mit Grund
      await s.locator('text=PDFs lesen geht gerade nicht').waitFor();
      assert.ok(await s.locator('input[type=file]').isDisabled());
      await s
        .locator('textarea')
        .fill(
          `Blockplan Schuljahr ${inTagen(0).slice(0, 4)}\nFI 25a  ${tt(inTagen(42))}–${tt(inTagen(56))}\nFI 25c  ${tt(inTagen(70))}–${tt(inTagen(84))}\nHerbstferien ${tt(inTagen(90))}–${tt(inTagen(95))}`,
        );
      await s.click('button:has-text("Text einlesen")');
      await s.locator('h2:has-text("Vorschau")').waitFor();
      // FI 25a ist die angelegte Klasse FI-25a und angehakt; die FI 25c gibt es im Portal nicht – sie kommt nicht vor
      assert.match(await text(s, 'main'), /Ein Zeitraum aus dem eingefügten Text gelesen/);
      assert.equal(await s.locator('.liste input[type=checkbox]:checked').count(), 1);
      assert.equal(await ueberlauf(s), 0);
      await s.click('button:has-text("Einen Schulblock übernehmen")');
      await s.locator('h1:has-text("Schulblöcke")').waitFor();
      await s.locator('text=Ein Schulblock übernommen – im Plan von einem Azubi.').waitFor();
      // die Seite lädt nach dem Übernehmen neu – erst prüfen, wenn die Klasse wieder dasteht
      await s.locator('details.karte summary', { hasText: 'FI-25a · 2 Schulblöcke' }).waitFor();
      assert.deepEqual(p.probleme, [], 'keine Fehler in der Konsole');
    },
  ),
);

test(
  'Plan der Schule einlesen: ein verschobener Block überschneidet sich mit dem vorhandenen – ersetzen statt doppelt',
  mitFoto(
    () => p,
    'schulplan-ersetzen',
    async () => {
      const s = await p.seite(PETRA, PC);
      await oeffne(s, p.url, '/planung/schulbloecke/einlesen');
      // die Schule hat den Block um eine Woche verschoben
      await s
        .locator('textarea')
        .fill(
          `Blockplan Schuljahr ${inTagen(0).slice(0, 4)}\nFI 25a  ${tt(inTagen(49))}–${tt(inTagen(63))}`,
        );
      await s.click('button:has-text("Text einlesen")');
      await s.locator('h2:has-text("Vorschau")').waitFor();
      assert.match(await text(s, '.liste'), /überschneidet sich mit „Berufsschule“/);
      assert.equal(
        await s.locator('.liste input[type=checkbox]:checked').count(),
        0,
        'nicht angehakt',
      );
      await s.getByLabel('Vorhandenen Block ersetzen').check();
      assert.equal(
        await s.locator('.liste input[type=checkbox]:checked').count(),
        2,
        'Zeile und Ersetzen angehakt',
      );
      await s.click('button:has-text("Einen Schulblock übernehmen")');
      await s.locator('text=Ein Block ersetzt – im Plan von einem Azubi.').waitFor();
      // die Seite lädt nach dem Übernehmen neu – erst prüfen, wenn die Klasse wieder dasteht
      await s.locator('details.karte summary', { hasText: 'FI-25a · 2 Schulblöcke' }).waitFor();
      assert.deepEqual(p.probleme, [], 'keine Fehler in der Konsole');
    },
  ),
);

/** TT.MM.JJJJ */
function tt(iso: string): string {
  return `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;
}
