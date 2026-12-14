import type { CurrencyCode } from '@/utils/money';

/** localStorage holds preferences only (V1.2 §10); projects live in IndexedDB after opt-in. */
export const CONSENT_VERSION = 1;
const KEY = 'mt.prefs.v1';

export interface Preferences {
  unitSystem: 'ft' | 'm' | 'yd';
  currency: CurrencyCode;
  /** Version of the local-save notice the user accepted; null = not opted in (FR-09). */
  consentVersion: number | null;
}

export const DEFAULT_PREFS: Preferences = { unitSystem: 'ft', currency: 'USD', consentVersion: null };

export function readPrefs(): Preferences {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_PREFS;
    const p = JSON.parse(raw) as Partial<Preferences>;
    return {
      unitSystem: p.unitSystem === 'm' || p.unitSystem === 'yd' ? p.unitSystem : 'ft',
      currency: typeof p.currency === 'string' ? (p.currency as CurrencyCode) : 'USD',
      consentVersion: typeof p.consentVersion === 'number' ? p.consentVersion : null,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function writePrefs(patch: Partial<Preferences>): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readPrefs(), ...patch }));
    return true;
  } catch {
    return false;
  }
}

export const hasSaveConsent = () => readPrefs().consentVersion === CONSENT_VERSION;

export function clearPrefs() {
  try { localStorage.removeItem(KEY); } catch { /* storage blocked */ }
}
