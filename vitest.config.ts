import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environmentOptions: {
      happyDOM: {
        // Gated scripts with a src must not make network requests in tests.
        settings: {
          disableJavaScriptFileLoading: true,
          disableCSSFileLoading: true,
          handleDisabledFileLoadingAsSuccess: true,
          navigation: { disableChildFrameNavigation: true },
        },
      },
    },
  },
});
