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
 *   3. Top 10: grouped by stable id (fiche id / normalised brand), sorted by
 *      consultations then id, percentage = group / total of the WHOLE
 *      eligible scope (never renormalised), < 10 groups stay < 10, a zero
 *      total gives no row.
 *   4. Catalogue: figures parsed in the displayed unit only, null when the
 *      unit is missing (no kW → ch conversion), measurement bases kept,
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
const { mapCatalogRow, numberWithUnit } = require('../src/utils/studioCatalog');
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

const fixture = [ // FICTIONAL test data
  { id: 'a1', brand: 'SYM', model: 'Symphony ST 125', year: 2026, count: 30 },
  { id: 'a2', brand: 'sym ', model: 'Jet 14', year: 2026, count: 10 },
  { id: 'b1', brand: 'Peugeot', model: 'Django 125', year: 2026, count: 25 },
  { id: 'c1', brand: 'Zontes', model: '368G', year: 2026, count: 25 },
  ...Array.from({ length: 10 }, (_, i) => ({ id: `z${i}`, brand: `Brand${i}`, model: `M${i}`, year: 2026, count: 1 })),
];

test('ranking: brands aggregate their models, total before the Top 10', () => {
  const r = buildRanking(fixture, { kind: 'brands' });
  assert.equal(r.totalConsultations, 100);
  assert.equal(r.groupsCount, 13);
  assert.equal(r.items.length, 10);
  assert.deepEqual(r.items.slice(0, 3).map((i) => [i.id, i.count]), [['SYM', 40], ['PEUGEOT', 25], ['ZONTES', 25]]);
  assert.equal(r.items[0].percentage, 40);
  const sum = r.items.reduce((a, i) => a + i.percentage, 0);
  assert.ok(sum < 100, 'Top 10 is not renormalised');
  assert.equal(sum, 97);
  // Tie Peugeot / Zontes broken by id; Brand0..Brand6 then by id.
  assert.deepEqual(r.items.slice(3).map((i) => i.id), ['BRAND0', 'BRAND1', 'BRAND2', 'BRAND3', 'BRAND4', 'BRAND5', 'BRAND6']);
});

test('ranking: models by fiche id, fewer than 10 groups, zero total', () => {
  const r = buildRanking(fixture.slice(0, 3), { kind: 'models' });
  assert.equal(r.items.length, 3);
  assert.equal(r.items[0].label, 'SYM Symphony ST 125');
  assert.equal(r.totalConsultations, 65);
  assert.ok(Math.abs(r.items[0].percentage - 46.1538) < 0.001);
  assert.deepEqual(buildRanking([{ id: 'x', brand: 'A', model: 'B', count: 0 }], { kind: 'models' }).items, []);
  assert.throws(() => buildRanking([{ id: 'x', brand: 'A', count: -1 }], { kind: 'models' }));
  const dup = buildRanking([
    { id: '1', brand: 'SYM', model: 'Jet 14', year: 2025, count: 3 },
    { id: '2', brand: 'SYM', model: 'Jet 14', year: 2026, count: 2 },
  ], { kind: 'models' });
  assert.deepEqual(dup.items.map((i) => i.label), ['SYM Jet 14 2025', 'SYM Jet 14 2026']);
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

test('rankings endpoint: parameters only, aggregates only, no-store', async () => {
  queries = [];
  nextResults = [{ rows: fixture }];
  const res = await call(ctrl.getRankings, { kind: 'brands', period: 'specific', month: '2026-10', category: 'scooter' });
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers['Cache-Control'], 'no-store');
  assert.equal(queries.length, 1);
  const { sql, params } = queries[0];
  assert.deepEqual(params, ['2026-09-30T23:00:00.000Z', '2026-10-31T23:00:00.000Z']);
  assert.match(sql, /view_name = 'tech-specs-details'/);
  assert.match(sql, /available_in_tunisia = TRUE/);
  assert.match(sql, /ILIKE '%scooter%'/);
  assert.ok(!/INSERT|UPDATE|DELETE/i.test(sql));
  assert.equal(res.body.periodLabel, 'OCTOBRE 2026');
  assert.equal(res.body.totalConsultations, 100);
  assert.equal(res.body.items.length, 10);
  const keys = Object.keys(res.body.items[0]).sort();
  assert.deepEqual(keys, ['count', 'id', 'label', 'percentage']);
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
  nextResults = [Object.assign(new Error('relation "page_views" does not exist'), { code: '42P01' })];
  assert.equal((await call(ctrl.getRankings, { kind: 'models', period: 'today' })).statusCode, 503);
  nextResults = [{ rows: [] }];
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
