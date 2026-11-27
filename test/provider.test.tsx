// @vitest-environment happy-dom
import { act, render, renderHook, screen } from '@testing-library/react';
import { StrictMode, useMemo, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  ConsentBar,
  ConsentBarProvider,
  useConsent,
  useHasConsent,
  type ConsentBarConfig,
  type UseConsentResult,
} from '../src/index';
import { bannerVisible, config, hosts, panelOpen, saveCookie } from './helpers';

function Probe({ seen }: { seen: UseConsentResult[] }) {
  const consent = useConsent();
  seen.push(consent);
  return (
    <p data-testid="probe">
      {consent.ready ? 'ready' : 'waiting'} {consent.decided ? 'decided' : 'open'} analytics=
      {String(consent.hasConsent('analytics'))} marketing={String(consent.purposes.marketing)} lang={consent.language}
    </p>
  );
}

function last<T>(list: T[]): T {
  return list[list.length - 1] as T;
}

describe('<ConsentBarProvider>', () => {
  it('creates exactly one banner after the first render', () => {
    const seen: UseConsentResult[] = [];
    render(
      <ConsentBarProvider config={config}>
        <Probe seen={seen} />
      </ConsentBarProvider>,
    );
    expect(hosts()).toHaveLength(1);
    expect(bannerVisible()).toBe(true);
    expect(seen[0]?.ready).toBe(false);
    expect(last(seen).ready).toBe(true);
    expect(last(seen).controller).not.toBeNull();
  });

  it('creates exactly one banner under <React.StrictMode>', () => {
    const seen: UseConsentResult[] = [];
    const { unmount } = render(
      <StrictMode>
        <ConsentBarProvider config={config}>
          <Probe seen={seen} />
        </ConsentBarProvider>
      </StrictMode>,
    );
    expect(hosts()).toHaveLength(1);
    expect(last(seen).ready).toBe(true);
    // The hooks follow the live controller, not the one Strict Mode threw away.
    act(() => last(seen).acceptAll());
    expect(screen.getByTestId('probe').textContent).toContain('analytics=true');
    unmount();
    expect(hosts()).toHaveLength(0);
  });

  it('does not leak listeners in Strict Mode', () => {
    const seen: UseConsentResult[] = [];
    render(
      <StrictMode>
        <ConsentBarProvider config={config}>
          <Probe seen={seen} />
        </ConsentBarProvider>
      </StrictMode>,
    );
    const before = seen.length;
    act(() => last(seen).update({ analytics: true }));
    const renders = seen.length - before;
    // Strict Mode renders twice. More would mean a listener from a destroyed bar fired too.
    expect(renders).toBeLessThanOrEqual(2);
    expect(last(seen).purposes.analytics).toBe(true);
  });

  it('removes the bar on unmount', () => {
    const { unmount } = render(<ConsentBarProvider config={config}>x</ConsentBarProvider>);
    expect(hosts()).toHaveLength(1);
    unmount();
    expect(hosts()).toHaveLength(0);
  });

  it('re-renders on accept, reject, withdraw and update', () => {
    const seen: UseConsentResult[] = [];
    render(
      <ConsentBarProvider config={config}>
        <Probe seen={seen} />
      </ConsentBarProvider>,
    );
    const text = () => screen.getByTestId('probe').textContent;
    expect(text()).toContain('ready open analytics=false marketing=false');

    act(() => {
      last(seen).acceptAll();
    });
    expect(text()).toContain('decided analytics=true marketing=true');

    act(() => {
      last(seen).withdraw('marketing');
    });
    expect(text()).toContain('analytics=true marketing=false');

    act(() => {
      last(seen).rejectAll();
    });
    expect(text()).toContain('decided analytics=false marketing=false');

    act(() => {
      last(seen).update({ marketing: true });
    });
    expect(text()).toContain('analytics=false marketing=true');

    act(() => {
      last(seen).withdraw();
    });
    expect(text()).toContain('analytics=false marketing=false');
    expect(last(seen).purposes.essential).toBe(true);
  });

  it('re-renders when the user clicks a button in the banner', () => {
    const seen: UseConsentResult[] = [];
    render(
      <ConsentBarProvider config={config}>
        <Probe seen={seen} />
      </ConsentBarProvider>,
    );
    const root = hosts()[0]?.shadowRoot as ShadowRoot;
    act(() => (root.querySelector('[data-action="accept"]') as HTMLButtonElement).click());
    expect(screen.getByTestId('probe').textContent).toContain('decided analytics=true');
    expect(bannerVisible()).toBe(false);
  });

  it('reads a saved choice from the cookie', () => {
    saveCookie({ analytics: true, marketing: false });
    const seen: UseConsentResult[] = [];
    render(
      <ConsentBarProvider config={config}>
        <Probe seen={seen} />
      </ConsentBarProvider>,
    );
    expect(last(seen).decided).toBe(true);
    expect(last(seen).hasConsent('analytics')).toBe(true);
    expect(bannerVisible()).toBe(false);
  });

  it('uses initialConsent for the first render', () => {
    saveCookie({ analytics: true, marketing: false });
    const seen: UseConsentResult[] = [];
    render(
      <ConsentBarProvider
        config={config}
        initialConsent={{ decided: true, purposes: { essential: true, analytics: true, marketing: false }, language: 'hi' }}
      >
        <Probe seen={seen} />
      </ConsentBarProvider>,
    );
    const first = seen[0] as UseConsentResult;
    expect(first.ready).toBe(false);
    expect(first.decided).toBe(true);
    expect(first.hasConsent('analytics')).toBe(true);
    expect(first.hasConsent('marketing')).toBe(false);
    expect(first.language).toBe('hi');
    expect(last(seen).ready).toBe(true);
    expect(last(seen).hasConsent('analytics')).toBe(true);
  });

  it('without initialConsent, the first render has every optional purpose off', () => {
    saveCookie({ analytics: true, marketing: true });
    const seen: UseConsentResult[] = [];
    render(
      <ConsentBarProvider config={config}>
        <Probe seen={seen} />
      </ConsentBarProvider>,
    );
    expect(seen[0]?.purposes).toEqual({ essential: true, analytics: false, marketing: false });
    expect(seen[0]?.decided).toBe(false);
    expect(last(seen).purposes).toEqual({ essential: true, analytics: true, marketing: true });
  });

  it('follows language changes', () => {
    const seen: UseConsentResult[] = [];
    render(
      <ConsentBarProvider config={{ ...config, languages: ['en', 'hi'] }}>
        <Probe seen={seen} />
      </ConsentBarProvider>,
    );
    act(() => last(seen).setLanguage('hi'));
    expect(screen.getByTestId('probe').textContent).toContain('lang=hi');
  });

  it('opens the preferences panel', () => {
    const seen: UseConsentResult[] = [];
    render(
      <ConsentBarProvider config={config}>
        <Probe seen={seen} />
      </ConsentBarProvider>,
    );
    act(() => last(seen).openPreferences());
    expect(panelOpen()).toBe(true);
  });

  it('keeps the bar when the parent re-renders with the same config', () => {
    function App() {
      const [n, setN] = useState(0);
      return (
        <ConsentBarProvider config={config}>
          <button onClick={() => setN(n + 1)}>again {n}</button>
        </ConsentBarProvider>
      );
    }
    render(<App />);
    const first = hosts()[0];
    act(() => screen.getByRole('button', { name: /again/ }).click());
    act(() => screen.getByRole('button', { name: /again/ }).click());
    expect(hosts()).toHaveLength(1);
    expect(hosts()[0]).toBe(first);
  });

  it('creates the bar again when the config object changes', () => {
    function App({ position }: { position: 'top' | 'bottom' }) {
      const memo = useMemo<ConsentBarConfig>(() => ({ ...config, position }), [position]);
      return <ConsentBarProvider config={memo}>child</ConsentBarProvider>;
    }
    const { rerender } = render(<App position="bottom" />);
    const first = hosts()[0];
    rerender(<App position="top" />);
    expect(hosts()).toHaveLength(1);
    expect(hosts()[0]).not.toBe(first);
    expect(hosts()[0]?.shadowRoot?.querySelector('.cb-banner')?.getAttribute('data-position')).toBe('top');
  });

  it('actions do nothing before the bar is ready', () => {
    let early: UseConsentResult | undefined;
    function Early() {
      const consent = useConsent();
      if (!early) early = consent;
      return null;
    }
    render(
      <ConsentBarProvider config={config}>
        <Early />
      </ConsentBarProvider>,
    );
    expect(early?.ready).toBe(false);
    expect(early?.controller).toBeNull();
    expect(early?.acceptAll()).toBeUndefined();
    expect(() => early?.openPreferences()).not.toThrow();
  });
});

