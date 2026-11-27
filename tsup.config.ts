import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  minify: true,
  target: 'es2020',
  // esbuild drops directives from the source, so add "use client" here.
  // It must be the first line of every built file for Next.js and other React Server Component setups.
  banner: { js: '"use client";' },
  external: ['react', 'react-dom', 'react/jsx-runtime', 'next', 'next/script', 'consentbar'],
});
