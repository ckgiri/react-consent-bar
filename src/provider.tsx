import { createConsentBar, type ConsentBarConfig } from 'consentbar';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { createConsentStore, type ConsentStore, type InitialConsent } from './store';

/** Internal: the store of the nearest provider. */
export const ConsentContext = createContext<ConsentStore | null>(null);

/** Internal: returns the store, or throws a clear error outside the provider. */
export function useConsentStore(caller: string): ConsentStore {
  const store = useContext(ConsentContext);
  if (!store) {
    throw new Error(
      `react-consent-bar: ${caller} must be used inside <ConsentBarProvider>. ` +
        'Wrap your app (or the part that uses consent) in <ConsentBarProvider config={...}>.',
    );
  }
  return store;
}

/** Props of `<ConsentBarProvider>`. */
export interface ConsentBarProviderProps {
  /**
   * The consentbar config: purposes, notice details, languages, texts and so on.
   * Keep it stable: define it outside your component, or wrap it in `useMemo()`.
   * When a new config object is passed, the bar is removed and created again.
   */
  config: ConsentBarConfig;
  /**
   * The consent state to use on the server and in the first render, before the
   * bar is ready in the browser. Pass the result of `getServerConsent()` from
   * next-consent-bar to avoid a flash of wrong content. Only read once.
   */
  initialConsent?: InitialConsent | null;
  /** Your app, or the part of it that uses consent. */
  children?: ReactNode;
}

/**
 * Creates the consent bar in the browser and shares it with the hooks and
 * components below it. The bar is created after the first render (never on
 * the server) and removed when the provider unmounts.
 *
 * @example
 * <ConsentBarProvider config={consentConfig}>
 *   <App />
 * </ConsentBarProvider>
 */
export function ConsentBarProvider({ config, initialConsent, children }: ConsentBarProviderProps) {
  // `initialConsent` only matters before the bar is ready, so only the first value is used.
  const [initial] = useState(initialConsent);
  const store = useMemo(() => createConsentStore(config, initial), [config, initial]);

  useEffect(() => {
    const bar = createConsentBar(store.config);
    const detach = store.attach(bar);
    return () => {
      detach();
      bar.destroy();
    };
  }, [store]);

  return <ConsentContext.Provider value={store}>{children}</ConsentContext.Provider>;
}

/** Props of `<ConsentBar>`. */
export interface ConsentBarProps {
  /** The consentbar config. Keep it stable, as with `<ConsentBarProvider>`. */
  config: ConsentBarConfig;
}

/**
 * Adds the consent bar to the page and renders nothing else. Use it when you
 * don't need the hooks. To use `useConsent()` or `<ConsentGate>`, use
 * `<ConsentBarProvider>` instead.
 *
 * @example
 * <ConsentBar config={consentConfig} />
 */
export function ConsentBar({ config }: ConsentBarProps) {
  return <ConsentBarProvider config={config} />;
}
