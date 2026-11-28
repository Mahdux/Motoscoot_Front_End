import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Login window: text no longer slides sharply under the floating close
// button. Once scrolled, the top edge fades out; the button sits on a
// frosted disc. Other sheets keep their header line.
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const sheet = read('components/search/ChoiceSheet.tsx');
const css = read('src/styles/globals.css');

test('the split window marks its body once scrolled, and fades its top edge', () => {
  assert.match(sheet, /onScroll=\{aside \? \(e\) => e\.currentTarget\.toggleAttribute\('data-scrolled', e\.currentTarget\.scrollTop > 0\) : undefined\}/);
  assert.match(sheet, /\$\{aside \? 'ms-sheet-edge md:py-0' : ''\}/);
  assert.match(css, /\.ms-sheet-edge\[data-scrolled\] \{[^}]*mask-image: linear-gradient\(to bottom, transparent, #000 24px\);/);
});

test('the floating close button sits on a frosted disc (split window only)', () => {
  assert.match(sheet, /\$\{aside \? 'bg-card\/80 backdrop-blur-md' : ''\}/);
});

test('phones: the close button sits wholly inside the sheet', () => {
  // Its frosted disc used to stick out 4 px above the sheet's top edge.
  assert.match(sheet, /\? 'absolute top-2 right-3 z-10 flex items-center md:static md:p-0'/);
  assert.match(sheet, /\$\{aside \? 'md:-my-2\.5 md:-mr-2\.5' : '-my-2\.5 -mr-2\.5'\}/);
});
