/**
 * Admin › Social Media Studio — read-only data (catalogue + Top 10).
 *
 * Acceptance rules:
 *   1. Periods are resolved in the Africa/Tunis calendar as
 *      [local midnight, next local midnight); weeks start on Monday;
 *      "N derniers jours" = N calendar days ending today; partial periods
 *      run until now and their label names the real interval.
 *   2. Invalid queries (unknown period, bad month, from > to, future start,
 *      more than three years) answer 400 with a French message.
 *   3. Top 10: the Audience tab's counting rules (services/catalogPopularity):
 *      a model groups its fiches of every year, spellings are merged
 *      (« CF Moto » = « CFMOTO »), a brand is the sum of its models; sorted
 *      by consultations then key, percentage = group / total of the WHOLE
 *      eligible scope (never renormalised), < 10 groups stay < 10, a zero
 *      total gives no row. Page paths are resolved in Node and counted with
 *      an equality join (no regex join over page_views × tech_specs).
 *   4. Catalogue: figures parsed in the displayed unit only, null when the
 *      unit is missing (no kW → ch conversion), measurement bases kept and
 *      taken from the same figure as the value, "12.500 DT" = 12 500 DT,
 *      "Prochainement" gives no price.
 *   5. Every user value travels as a SQL parameter or picks a fixed SQL
 *      fragment; only aggregates are returned; responses are no-store.
 *
 * Runner: node --test tests/socialStudio.test.js
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const dbModulePath = require.resolve('../src/config/database');
let queries = [];
let nextResults = [];
require.cache[dbModulePath] = {
  id: dbModulePath, filename: dbModulePath, loaded: true,
  exports: {
    query: async (sql, params) => {
      queries.push({ sql, params });
      if (!nextResults.length) throw new Error(`Unexpected query: ${sql.slice(0, 80)}`);
      const r = nextResults.shift();
      if (r instanceof Error) throw r;
      return r;
    },
    pool: {},
  },
};

const { resolvePeriod } = require('../src/utils/studioPeriods');
const { buildRanking } = require('../src/utils/studioRankings');
const { mapCatalogRow, numberWithUnit, weightWithBasis, priceTnd } = require('../src/utils/studioCatalog');
const ctrl = require('../src/controllers/socialStudioController');

// Wednesday 3 December 2026, 10:00 in Tunis (UTC+1).
const NOW = new Date('2026-12-03T09:00:00Z');
const iso = (d) => d.toISOString();

test('periods: Tunis midnights, half-open intervals', () => {
  const t = resolvePeriod({ period: 'today' }, NOW);
  assert.equal(iso(t.start), '2026-12-02T23:00:00.000Z');
  assert.equal(iso(t.endExclusive), '2026-12-03T23:00:00.000Z');
  assert.equal(t.partial, true);
  assert.equal(iso(t.dataThrough), iso(NOW));
  assert.equal(t.label, '3 DÉCEMBRE 2026');

  const y = resolvePeriod({ period: 'yesterday' }, NOW);
  assert.equal(iso(y.start), '2026-12-01T23:00:00.000Z');
  assert.equal(iso(y.endExclusive), '2026-12-02T23:00:00.000Z');
  assert.equal(y.partial, false);
});

test('periods: 23:30 UTC is already the next day in Tunis', () => {
  const late = new Date('2026-11-30T23:30:00Z'); // 1 Dec 00:30 in Tunis
  const t = resolvePeriod({ period: 'today' }, late);
  assert.equal(t.firstDay, '2026-12-01');
  const lm = resolvePeriod({ period: 'last_month' }, late);
  assert.equal(lm.label, 'NOVEMBRE 2026');
  assert.equal(iso(lm.start), '2026-10-31T23:00:00.000Z');
  assert.equal(iso(lm.endExclusive), '2026-11-30T23:00:00.000Z');
});

test('periods: rolling days, weeks from Monday, months and years', () => {
  const d7 = resolvePeriod({ period: '7days' }, NOW);
  assert.equal(d7.firstDay, '2026-11-27');
  assert.equal(d7.lastDay, '2026-12-03');
  assert.equal(d7.label, 'DU 27 NOVEMBRE AU 3 DÉCEMBRE 2026');
  assert.equal(resolvePeriod({ period: '30days' }, NOW).firstDay, '2026-11-04');
  assert.equal(resolvePeriod({ period: '90days' }, NOW).firstDay, '2026-09-05');

  const cw = resolvePeriod({ period: 'current_week' }, NOW);
  assert.equal(cw.firstDay, '2026-11-30'); // Monday
  assert.equal(cw.lastDay, '2026-12-03'); // partial: today
  const lw = resolvePeriod({ period: 'last_week' }, NOW);
  assert.equal(lw.firstDay, '2026-11-23');
  assert.equal(lw.lastDay, '2026-11-29');
  assert.equal(lw.label, 'DU 23 AU 29 NOVEMBRE 2026');

  assert.equal(resolvePeriod({ period: 'current_month' }, NOW).label, 'DU 1ER AU 3 DÉCEMBRE 2026');
  assert.equal(resolvePeriod({ period: 'specific', month: '2026-10' }, NOW).label, 'OCTOBRE 2026');
  assert.equal(resolvePeriod({ period: 'current_year' }, NOW).label, 'DU 1ER JANVIER AU 3 DÉCEMBRE 2026');
  const ly = resolvePeriod({ period: 'last_year' }, NOW);
  assert.equal(ly.label, 'ANNÉE 2025');
  assert.equal(iso(ly.start), '2024-12-31T23:00:00.000Z');

  const c = resolvePeriod({ period: 'custom', from: '2026-10-01', to: '2026-10-31' }, NOW);
  assert.equal(c.label, 'OCTOBRE 2026');
  assert.equal(iso(c.endExclusive), '2026-10-31T23:00:00.000Z');
  assert.equal(resolvePeriod({ period: 'custom', from: '2025-12-28', to: '2026-01-03' }, NOW).label,
    'DU 28 DÉCEMBRE 2025 AU 3 JANVIER 2026');
});

test('periods: invalid queries are refused', () => {
  const bad = (q) => assert.throws(() => resolvePeriod(q, NOW), (e) => e.status === 400);
  bad({ period: 'reference' });
  bad({ period: 'specific', month: '2026-13' });
  bad({ period: 'specific', month: '2027-01' });
  bad({ period: 'custom', from: '2026-10-31', to: '2026-10-01' });
  bad({ period: 'custom', from: '2026-02-30', to: '2026-03-01' });
  bad({ period: 'custom', from: '2026-12-10', to: '2026-12-11' });
  bad({ period: 'custom', from: '2020-01-01', to: '2026-01-01' });
});

const row = (brandKey, brandLabel, modelKey, modelLabel, count) => ({ brandKey, brandLabel, modelKey: `${brandKey}|${modelKey}`, modelLabel, count });
const fixture = [ // FICTIONAL test data
  row('sym', 'SYM', 'symphonyst125', 'Symphony ST 125', 30),
  row('sym', 'SYM', 'jet14', 'Jet 14', 10),
  row('peugeot', 'Peugeot', 'django125', 'Django 125', 25),
  row('zontes', 'Zontes', '368g', '368G', 25),
  ...Array.from({ length: 10 }, (_, i) => row(`brand${i}`, `Brand${i}`, `m${i}`, `M${i}`, 1)),
];

test('ranking: brands aggregate their models, total before the Top 10', () => {
  const r = buildRanking(fixture, { kind: 'brands' });
  assert.equal(r.totalConsultations, 100);
  assert.equal(r.groupsCount, 13);
  assert.equal(r.items.length, 10);
  assert.deepEqual(r.items.slice(0, 3).map((i) => [i.id, i.label, i.count]), [['sym', 'SYM', 40], ['peugeot', 'Peugeot', 25], ['zontes', 'Zontes', 25]]);
  assert.equal(r.items[0].percentage, 40);
  const sum = r.items.reduce((a, i) => a + i.percentage, 0);
  assert.ok(sum < 100, 'Top 10 is not renormalised');
  assert.equal(sum, 97);
  // Tie Peugeot / Zontes broken by key; brand0..brand6 then by key.
  assert.deepEqual(r.items.slice(3).map((i) => i.id), ['brand0', 'brand1', 'brand2', 'brand3', 'brand4', 'brand5', 'brand6']);
});

test('ranking: models, fewer than 10 groups, zero total, invalid count', () => {
  const r = buildRanking(fixture.slice(0, 3), { kind: 'models' });
  assert.equal(r.items.length, 3);
  assert.equal(r.items[0].id, 'sym|symphonyst125');
  assert.equal(r.items[0].label, 'SYM Symphony ST 125');
  assert.equal(r.totalConsultations, 65);
  assert.ok(Math.abs(r.items[0].percentage - 46.1538) < 0.001);
  assert.deepEqual(buildRanking([row('a', 'A', 'b', 'B', 0)], { kind: 'models' }).items, []);
  assert.throws(() => buildRanking([row('a', 'A', 'b', 'B', -1)], { kind: 'models' }));
});

test('catalogue: units, bases and unknown values', () => {
  const m = mapCatalogRow({
    id: 'u1', brand: 'SYM', model: 'Symphony ST 125', year: 2026, category: 'Scooter',
    image: '/uploads/x.webp', price_new: '7999',
    engine: { cc: '124,6 cc', power: '11,4 ch (8,4 kW)', torque: '10,3 Nm à 6 500 tr/min' },
    dimensions: { weight: '128 kg en ordre de marche' },
    consumption: '2,5 L/100 km (WMTC 3)', updated_at: '2026-11-20T10:00:00Z',
  });
  assert.deepEqual(m.specs, { cc: 124.6, power_ch: 11.4, torque_nm: 10.3, weight_kg: 128, fuel_l_100km: 2.5, price_tnd: 7999 });
  assert.equal(m.category, 'SCOOTER');
  assert.equal(m.weight_basis, 'ordre de marche');
  assert.equal(m.fuel_protocol, 'WMTC 3');
  assert.equal(m.price_basis, 'prix_neuf_moto_scoot_tnd');

  const n = mapCatalogRow({
    id: 'u2', brand: 'Malaguti', model: 'Madison 300', year: 2026, category: 'Roadster',
    price_new: 'Prochainement', engine: { cc: '278 cm3', power: '19,4 kW', torque: '' },
    dimensions: { weight: '177 kg' }, consumption: '3,4 L/100',
  });
  assert.deepEqual(n.specs, { cc: 278, power_ch: null, torque_nm: null, weight_kg: 177, fuel_l_100km: 3.4, price_tnd: null });
  assert.equal(n.category, 'MOTO');
  assert.equal(n.weight_basis, null);
  assert.equal(n.fuel_protocol, null);
  assert.equal(n.price_basis, null);
  assert.equal(numberWithUnit('À partir de 35 000 DT', 'dt'), 35000);
  assert.equal(mapCatalogRow({ id: 'p', price_new: 'À partir de 35 000 DT' }).specs.price_tnd, null);
  assert.equal(mapCatalogRow({ id: 'p', price_new: '10 500 DT' }).specs.price_tnd, 10500);
});

test('catalogue: weight value and basis come from the same figure', () => {
  assert.deepEqual(weightWithBasis('120 kg à sec / 135 kg en ordre de marche'), { value: 135, basis: 'ordre de marche' });
  assert.deepEqual(weightWithBasis('Poids à sec : 120 kg (135 kg tous pleins faits)'), { value: 135, basis: 'ordre de marche' });
  assert.deepEqual(weightWithBasis('Poids à sec 98 kg'), { value: 98, basis: 'à sec' });
  assert.deepEqual(weightWithBasis('128 kg (ordre de marche, 120 à sec)'), { value: 128, basis: null });
  assert.deepEqual(weightWithBasis('120 kg / 135 kg'), { value: null, basis: null });
  const m = mapCatalogRow({ id: 'w', dimensions: { weight: '120 kg à sec / 135 kg en ordre de marche' } });
  assert.equal(m.specs.weight_kg, 135);
  assert.equal(m.weight_basis, 'ordre de marche');
  assert.equal(mapCatalogRow({ id: 'w', dimensions: { weight: '120 kg / 135 kg' } }).weight_basis, null);
});

test('catalogue: a dot between groups of three digits is a thousands separator', () => {
  assert.equal(priceTnd('12.500 DT'), 12500);
  assert.equal(priceTnd('7.999'), 7999);
  assert.equal(priceTnd('1.250.000'), 1250000);
  assert.equal(priceTnd('7999'), 7999);
  assert.equal(priceTnd('7.999,000'), null);
  assert.equal(mapCatalogRow({ id: 'p', price_new: '12.500 DT' }).specs.price_tnd, 12500);
});

function fakeRes() {
  return {
    statusCode: 200, body: undefined, headers: {},
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; },
    set(k, v) { this.headers[k] = v; return this; },
  };
}
async function call(handler, q) {
  const res = fakeRes();
  let err;
  await handler({ query: q }, res, (e) => { err = e; });
  if (err) throw err;
  return res;
}

const UUID_ID = '0a1b2c3d-1111-4222-8333-444455556666';
const SPECS = [ // FICTIONAL test data
  { id: 'f1', slug: 'cfmoto-450sr-2026', brand: 'CF Moto', model: '450SR' },
  { id: 'f2', slug: 'cfmoto-450sr-2025', brand: 'CFMOTO', model: '450SR' },
  { id: 'f3', slug: 'sym-jet-14', brand: 'SYM', model: 'Jet 14' },
  { id: UUID_ID, slug: null, brand: 'Zontes', model: '368G' },
];
const PATHS = [
  '/fiche-technique/cfmoto-450sr-2026',
  '/fiche-technique/cfmoto-450sr-2025',
  '/fiche-technique/sym-jet-14',
  `/fiche-technique/zontes-368g-${UUID_ID}`,
  '/fiches-techniques/sym', // brand page: not a model consultation
  '/fiche-technique/fiche-retiree', // not eligible: left out
].map((p) => ({ p }));

test('rankings endpoint: catalogPopularity rules, equality join, aggregates only, no-store', async () => {
  queries = [];
  nextResults = [
    { rows: SPECS },
    { rows: [{ name: 'CFMoto' }] },
    { rows: PATHS },
    { rows: [{ model_key: 'cfmoto|450sr', count: 6 }, { model_key: 'sym|jet14', count: 3 }, { model_key: 'zontes|368g', count: 1 }] },
  ];
  const res = await call(ctrl.getRankings, { kind: 'brands', period: 'specific', month: '2026-10', category: 'scooter' });
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers['Cache-Control'], 'no-store');
  assert.equal(queries.length, 4);
  const [specsQ, , pathsQ, countQ] = queries;
  assert.match(specsQ.sql, /available_in_tunisia = TRUE/);
  assert.match(specsQ.sql, /ILIKE '%scooter%'/);
  const bounds = ['2026-09-30T23:00:00.000Z', '2026-10-31T23:00:00.000Z'];
  assert.deepEqual(pathsQ.params, bounds);
  assert.match(pathsQ.sql, /pv\.path LIKE '\/fiche%'/); // same predicate as the partial index
  assert.deepEqual(countQ.params.slice(0, 2), bounds);
  assert.deepEqual(countQ.params[2], PATHS.slice(0, 4).map((r) => r.p));
  assert.deepEqual(countQ.params[3], ['cfmoto|450sr', 'cfmoto|450sr', 'sym|jet14', 'zontes|368g']);
  assert.match(countQ.sql, /JOIN m ON m\.p = /);
  assert.ok(!/~|\bOR\b/.test(countQ.sql), 'no regex or OR join');
  for (const q of queries) assert.ok(!/INSERT|UPDATE|DELETE/i.test(q.sql));
  assert.equal(res.body.periodLabel, 'OCTOBRE 2026');
  assert.equal(res.body.totalConsultations, 10);
  // « CF Moto » and « CFMOTO » are one brand, named as in the brands table.
  assert.deepEqual(res.body.items.map((i) => [i.id, i.label, i.count, i.percentage]), [
    ['cfmoto', 'CFMoto', 6, 60], ['sym', 'SYM', 3, 30], ['zontes', 'Zontes', 1, 10],
  ]);
  assert.deepEqual(Object.keys(res.body.items[0]).sort(), ['count', 'id', 'label', 'percentage']);
  assert.ok(!JSON.stringify(res.body).includes('fingerprint'));
});

test('rankings endpoint: bad input → 400 without touching the database', async () => {
  queries = [];
  for (const q of [
    { kind: 'sales', period: 'today' },
    { kind: 'brands', period: 'today', category: "all' OR 1=1" },
    { kind: 'brands', period: 'reference' },
    { kind: 'brands', period: 'today', timezone: 'UTC' },
  ]) {
    const res = await call(ctrl.getRankings, q);
    assert.equal(res.statusCode, 400, JSON.stringify(q));
  }
  assert.equal(queries.length, 0);
});

test('rankings endpoint: missing analytics table → 503, empty period → no rows', async () => {
  nextResults = [{ rows: SPECS }, { rows: [] }, Object.assign(new Error('relation "page_views" does not exist'), { code: '42P01' })];
  assert.equal((await call(ctrl.getRankings, { kind: 'models', period: 'today' })).statusCode, 503);
  nextResults = [{ rows: SPECS }, { rows: [] }, { rows: [] }];
  const res = await call(ctrl.getRankings, { kind: 'models', period: 'today' });
  assert.deepEqual(res.body.items, []);
  assert.equal(res.body.totalConsultations, 0);
});

test('catalogue endpoint: category required, mapped models, read-only SQL', async () => {
  queries = [];
  assert.equal((await call(ctrl.getCatalog, { category: 'velo' })).statusCode, 400);
  nextResults = [{ rows: [{ id: 'u1', brand: 'SYM', model: 'Jet', year: 2026, category: 'Scooter', engine: {}, dimensions: {} }] }];
  const res = await call(ctrl.getCatalog, { category: 'scooter' });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.models[0].id, 'u1');
  assert.match(queries[0].sql, /^\s*SELECT/);
  assert.match(queries[0].sql, /available_in_tunisia = TRUE/);
});
