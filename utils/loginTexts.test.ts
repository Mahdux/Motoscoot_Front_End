import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Brand name, French punctuation, no placeholder that repeats its label.
const modal = readFileSync(new URL('../components/auth/LoginModal.tsx', import.meta.url), 'utf8');

test('the brand is written « Moto-Scoot.tn »', () => {
  assert.match(modal, /'Rejoignez la communauté Moto-Scoot\.tn'/);
  assert.doesNotMatch(modal, /communauté moto-scoot\.tn/);
});

test('« Ex. : » with a non-breaking space before the colon', () => {
  assert.match(modal, /placeholder=\{'Ex\.\\u00a0: Tunis Moto Shop'\}/);
  assert.doesNotMatch(modal, /Ex: /);
});

test('the password field has no placeholder repeating « Mot de passe »', () => {
  assert.doesNotMatch(modal, /placeholder="mot de passe"/);
});
