// @vitest-environment node
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  ConsentBar,
  ConsentBarProvider,
  ConsentGate,
  ConsentPlaceholder,
  PrivacyChoicesButton,
  useConsent,
  type ConsentBarConfig,
} from '../src/index';

const config: ConsentBarConfig = {
  purposes: [
    { id: 'essential', title: 'Essential', description: 'Login.', required: true },
    { id: 'analytics', title: 'Analytics', description: 'Count visits.' },
    { id: 'marketing', title: 'Marketing', description: 'Offers.' },
  ],
  notice: { fiduciaryName: 'Example Pvt Ltd', privacyPolicyUrl: '/privacy', contactEmail: 'grievance@example.in' },
};

function Status() {
  const { ready, decided, purposes, language, controller } = useConsent();
  return <i>{JSON.stringify({ ready, decided, purposes, language, controller })}</i>;
}

function Page() {
  return (
    <>
      <Status />
      <ConsentGate purpose="analytics" fallback={<b>no-analytics</b>}>
        <b>analytics-on</b>
      </ConsentGate>
      <ConsentGate purpose="marketing" fallback={<ConsentPlaceholder purpose="marketing" />}>
        <b>video</b>
      </ConsentGate>
      <ConsentGate purpose="essential">
        <b>login</b>
      </ConsentGate>
      <PrivacyChoicesButton />
    </>
  );
}

describe('server rendering', () => {
  it('runs without window or document', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
  });

  it('renders gate fallbacks and does not create the bar', () => {
    const html = renderToString(
      <ConsentBarProvider config={config}>
        <Page />
      </ConsentBarProvider>,
    );
    expect(html).toContain('no-analytics');
    expect(html).not.toContain('analytics-on');
    expect(html).not.toContain('<b>video</b>');
    expect(html).toContain('This content needs your consent for Marketing.');
    expect(html).toContain('<b>login</b>');
    expect(html).toContain('Privacy choices');
    expect(html).toContain(
      JSON.stringify({ ready: false, decided: false, purposes: { essential: true, analytics: false, marketing: false }, language: 'en', controller: null })
        .replace(/"/g, '&quot;'),
    );
  });

  it('uses initialConsent on the server', () => {
    const html = renderToString(
      <ConsentBarProvider config={config} initialConsent={{ decided: true, purposes: { analytics: true, marketing: false } }}>
        <Page />
      </ConsentBarProvider>,
    );
    expect(html).toContain('analytics-on');
    expect(html).not.toContain('no-analytics');
    expect(html).toContain('This content needs your consent for Marketing.');
  });

  it('<ConsentBar> renders nothing on the server', () => {
    expect(renderToString(<ConsentBar config={config} />)).toBe('');
  });
});
