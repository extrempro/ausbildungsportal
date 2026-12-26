import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import {
  ADMIN,
  ANNA,
  HANDY,
  inTagen,
  mitFoto,
  montagVon,
  oeffne,
  PETRA,
  startePortal,
  text,
  ueberlauf,
} from './hilfe';
import type { Portal } from './hilfe';
import type { Page } from 'playwright';

/** WCAG 2.2.1 Zeitbegrenzung: Warnung vor dem Abmelden, nichts geht verloren (src/sitzung.tsx) */
let p: Portal;
before(async () => {
  p = await startePortal();
  await p.grunddaten();
});
after(() => p.stop());

/** Lässt den Server sagen, die Sitzung ende in `ms` – so muss niemand acht Stunden warten. */
const endeIn = (s: Page, ms: number, fest = false) =>
  s.route('**/api/**', async (route) => {
    const antwort = await route.fetch();
    const ende = new Date(
      Date.parse(antwort.headers().date ?? new Date().toUTCString()) + ms,
    ).toISOString();
    await route.fulfill({
      response: antwort,
      headers: { ...antwort.headers(), 'x-sitzung-ende': fest ? `${ende};fest` : ende },
    });
  });

test(
  'Sitzung: Fünf Minuten vor dem Abmelden warnt ein Fenster; „Angemeldet bleiben“ verlängert',
  mitFoto(
    () => p,
    'sitzung-warnung',
    async () => {
      const s = await p.seite(ANNA, { breite: 1280, hoehe: 800 });
      await oeffne(s, p.url, '/');
      assert.equal(await s.locator('#sitzung-kopf').count(), 0, 'ohne Grund keine Warnung');
      await endeIn(s, 4 * 60 * 1000);
      await oeffne(s, p.url, '/berichtsheft');
      await s.locator('[role=alertdialog] #sitzung-kopf').waitFor();
      assert.match(
        await text(s, '[role=alertdialog]'),
        /seit fast acht Stunden.*noch [34]:\d\d Minuten/,
      );
      assert.equal(
        await s.evaluate(`document.activeElement.textContent`),
        'Angemeldet bleiben',
        'der Fokus steht auf dem Knopf',
      );
      // ab jetzt wieder die echte Antwort des Servers: acht Stunden ab jetzt
      await s.unrouteAll();
      await s.click('[role=alertdialog] button:has-text("Angemeldet bleiben")');
      await s.locator('#sitzung-kopf').waitFor({ state: 'detached' });
      await s.locator('text=Du bleibst angemeldet.').waitFor();

      // feste Grenze nach 24 Stunden: verlängern geht nicht, nur speichern und neu anmelden
      await endeIn(s, 3 * 60 * 1000, true);
      await oeffne(s, p.url, '/urlaub');
      await s.locator('#sitzung-kopf').waitFor();
      assert.match(await text(s, '[role=alertdialog]'), /nach 24 Stunden/);
      assert.equal(
        await s.locator('[role=alertdialog] button:has-text("Angemeldet bleiben")').count(),
        0,
      );
      await s.click('[role=alertdialog] button:has-text("Verstanden")');
      await s.locator('#sitzung-kopf').waitFor({ state: 'detached' });
      assert.deepEqual(p.probleme, []);
    },
  ),
);

test(
  'Sitzung: Abgemeldet mit ungespeicherten Eingaben – die Seite bleibt stehen, nach neuer Anmeldung im zweiten Tab wird gespeichert',
  mitFoto(
    () => p,
    'sitzung-abgemeldet',
    async () => {
      const s = await p.seite(ANNA, { breite: 1280, hoehe: 800 });
      const montag = montagVon(inTagen(-7));
      await oeffne(s, p.url, `/berichtsheft/${montag}`);
      const feld = s.locator('main textarea').first();
      await feld.fill('Regale im Lager neu beschriftet');
      // die Anmeldung läuft ab (hier: Cookie weg) – das automatische Speichern merkt es
      await s.context().clearCookies();
      await s.locator('#abgemeldet-kopf').waitFor();
      assert.equal(
        await feld.inputValue(),
        'Regale im Lager neu beschriftet',
        'die Eingabe ist noch da',
      );
      // noch nicht angemeldet
      await s.click('button:has-text("Ich bin wieder angemeldet")');
      await s
        .locator('#abgemeldet-kopf ~ * [role=alert], [role=alertdialog] [role=alert]')
        .first()
        .waitFor();
      // im zweiten Tab anmelden (gleicher Browser, gleiche Cookies)
      const tab = await s.context().newPage();
      await tab.goto(`${p.url}/`);
      await tab.click('summary:has-text("Entwicklung")');
      await tab.fill('details:has-text("Entwicklung") input', ANNA);
      await tab.click('button:has-text("Ohne Microsoft anmelden")');
      // erst schließen, wenn die Anmeldung durch ist: „main h1“ gibt es schon auf der Anmeldeseite – das Schließen brach
      // die Anmeldung dann manchmal ab, und das Fenster blieb stehen
      await tab.waitForSelector('.haupt-nav', { state: 'attached' });
      await tab.close();
      await s.click('button:has-text("Ich bin wieder angemeldet")');
      await s.locator('#abgemeldet-kopf').waitFor({ state: 'detached' });
      await s.click('main button:visible:has-text("Erneut speichern")');
      await s
        .locator('.bericht-rand .bericht-sicher', { hasText: 'Alles gespeichert ·' })
        .waitFor();
      await oeffne(s, p.url, `/berichtsheft/${montag}`);
      assert.equal(
        await s.locator('main textarea').first().inputValue(),
        'Regale im Lager neu beschriftet',
        'gespeichert',
      );
    },
  ),
);

