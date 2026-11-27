import type { ConsentBarConfig, ConsentBarController, LocalizedText } from 'consentbar';

/**
 * A consent state to start with, before the bar is ready in the browser.
 * A `ConsentSnapshot` from consentbar fits, and so does the result of
 * `getServerConsent()` from next-consent-bar. Only `decided` and `purposes`
 * are needed.
 */
export interface InitialConsent {
  /** `true` when the user has already made a valid choice. */
  decided: boolean;
  /** Every purpose id with `true` (allowed) or `false`. */
  purposes: Readonly<Record<string, boolean>>;
  /** The interface language. When it is missing, `config.language` or `'en'` is used. */
  language?: string | null;
  /** The notice version. Not used by the provider; allowed so a full snapshot fits. */
  noticeVersion?: string;
  /** When the choice was made. Not used by the provider; allowed so a full snapshot fits. */
  timestamp?: string | null;
  /** Id of the last record. Not used by the provider; allowed so a full snapshot fits. */
  recordId?: string | null;
}

/** The state the hooks read. Internal. */
export interface ConsentState {
  ready: boolean;
  decided: boolean;
  purposes: Readonly<Record<string, boolean>>;
  language: string;
}

/** Connects a consentbar controller to React. One per provider. Internal. */
export interface ConsentStore {
  readonly config: ConsentBarConfig;
  subscribe(listener: () => void): () => void;
  getSnapshot(): ConsentState;
  getServerSnapshot(): ConsentState;
  getController(): ConsentBarController | null;
  /** Starts following a controller. Returns a function that stops it. */
  attach(controller: ConsentBarController): () => void;
}

function sameState(a: ConsentState, b: ConsentState): boolean {
  if (a.ready !== b.ready || a.decided !== b.decided || a.language !== b.language) return false;
  const ak = Object.keys(a.purposes);
  if (ak.length !== Object.keys(b.purposes).length) return false;
  return ak.every((k) => a.purposes[k] === b.purposes[k]);
}

/** The state before the bar is ready: every purpose that is not required is off, unless `initial` says otherwise. */
export function initialState(config: ConsentBarConfig, initial?: InitialConsent | null): ConsentState {
  const purposes: Record<string, boolean> = {};
  for (const p of config.purposes) {
    purposes[p.id] = p.required === true || (initial?.purposes?.[p.id] === true);
  }
  return {
    ready: false,
    decided: initial?.decided === true,
    purposes,
    language: initial?.language || config.language || 'en',
  };
}

/** Creates the store for one provider. It does not touch the browser. Internal. */
export function createConsentStore(config: ConsentBarConfig, initial?: InitialConsent | null): ConsentStore {
  const start = initialState(config, initial);
  let state = start;
  let controller: ConsentBarController | null = null;
  const listeners = new Set<() => void>();

  const set = (next: ConsentState): void => {
    if (sameState(state, next)) return;
    state = next;
    for (const fn of [...listeners]) fn();
  };

  const read = (bar: ConsentBarController): ConsentState => {
    const snap = bar.getConsent();
    return { ready: true, decided: snap.decided, purposes: snap.purposes, language: snap.language };
  };

  return {
    config,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => state,
    getServerSnapshot: () => start,
    getController: () => controller,
    attach(bar) {
      controller = bar;
      const refresh = (): void => {
        if (controller === bar) set(read(bar));
      };
      const offs = [bar.on('consent', refresh), bar.on('change', refresh), bar.on('language', refresh)];
      refresh();
      return () => {
        for (const off of offs) off();
        if (controller === bar) {
          controller = null;
          set(start);
        }
      };
    },
  };
}

/** Picks the text for a language, like consentbar does. Internal. */
export function localize(value: LocalizedText, lang: string): string {
  if (typeof value === 'string') return value;
  const base = lang.split('-')[0] ?? lang;
  return value[lang] ?? value[base] ?? value.en ?? Object.values(value)[0] ?? '';
}
