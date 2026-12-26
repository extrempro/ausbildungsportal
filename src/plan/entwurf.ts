import { plusTage } from '../api';
import type { PlanAntwort, PlanArt, PlanEintrag, Unteraufgabe } from '../api';
import type { Woche } from './hilfen';

/** Was im Fenster „Neuer Eintrag“ bzw. „Eintrag bearbeiten“ steht. */
export interface Entwurf {
  id: number | null;
  art: PlanArt;
  titel: string;
  von: string;
  bis: string;
  text: string;
  zustaendigId: number | null;
  abteilungId: number | null;
  zuweisen: boolean;
  erledigt: boolean;
  unteraufgaben: Unteraufgabe[];
  tag: string;
  zeitVon: string;
  zeitBis: string;
  /** Schulblock der Klasse – Hinweis im Fenster, dass eine Änderung hier nur für diesen Azubi gilt */
  klasse?: string | null;
}

/** Leerer Eintrag, vorbelegt mit der Woche, bei der man auf „+“ gedrückt hat. */
export const neuerEntwurf = (d: PlanAntwort, w: Woche | null, art?: PlanArt): Entwurf => ({
  id: null,
  art: art ?? (d.rechte.arten.includes('einsatz') ? 'einsatz' : 'aufgabe'),
  titel: '',
  von: w?.montag ?? d.heute,
  bis: '',
  text: '',
  zustaendigId: null,
  abteilungId: null,
  zuweisen: true,
  erledigt: false,
  unteraufgaben: [],
  tag: w && !(w.montag <= d.heute && w.sonntag >= d.heute) ? w.montag : d.heute,
  zeitVon: '',
  zeitBis: '',
});

/** Vorhandener Eintrag, wie ihn das Fenster zeigt: Der Plan speichert Montage, das Fenster zeigt Tage. */
export const entwurfAus = (e: PlanEintrag): Entwurf => ({
  id: e.id,
  art: e.art,
  titel: e.titel,
  von: e.art === 'schule' ? (e.ersterTag ?? e.von) : e.von,
  bis:
    e.art === 'schule'
      ? (e.letzterTag ?? plusTage(e.bis, 4))
      : e.bis === e.von
        ? ''
        : plusTage(e.bis, 6),
  text: e.text,
  zustaendigId: e.zustaendigId,
  abteilungId: e.abteilungId,
  zuweisen: false,
  erledigt: e.erledigt,
  unteraufgaben: e.unteraufgaben,
  tag: e.tag ?? e.von,
  zeitVon: e.zeitVon,
  zeitBis: e.zeitBis,
  klasse: e.klasse,
});
