// @vitest-environment happy-dom
// Runs the README examples against the built files in dist/.
import { act, fireEvent, render, screen } from '@testing-library/react';
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { StrictMode, useEffect, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { hosts, panelOpen } from './helpers';

const pkgDir = resolve(__dirname, '..');
beforeAll(() => {
  if (!existsSync(resolve(pkgDir, 'dist/index.js'))) execSync('npx tsup', { cwd: pkgDir, stdio: 'ignore' });
});

const lib = await import('../dist/index.js');
const {
  ConsentBar,
  ConsentBarProvider,
  ConsentGate,
  ConsentPlaceholder,
  PrivacyChoicesButton,
  consentChecker,
  useConsent,
  useHasConsent,
} = lib;
type ConsentBarConfig = import('../dist/index.js').ConsentBarConfig;

const consentConfig: ConsentBarConfig = {
  purposes: [
    { id: 'essential', title: 'Essential', description: 'Keeps you signed in and protects your account.', required: true },
    { id: 'analytics', title: 'Analytics', description: 'Counts visits so we can improve the site.' },
    { id: 'marketing', title: 'Marketing', description: 'Shows videos and offers from other sites.' },
  ],
  notice: {
    fiduciaryName: 'Example Pvt Ltd',
    privacyPolicyUrl: 'https://example.in/privacy',
    contactEmail: 'grievance@example.in',
  },
};

describe('README examples (dist)', () => {
  it('quick start', () => {
    function VideoSection() {
      return (
        <ConsentGate purpose="marketing" fallback={<ConsentPlaceholder purpose="marketing" />}>
          <iframe src="about:blank" title="Product video" />
        </ConsentGate>
      );
    }
    function AnalyticsStatus() {
      const allowed = useHasConsent('analytics');
      return <p>Analytics is {allowed ? 'on' : 'off'}.</p>;
    }
    function App() {
      return (
        <>
          <VideoSection />
          <AnalyticsStatus />
        </>
      );
    }
    function Root() {
      return (
        <ConsentBarProvider config={consentConfig}>
          <App />
        </ConsentBarProvider>
      );
    }
    render(<Root />);
    expect(hosts()).toHaveLength(1);
    expect(screen.getByText('Analytics is off.')).toBeTruthy();
    expect(screen.queryByTitle('Product video')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Allow Marketing' }));
    expect(screen.getByTitle('Product video')).toBeTruthy();
    const root = hosts()[0]?.shadowRoot as ShadowRoot;
    act(() => (root.querySelector('[data-action="accept"]') as HTMLButtonElement).click());
    expect(screen.getByText('Analytics is on.')).toBeTruthy();
  });

  it('without hooks', () => {
    function Home() {
      return <h1>Home</h1>;
    }
    function App() {
      return (
        <>
          <ConsentBar config={consentConfig} />
          <Home />
        </>
      );
    }
    render(<App />);
    expect(hosts()).toHaveLength(1);
    expect(screen.getByText('Home')).toBeTruthy();
  });

  it('memoized config', () => {
    function Root({ language }: { language: string }) {
      const config = useMemo(() => ({ ...consentConfig, language }), [language]);
      return <ConsentBarProvider config={config}>app</ConsentBarProvider>;
    }
    const { rerender } = render(<Root language="en" />);
    const first = hosts()[0];
    rerender(<Root language="en" />);
    expect(hosts()[0]).toBe(first);
    rerender(<Root language="hi" />);
    expect(hosts()).toHaveLength(1);
    expect(hosts()[0]).not.toBe(first);
  });

  it('check consent in a component', () => {
    function ConsentSettings() {
      const { ready, decided, hasConsent, update, withdraw, openPreferences } = useConsent();
      if (!ready) return <p>Loading your privacy choices...</p>;
      return (
        <div>
          <p>{decided ? 'You have made your choice.' : 'You have not chosen yet.'}</p>
          <label>
            <input type="checkbox" checked={hasConsent('marketing')} onChange={(event) => update({ marketing: event.target.checked })} />
            Marketing
          </label>
          <button onClick={() => withdraw()}>Withdraw all consent</button>
          <button onClick={openPreferences}>Open privacy choices</button>
        </div>
      );
    }
    render(
      <ConsentBarProvider config={consentConfig}>
        <ConsentSettings />
      </ConsentBarProvider>,
    );
    expect(screen.getByText('You have not chosen yet.')).toBeTruthy();
    const box = screen.getByRole('checkbox') as HTMLInputElement;
    fireEvent.click(box);
    expect(screen.getByText('You have made your choice.')).toBeTruthy();
    expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByText('Withdraw all consent'));
    expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(false);
    fireEvent.click(screen.getByText('Open privacy choices'));
    expect(panelOpen()).toBe(true);
  });

  it('start a tool only after consent', () => {
    const startAnalytics = vi.fn();
    function Analytics() {
      const allowed = useHasConsent('analytics');
      useEffect(() => {
        if (allowed) startAnalytics();
      }, [allowed]);
      return null;
    }
    let api: ReturnType<typeof useConsent> | undefined;
    function Grab() {
      api = useConsent();
      return null;
    }
    render(
      <ConsentBarProvider config={consentConfig}>
        <Analytics />
        <Grab />
      </ConsentBarProvider>,
    );
    expect(startAnalytics).not.toHaveBeenCalled();
    act(() => {
      api?.acceptAll();
    });
    expect(startAnalytics).toHaveBeenCalledTimes(1);
  });

  it('gate with a list, custom placeholder, footer buttons', () => {
    function PersonalisedOffers() {
      return <p>offers</p>;
    }
    function Footer() {
      return (
        <footer>
          <a href="/privacy">Privacy policy</a>
          <PrivacyChoicesButton className="footer-link" />
          <PrivacyChoicesButton className="footer-link">Cookie settings</PrivacyChoicesButton>
        </footer>
      );
    }
    render(
      <ConsentBarProvider config={consentConfig}>
        <ConsentGate purpose={['analytics', 'marketing']}>
          <PersonalisedOffers />
        </ConsentGate>
        <ConsentPlaceholder
          purpose="marketing"
          message="Videos are turned off."
          allowLabel="Turn on videos"
          preferencesLabel="Settings"
          className="video-placeholder"
          style={{ minHeight: 200 }}
        />
        <Footer />
      </ConsentBarProvider>,
    );
    expect(screen.getByText('Videos are turned off.')).toBeTruthy();
    expect((document.querySelector('.video-placeholder') as HTMLElement).style.minHeight).toBe('200px');
    fireEvent.click(screen.getByRole('button', { name: 'Cookie settings' }));
    expect(panelOpen()).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Turn on videos' }));
    expect(screen.queryByText('offers')).toBeNull();
  });

  it('Vite / Create React App entry with Strict Mode', async () => {
    document.body.innerHTML = '<div id="root"></div>';
    function App() {
      return <p>app</p>;
    }
    const root = createRoot(document.getElementById('root')!);
    await act(async () => {
      root.render(
        <StrictMode>
          <ConsentBarProvider config={consentConfig}>
            <App />
          </ConsentBarProvider>
        </StrictMode>,
      );
    });
    expect(hosts()).toHaveLength(1);
    expect(document.getElementById('root')?.textContent).toBe('app');
    act(() => root.unmount());
    expect(hosts()).toHaveLength(0);
  });

  it('languages, texts and a language picker', () => {
    const config: ConsentBarConfig = {
      purposes: [
        { id: 'essential', title: { en: 'Essential', hi: 'आवश्यक' }, description: { en: 'Keeps you signed in.', hi: 'आपको साइन इन रखता है।' }, required: true },
        { id: 'analytics', title: { en: 'Analytics', hi: 'विश्लेषण' }, description: { en: 'Counts visits.', hi: 'विज़िट गिनता है।' } },
      ],
      notice: { fiduciaryName: 'Example Pvt Ltd', privacyPolicyUrl: '/privacy', contactEmail: 'grievance@example.in' },
      languages: ['en', 'hi', 'ta'],
      texts: {
        en: { acceptAll: 'Allow all', bannerTitle: 'Your data, your choice' },
      },
    };
    function LanguagePicker() {
      const { language, setLanguage } = useConsent();
      return (
        <select value={language} onChange={(event) => setLanguage(event.target.value)}>
          <option value="en">English</option>
          <option value="hi">हिन्दी</option>
          <option value="ta">தமிழ்</option>
        </select>
      );
    }
    render(
      <ConsentBarProvider config={{ ...config, language: 'en' }}>
        <LanguagePicker />
      </ConsentBarProvider>,
    );
    const root = hosts()[0]?.shadowRoot as ShadowRoot;
    expect(root.querySelector('.cb-title')?.textContent).toBe('Your data, your choice');
    expect(root.querySelector('[data-action="accept"]')?.textContent).toBe('Allow all');
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'ta' } });
    expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('ta');
    expect(root.querySelector('.cb-root')?.getAttribute('lang')).toBe('ta');
  });

  it('consentChecker from a hook', () => {
    function useIsAllowed() {
      const { controller } = useConsent();
      return controller ? consentChecker(controller) : () => false;
    }
    let isAllowed: ((purpose: string) => boolean) | undefined;
    function Probe() {
      isAllowed = useIsAllowed();
      return null;
    }
    render(
      <ConsentBarProvider config={consentConfig}>
        <Probe />
      </ConsentBarProvider>,
    );
    expect(isAllowed?.('essential')).toBe(true);
    expect(isAllowed?.('analytics')).toBe(false);
  });
});