describe('useHasConsent()', () => {
  it('returns a boolean that follows consent', () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <ConsentBarProvider config={config}>{children}</ConsentBarProvider>
    );
    const { result } = renderHook(() => ({ marketing: useHasConsent('marketing'), consent: useConsent() }), { wrapper });
    expect(result.current.marketing).toBe(false);
    act(() => {
      result.current.consent.update({ marketing: true });
    });
    expect(result.current.marketing).toBe(true);
    act(() => {
      result.current.consent.withdraw('marketing');
    });
    expect(result.current.marketing).toBe(false);
  });

  it('is true for required purposes, even before the bar is ready', () => {
    const values: boolean[] = [];
    function Probe() {
      values.push(useHasConsent('essential'));
      return null;
    }
    render(
      <ConsentBarProvider config={config}>
        <Probe />
      </ConsentBarProvider>,
    );
    expect(values.every(Boolean)).toBe(true);
  });
});

describe('errors', () => {
  it('useConsent() outside the provider throws a clear error', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useConsent())).toThrow(/useConsent\(\) must be used inside <ConsentBarProvider>/);
    expect(() => renderHook(() => useHasConsent('analytics'))).toThrow(/useHasConsent\(\) must be used inside/);
    spy.mockRestore();
  });
});

describe('<ConsentBar>', () => {
  it('adds the bar, renders nothing itself, and removes the bar on unmount', () => {
    const { container, unmount } = render(<ConsentBar config={config} />);
    expect(container.innerHTML).toBe('');
    expect(hosts()).toHaveLength(1);
    unmount();
    expect(hosts()).toHaveLength(0);
  });

  it('creates one banner in Strict Mode', () => {
    render(
      <StrictMode>
        <ConsentBar config={config} />
      </StrictMode>,
    );
    expect(hosts()).toHaveLength(1);
  });
});
