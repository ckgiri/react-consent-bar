# Changelog

All notable changes to this package are documented here. This project follows [Semantic Versioning](https://semver.org/).

## 1.0.0 - 2026-11-28

First release.

- `<ConsentBarProvider config initialConsent>` creates the consentbar banner once in the browser, after the first render, and removes it on unmount. Safe in React Strict Mode: one banner and no leftover listeners. A new `config` object creates the bar again.
- `<ConsentBar config>` adds the bar without hooks and renders nothing itself.
- `useConsent()` returns `ready`, `decided`, `purposes`, `hasConsent()`, `acceptAll()`, `rejectAll()`, `update()`, `withdraw()`, `openPreferences()`, `language`, `setLanguage()` and `controller`, and re-renders on every change. Built on `useSyncExternalStore` with a server snapshot.
- `useHasConsent(purposeId)` returns `true` or `false` for one purpose.
- `initialConsent` sets the state for the server and the first render, so server-rendered pages can show the right content at once.
- `<ConsentGate purpose fallback>` shows content only when one purpose, or every purpose in a list, is allowed.
- `<ConsentPlaceholder purpose>`: an accessible box with an "Allow" button and a "Privacy choices" button. Plain English texts you can change, built-in inline styles, `className`, `style` and `unstyled`.
- `<PrivacyChoicesButton>`: a `<button>` that opens the preferences panel. Takes every button prop and a `ref`.
- Re-exports `consentChecker()` and the consentbar types. New types `InitialConsent` and `UseConsentResult`.
- Safe with server-side rendering: nothing touches `window` on the server.
- Every built file starts with `"use client"`.
- ESM + CommonJS, TypeScript types. Depends on consentbar.
