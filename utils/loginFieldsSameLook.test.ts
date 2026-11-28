import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Same field, same look: « Votre nom » had no icon under « Particulier » but
// one under « Professionnel », and its text did not line up with the e-mail
// under it. Every field of the login window is now a plain labelled field
// (the label says what it is); only the password keeps its eye button.
const modal = readFileSync(new URL('../components/auth/LoginModal.tsx', import.meta.url), 'utf8');

test('no decorative icon in any field of the login window', () => {
  assert.doesNotMatch(modal, /leftIcon=/);
  assert.doesNotMatch(modal, /\b(Mail|Lock|Building2|Phone),\n/);
});

test('both « Votre nom » fields are written the same way', () => {
  const names = modal.match(/label="Votre nom"[\s\S]{0,400}?className=\{inputCompactClass\}/g) ?? [];
  assert.equal(names.length, 2);
  assert.doesNotMatch(names[1], /leftIcon/);
});
