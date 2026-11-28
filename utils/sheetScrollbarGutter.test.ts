import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// A form that grows (an error under a field) must not shift sideways when
// its scrollbar appears: the sheet keeps the scrollbar's place from 768 px.
const sheet = readFileSync(new URL('../components/search/ChoiceSheet.tsx', import.meta.url), 'utf8');

test('the sheet body keeps a stable scrollbar gutter from 768 px', () => {
  assert.match(sheet, /<div ref=\{listRef\} role=\{listbox \? 'listbox' : undefined\}[\s\S]{0,400}md:\[scrollbar-gutter:stable\]/);
});
