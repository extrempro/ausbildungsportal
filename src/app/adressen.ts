import type { Rolle } from '../api';

/** Startseite je Rolle – der Super-Admin hat nur die Kontenverwaltung. */
export const startseite = (rolle: Rolle): string =>
  rolle === 'admin' ? '/verwaltung/konten' : '/';

// alte Adressen
const ALT: Record<string, string> = {
  '/hilfe': '/handbuch',
  '/sammelplanung': '/planung/sammelplanung',
  '/verwaltung/vorlagen': '/planung/bausteine',
};

/** Wohin eine Adresse weiterleitet, hinter der für diese Rolle keine Seite (mehr) steht – sonst null. */
export function umleitung(pfad: string, rolle: Rolle): string | null {
  if (pfad === '/anmelden' || pfad === '/super' || (rolle === 'admin' && pfad === '/'))
    return startseite(rolle);
  if (pfad === '/plan' && rolle === 'azubi') return '/';
  return ALT[pfad] ?? null;
}
