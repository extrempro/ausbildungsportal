import assert from 'node:assert/strict';
import { test } from 'node:test';
import { meldeAbgelaufeneAusbildungen } from '../aufbewahrung';
import type { BenutzerZeile } from '../typen';
import { admin, koerper, konto, ohneWechsel, ruf, sitzung, umgebung, zuweisen } from './hilfe';
import type { Umgebung } from './hilfe';

// „heute“ ist in der Testumgebung Dienstag, der 10.11.2026.

/** Anna: Ende 30.09.2026 (Ausbilderin Petra). Ben: Ende 20.10.2026 (Olaf) – noch keine 30 Tage. Cem: Ende 31.08.2026, ohne Ausbilder. */
async function welt() {
  const u = await umgebung();
  ohneWechsel(u.db, admin(u.db).id);
  const w = {
    u,
    chef: admin(u.db),
    petra: konto(u.db, 'ausbilder', 'Petra Lang'),
    olaf: konto(u.db, 'ausbilder', 'Olaf Berg'),
    bea: konto(u.db, 'beauftragter', 'Bea Auft'),
    anna: konto(u.db, 'azubi', 'Anna Azubi'),
    ben: konto(u.db, 'azubi', 'Ben Bauer'),
    cem: konto(u.db, 'azubi', 'Cem Neu'),
  };
  const profil = async (azubi: BenutzerZeile, wer: BenutzerZeile, body: Record<string, unknown>) =>
    assert.equal(
      (
        await ruf(u, 'PUT', `/api/azubis/${azubi.id}/profil`, {
          cookies: sitzung(u, wer),
          body: { ausbildungsbeginn: '2023-08-01', ...body },
        })
      ).status,
      200,
    );
  await profil(w.anna, w.petra, { vertragsende: '2026-09-30', ausbilderId: w.petra.id });
  await profil(w.ben, w.olaf, { vertragsende: '2026-10-20', ausbilderId: w.olaf.id });
  await profil(w.cem, w.petra, { vertragsende: '2026-08-31', ausbilderId: null });
  zuweisen(u.db, w.anna, w.bea);
  return w;
}

const glocke = async (u: Umgebung, wer: BenutzerZeile) =>
  (
    koerper(await ruf(u, 'GET', '/api/aktivitaeten', { cookies: sitzung(u, wer) })).gruppen as {
      art: string;
      titel: string[];
    }[]
  )
    .filter((g) => g.art === 'aufbewahrung_faellig')
    .flatMap((g) => g.titel);

test('Aufbewahrung: 30 Tage nach dem Ende erinnert das Portal den zuständigen Ausbilder – einmal je Ende', async () => {
  const w = await welt();
  const jetzt = w.u.uhr.jetzt;
  assert.equal(meldeAbgelaufeneAusbildungen(w.u.db, jetzt), 2, 'Anna und Cem, Ben noch nicht');
  // Anna nur bei Petra; Cem ohne Ausbilder bei allen Ausbildern
  assert.deepEqual((await glocke(w.u, w.petra)).sort(), [
    'Ausbildung beendet am 30.09.2026',
    'Ausbildung beendet am 31.08.2026',
  ]);
  assert.deepEqual(await glocke(w.u, w.olaf), ['Ausbildung beendet am 31.08.2026']);
  // nicht bei Beauftragten, dem Super-Admin oder den Azubis selbst
  for (const wer of [w.bea, w.anna, w.cem])
    assert.deepEqual(await glocke(w.u, wer), [], wer.anzeigename);
  assert.equal(
    (await ruf(w.u, 'GET', '/api/aktivitaeten', { cookies: sitzung(w.u, w.chef) })).status,
    403,
  );

  // kein zweites Mal für dasselbe Ende
  assert.equal(meldeAbgelaufeneAusbildungen(w.u.db, jetzt), 0);
  // Ende im Profil geändert → zum neuen Termin wieder
  assert.equal(
    (
      await ruf(w.u, 'PUT', `/api/azubis/${w.anna.id}/profil`, {
        cookies: sitzung(w.u, w.petra),
        body: {
          ausbildungsbeginn: '2023-08-01',
          vertragsende: '2026-10-01',
          ausbilderId: w.petra.id,
        },
      })
    ).status,
    200,
  );
  assert.equal(meldeAbgelaufeneAusbildungen(w.u.db, jetzt), 1);
  // Ben 30 Tage nach dem 20.10. – am 19.11.
  assert.equal(meldeAbgelaufeneAusbildungen(w.u.db, new Date('2026-11-19T10:00:00')), 1);
});

test('Aufbewahrung: die Liste der Konten zeigt beendete Ausbildungen – gelöscht wird nur von Hand', async () => {
  const w = await welt();
  meldeAbgelaufeneAusbildungen(w.u.db, w.u.uhr.jetzt);
  const konten = koerper(await ruf(w.u, 'GET', '/api/konten', { cookies: sitzung(w.u, w.petra) }))
    .konten as { id: number; ausbildungBeendet?: { ende: string; loeschenAb: string } }[];
  const von = (b: BenutzerZeile) => konten.find((k) => k.id === b.id)?.ausbildungBeendet;
  assert.deepEqual(von(w.anna), { ende: '2026-09-30', loeschenAb: '2026-10-30' });
  assert.equal(von(w.ben), undefined, 'Ben sieht Petra nicht oder noch nicht fällig');
  assert.equal(von(w.bea), undefined);
  // nichts gelöscht
  assert.equal(
    (
      w.u.db.prepare("SELECT COUNT(*) AS n FROM benutzer WHERE rolle = 'azubi'").get() as {
        n: number;
      }
    ).n,
    3,
  );
});
