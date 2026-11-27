// @vitest-environment node
import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

const pkgDir = resolve(__dirname, '..');
const dist = resolve(pkgDir, 'dist');

beforeAll(() => {
  if (!existsSync(resolve(dist, 'index.js'))) execSync('npx tsup', { cwd: pkgDir, stdio: 'ignore' });
});

describe('built files', () => {
  it('every JS file starts with "use client"', () => {
    const files = readdirSync(dist).filter((f) => /\.(c|m)?js$/.test(f));
    expect(files.length).toBeGreaterThanOrEqual(2);
    for (const file of files) {
      expect(readFileSync(resolve(dist, file), 'utf8').startsWith('"use client";'), file).toBe(true);
    }
  });

  it('load with import and require in Node without touching window', async () => {
    expect(typeof window).toBe('undefined');
    const names = [
      'ConsentBar',
      'ConsentBarProvider',
      'ConsentGate',
      'ConsentPlaceholder',
      'PrivacyChoicesButton',
      'consentChecker',
      'useConsent',
      'useHasConsent',
    ];
    const esm = await import('../dist/index.js');
    const require = createRequire(import.meta.url);
    const cjs = require('../dist/index.cjs');
    expect(Object.keys(esm).sort()).toEqual(names);
    expect(Object.keys(cjs).sort()).toEqual(names);
  });

  it('package.json points to the built files', () => {
    const pkg = JSON.parse(readFileSync(resolve(pkgDir, 'package.json'), 'utf8'));
    for (const target of [pkg.main, pkg.module, pkg.types, pkg.exports['.'].import.default, pkg.exports['.'].require.types]) {
      expect(existsSync(resolve(pkgDir, target)), target).toBe(true);
    }
  });
});
