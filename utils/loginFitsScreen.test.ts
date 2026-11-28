import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The sign-in screen fits without scrolling (checked in the browser at
// 1280×800, 1366×768, 1440×900, 1024×768, 768×1024, 390×844, 375×812).
// These guard the choices that made it fit.
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const modal = read('components/auth/LoginModal.tsx');
const sheet = read('components/search/ChoiceSheet.tsx');

test('the title is just « Bienvenue »', () => {
  assert.match(modal, /label=\{isSignUp \? 'Créer un compte' : 'Bienvenue'\}/);
  assert.doesNotMatch(modal, /Bienvenue sur/);
});

test('Google and « Se connecter » are the same size and shape', () => {
  assert.match(modal, /w-full h-\[52px\] min-h-\[52px\] border border-gray-300 rounded-xl text-foreground font-bold text-\[16px\]/);
  assert.match(modal, /className="mt-1 h-\[52px\] text-\[16px\]"/);
});

test('phones: emblem, « Bienvenue » and the promise shown large; header keeps only the close', () => {
  assert.match(modal, /<div className=\{clsx\('text-center mb-6 \[@media\(max-height:700px\)\]:mb-3 md:text-left/);
  assert.match(modal, /w-14 h-14 rounded-2xl bg-gray-50 border border-gray-100/);
  assert.match(sheet, /\? 'absolute top-2 right-3 z-10 flex items-center md:static md:p-0'/);
});

test('the M logo sits above « Bienvenue » on every screen (bare from 768 px); the split window floats its close button', () => {
  // Owner, 28 Nov 2026: the logo comes back on tablet and desktop, without
  // the grey tile and a little bigger (44 px mark; phones: 32 px in a tile).
  assert.match(modal, /md:mb-4 md:w-auto md:h-auto md:rounded-none md:bg-transparent md:border-0 md:overflow-visible">/);
  assert.match(modal, /className="w-8 h-8 md:w-11 md:h-11 object-contain"/);
  assert.doesNotMatch(modal, /:mb-2 md:hidden">/);
  assert.match(sheet, /aside \? 'relative md:absolute md:top-2 md:right-2 md:z-10' : ''/);
  });

test('desktop: sign-in keeps its calibrated window, sign-up gets a taller one', () => {
  // Owner, 28 Nov 2026: sign-in and sign-up must not share one size; the
  // sign-in window (800 px, its own gaps) was well calibrated.
  assert.match(modal, /asideTall=\{isSignUp\}/);
  assert.match(sheet, /asideTall \? 'md:h-\[min\(880px,calc\(100dvh-32px\)\)\]' : 'md:h-\[min\(800px,calc\(100dvh-48px\)\)\]'/);
  // The height changes smoothly between the two (reduced motion: at once).
  assert.match(sheet, /md:transition-\[height\] md:duration-300 md:ease-\[cubic-bezier\(0\.32,0\.72,0,1\)\] motion-reduce:transition-none/);
  // Sign-in: its own gaps back. Sign-up: tighter gaps, 20 px under the switch.
  assert.match(modal, /isSignUp \? 'md:mb-4 md:pb-4' : 'md:mb-6 md:pb-6'/);
  assert.match(modal, /isSignUp \? 'md:pt-3' : 'md:mt-6 md:pt-4'/);
  assert.equal((modal.match(/!isSignUp && 'md:space-y-5'/g) ?? []).length, 2);
  assert.match(modal, /p-1 bg-gray-100 rounded-2xl mb-5 border/);
  assert.match(modal, /clsx\('min-h-full flex flex-col md:justify-center px-6/);
});
