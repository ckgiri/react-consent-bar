// @vitest-environment happy-dom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  ConsentBarProvider,
  ConsentGate,
  ConsentPlaceholder,
  PrivacyChoicesButton,
  useConsent,
  type UseConsentResult,
} from '../src/index';
import { config, panelOpen, saveCookie } from './helpers';

let api: UseConsentResult;
function Grab() {
  api = useConsent();
  return null;
}

function setup(ui: React.ReactNode) {
  return render(
    <ConsentBarProvider config={config}>
      <Grab />
      {ui}
    </ConsentBarProvider>,
  );
}

describe('<ConsentGate>', () => {
  it('shows the fallback until the purpose is allowed', () => {
    setup(
      <ConsentGate purpose="marketing" fallback={<span>no video</span>}>
        <span>video</span>
      </ConsentGate>,
    );
    expect(screen.queryByText('video')).toBeNull();
    expect(screen.getByText('no video')).toBeTruthy();
    act(() => {
      api.update({ marketing: true });
    });
    expect(screen.getByText('video')).toBeTruthy();
    expect(screen.queryByText('no video')).toBeNull();
    act(() => {
      api.withdraw('marketing');
    });
    expect(screen.queryByText('video')).toBeNull();
  });

  it('renders nothing by default', () => {
    const { container } = setup(
      <ConsentGate purpose="analytics">
        <span>chart</span>
      </ConsentGate>,
    );
    expect(container.innerHTML).toBe('');
  });

  it('with a list, needs every purpose', () => {
    setup(
      <ConsentGate purpose={['analytics', 'marketing']} fallback="waiting">
        both
      </ConsentGate>,
    );
    act(() => {
      api.update({ analytics: true });
    });
    expect(screen.queryByText('both')).toBeNull();
    act(() => {
      api.update({ marketing: true });
    });
    expect(screen.getByText('both')).toBeTruthy();
  });

  it('shows children for a required purpose', () => {
    setup(<ConsentGate purpose="essential">login</ConsentGate>);
    expect(screen.getByText('login')).toBeTruthy();
  });

  it('shows children at once when the cookie already allows the purpose', () => {
    saveCookie({ analytics: true, marketing: true });
    setup(<ConsentGate purpose="marketing">video</ConsentGate>);
    expect(screen.getByText('video')).toBeTruthy();
  });

  it('throws outside the provider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<ConsentGate purpose="marketing">x</ConsentGate>)).toThrow(/<ConsentGate> must be used inside <ConsentBarProvider>/);
    spy.mockRestore();
  });
});

describe('<ConsentPlaceholder>', () => {
  it('shows plain English text and an allow button that turns the purpose on', () => {
    setup(
      <ConsentGate purpose="marketing" fallback={<ConsentPlaceholder purpose="marketing" />}>
        <span>video</span>
      </ConsentGate>,
    );
    expect(screen.getByText('This content needs your consent for Marketing.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Allow Marketing' }));
    expect(screen.getByText('video')).toBeTruthy();
    expect(api.hasConsent('marketing')).toBe(true);
    expect(api.hasConsent('analytics')).toBe(false);
  });

  it('has a button that opens the preferences panel', () => {
    setup(<ConsentPlaceholder purpose="marketing" />);
    const button = screen.getByRole('button', { name: 'Privacy choices' });
    expect(button.getAttribute('aria-haspopup')).toBe('dialog');
    fireEvent.click(button);
    expect(panelOpen()).toBe(true);
  });

  it('uses the purpose title in the current language', () => {
    setup(<ConsentPlaceholder purpose="analytics" />);
    act(() => api.setLanguage('hi'));
    expect(screen.getByRole('button', { name: 'Allow विश्लेषण' })).toBeTruthy();
  });

  it('allows several purposes at once', () => {
    setup(<ConsentPlaceholder purpose={['analytics', 'marketing']} />);
    expect(screen.getByText('This content needs your consent for Analytics and Marketing.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Allow Analytics and Marketing' }));
    expect(api.purposes).toEqual({ essential: true, analytics: true, marketing: true });
  });

  it('texts, class and style can be changed', () => {
    setup(
      <ConsentPlaceholder
        purpose="marketing"
        message="Videos are off."
        allowLabel="Turn on videos"
        preferencesLabel="Settings"
        className="my-box"
        style={{ padding: '4px' }}
      />,
    );
    expect(screen.getByText('Videos are off.')).toBeTruthy();
    const box = document.querySelector('.my-box') as HTMLElement;
    expect(box.style.padding).toBe('4px');
    expect(box.style.borderRadius).toBe('8px');
    fireEvent.click(screen.getByRole('button', { name: 'Turn on videos' }));
    expect(api.hasConsent('marketing')).toBe(true);
  });

  it('unstyled removes the built-in styles', () => {
    setup(<ConsentPlaceholder purpose="marketing" className="plain" unstyled />);
    const box = document.querySelector('.plain') as HTMLElement;
    expect(box.getAttribute('style')).toBeNull();
    expect(box.querySelector('button')?.getAttribute('style')).toBeNull();
  });

  it('renders nothing once the purpose is allowed', () => {
    const { container } = setup(<ConsentPlaceholder purpose="marketing" />);
    act(() => {
      api.update({ marketing: true });
    });
    expect(container.innerHTML).toBe('');
  });
});

describe('<PrivacyChoicesButton>', () => {
  it('opens the preferences panel', () => {
    setup(<PrivacyChoicesButton />);
    const button = screen.getByRole('button', { name: 'Privacy choices' });
    expect(button.getAttribute('type')).toBe('button');
    expect(panelOpen()).toBe(false);
    fireEvent.click(button);
    expect(panelOpen()).toBe(true);
  });

  it('takes normal button props, children and a ref', () => {
    const ref = createRef<HTMLButtonElement>();
    const onClick = vi.fn();
    setup(
      <PrivacyChoicesButton ref={ref} className="footer-link" id="pc" onClick={onClick}>
        Cookie settings
      </PrivacyChoicesButton>,
    );
    const button = screen.getByRole('button', { name: 'Cookie settings' });
    expect(ref.current).toBe(button);
    expect(button.className).toBe('footer-link');
    expect(button.id).toBe('pc');
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(panelOpen()).toBe(true);
  });

  it('does not open the panel when onClick calls preventDefault()', () => {
    setup(<PrivacyChoicesButton onClick={(e) => e.preventDefault()} />);
    fireEvent.click(screen.getByRole('button'));
    expect(panelOpen()).toBe(false);
  });
});
