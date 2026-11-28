import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Orange is for the actions (« Se connecter », « S'inscrire »);
// « Mot de passe oublié ? » is a quiet way out: grey, medium weight.
const modal = readFileSync(new URL('../components/auth/LoginModal.tsx', import.meta.url), 'utf8');

test('« Mot de passe oublié ? » is grey and medium, still 44 px and 14 px', () => {
  assert.match(modal, /min-h-\[44px\] px-1 inline-flex items-center text-\[14px\] font-medium text-gray-700 hover:text-gray-900/);
  assert.doesNotMatch(modal, /text-\[14px\] font-semibold text-primary-700/);
});

test('the switch link stays orange and bold', () => {
  assert.match(modal, /md:min-h-\[24px\] inline-flex items-center px-1 font-bold text-primary-700/);
});
