import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// « Réduire les animations » (iPhone, Mac, Windows): the shared Tailwind
// animations that move or grow become a short fade; the heart stops.
const css = readFileSync(new URL('../src/styles/globals.css', import.meta.url), 'utf8');

test('fade-in-up and scale-in become a 150 ms fade, heartbeat stops', () => {
  const block = css.match(/@media \(prefers-reduced-motion: reduce\) \{\s*\.animate-fade-in-up,\s*\.animate-scale-in \{[\s\S]*?\n\}/);
  assert.ok(block, 'reduced-motion block for the Tailwind animations');
  assert.match(block[0], /animation-name: fade-in;/);
  assert.match(block[0], /animation-duration: 150ms;/);
  assert.match(block[0], /\.animate-heartbeat \{ animation: none; \}/);
});

test('the rule sits after the layers (it must win over the utilities)', () => {
  assert.ok(css.lastIndexOf('.animate-scale-in') > css.lastIndexOf('@layer'));
});
