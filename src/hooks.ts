import type { ConsentBarController, ConsentRecord } from 'consentbar';
import { useMemo, useSyncExternalStore } from 'react';
import { useConsentStore } from './provider';
import type { ConsentState, ConsentStore } from './store';

/** What `useConsent()` returns. */
export interface UseConsentResult {
  /** `true` once the bar has been created in the browser. Always `false` on the server. */
  ready: boolean;
  /** `true` when the user has made a choice that is still valid. */
  decided: boolean;
  /** Every purpose id with `true` (allowed) or `false`. Required purposes are always `true`. */
  purposes: Readonly<Record<string, boolean>>;
  /** Returns `true` when the purpose is allowed. Unknown ids return `false`. */
  hasConsent(purposeId: string): boolean;
  /** Gives consent for every purpose and saves it. Does nothing before `ready`. */
  acceptAll(): ConsentRecord | undefined;
  /** Refuses every purpose that is not required and saves it. Does nothing before `ready`. */
  rejectAll(): ConsentRecord | undefined;
  /** Changes some purposes and saves the result: `update({ analytics: true })`. Does nothing before `ready`. */
  update(choices: Readonly<Record<string, boolean>>): ConsentRecord | undefined;
  /** Withdraws consent for one purpose, or for every purpose that is not required. Does nothing before `ready`. */
  withdraw(purposeId?: string): ConsentRecord | undefined;
  /** Opens the preferences panel. Does nothing before `ready`. */
  openPreferences(): void;
  /** The current interface language code, for example `'en'` or `'hi'`. */
  language: string;
  /** Changes the interface language. Does nothing before `ready`. */
  setLanguage(code: string): void;
  /** The consentbar controller, for anything else. `null` before `ready` and on the server. */
  controller: ConsentBarController | null;
}

/** Internal: reads the state and re-renders when it changes. */
export function useConsentState(store: ConsentStore): ConsentState {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
}

/**
 * Returns the current consent and functions to change it. The component
 * re-renders when consent changes. Must be used inside `<ConsentBarProvider>`.
 *
 * Before the bar is ready (and on the server), every purpose that is not
 * required is `false`, unless the provider got `initialConsent`.
 *
 * @example
 * const { hasConsent, openPreferences } = useConsent()
 * if (hasConsent('analytics')) startAnalytics()
 */
export function useConsent(): UseConsentResult {
  const store = useConsentStore('useConsent()');
  const state = useConsentState(store);
  return useMemo(() => {
    const bar = store.getController();
    return {
      ready: state.ready,
      decided: state.decided,
      purposes: state.purposes,
      language: state.language,
      controller: bar,
      hasConsent: (purposeId: string) => state.purposes[purposeId] === true,
      acceptAll: () => bar?.acceptAll(),
      rejectAll: () => bar?.rejectAll(),
      update: (choices: Readonly<Record<string, boolean>>) => bar?.update(choices),
      withdraw: (purposeId?: string) => bar?.withdraw(purposeId),
      openPreferences: () => bar?.openPreferences(),
      setLanguage: (code: string) => bar?.setLanguage(code),
    };
  }, [store, state]);
}

/** Internal: `true` when every listed purpose is allowed. */
export function allAllowed(state: ConsentState, purpose: string | readonly string[]): boolean {
  const ids = typeof purpose === 'string' ? [purpose] : purpose;
  return ids.length > 0 && ids.every((id) => state.purposes[id] === true);
}

/**
 * Returns `true` when the purpose is allowed, and re-renders when that changes.
 * Must be used inside `<ConsentBarProvider>`.
 *
 * @example
 * const canTrack = useHasConsent('analytics')
 */
export function useHasConsent(purposeId: string): boolean {
  const store = useConsentStore('useHasConsent()');
  return useSyncExternalStore(
    store.subscribe,
    () => store.getSnapshot().purposes[purposeId] === true,
    () => store.getServerSnapshot().purposes[purposeId] === true,
  );
}
