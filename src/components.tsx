import {
  forwardRef,
  useSyncExternalStore,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { allAllowed, useConsentState } from './hooks';
import { useConsentStore } from './provider';
import { localize, type ConsentStore } from './store';

function useAllowed(store: ConsentStore, purpose: string | readonly string[]): boolean {
  return useSyncExternalStore(
    store.subscribe,
    () => allAllowed(store.getSnapshot(), purpose),
    () => allAllowed(store.getServerSnapshot(), purpose),
  );
}

/** Props of `<ConsentGate>`. */
export interface ConsentGateProps {
  /** A purpose id, or a list of ids. With a list, every purpose must be allowed. */
  purpose: string | readonly string[];
  /** What to show without consent. Default: nothing. `<ConsentPlaceholder>` is a good choice. */
  fallback?: ReactNode;
  /** What to show once the purpose is allowed. */
  children?: ReactNode;
}

/**
 * Shows its children only when the purpose is allowed. Otherwise it shows
 * `fallback`. On the server, it shows `fallback` unless the provider got
 * `initialConsent` that allows the purpose.
 *
 * @example
 * <ConsentGate purpose="marketing" fallback={<ConsentPlaceholder purpose="marketing" />}>
 *   <YouTubeVideo id="VIDEO_ID" />
 * </ConsentGate>
 */
export function ConsentGate({ purpose, fallback = null, children }: ConsentGateProps) {
  const store = useConsentStore('<ConsentGate>');
  const allowed = useAllowed(store, purpose);
  return <>{allowed ? children : fallback}</>;
}

/** Props of `<ConsentPlaceholder>`. */
export interface ConsentPlaceholderProps {
  /** The purpose id the hidden content needs. With a list, the "Allow" button turns on every purpose in it. */
  purpose: string | readonly string[];
  /** The message. Default: "This content needs your consent for {purpose title}." */
  message?: ReactNode;
  /** Text of the button that allows the purpose. Default: "Allow {purpose title}". */
  allowLabel?: ReactNode;
  /** Text of the button that opens the preferences panel. Default: "Privacy choices". */
  preferencesLabel?: ReactNode;
  /** A class for the outer box. */
  className?: string;
  /** Styles for the outer box. They are added on top of the built-in styles. */
  style?: CSSProperties;
  /** `true` removes the built-in inline styles, so your own CSS has full control. Default `false`. */
  unstyled?: boolean;
}

const BOX_STYLE: CSSProperties = {
  boxSizing: 'border-box',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
  gap: '12px',
  padding: '16px',
  border: '1px solid rgba(128, 128, 128, 0.6)',
  borderRadius: '8px',
  font: 'inherit',
  color: 'inherit',
  lineHeight: 1.5,
};

const TEXT_STYLE: CSSProperties = { margin: 0 };

const ROW_STYLE: CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: '8px' };

const BUTTON_STYLE: CSSProperties = {
  font: 'inherit',
  color: 'inherit',
  background: 'transparent',
  border: '1px solid currentColor',
  borderRadius: '6px',
  padding: '6px 14px',
  cursor: 'pointer',
};

/**
 * A box to show in place of content that needs consent. It explains why the
 * content is hidden, and has two buttons: one allows the purpose, the other
 * opens the preferences panel. It renders nothing once the purpose is allowed.
 *
 * @example
 * <ConsentGate purpose="marketing" fallback={<ConsentPlaceholder purpose="marketing" />}>
 *   <YouTubeVideo id="VIDEO_ID" />
 * </ConsentGate>
 */
export function ConsentPlaceholder({
  purpose,
  message,
  allowLabel,
  preferencesLabel = 'Privacy choices',
  className,
  style,
  unstyled = false,
}: ConsentPlaceholderProps) {
  const store = useConsentStore('<ConsentPlaceholder>');
  const state = useConsentState(store);
  const ids = typeof purpose === 'string' ? [purpose] : [...purpose];
  if (allAllowed(state, ids)) return null;

  const titles = ids.map((id) => {
    const found = store.config.purposes.find((p) => p.id === id);
    return found ? localize(found.title, state.language) : id;
  });
  const names = titles.join(' and ');

  const allow = (): void => {
    const choices: Record<string, boolean> = {};
    for (const id of ids) choices[id] = true;
    store.getController()?.update(choices);
  };
  const open = (): void => store.getController()?.openPreferences();

  return (
    <div
      className={className}
      style={unstyled ? style : { ...BOX_STYLE, ...style }}
      data-consent-placeholder={ids.join(' ')}
    >
      <p style={unstyled ? undefined : TEXT_STYLE}>{message ?? `This content needs your consent for ${names}.`}</p>
      <div style={unstyled ? undefined : ROW_STYLE}>
        <button type="button" style={unstyled ? undefined : BUTTON_STYLE} onClick={allow} data-action="allow">
          {allowLabel ?? `Allow ${names}`}
        </button>
        <button
          type="button"
          style={unstyled ? undefined : BUTTON_STYLE}
          onClick={open}
          aria-haspopup="dialog"
          data-action="preferences"
        >
          {preferencesLabel}
        </button>
      </div>
    </div>
  );
}

/** Props of `<PrivacyChoicesButton>`: every normal `<button>` prop. */
export type PrivacyChoicesButtonProps = ButtonHTMLAttributes<HTMLButtonElement>;

/**
 * A `<button>` that opens the preferences panel. Put it in your footer so
 * users can change or withdraw consent at any time. It takes every normal
 * button prop. The text defaults to "Privacy choices".
 *
 * @example
 * <PrivacyChoicesButton className="footer-link" />
 */
export const PrivacyChoicesButton = forwardRef<HTMLButtonElement, PrivacyChoicesButtonProps>(
  function PrivacyChoicesButton({ children = 'Privacy choices', onClick, type = 'button', ...rest }, ref) {
    const store = useConsentStore('<PrivacyChoicesButton>');
    return (
      <button
        aria-haspopup="dialog"
        {...rest}
        ref={ref}
        type={type}
        onClick={(event) => {
          onClick?.(event);
          if (!event.defaultPrevented) store.getController()?.openPreferences();
        }}
      >
        {children}
      </button>
    );
  },
);
