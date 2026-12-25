import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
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
 * Bedienflächen mindestens 44 × 44 px (docs/bedienregeln.md, WCAG 2.5.5): jeder sichtbare Knopf, Link, jedes Feld und jede
 * Aufklappzeile auf den wichtigen Seiten jeder Rolle, am PC und am Handy. Ausgenommen sind Links im Fließtext (WCAG 2.5.8)
 * und Elemente nur für Vorleseprogramme; ein Kästchen in einem `label` zählt mit der Fläche des `label`.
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
  const anna = await p.api().als(ANNA);
  await anna.ruf('POST', '/api/regal', {});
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
    '/lernen/vault/gaertnerei',
    '/lernen/vault/duelle',
    '/planer',
    '/konto',
    '/meine-meldungen',
    '/handbuch',
    '/versionen',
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
    '/konto',
  ],
  [BEA]: (x) => ['/', '/azubis', `/azubis/${x.anna}`, '/abzeichnen', '/erinnerungen'],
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
  'Bedienflächen: jede mindestens 44 × 44 px – PC und Handy, alle Rollen',
  mitFoto(
    () => p,
    'bedienflaechen',
    async () => {
      const maengel = new Set<string>();
      for (const o of [PC, HANDY]) {
        for (const [wer, liste] of Object.entries(seiten)) {
          const s = await p.seite(wer, o);
          for (const pfad of liste(g)) {
            await oeffne(s, p.url, pfad);
            const zuKlein = await s.evaluate(() => {
              const aus: string[] = [];
              for (const el of document.querySelectorAll<HTMLElement>(
                'button, a[href], input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab], [role=switch]',
              )) {
                const st = getComputedStyle(el);
                if (
                  st.visibility === 'hidden' ||
                  st.display === 'none' ||
                  el.classList.contains('nur-vorleser')
                )
                  continue;
                if (el.tagName === 'A' && st.display === 'inline') continue;
                let r = el.getBoundingClientRect();
                if (r.width === 0 || r.height === 0) continue;
                const label = el instanceof HTMLInputElement ? el.closest('label') : null;
                if (label) r = label.getBoundingClientRect();
                if (r.width < 43.5 || r.height < 43.5)
                  aus.push(
                    `${el.tagName.toLowerCase()}.${[...el.classList].join('.')} „${(el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 24)}“ ${Math.round(r.width)} × ${Math.round(r.height)}`,
                  );
              }
              return aus;
            });
            for (const z of zuKlein) maengel.add(`${o.breite} px ${pfad}: ${z}`);
          }
          await s.context().close();
        }
      }
      assert.deepEqual([...maengel], []);
    },
  ),
);
