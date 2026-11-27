// @vitest-environment happy-dom
// Counts controllers and listeners, to prove Strict Mode leaves nothing behind.
import { render } from '@testing-library/react';
import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { config, hosts } from './helpers';

const tracked = vi.hoisted(() => [] as { destroyed: boolean; listeners: number }[]);

vi.mock('consentbar', async (importOriginal) => {
  const real = await importOriginal<typeof import('consentbar')>();
  return {
    ...real,
    createConsentBar: (cfg: Parameters<typeof real.createConsentBar>[0]) => {
      const bar = real.createConsentBar(cfg);
      const info = { destroyed: false, listeners: 0 };
      tracked.push(info);
      const on = bar.on.bind(bar);
      const destroy = bar.destroy.bind(bar);
      return {
        ...bar,
        on: ((event, listener) => {
          info.listeners++;
          const off = on(event, listener);
          let done = false;
          return () => {
            if (!done) info.listeners--;
            done = true;
            off();
          };
        }) as typeof bar.on,
        destroy: () => {
          info.destroyed = true;
          destroy();
        },
      };
    },
  };
});

const { ConsentBarProvider } = await import('../src/index');

describe('Strict Mode', () => {
  it('destroys the first bar and removes its listeners', () => {
    tracked.length = 0;
    const { unmount } = render(
      <StrictMode>
        <ConsentBarProvider config={config}>child</ConsentBarProvider>
      </StrictMode>,
    );
    expect(hosts()).toHaveLength(1);
    expect(tracked).toHaveLength(2);
    expect(tracked[0]).toEqual({ destroyed: true, listeners: 0 });
    expect(tracked[1]?.destroyed).toBe(false);
    expect(tracked[1]?.listeners).toBeGreaterThan(0);
    unmount();
    expect(tracked.every((t) => t.destroyed && t.listeners === 0)).toBe(true);
    expect(hosts()).toHaveLength(0);
  });

  it('creates one bar without Strict Mode', () => {
    tracked.length = 0;
    render(<ConsentBarProvider config={config}>child</ConsentBarProvider>);
    expect(tracked).toHaveLength(1);
  });
});
