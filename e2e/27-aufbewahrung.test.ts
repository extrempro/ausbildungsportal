import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { HANDY, PC, PETRA, inTagen, mitFoto, oeffne, startePortal, text, ueberlauf } from './hilfe';
import type { Grunddaten, Portal } from './hilfe';

/** Aufbewahrung nach der Ausbildung (server/aufbewahrung.ts): Hinweis in der Liste der Konten, gelöscht wird von Hand. */
let p: Portal;
let g: Grunddaten;
before(async () => {
  p = await startePortal();
  g = await p.grunddaten();
  const petra = await p.api().als(PETRA);
  // Annas Ausbildung endete vor 40 Tagen
  await petra.ruf('PUT', `/api/azubis/${g.anna}/profil`, {
    ausbildungsbeginn: inTagen(-1000),
    vertragsende: inTagen(-40),
    berufId: g.beruf,
    ausbilderId: g.petra,
    urlaubstage: 30,
    planerFrei: true,
  });
});
after(() => p.stop());

test(
  'Aufbewahrung: beendete Ausbildung steht in der Liste der Konten mit dem Weg zum Berichtsheft',
  mitFoto(
    () => p,
    'aufbewahrung',
    async () => {
      for (const [o, dunkel] of [
        [PC, false],
        [HANDY, true],
      ] as const) {
        const s = await p.seite(PETRA, { ...o, dunkel });
        await oeffne(s, p.url, '/verwaltung/konten');
        const hinweis = s.locator('.konto-beendet');
        await hinweis.waitFor();
        assert.equal(await hinweis.count(), 1, 'nur Anna');
        assert.match(
          await text(s, '.konto-beendet'),
          /Ausbildung beendet am .* Konto löschen\? Vorher bei Bedarf das Berichtsheft als PDF sichern/,
        );
        assert.equal(await ueberlauf(s), 0);
        await hinweis.scrollIntoViewIfNeeded();
        await s.screenshot({ path: `e2e/ergebnis/aufbewahrung-${o.breite}.png` });
        await s.click('.konto-beendet a:has-text("Berichtsheft")');
        await s.waitForURL(new RegExp(`/azubis/${g.anna}/berichtsheft$`));
        await s.close();
      }
    },
  ),
);
