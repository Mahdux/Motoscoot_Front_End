import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GOOGLE_FAVORITES_URL } from './googleFavorites';

// 2026-12-02, owner approved the Google « Favoris » button after Google's
// « The AI search conversation » post. Plain deeplink, no Google script.
const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('the favorites link searches the bare domain (the www form finds nothing)', () => {
  const url = new URL(GOOGLE_FAVORITES_URL);
  assert.equal(url.origin + url.pathname, 'https://www.google.com/preferences/favorites');
  assert.equal(url.searchParams.get('q'), 'moto-scoot.tn');
});

test('footer and articles show the shared link, without the Google script', () => {
  for (const file of ['../components/Footer.tsx', '../components/ArticleDetails.tsx']) {
    const src = read(file);
    assert.match(src, /<GoogleFavoriteLink tone="(dark|light)"[^>]*\/>/, file);
    assert.doesNotMatch(src, /publisher\.js|publisher\.mjs/, file);
  }
  assert.doesNotMatch(read('../index.html'), /news\.google\.com\/swg/);
});
