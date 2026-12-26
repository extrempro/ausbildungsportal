import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { HANDY, PC, PETRA, mitFoto, oeffne, startePortal, text, ueberlauf } from './hilfe';
import type { Grunddaten, Portal } from './hilfe';

/** Konten → „Mehrere Personen“ (src/pages/KontenMehrere.tsx): Vorschau, Abteilung, Überspringen, Suche in Microsoft (vorgetäuscht). */
let p: Portal;
let g: Grunddaten;
before(async () => {
  p = await startePortal();
  g = await p.grunddaten();
  const petra = await p.api().als(PETRA);
  await petra.ruf('POST', '/api/abteilungen', { name: 'Werkstatt', beauftragte: [g.bea] });
});
after(() => p.stop());

test(
  'Mehrere Konten: Vorschau prüft jede Zeile, Beauftragte kommen gleich in die Abteilung, übersprungene Zeilen bleiben stehen',
  mitFoto(
    () => p,
    'mehrere-konten',
    async () => {
      const s = await p.seite(PETRA, PC);
      await oeffne(s, p.url, '/verwaltung/konten');
      await s.click('.umschalter button:has-text("Mehrere Personen")');
      assert.match(await text(s, '.mehrere-konten'), /Suche in Microsoft ist nicht eingerichtet/);
      await s.selectOption('.mehrere-vorgabe select >> nth=0', 'beauftragter');
      await s.selectOption('.mehrere-vorgabe select >> nth=1', { label: 'Werkstatt' });
      await s.fill(
        '.mehrere-text textarea',
        'Cem Kaya; cem.kaya@firma.test\nDana Dorn; dana.dorn@firma\nAnna Azubi; anna@firma.test\nErik\tErnst\terik.ernst@firma.test\nCem Kaya; cem.kaya@firma.test',
      );
      await s.locator('.mehrere-tabelle tbody tr >> nth=4 >> text=doppelt').waitFor();
      assert.match(await text(s, '.mehrere-kopf'), /2 werden angelegt · 3 werden übersprungen/);
      assert.match(
        await text(s, '.mehrere-tabelle tbody tr >> nth=1'),
        /nicht möglich.*Anmeldename/,
      );
      assert.match(await text(s, '.mehrere-tabelle tbody tr >> nth=2'), /gibt es schon/);
      // Excel mit drei Spalten: Vorname und Nachname werden zum Namen
      assert.match(await text(s, '.mehrere-tabelle tbody tr >> nth=3'), /Erik Ernst/);
      // Erik soll Azubi werden – dann gibt es keine Abteilung
      await s.selectOption('.mehrere-tabelle tbody tr >> nth=3 >> select >> nth=0', 'azubi');
      assert.match(await text(s, '.mehrere-tabelle tbody tr >> nth=3'), /nur für Beauftragte/);
      assert.equal(await ueberlauf(s), 0);

      await s.click('button:has-text("2 Konten anlegen")');
      await s.locator('.mehrere-konten .hinweis.gut[role=status]').waitFor();
      const ergebnis = await text(s, '.mehrere-konten .hinweis.gut');
      assert.match(ergebnis, /2 Konten angelegt/);
      assert.match(ergebnis, /Cem Kaya – Ausbildungsbeauftragte · Werkstatt/);
      assert.match(ergebnis, /Erik Ernst – Azubi/);
      // die übersprungenen Zeilen bleiben zum Korrigieren stehen, die angelegten sind weg
      const rest = await s.inputValue('.mehrere-text textarea');
      assert.doesNotMatch(rest, /erik/);
      assert.match(rest, /dana\.dorn@firma/);
      // in der Liste unten und in der Abteilung
      await s.locator('table.stapel:not(.mehrere-tabelle) td:has-text("Cem Kaya")').waitFor();
      const abt = (await p.api().als(PETRA)).ruf('GET', '/api/abteilungen');
      const werkstatt = (await abt).abteilungen.find(
        (a: { name: string }) => a.name === 'Werkstatt',
      );
      assert.deepEqual(
        werkstatt.beauftragte.map((x: { anzeigename: string }) => x.anzeigename),
        ['Bea Auft', 'Cem Kaya'],
      );
      assert.deepEqual(p.probleme, []);
    },
  ),
);

test(
  'Mehrere Konten mit Suche in Microsoft (vorgetäuscht): mehrere Treffer wählen, nicht gefunden → Adresse eintragen; 390 px ohne Überlauf, hell und dunkel',
  mitFoto(
    () => p,
    'mehrere-konten-suche',
    async () => {
      for (const opt of [
        { ...HANDY, dunkel: false },
        { ...HANDY, dunkel: true },
      ]) {
        const s = await p.seite(PETRA, opt);
        await s.route('**/api/konten', async (r) => {
          const antwort = await r.fetch();
          await r.fulfill({ json: { ...(await antwort.json()), suche: true } });
        });
        await s.route('**/api/konten/suche', async (r) => {
          const namen = (r.request().postDataJSON() as { namen: string[] }).namen;
          const treffer: Record<string, unknown[]> = {
            'Fritz Fink': [
              {
                anmeldename: 'fritz.fink@firma.test',
                anzeigename: 'Fritz Fink',
                abteilung: 'Werkstatt',
              },
              {
                anmeldename: 'fritz.fink2@firma.test',
                anzeigename: 'Fritz Fink',
                abteilung: 'Vertrieb',
              },
            ],
            'Jürgen Müller': [
              { anmeldename: 'juergen.mueller@firma.test', anzeigename: 'Jürgen Müller' },
            ],
          };
          await r.fulfill({
            json: { ergebnisse: namen.map((n) => ({ treffer: treffer[n] ?? [] })) },
          });
        });
        await oeffne(s, p.url, '/verwaltung/konten');
        await s.click('.umschalter button:has-text("Mehrere Personen")');
        assert.match(await text(s, '.mehrere-text'), /der Name genügt/);
        await s.fill('.mehrere-text textarea', 'Fritz Fink\nJürgen Müller\nNiemand Da');
        await s.locator('.mehrere-tabelle tbody tr >> nth=1 >> text=gefunden').waitFor();
        assert.match(await text(s, '.mehrere-kopf'), /1 wird angelegt.*2 brauchen dich/);
        assert.match(await text(s, '.mehrere-tabelle tbody tr >> nth=0'), /2 Treffer/);
        assert.match(await text(s, '.mehrere-tabelle tbody tr >> nth=2'), /nicht gefunden/);
        assert.equal(await ueberlauf(s), 0, `390 px${opt.dunkel ? ' dunkel' : ''}`);
        // auswählen und Adresse eintragen
        await s.selectOption(
          '.mehrere-tabelle tbody tr >> nth=0 >> select >> nth=0',
          'fritz.fink2@firma.test',
        );
        await s.fill('.mehrere-tabelle tbody tr >> nth=2 >> input', 'niemand.da@firma.test');
        await s.locator('.mehrere-kopf:has-text("3 werden angelegt")').waitFor();
        // angelegt wird erst im zweiten Durchgang – sonst gäbe es die Konten dort schon
        if (opt.dunkel) {
          await s.click('button:has-text("3 Konten anlegen")');
          await s.locator('.mehrere-konten .hinweis.gut:has-text("3 Konten angelegt")').waitFor();
        }
        await s.close();
      }
      assert.deepEqual(p.probleme, []);
    },
  ),
);
