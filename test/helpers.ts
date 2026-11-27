import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import type { ConsentBarConfig } from '../src/index';

export const NOTICE = {
  fiduciaryName: 'Example Pvt Ltd',
  privacyPolicyUrl: 'https://example.in/privacy',
  contactEmail: 'grievance@example.in',
};

export const config: ConsentBarConfig = {
  purposes: [
    { id: 'essential', title: 'Essential', description: 'Login and security.', required: true },
    { id: 'analytics', title: { en: 'Analytics', hi: 'विश्लेषण' }, description: 'Count visits.' },
    { id: 'marketing', title: 'Marketing', description: 'Show offers.' },
  ],
  notice: NOTICE,
  language: 'en',
};

export function clearAll(): void {
  cleanup();
  for (const part of document.cookie.split('; ')) {
    const name = part.split('=')[0];
    if (name) document.cookie = `${name}=; Max-Age=0; Path=/`;
  }
  try {
    localStorage.clear();
  } catch {
    /* ignore */
  }
  document.body.innerHTML = '';
}

afterEach(clearAll);

/** Every consent bar host on the page. */
export function hosts(): Element[] {
  return Array.from(document.querySelectorAll('[data-consentbar]'));
}

/** The shadow root of the only consent bar on the page. */
export function shadow(): ShadowRoot {
  const list = hosts();
  if (list.length !== 1) throw new Error(`expected one consent bar, found ${list.length}`);
  const root = (list[0] as Element).shadowRoot;
  if (!root) throw new Error('no shadow root');
  return root;
}

export function bannerVisible(): boolean {
  return !(shadow().querySelector('.cb-banner') as HTMLElement).hidden;
}

export function panelOpen(): boolean {
  return !(shadow().querySelector('.cb-overlay') as HTMLElement).hidden;
}

/** Saves a choice in the consentbar cookie, as consentbar would. */
export function saveCookie(p: Record<string, boolean>, extra: { v?: string; t?: string; l?: string } = {}): void {
  const value = { v: extra.v ?? '1', t: extra.t ?? new Date().toISOString(), p, l: extra.l ?? 'en', id: 'rec-1' };
  document.cookie = `consentbar=${encodeURIComponent(JSON.stringify(value))}; Path=/`;
}
