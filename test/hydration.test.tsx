// @vitest-environment happy-dom
import { act } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ConsentBarProvider, ConsentGate, type InitialConsent } from '../src/index';
import { config, hosts, saveCookie } from './helpers';

function App({ initial }: { initial?: InitialConsent }) {
  return (
    <ConsentBarProvider config={config} initialConsent={initial}>
      <ConsentGate purpose="analytics" fallback={<span>off</span>}>
        <span>on</span>
      </ConsentGate>
    </ConsentBarProvider>
  );
}

describe('hydration', () => {
  it('with initialConsent: no mismatch and no flash', async () => {
    saveCookie({ analytics: true, marketing: false });
    const initial: InitialConsent = { decided: true, purposes: { essential: true, analytics: true, marketing: false } };
    const container = document.createElement('div');
    container.innerHTML = renderToString(<App initial={initial} />);
    document.body.append(container);
    expect(container.textContent).toBe('on');
    const onRecoverableError = vi.fn();
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const seen: string[] = [];
    const observer = new MutationObserver(() => seen.push(container.textContent ?? ''));
    observer.observe(container, { subtree: true, childList: true, characterData: true });
    let root: ReturnType<typeof hydrateRoot> | undefined;
    await act(async () => {
      root = hydrateRoot(container, <App initial={initial} />, { onRecoverableError });
    });
    observer.disconnect();
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
    expect(container.textContent).toBe('on');
    expect(seen.every((text) => text === 'on')).toBe(true);
    expect(hosts()).toHaveLength(1);
    act(() => root?.unmount());
    errors.mockRestore();
  });

  it('without initialConsent: hydrates the fallback, then shows the content', async () => {
    saveCookie({ analytics: true, marketing: false });
    const container = document.createElement('div');
    container.innerHTML = renderToString(<App />);
    document.body.append(container);
    expect(container.textContent).toBe('off');
    const onRecoverableError = vi.fn();
    let root: ReturnType<typeof hydrateRoot> | undefined;
    await act(async () => {
      root = hydrateRoot(container, <App />, { onRecoverableError });
    });
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(container.textContent).toBe('on');
    act(() => root?.unmount());
  });
});
