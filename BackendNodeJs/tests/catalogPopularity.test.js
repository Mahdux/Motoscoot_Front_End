/**
 * Most viewed brands & models (src/services/catalogPopularity.js).
 *
 * Acceptance rules:
 *   1. No doubles: « KYMCO » / « Kymco », « CFMoto » / « CFMOTO »,
 *      « Moto Morini » / « Motomorini » are one brand; « Maxsym TL 508 » /
 *      « MAXSYM TL508 » one model. The brands table gives the spelling shown.
 *   2. Brand pages and fiches (short slug or old slug-uuid URLs) resolve to
 *      their brand / model; other paths and unknown brands are ignored.
 *   3. Every list's shares add up to 100 % (share of its own total).
 *   4. A model's share inside its brand adds up to 100 % per brand.
 *   5. The change vs the previous period is given only when the tracked
 *      history covers that previous period; a model with no previous view
 *      is « new ».
 *   6. Only 7 / 30 / 90 / 180 / 365 days; periods follow Tunis days.
 *
 * Runner: node --test (no extra deps).
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const dbModulePath = require.resolve('../src/config/database');
require.cache[dbModulePath] = {
  id: dbModulePath, filename: dbModulePath, loaded: true,
  exports: { query: async () => { throw new Error('no db in unit tests'); }, pool: {} },
};

const { buildCatalog, shapeResult, periodWindow, nameKey, PERIODS } = require('../src/services/catalogPopularity');

const UUID = '0a1b2c3d-1111-2222-3333-444455556666';
const SPECS = [
  { id: UUID, slug: 'kymco-agility-125-2024', brand: 'Kymco', model: 'Agility 125' },
  { id: 'x2', slug: 'kymco-agility-125-2025', brand: 'KYMCO', model: 'AGILITY 125' },
  { id: 'x3', slug: 'sym-maxsym-tl-508-2024', brand: 'SYM', model: 'Maxsym TL 508' },
  { id: 'x4', slug: 'sym-maxsym-tl508-2025', brand: 'SYM', model: 'MAXSYM TL508' },
  { id: 'x5', slug: 'sym-jet-14-2024', brand: 'SYM', model: 'Jet 14' },
  { id: 'x6', slug: 'motomorini-x-cape', brand: 'Motomorini', model: 'X-Cape' },
  { id: 'x7', slug: 'moto-morini-seiemmezzo', brand: 'Moto Morini', model: 'Seiemmezzo' },
];
const BRANDS = ['KYMCO', 'SYM', 'Moto Morini'];

test('rule 1 — one brand / model per spelling family, official brand name', () => {
  const c = buildCatalog(SPECS, BRANDS);
  assert.equal(c.resolve('/fiches-techniques/kymco').brandKey, c.resolve('/fiche-technique/kymco-agility-125-2025').brandKey);
  assert.equal(c.resolve('/fiche-technique/kymco-agility-125-2024').modelKey, c.resolve('/fiche-technique/kymco-agility-125-2025').modelKey);
  assert.equal(c.resolve('/fiche-technique/sym-maxsym-tl-508-2024').modelKey, c.resolve('/fiche-technique/sym-maxsym-tl508-2025').modelKey);
  assert.equal(c.resolve('/fiches-techniques/motomorini').brandKey, c.resolve('/fiches-techniques/moto-morini').brandKey);
  assert.equal(c.brandName(nameKey('kymco')), 'KYMCO');
  assert.equal(c.brandName(nameKey('motomorini')), 'Moto Morini');
});

test('rule 2 — paths resolve, the rest is ignored', () => {
  const c = buildCatalog(SPECS, BRANDS);
  assert.deepEqual(c.resolve('/fiches-techniques/SYM/?available_in_tunisia=1'), { brandKey: 'sym', modelKey: null });
  assert.equal(c.resolve(`/fiche-technique/kymco-agility-${UUID}`).modelKey, 'kymco|agility125');
  assert.equal(c.resolve('/fiches-techniques'), null);
  assert.equal(c.resolve('/fiches-techniques/inconnue'), null);
  assert.equal(c.resolve('/fiche-technique/n-existe-pas'), null);
  assert.equal(c.resolve('/fiche-technique/%E0%A4%A'), null, 'malformed URL does not throw');
});

const NOW = new Date('2026-12-02T10:00:00Z');
const row = (level, brand, model, cur, views, visitors = views) => ({ level, brand, model, cur, views, visitors });

function sample(dataSince = '2025-01-01T00:00:00Z') {
  const catalog = buildCatalog(SPECS, BRANDS);
  return shapeResult({
    catalog, days: 30, window: periodWindow(30, NOW), dataSince, now: NOW,
    rows: [
      row('brand', 'sym', null, true, 60, 40), row('brand', 'kymco', null, true, 30, 25), row('brand', 'motomorini', null, true, 10, 8),
      row('brand', 'sym', null, false, 30),
      row('model', 'sym', 'sym|maxsymtl508', true, 30), row('model', 'sym', 'sym|jet14', true, 10),
      row('model', 'kymco', 'kymco|agility125', true, 20), row('model', 'sym', 'sym|maxsymtl508', false, 40),
      row('total', null, null, true, 100, 70), row('total', null, null, false, 30),
    ],
  });
}

test('rule 3 — shares add up to 100 % and lists are ranked', () => {
  const r = sample();
  assert.deepEqual(r.brands.map((b) => [b.rank, b.name, b.share]), [[1, 'SYM', 60], [2, 'KYMCO', 30], [3, 'Moto Morini', 10]]);
  assert.equal(r.brands.reduce((s, b) => s + b.share, 0), 100);
  assert.deepEqual(r.models.map((m) => [m.name, m.brand, m.share]), [['Maxsym TL 508', 'SYM', 50], ['Agility 125', 'KYMCO', 33.3], ['Jet 14', 'SYM', 16.7]]);
  assert.equal(r.totals.views, 100);
  assert.equal(r.totals.visitors, 70);
});

test('rule 4 — share inside the brand', () => {
  const r = sample();
  const sym = r.models.filter((m) => m.brand_key === 'sym');
  assert.deepEqual(sym.map((m) => m.share_in_brand), [75, 25]);
  assert.equal(r.models.find((m) => m.brand_key === 'kymco').share_in_brand, 100);
});

test('rule 5 — evolution only with a full previous period', () => {
  const r = sample();
  assert.equal(r.comparable, true);
  assert.equal(r.brands[0].evolution, 100);   // 30 → 60
  assert.equal(r.brands[1].evolution, 'new'); // 0 → 30
  assert.equal(r.models[0].evolution, -25);   // 40 → 30
  const young = sample('2026-11-20T00:00:00Z');
  assert.equal(young.comparable, false);
  assert.ok(young.brands.every((b) => b.evolution === null));
});

test('rule 6 — periods and Tunis day windows', () => {
  assert.deepEqual(PERIODS, [7, 30, 90, 180, 365]);
  const w = periodWindow(7, new Date('2026-12-02T23:30:00Z')); // already 3 Dec in Tunis
  assert.equal(w.currentStart.toISOString(), '2026-11-26T23:00:00.000Z'); // 27 Nov 00:00 Tunis
  assert.equal(w.previousStart.toISOString(), '2026-11-19T23:00:00.000Z');
  const r = sample();
  assert.equal(r.from, '2026-11-03');
  assert.equal(r.to, '2026-12-02');
});
