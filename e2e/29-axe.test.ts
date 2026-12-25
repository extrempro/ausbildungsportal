import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { AxeBuilder } from '@axe-core/playwright';
import {
  ADMIN,
  ANNA,
  BEA,
  HANDY,
  PC,
  inTagen,
  mitFoto,
  montagVon,
  oeffne,
  PETRA,
  startePortal,
} from './hilfe';
import type { Grunddaten, Portal } from './hilfe';

/**
 * Barrierefreiheit mit axe-core (docs/barrierefreiheit.md): die Regeln für WCAG 2.2 A und AA auf den wichtigen Seiten jeder
 * Rolle, am PC hell und am Handy dunkel. Ergänzt die eigenen Prüfungen (Kontrast, Bedienflächen, Überlauf) – ersetzt keine
 * Prüfung mit Vorleseprogramm.
 */
let p: Portal;
let g: Grunddaten;
before(async () => {
  p = await startePortal();
  g = await p.grunddaten();
  const petra = await p.api().als(PETRA);
  const montag = montagVon(inTagen(0));
  await petra.ruf('POST', `/api/azubis/${g.anna}/plan`, {
    art: 'einsatz',
    von: montag,
    bis: montag,
    titel: 'Lager und Versand',
    text: 'Wareneingang',
  });
  await petra.ruf('POST', '/api/stammdaten/firmentermine', {
    titel: 'Betriebsversammlung',
    von: inTagen(3),
  });
  await (await p.api().alsAdmin()).ruf('PUT', '/api/regal/einstellung', { an: true });
  await (await p.api().als(ANNA)).ruf('POST', '/api/regal', {});
});
after(() => p.stop());

const seiten: Record<string, (g: Grunddaten) => string[]> = {
  [ANNA]: () => [
    '/',
    '/berichtsheft',
    '/berichtsheft/einlesen',
    `/berichtsheft/${montagVon(inTagen(-7))}`,
    '/urlaub',
    '/einsatzwuensche',
    '/jahreskalender',
    '/lernen',
    '/lernen/grundlagen',
    '/lernen/kompendium',
    '/lernen/ueben',
    '/lernen/vault',
    '/lernen/vault/regal',
    '/planer',
    '/konto',
    '/meine-meldungen',
    '/handbuch',
  ],
  [PETRA]: (x) => [
    '/',
    '/azubis',
    `/azubis/${x.anna}`,
    `/azubis/${x.anna}/plan`,
    `/azubis/${x.anna}/zeitleiste`,
    '/abzeichnen',
    '/urlaub',
    '/jahreskalender',
    '/planung/einsatzwuensche',
    '/erinnerungen',
    '/planung/sammelplanung',
    '/planung/schulbloecke',
    '/planung/bausteine',
    '/lerninhalte',
    '/rueckmeldungen',
    '/verwaltung/stammdaten',
    '/verwaltung/stammdaten/abteilungen',
    '/verwaltung/stammdaten/berufe',
    '/verwaltung/stammdaten/schulen',
    '/verwaltung/stammdaten/firmentermine',
    '/verwaltung/stammdaten/lerninhalte',
    '/verwaltung/konten',
  ],
  [BEA]: (x) => ['/', `/azubis/${x.anna}`, '/abzeichnen'],
  [ADMIN.name]: () => [
    '/verwaltung/konten',
    '/verwaltung/protokoll',
    '/verwaltung/meldungen',
    '/verwaltung/lerninhalte',
    '/verwaltung/einrichtung',
    '/verwaltung/einrichtung/personalstelle',
    '/verwaltung/einrichtung/logo',
    '/verwaltung/einrichtung/azubis',
    '/verwaltung/einrichtung/teams',
  ],
};

test(
  'axe-core: keine Verstöße gegen WCAG 2.2 A/AA – alle Rollen, PC hell und Handy dunkel, dazu die Anmeldeseite',
  mitFoto(
    () => p,
    'axe',
    async () => {
      const maengel = new Set<string>();
      const pruefe = async (s: import('playwright').Page, wo: string) => {
        const r = await new AxeBuilder({ page: s })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();
        for (const v of r.violations)
          for (const n of v.nodes) maengel.add(`${wo}: ${v.id} – ${n.target.join(' ')}`);
      };
      const anmelden = await p.leer();
      await anmelden.goto(p.url + '/');
      await anmelden.locator('main').waitFor();
      await pruefe(anmelden, 'Anmeldeseite');
      for (const o of [PC, { ...HANDY, dunkel: true }]) {
        for (const [wer, liste] of Object.entries(seiten)) {
          const s = await p.seite(wer, o);
          for (const pfad of liste(g)) {
            await oeffne(s, p.url, pfad);
            await pruefe(s, `${o.breite} px${'dunkel' in o ? ' dunkel' : ''} ${pfad}`);
          }
          await s.context().close();
        }
      }
      assert.deepEqual([...maengel], []);
    },
  ),
);
