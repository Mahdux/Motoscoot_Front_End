import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Switching screens is no longer a hard cut, and the Particulier /
// Professionnel switch moves like one object.
const modal = readFileSync(new URL('../components/auth/LoginModal.tsx', import.meta.url), 'utf8');

test('sign-in ↔ sign-up and Particulier ↔ Pro fade in, without remounting', () => {
  assert.match(modal, /useFadeOnChange\(contentRef, isSignUp \? 'signup' : 'login'\)/);
  assert.match(modal, /useFadeOnChange\(accountFieldsRef, userType\)/);
  // Opacity only (also the reduced-motion version), ~180 ms.
  assert.match(modal, /animate\?\.\(\[\{ opacity: 0 \}, \{ opacity: 1 \}\], \{ duration: FADE_MS/);
  assert.match(modal, /const FADE_MS = 180;/);
  // The old scale-from-95 % keyframe is gone from the fields.
  assert.doesNotMatch(modal, /animate-scale-in/);
});

test('one white pill slides under the chosen side; reduced motion jumps', () => {
  assert.match(modal, /transition-transform duration-300 ease-\[cubic-bezier\(0\.32,0\.72,0,1\)\] motion-reduce:transition-none/);
  assert.match(modal, /transform: userType === 'pro' \? 'translateX\(100%\)' : undefined/);
  assert.match(modal, /aria-pressed=\{userType === 'individual'\}/);
  assert.match(modal, /aria-pressed=\{userType === 'pro'\}/);
});
