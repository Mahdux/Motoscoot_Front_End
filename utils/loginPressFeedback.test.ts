import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Every control of the login window reacts the moment it is pressed, the
// same way: buttons and the switch sink to 98 % (like the shared Button),
// text links dim, round icon buttons (close, eye) get a grey disc.
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const modal = read('components/auth/LoginModal.tsx');
const press = read('components/ui/press.ts');
const button = read('components/ui/Button.tsx');
const password = read('components/ui/PasswordInput.tsx');
const sheet = read('components/search/ChoiceSheet.tsx');

test('one shared press style, the same 98 % as the Button', () => {
  assert.match(press, /export const PRESS = 'active:scale-\[0\.98\] [^']*duration-100'/);
  assert.match(press, /export const PRESS_TEXT = 'active:opacity-60 [^']*duration-100'/);
  assert.match(button, /active:scale-\[0\.98\]/);
});

test('Google, the switch and the three text links use it', () => {
  assert.match(modal, /hover:bg-gray-50 disabled:opacity-70 disabled:cursor-not-allowed', PRESS\)/);
  assert.match(modal, /const segmentClass = clsx\([^)]*, PRESS\)/);
  assert.equal((modal.match(/, PRESS_TEXT\)/g) ?? []).length, 3);
});

test('round icon buttons (close, eye) show a grey disc when pressed', () => {
  assert.match(sheet, /aria-label="Fermer"[\s\S]{0,300}className=\{`[^`]*active:bg-gray-100/);
  assert.match(password, /active:bg-gray-100/);
});
