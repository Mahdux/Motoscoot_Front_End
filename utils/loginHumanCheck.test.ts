import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

// « Je suis humain » is a plain checkbox on the « Mot de passe oublié ? »
// row: no Cloudflare look-alike, no fake wait, no greyed-out button.
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const modal = read('components/auth/LoginModal.tsx');
const check = read('components/auth/HumanCheck.tsx');

test('the Cloudflare look-alike is gone', () => {
  assert.equal(existsSync(new URL('../components/auth/CloudflareTurnstileMock.tsx', import.meta.url)), false);
  assert.doesNotMatch(modal, /Cloudflare|Turnstile/);
});

test('a real, labelled checkbox with a 44 px row, ticked at once', () => {
  assert.match(check, /type="checkbox"/);
  assert.match(check, /<label htmlFor=\{id\} className="min-h-\[44px\]/);
  assert.match(check, /Je suis humain/);
  assert.doesNotMatch(check, /setTimeout/);
});

test('it sits on the « Mot de passe oublié ? » row', () => {
  assert.match(modal, /<div className="flex items-start justify-between gap-3 -mb-1">\s*<HumanCheck/);
  assert.match(modal, /<HumanCheck[\s\S]{0,1200}'Mot de passe oublié \?'/);
});

test('the button stays active; an unticked box is said under it', () => {
  assert.match(modal, /disabled=\{loading\}/);
  assert.doesNotMatch(modal, /disabled=\{loading \|\| !notRobot\}/);
  assert.match(modal, /'Cochez la case pour continuer\.'/);
});

test('one send shows every problem: field errors and the box together', () => {
  // The box no longer stops the check of the fields (two rounds of errors).
  assert.doesNotMatch(modal, /if \(!notRobot\) \{[\s\S]{0,120}return;/);
  assert.match(modal, /setRobotError\(!human\);\s*void form\.handleSubmit\(/);
  // Fields fine but box unticked: nothing is sent, the box gets the focus.
  assert.match(modal, /\(v\) => \(human \? submitValid\(v\) : focusFirstInvalid\(\)\)/);
  // A field in error wins over the box (found by name, in screen order);
  // the box is found by aria-invalid when the fields are fine.
  assert.match(modal, /const FIELD_ORDER = \['shopName', 'fullName', 'phone', 'email', 'password'\] as const;/);
  assert.match(modal, /const name = FIELD_ORDER\.find\(\(k\) => errors\?\.\[k\]\);/);
  assert.match(check, /aria-invalid=\{error \? true : undefined\}/);
});
