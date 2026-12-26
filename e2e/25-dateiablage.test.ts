import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { Page } from 'playwright';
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
import type { Portal } from './hilfe';

/** Dateiablage (src/dateiAblage.tsx): hineinziehen, Prüfung an der Stelle, mehrere Anhänge, daneben fallen lassen, Handy. */
let p: Portal;
before(async () => {
  p = await startePortal();
  await p.grunddaten();
});
after(() => p.stop());

/** ein Pixel als PNG */
const PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

interface Wurf {
  name: string;
  typ: string;
  /** Inhalt als Base64 */
  inhalt: string;
}

/** Dateien auf ein Element ziehen und fallen lassen – wie der Browser es beim Ziehen aus dem Dateimanager tut. Gibt zurück, ob die Seite den Wurf abgefangen hat. */
async function wirf(s: Page, wohin: string, dateien: Wurf[]): Promise<boolean> {
  return s
    .locator(wohin)
    .first()
    .evaluate((el, liste) => {
      const dt = new DataTransfer();
      for (const d of liste)
        dt.items.add(
          new File([Uint8Array.from(atob(d.inhalt), (c) => c.charCodeAt(0))], d.name, {
            type: d.typ,
          }),
        );
      // ohne benannte Hilfsfunktion: tsx würde sie mit __name versehen, das es im Browser nicht gibt
      let abgefangen = false;
      for (const art of ['dragenter', 'dragover', 'drop'])
        abgefangen = !el.dispatchEvent(
          new DragEvent(art, { dataTransfer: dt, bubbles: true, cancelable: true }),
        );
      return abgefangen;
    }, dateien);
}

test(
  'Dateiablage: Anhänge hineinziehen – passende werden angehängt, falsches Format steht an der Stelle, daneben fallen lassen öffnet nichts',
  mitFoto(
    () => p,
    'dateiablage',
    async () => {
      const s = await p.seite(ANNA, PC);
      await oeffne(s, p.url, `/berichtsheft/${montagVon(inTagen(-7))}`);
      const ablage = s.locator('.anhaenge .ablage').first();
      await ablage.waitFor();
      assert.match(await text(s, '.anhaenge .ablage'), /Fotos oder Dateien hierher ziehen/);
      assert.match(await text(s, '.anhaenge .ablage'), /je höchstens 5 MB/);

      // zwei auf einmal: das Bild kommt an den Bericht, das Video nicht – mit Grund in der Ablage
      assert.ok(
        await wirf(s, '.anhaenge', [
          { name: 'skizze.png', typ: 'image/png', inhalt: PNG },
          { name: 'film.mp4', typ: 'video/mp4', inhalt: 'AAAA' },
        ]),
      );
      await s.locator('.anhang-liste li:has-text("skizze.png")').waitFor();
      assert.match(
        await text(s, '.anhaenge .ablage-fehler[role=alert]'),
        /„film\.mp4“ geht hier nicht/,
      );
      await s.locator('text=Anhang gespeichert.').waitFor();

      // neben der Ablage fallen gelassen: die Seite fängt es ab, der Browser öffnet die Datei nicht
      const vorher = s.url();
      assert.ok(
        await wirf(s, 'h1', [{ name: 'skizze.png', typ: 'image/png', inhalt: PNG }]),
        'Wurf neben der Ablage abgefangen',
      );
      assert.equal(s.url(), vorher);
      assert.equal(
        await s.locator('.anhang-liste li').count(),
        1,
        'daneben fallen lassen hängt nichts an',
      );
    },
  ),
);

test(
  'Dateiablage: gesperrt mit Grund, Planbausteine per Ziehen importieren, am Handy mit „Foto aufnehmen“ und ohne Überlauf',
  mitFoto(
    () => p,
    'dateiablage-gesperrt',
    async () => {
      // Plan der Schule einlesen ohne Dienst: gesperrt, der Grund steht in der Ablage
      const pe = await p.seite(PETRA, PC);
      await oeffne(pe, p.url, '/planung/schulbloecke/einlesen');
      await pe.locator('.ablage.gesperrt:has-text("PDFs lesen geht gerade nicht")').waitFor();
      assert.ok(await pe.locator('.ablage button:has-text("PDF auswählen")').isDisabled());

      // Planbausteine: eine exportierte Datei hineinziehen
      await oeffne(pe, p.url, '/planung/bausteine');
      // Export und Import sind eingeklappt
      await pe.click('details.vorlage-datei > summary');
      const datei = JSON.stringify({
        format: 'ausbildungsportal-planvorlagen',
        version: 1,
        vorlagen: [{ titel: 'Gezogener Baustein', beruf: null, eintraege: [] }],
      });
      await wirf(pe, '.ablage', [
        {
          name: 'bausteine.json',
          typ: 'application/json',
          inhalt: Buffer.from(datei).toString('base64'),
        },
      ]);
      await pe.locator('.vorlage-titel:has-text("Gezogener Baustein")').waitFor();

      // falsches Format: gleich an der Stelle, ohne Anfrage an den Server
      await wirf(pe, '.ablage', [{ name: 'notizen.txt', typ: 'text/plain', inhalt: 'aGFsbG8=' }]);
      assert.match(
        await text(pe, '.ablage-fehler[role=alert]'),
        /„notizen\.txt“ geht hier nicht\. Erlaubt: JSON/,
      );

      // Handy: kein Überlauf, „Foto aufnehmen“ ist da
      const s = await p.seite(ANNA, HANDY);
      await oeffne(s, p.url, `/berichtsheft/${montagVon(inTagen(-7))}`);
      await s.locator('.anhaenge .ablage').first().waitFor();
      assert.ok(
        await s.locator('.anhaenge .ablage-kamera').first().isVisible(),
        '„Foto aufnehmen“ am Handy',
      );
      assert.equal(await ueberlauf(s), 0);
    },
  ),
);