test(
  'Angemeldete Geräte: Anna sieht ihre zwei Geräte und meldet das andere ab – dort ist sie danach abgemeldet',
  mitFoto(
    () => p,
    'angemeldete-geraete',
    async () => {
      const pc = await p.seite(ANNA, { breite: 1280, hoehe: 900, dunkel: true });
      // Sitzungen aus den Tests davor aufräumen – dann gibt es genau dieses Gerät und gleich das Handy
      const aufgeraeumt = await pc.evaluate(
        async (url) =>
          (await fetch(`${url}/api/ich/sitzungen/andere-abmelden`, { method: 'POST' })).status,
        p.url,
      );
      assert.equal(aufgeraeumt, 200);
      const handy = await p.seite(ANNA, HANDY);
      await oeffne(pc, p.url, '/konto');
      const liste = pc.locator('#geraete .geraete-liste li');
      await liste.nth(1).waitFor();
      assert.equal(await liste.count(), 2);
      assert.match(await liste.first().innerText(), /dieses Gerät/);
      assert.match(
        await liste.first().innerText(),
        /Chrome · Linux/,
        'Browser und System aus der Browserkennung',
      );
      assert.equal(
        await liste.first().locator('button').count(),
        0,
        'dieses Gerät meldet „Abmelden“ im Menü ab',
      );

      await liste.nth(1).locator('button:has-text("Abmelden")').click();
      await pc.locator('text=Gerät abgemeldet.').waitFor();
      assert.equal(await liste.count(), 1);
      await pc.locator('#geraete >> text=Du bist nur auf diesem Gerät angemeldet.').waitFor();

      // das andere Gerät ist abgemeldet und landet bei der Anmeldung
      await handy.reload();
      await handy.waitForURL(/\/anmelden|\/$/);
      await handy
        .locator('button:has-text("Ohne Microsoft anmelden")')
        .waitFor({ state: 'attached' });

      // am Handy: nichts läuft waagerecht über
      const nochmal = await p.seite(ANNA, HANDY);
      await oeffne(nochmal, p.url, '/konto');
      await nochmal.locator('#geraete .geraete-liste li').first().waitFor();
      assert.equal(await ueberlauf(nochmal), 0);
      assert.deepEqual(p.probleme, [], 'keine Fehler in der Konsole');
    },
  ),
);

test(
  'Seitentitel: folgt der Seite gleich nach der Anmeldung; danach bleibt kein Name im Tab stehen',
  mitFoto(
    () => p,
    'seitentitel-abmelden',
    async () => {
      const titel = (s: Page, soll: string) =>
        s.waitForFunction((t) => document.title === t, soll, { timeout: 5000 });
      const abmelden = async (s: Page) => {
        await s.click('.menue.ich > button');
        await s.click('#menue-ich button:has-text("Abmelden")');
        await s.waitForSelector('.haupt-nav', { state: 'detached' });
      };

      // die Startseite begrüßt mit Namen – nach dem Abmelden steht er nicht mehr im Tab
      const petra = await p.seite(PETRA);
      await titel(petra, 'Hallo Petra Lang – Ausbildungsportal');
      await abmelden(petra);
      await titel(petra, 'Ausbildungsportal');
      await petra.context().close();

      // ebenso, wenn die Anmeldung abläuft (hier: Cookie weg) und der nächste Seitenwechsel es merkt
      const zweite = await p.seite(PETRA);
      await titel(zweite, 'Hallo Petra Lang – Ausbildungsportal');
      await zweite.context().clearCookies();
      await zweite.click('.fuss a[href="/versionen"]');
      await zweite.waitForSelector('.haupt-nav', { state: 'detached' });
      await titel(zweite, 'Ausbildungsportal');
      await zweite.context().close();

      // Super-Admin: Die Anmeldung leitet weiter – der Titel folgt trotzdem von der ersten Seite an
      const admin = await p.seite(ADMIN.name);
      await titel(admin, 'Konten – Ausbildungsportal');
      await admin.click('.haupt-nav a[href="/verwaltung/protokoll"]');
      await titel(admin, 'Protokoll – Ausbildungsportal');
      await abmelden(admin);
      await titel(admin, 'Ausbildungsportal');
      assert.deepEqual(p.probleme, []);
    },
  ),
);
