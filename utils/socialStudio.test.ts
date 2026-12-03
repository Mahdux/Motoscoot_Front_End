/**
 * Admin › Social Media Studio V3.18 — acceptance rules (front).
 *
 *  1. The typed config is the spec JSON, value for value; every control
 *     default/range comes from it.
 *  2. Locked presets: Statistics ip/fp (note 21, margins 134/77/90/90,
 *     banner 77 %), i34 (note 25, margins 156/72/70/70), Versus tp
 *     (117/130/77/19/114/98/21/80, banner 0/28/76, margins 123/182/126/180),
 *     other Versus formats on the standard preset.
 *  3. State: 14 independent drafts, edits kept across tab / format
 *     switches, no cross-module contamination, manual margins shared by
 *     format, Safe Zones independent per module × format, resets explicit.
 *  4. Versus data: four source combinations, local copy, swap, restore,
 *     same-id refusal, category change, unit normalisation, highlight only
 *     when comparable.
 *  5. Rankings answers that could be exported as fake data are refused.
 *  6. Canvas engine (fake 2D context, approximate Arial metrics): exact
 *     export sizes, no guides unless asked, banner Regular+Bold on one
 *     baseline, note on ≤ 2 lines, blocking errors vs warnings for all
 *     7 formats × 2 modules.
 *  7. Export JSON: versioned, ids kept, no uploaded bytes, no secrets.
 * Fixtures below are FICTIONAL test data.
 *
 * Runner: npm test (tsx --test utils/*.test.ts)
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STUDIO_SPEC } from '../components/admin/socialStudio/studioSpec';
import {
  FORMATS, FORMAT_ORDER, STATS_CONTROLS, VERSUS_CONTROLS, BANNER_CONTROLS, initialStatsDraft,
  initialVersusDraft, initialMargins, type FormatKey,
} from '../components/admin/socialStudio/studioConfig';
import { createInitialState, studioReducer, previousMonth, type StudioState } from '../components/admin/socialStudio/studioState';
import { displaySpec, winner, normalizeCatalog, isComparable, type CatalogModel } from '../components/admin/socialStudio/specValues';
import { validateRanking, rankingParams } from '../components/admin/socialStudio/studioDataContract';
import { drawStats, drawVersus, computeFrame, type Ctx } from '../components/admin/socialStudio/canvasEngine';
import { buildExportJson, exportBaseName } from '../components/admin/socialStudio/studioExport';

/* ---------------- 1. spec parity ---------------- */

test('typed config equals the spec JSON', () => {
  const json = JSON.parse(readFileSync(new URL('../components/admin/socialStudio/spec/moto-scoot-social-media-studio-v3.18.spec.json', import.meta.url), 'utf8'));
  assert.deepEqual(JSON.parse(JSON.stringify(STUDIO_SPEC)), json);
  for (const d of STATS_CONTROLS) assert.equal(d.default, json.statistics.controls[d.key].default);
  for (const d of VERSUS_CONTROLS) assert.deepEqual([d.min, d.max, d.default], [json.versus.controls[d.key].min, json.versus.controls[d.key].max, json.versus.controls[d.key].default]);
  for (const d of BANNER_CONTROLS) assert.equal(d.default, json.banner.controls[d.key].default);
  assert.deepEqual(FORMAT_ORDER.map((f) => [FORMATS[f].width, FORMATS[f].height]), [[1080, 1350], [1080, 1920], [1080, 1350], [1080, 1920], [1080, 1920], [1080, 1920], [1080, 1440]]);
});

/* ---------------- 2. locked presets ---------------- */

test('Statistics presets ip / fp / i34', () => {
  for (const f of ['ip', 'fp'] as FormatKey[]) {
    const d = initialStatsDraft(f);
    assert.equal(d.composition.controls.rNoteSize, 21);
    assert.equal(d.safe, false);
    assert.deepEqual([d.banner.inter, d.banner.pad, d.banner.fs], [10, 18, 77]);
    assert.deepEqual(initialMargins(f), { top: 134, bottom: 77, left: 90, right: 90 });
    assert.deepEqual(d.composition.controls, { rTitle: 91, rLogo: 100, rPeriodGap: 105, rGap: 12, rRadius: 18, rBrandNames: 75, rModelNames: 100, rValues: 100, rNoteSize: 21, rNoteGap: 66, rNoteFooterGap: 0 });
  }
  const i34 = initialStatsDraft('i34');
  assert.equal(i34.composition.controls.rNoteSize, 25);
  assert.equal(i34.safe, false);
  assert.equal(i34.banner.fs, 77);
  assert.deepEqual(initialMargins('i34'), { top: 156, bottom: 72, left: 70, right: 70 });
  for (const f of ['is', 'fs', 'tp', 'ts'] as FormatKey[]) assert.equal(initialStatsDraft(f).safe, true);
});

test('Versus presets: TikTok Post and the standard one', () => {
  const tp = initialVersusDraft('tp');
  assert.deepEqual(Object.values(tp.composition.controls), [117, 130, 77, 19, 114, 98, 21, 80]);
  assert.deepEqual([tp.banner.inter, tp.banner.pad, tp.banner.fs], [0, 28, 76]);
  assert.equal(tp.safe, false);
  assert.deepEqual(initialMargins('tp'), { top: 123, bottom: 182, left: 126, right: 180 });
  for (const f of ['ip', 'fp', 'is', 'fs', 'ts', 'i34'] as FormatKey[]) {
    const d = initialVersusDraft(f);
    assert.deepEqual(Object.values(d.composition.controls), [96, 112, 77, 13, 88, 82, 21, 33]);
    assert.deepEqual([d.banner.inter, d.banner.pad, d.banner.fs], [0, 18, 82]);
    assert.equal(d.safe, true);
  }
});

/* ---------------- 3. state isolation ---------------- */

const NOW = new Date('2026-12-03T09:00:00Z');
const run = (s: StudioState, ...actions: Parameters<typeof studioReducer>[1][]) => actions.reduce(studioReducer, s);

test('initial state: last month, Statistics on Instagram 4:5, 14 separate drafts', () => {
  const s = createInitialState(NOW);
  assert.equal(s.statsFilter.period, 'last_month');
  assert.equal(previousMonth(NOW), '2026-11');
  assert.equal(previousMonth(new Date('2026-01-10T12:00:00Z')), '2025-12');
  assert.equal(s.module, 'stats');
  assert.equal(s.format, 'ip');
  assert.notEqual(s.drafts.stats.ip, s.drafts.stats.fp);
  assert.notEqual(s.drafts.stats.ip.banner, s.drafts.versus.ip.banner);
});

test('edits survive tab and format switches, without contamination', () => {
  let s = createInitialState(NOW);
  s = run(s,
    { type: 'setStatsControl', key: 'rGap', value: 20 },
    { type: 'setBanner', patch: { fs: 100, line1: 'STATS' } },
    { type: 'setModule', module: 'versus' },
    { type: 'setFormat', format: 'tp' },
    { type: 'setBanner', patch: { pad: 10 } },
    { type: 'setVersusControl', key: 'photo', value: 70 },
    { type: 'setFormat', format: 'ip' },
    { type: 'setModule', module: 'stats' },
  );
  assert.equal(s.drafts.stats.ip.composition.controls.rGap, 20);
  assert.equal(s.drafts.stats.ip.banner.fs, 100);
  assert.equal(s.drafts.versus.ip.banner.fs, 82, 'Versus banner untouched by Statistics');
  assert.equal(s.drafts.versus.ip.banner.line1, 'TOUS LES MODÈLES SUR');
  assert.equal(s.drafts.versus.tp.banner.pad, 10);
  assert.equal(s.drafts.versus.tp.composition.controls.photo, 70);
  assert.equal(s.drafts.stats.tp.banner.pad, 18, 'Statistics tp untouched');
  assert.equal(s.drafts.versus.fs.composition.controls.photo, 112, 'other formats keep the standard preset');
  assert.equal(s.drafts.stats.fp.composition.controls.rGap, 12);
});

test('manual margins shared by format; Safe Zones per module × format', () => {
  let s = createInitialState(NOW);
  s = run(s,
    { type: 'setMargin', key: 'top', value: 200 },
    { type: 'setSafe', safe: true },
    { type: 'setModule', module: 'versus' },
  );
  assert.equal(s.margins.ip.top, 200, 'Versus ip sees the same manual margins');
  assert.equal(s.drafts.versus.ip.safe, true);
  assert.equal(s.drafts.stats.ip.safe, true);
  s = run(s, { type: 'setSafe', safe: false });
  assert.equal(s.drafts.versus.ip.safe, false);
  assert.equal(s.drafts.stats.ip.safe, true, 'independent switch');
  assert.equal(s.margins.fp.top, 134, 'other format keeps its margins');
  s = run(s, { type: 'setMargin', key: 'left', value: 999 });
  assert.equal(s.margins.ip.left, 400, 'clamped to the control range');
});

test('resets: preset of one couple, margins explicitly, everything explicitly', () => {
  let s = run(createInitialState(NOW),
    { type: 'setStatsControl', key: 'rGap', value: 3 },
    { type: 'setMargin', key: 'top', value: 10 },
    { type: 'setFormat', format: 'fp' },
    { type: 'setStatsControl', key: 'rGap', value: 4 },
    { type: 'setFormat', format: 'ip' },
    { type: 'resetPreset' },
  );
  assert.equal(s.drafts.stats.ip.composition.controls.rGap, 12);
  assert.equal(s.margins.ip.top, 10, 'preset reset keeps shared margins');
  assert.equal(s.drafts.stats.fp.composition.controls.rGap, 4);
  s = run(s, { type: 'resetMargins' });
  assert.equal(s.margins.ip.top, 134);
  s = run(s, { type: 'setStatsFilter', patch: { kind: 'models' } }, { type: 'resetAll' });
  assert.equal(s.drafts.stats.fp.composition.controls.rGap, 12);
  assert.equal(s.statsFilter.kind, 'models', 'data choices kept');
});

const model = (id: string, over: Partial<CatalogModel> = {}): CatalogModel => ({
  id, brand: 'TestBrand', model: `Model ${id}`, year: '2026', category: 'SCOOTER', image: `/uploads/${id}.webp`,
  specs: { cc: 125, power_ch: 12.2, torque_nm: 11.2, weight_kg: 132, fuel_l_100km: 2.2, price_tnd: 10500 },
  weight_basis: 'ordre de marche', fuel_protocol: 'WMTC 3', price_basis: 'prix_neuf_moto_scoot_tnd', updated_at: null,
  ...over,
});

test('Versus sources: catalogue, manual copy, blank, restore, swap, same id, category', () => {
  const A = model('a');
  const B = model('b', { specs: { cc: 125, power_ch: 14.5, torque_nm: 12.4, weight_kg: 139, fuel_l_100km: 2.5, price_tnd: 11900 } });
  let s = run(createInitialState(NOW), { type: 'selectModel', side: 0, model: A }, { type: 'selectModel', side: 1, model: A });
  assert.equal(s.versus.sides[1].catalogId, null, 'same fiche twice is refused');
  s = run(s, { type: 'selectModel', side: 1, model: B });
  assert.equal(s.versus.sides[0].fields.specs.price_tnd, '10 500');
  assert.equal(s.versus.sides[0].fields.name, 'TestBrand Model a');
  // Catalogue fields are read-only.
  s = run(s, { type: 'setSideSpec', side: 0, key: 'cc', value: '999' });
  assert.equal(s.versus.sides[0].fields.specs.cc, '125');
  // Manual copy, edited, never touches the record.
  s = run(s, { type: 'setSideMode', side: 0, mode: 'manual' }, { type: 'setSideSpec', side: 0, key: 'cc', value: '150 cm³' });
  assert.equal(s.versus.sides[0].fields.specs.cc, '150 cm³');
  assert.equal(A.specs.cc, 125);
  assert.equal(s.versus.sides[0].record?.id, 'a');
  // Back to catalogue keeps the manual draft; restore brings it back.
  s = run(s, { type: 'setSideMode', side: 0, mode: 'catalog' });
  assert.equal(s.versus.manualDrafts[0]?.specs.cc, '150 cm³');
  s = run(s, { type: 'setSideMode', side: 0, mode: 'manual' });
  assert.equal(s.versus.sides[0].fields.specs.cc, '150 cm³');
  s = run(s, { type: 'blankSide', side: 0 });
  assert.equal(s.versus.sides[0].fields.name, '');
  s = run(s, { type: 'restoreDraft', side: 0 });
  assert.equal(s.versus.sides[0].fields.specs.cc, '150 cm³');
  // Swap exchanges everything, drafts included.
  s = run(s, { type: 'swapSides' });
  assert.equal(s.versus.sides[0].catalogId, 'b');
  assert.equal(s.versus.sides[1].mode, 'manual');
  assert.equal(s.versus.manualDrafts[1]?.specs.cc, '150 cm³');
  // Category change clears catalogue choices of the other category.
  s = run(s, { type: 'setVersusCategory', category: 'MOTO' });
  assert.equal(s.versus.sides[0].catalogId, null);
  assert.equal(s.versus.sides[1].mode, 'manual', 'manual side kept');
  // Selection survives a format switch.
  s = run(s, { type: 'setFormat', format: 'tp' });
  assert.equal(s.versus.sides[1].fields.specs.cc, '150 cm³');
});

/* ---------------- 4. units & comparison ---------------- */

test('unit normalisation for display and comparison', () => {
  assert.deepEqual(displaySpec('125 cm3', 'cc'), { v: '125', u: 'cc', n: 125 });
  assert.deepEqual(displaySpec('125 cm³', 'cc'), { v: '125', u: 'cc', n: 125 });
  assert.deepEqual(displaySpec('125 cc', 'cc'), { v: '125', u: 'cc', n: 125 });
  assert.deepEqual(displaySpec('2,2 L/100 km', 'fuel_l_100km'), { v: '2,2', u: 'L/100', n: 2.2 });
  assert.deepEqual(displaySpec('2,2 L/100', 'fuel_l_100km'), { v: '2,2', u: 'L/100', n: 2.2 });
  assert.deepEqual(displaySpec('10 500 DT', 'price_tnd'), { v: '10 500', u: 'DT', n: 10500 });
  assert.deepEqual(displaySpec('', 'power_ch'), { v: 'N.C.', u: '', n: null });
  assert.deepEqual(displaySpec('n.c.', 'power_ch'), { v: 'N.C.', u: '', n: null });
  assert.deepEqual(displaySpec('—', 'torque_nm'), { v: 'N.C.', u: '', n: null });
});

test('highlight only when the comparison is valid', () => {
  const ca = { mode: 'catalog' as const, record: model('a') };
  const cb = { mode: 'catalog' as const, record: model('b') };
  assert.equal(winner('power_ch', '12,2', '14,5', ca, cb), -1);
  assert.equal(winner('torque_nm', '12,4 Nm', '11,2', ca, cb), 1);
  assert.equal(winner('cc', '125', '150', ca, cb), 0, 'cylindrée neutral');
  assert.equal(winner('weight_kg', '132', '139', ca, cb), 1, 'lower weight, same basis');
  assert.equal(winner('price_tnd', '10 500', '11 900', ca, cb), 1);
  assert.equal(winner('power_ch', '12', '12', ca, cb), 0, 'tie');
  assert.equal(winner('power_ch', 'N.C.', '12', ca, cb), 0, 'unknown');
  const dry = { mode: 'catalog' as const, record: model('c', { weight_basis: 'à sec', fuel_protocol: null }) };
  assert.equal(winner('weight_kg', '132', '139', ca, dry), 0, 'different weighing basis');
  assert.equal(winner('fuel_l_100km', '2,2', '2,5', ca, dry), 0, 'unknown protocol');
  const manual = { mode: 'manual' as const, record: model('a') };
  assert.equal(isComparable('price_tnd', manual, cb), false, 'manual data never assumes the same basis');
  assert.equal(winner('power_ch', '15 ch', '12', manual, cb), 1, 'power stays comparable');
});

test('catalogue answer validation', () => {
  const ok = normalizeCatalog({ models: [{ id: 7, brand: 'B', model: 'M', year: 2026, category: 'scooter', image: 'https://www.moto-scoot.tn/uploads/x.webp', specs: { cc: 125, power_ch: null } }] });
  assert.equal(ok[0].id, '7');
  assert.equal(ok[0].category, 'SCOOTER');
  assert.equal(ok[0].specs.price_tnd, null);
  assert.throws(() => normalizeCatalog({ items: [] }));
  assert.throws(() => normalizeCatalog([{ id: 'x', model: 'M', category: 'velo' }]));
  assert.throws(() => normalizeCatalog([{ id: 'x', model: 'M', category: 'MOTO' }, { id: 'x', model: 'N', category: 'MOTO' }]));
  assert.throws(() => normalizeCatalog([{ id: 'x', model: 'M', category: 'MOTO', specs: { cc: -1 } }]));
  assert.throws(() => normalizeCatalog([{ id: 'x', model: 'M', category: 'MOTO', image: 'javascript:alert(1)' }]));
});

/* ---------------- 5. rankings validation ---------------- */

const goodRanking = () => ({
  periodLabel: 'NOVEMBRE 2026', periodStart: '2026-10-31T23:00:00.000Z', periodEndExclusive: '2026-11-30T23:00:00.000Z',
  dataThrough: '2026-11-30T23:00:00.000Z', partial: false, totalConsultations: 200, generatedAt: '2026-12-03T09:00:00.000Z',
  items: [{ id: 'SYM', label: 'SYM', count: 60, percentage: 30 }, { id: 'KTM', label: 'KTM', count: 40, percentage: 20 }],
});

test('rankings: valid answer, Top < 100 % kept as is', () => {
  const r = validateRanking(goodRanking());
  assert.equal(r.items.reduce((a, i) => a + i.percentage, 0), 50);
  assert.deepEqual(validateRanking({ ...goodRanking(), totalConsultations: 0, items: [] }).items, []);
});

test('rankings: incoherent answers are refused', () => {
  const bad = (patch: object) => assert.throws(() => validateRanking({ ...goodRanking(), ...patch }));
  bad({ periodLabel: '' });
  bad({ items: 'x' });
  bad({ periodStart: 'hier' });
  bad({ totalConsultations: -3 });
  bad({ items: [{ id: 'A', label: 'A', count: 10, percentage: 120 }] });
  bad({ items: [{ id: 'A', label: 'A', count: 10, percentage: 50 }] }); // 10/200 ≠ 50 %
  bad({ items: [{ id: 'A', label: 'A', count: 10, percentage: 5 }, { id: 'B', label: 'B', count: 20, percentage: 10 }] }); // unsorted
  bad({ items: Array.from({ length: 11 }, (_, i) => ({ id: `x${i}`, label: 'x', count: 1, percentage: 0.5 })) });
  bad({ totalConsultations: 0 });
  assert.throws(() => validateRanking(null));
});

test('rankings query: month / dates only for their period', () => {
  const base = { kind: 'brands', period: 'last_month', month: '2026-10', from: '2026-10-01', to: '2026-10-31', category: 'all', timezone: 'Africa/Tunis', limit: 10 } as const;
  assert.deepEqual(rankingParams(base), { kind: 'brands', period: 'last_month', category: 'all', timezone: 'Africa/Tunis', limit: '10' });
  assert.equal(rankingParams({ ...base, period: 'specific' }).month, '2026-10');
  assert.equal(rankingParams({ ...base, period: 'custom' }).to, '2026-10-31');
});

/* ---------------- 6. Canvas engine with a fake context ---------------- */

interface Call { op: string; args: unknown[]; font: string; fill: unknown; baseline: string }
function fakeCtx(): Ctx & { calls: Call[] } {
  const calls: Call[] = [];
  const st: any = { font: '10px Arial', fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, textAlign: 'left', textBaseline: 'alphabetic', lineJoin: 'miter', lineCap: 'butt' };
  const size = () => Number(/(\d+(?:\.\d+)?)px/.exec(st.font)?.[1] || 10);
  const weight = () => Number(/^(\d{3})/.exec(st.font)?.[1] || 400);
  const rec = (op: string) => (...args: unknown[]) => { calls.push({ op, args, font: st.font, fill: st.fillStyle, baseline: st.textBaseline }); };
  const stack: any[] = [];
  return Object.assign(st, {
    calls,
    // Approximate Arial: 0.56 em per char, +6 % for bold/black weights.
    measureText: (t: string) => ({ width: String(t).length * size() * (weight() >= 700 ? 0.6 : 0.56) }) as TextMetrics,
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, roundRect() {}, fill: rec('fill'), stroke() {},
    fillRect: rec('fillRect'), strokeRect: rec('strokeRect'), fillText: rec('fillText'), drawImage: rec('drawImage'),
    save() { stack.push({ ...st }); }, restore() { Object.assign(st, stack.pop() || {}); }, translate() {}, scale() {}, setLineDash: rec('setLineDash'),
  });
}

const LOGO = { width: 997, height: 636, naturalWidth: 997, naturalHeight: 636 };
const PHOTO = { width: 800, height: 600, naturalWidth: 800, naturalHeight: 600 };
const RANK_ROWS = [['PEUGEOT', 18.2], ['SYM', 16.4], ['ZONTES', 10.6], ['TEYIN', 9.2], ['QJ MOTOR', 7.1], ['KTM', 6.7], ['SLC', 6.2], ['VOGE', 5.7], ['PIAGGIO', 5.5], ['KYMCO', 5.4]]
  .map(([label, percentage]) => ({ label: String(label), percentage: Number(percentage) })); // fictional fixture

function statsInput(f: FormatKey, over: Partial<Parameters<typeof drawStats>[1]> = {}) {
  const d = initialStatsDraft(f);
  return { format: f, safe: d.safe, margins: initialMargins(f), rtl: false, guides: false, comp: d.composition, banner: d.banner, kind: 'brands' as const, rows: RANK_ROWS, periodLabel: 'OCTOBRE 2026', available: true, logo: LOGO, ...over };
}

function versusInput(f: FormatKey, over: Partial<Parameters<typeof drawVersus>[1]> = {}) {
  const d = initialVersusDraft(f);
  const specs = (v: string[]) => ({ cc: v[0], power_ch: v[1], torque_nm: v[2], weight_kg: v[3], fuel_l_100km: v[4], price_tnd: v[5] });
  return {
    format: f, safe: d.safe, margins: initialMargins(f), rtl: false, guides: false, comp: d.composition, banner: d.banner, category: 'SCOOTER' as const,
    sides: [
      { name: 'URBAN 125', year: '2026', image: PHOTO, imageError: null, specs: specs(['125', '12,2', '11,2', '132', '2,2', '10 500']) },
      { name: 'SPORT 125', year: '2026', image: PHOTO, imageError: null, specs: specs(['125', '14,5', '12,4', '139', '2,5', '11 900']) },
    ] as Parameters<typeof drawVersus>[1]['sides'],
    winners: { cc: 0, power_ch: -1, torque_nm: -1, weight_kg: 1, fuel_l_100km: 1, price_tnd: 1 },
    dataErrors: [], ...over,
  };
}

test('Statistics ip / fp / i34 presets render without blocking error', () => {
  for (const f of ['ip', 'fp', 'i34'] as FormatKey[]) {
    const ctx = fakeCtx();
    const r = drawStats(ctx, statsInput(f));
    assert.deepEqual(r.errors, [], `${f}: ${r.errors.join(' · ')}`);
    assert.deepEqual([r.width, r.height], [1080, FORMATS[f].height]);
    assert.equal(r.info.noteLines, 2);
    assert.equal(r.info.noteFont, f === 'i34' ? 25 : 21);
    assert.ok(Number(r.info.contentEnd) <= Number(r.info.footerTop), 'note above the banner');
    // White background covers the exact canvas.
    assert.deepEqual(ctx.calls[0].args, [0, 0, 1080, FORMATS[f].height]);
    assert.ok(!ctx.calls.some((c) => c.op === 'setLineDash'), 'no guides in export');
    // Logo drawn with its own proportions.
    const logo = ctx.calls.find((c) => c.op === 'drawImage')!;
    const [, , , w, h] = logo.args as number[];
    assert.ok(Math.abs(w / h - 997 / 636) < 1e-9);
  }
});

test('Banner: Regular 400 + Bold 700 on one baseline, same size', () => {
  const ctx = fakeCtx();
  drawStats(ctx, statsInput('ip'));
  const runs = ctx.calls.filter((c) => c.op === 'fillText' && (c.args[0] === 'TOUS LES MODÈLES SUR' || c.args[0] === 'WWW.MOTO-SCOOT.TN'));
  assert.equal(runs.length, 2);
  assert.match(runs[0].font, /^400 /);
  assert.match(runs[1].font, /^700 /);
  assert.equal(runs[0].args[2], runs[1].args[2], 'same baseline');
  assert.equal(runs[0].font.replace(/^\d+/, ''), runs[1].font.replace(/^\d+/, ''), 'same size and family');
  assert.equal(runs[0].baseline, 'alphabetic');
});

test('Statistics: unavailable data, long note and invalid margins block the export', () => {
  assert.ok(drawStats(fakeCtx(), statsInput('ip', { available: false, rows: [] })).errors.includes('Statistiques non disponibles'));
  const long = statsInput('ip');
  long.comp = { ...long.comp, rankNoteText: 'NB : '.concat('texte très long '.repeat(40)) };
  assert.ok(drawStats(fakeCtx(), long).errors.some((e) => e.startsWith('Note trop longue')));
  const tight = statsInput('ip', { margins: { top: 700, bottom: 700, left: 90, right: 90 } });
  assert.ok(drawStats(fakeCtx(), tight).errors[0].startsWith('Marges trop importantes'));
});

test('Manual margins outside the social zone: warning, not an error', () => {
  const r = drawStats(fakeCtx(), statsInput('ip', { margins: { top: 134, bottom: 40, left: 40, right: 90 } }));
  assert.ok(r.warnings.length > 0);
  assert.ok(!r.errors.some((e) => /Safe/.test(e)));
});

test('Guides only when asked', () => {
  const ctx = fakeCtx();
  drawStats(ctx, statsInput('ip', { guides: true }));
  assert.ok(ctx.calls.some((c) => c.op === 'strokeRect'));
});

test('Versus TikTok Post preset and standard formats render cleanly', () => {
  for (const f of ['tp', 'ip', 'fp', 'is', 'fs', 'ts', 'i34'] as FormatKey[]) {
    const ctx = fakeCtx();
    const r = drawVersus(ctx, versusInput(f));
    assert.deepEqual(r.errors, [], `${f}: ${r.errors.join(' · ')}`);
    assert.equal(r.height, FORMATS[f].height);
    // Photos: contained, original ratio.
    const imgs = ctx.calls.filter((c) => c.op === 'drawImage');
    assert.equal(imgs.length, 2);
    for (const c of imgs) { const [, , , w, h] = c.args as number[]; assert.ok(Math.abs(w / h - 4 / 3) < 1e-9); }
  }
});

test('Versus: highlight colour, unit gray, N.C. without unit', () => {
  const ctx = fakeCtx();
  const inp = versusInput('ip');
  inp.sides[0].specs.torque_nm = '';
  drawVersus(ctx, inp);
  const texts = ctx.calls.filter((c) => c.op === 'fillText');
  const v145 = texts.find((c) => c.args[0] === '14,5')!;
  assert.equal(v145.fill, '#C74200');
  assert.equal(texts.find((c) => c.args[0] === '12,2')!.fill, '#171717');
  const units = texts.filter((c) => c.args[0] === 'ch');
  assert.ok(units.every((u) => u.fill === '#555555' && /^500 /.test(u.font)));
  const nc = texts.findIndex((c) => c.args[0] === 'N.C.');
  assert.ok(nc >= 0);
  assert.notEqual(texts[nc + 1]?.args[0], 'Nm', 'no unit after N.C.');
  // Same numeric size both sides of a row.
  const a = texts.find((c) => c.args[0] === '10 500')!;
  const b = texts.find((c) => c.args[0] === '11 900')!;
  assert.equal(a.font, b.font);
});

test('Versus: missing photo, same model, no criterion block the export', () => {
  const noPhoto = versusInput('ip');
  noPhoto.sides[0] = { ...noPhoto.sides[0], image: null, imageError: 'Ajouter une photo du véhicule A' };
  assert.ok(drawVersus(fakeCtx(), noPhoto).errors.includes('Ajouter une photo du véhicule A'));
  assert.ok(drawVersus(fakeCtx(), versusInput('ip', { dataErrors: ['Choisir deux modèles différents'] })).errors.includes('Choisir deux modèles différents'));
  const none = versusInput('ip');
  none.comp = { ...none.comp, enabledSpecs: { cc: false, power_ch: false, torque_nm: false, weight_kg: false, fuel_l_100km: false, price_tnd: false } };
  assert.ok(drawVersus(fakeCtx(), none).errors.includes('Sélectionner au moins un critère'));
});

test('Versus: a catalogue side not chosen yet gives one message, not « Nom requis » on top', () => {
  const unpicked = versusInput('ip');
  unpicked.sides[0] = { ...unpicked.sides[0], name: '', image: null, imageError: 'Choisir un modèle A du catalogue', unselected: true };
  const errors = drawVersus(fakeCtx(), unpicked).errors;
  assert.ok(errors.includes('Choisir un modèle A du catalogue'));
  assert.ok(!errors.includes('Nom du véhicule A requis'));
  // A manual side without a name still needs one.
  const manual = versusInput('ip');
  manual.sides[1] = { ...manual.sides[1], name: '  ' };
  assert.ok(drawVersus(fakeCtx(), manual).errors.includes('Nom du véhicule B requis'));
});

test('7 formats × 2 modules with default presets: report, never a crash', () => {
  const summary: string[] = [];
  for (const f of FORMAT_ORDER) {
    for (const safe of [true, false]) {
      const s = drawStats(fakeCtx(), statsInput(f, { safe }));
      const v = drawVersus(fakeCtx(), versusInput(f, { safe }));
      assert.equal(s.height, FORMATS[f].height);
      assert.equal(v.height, FORMATS[f].height);
      summary.push(`${f}/${safe ? 'safe' : 'manual'}: stats ${s.errors.length} err ${s.warnings.length} warn · versus ${v.errors.length} err ${v.warnings.length} warn`);
    }
  }
  // Visible in the test output, not asserted: vertical Statistics presets are not validated yet.
  console.log(summary.join('\n'));
});

test('Frame: Safe Zones + 12 px, TikTok RTL swaps side margins only', () => {
  const fr = computeFrame('tp', true, initialMargins('tp'), false);
  assert.deepEqual([fr.L, fr.R, fr.T, fr.B], [132, 1080 - 312, 252, 1920 - 672]);
  const rtl = computeFrame('tp', true, initialMargins('tp'), true);
  assert.deepEqual([rtl.L, rtl.R, rtl.T], [312, 1080 - 132, 252]);
  const ig = computeFrame('ip', true, initialMargins('ip'), true);
  assert.equal(ig.L, 77, 'RTL ignored outside TikTok');
  const manual = computeFrame('tp', false, initialMargins('tp'), false, 80);
  assert.deepEqual([manual.L, manual.R, manual.T, manual.B], [126, 900, 203, 1738]);
});

/* ---------------- 7. export ---------------- */

test('export JSON: versioned, source ids, no uploaded bytes, no secrets', () => {
  let s = run(createInitialState(NOW), { type: 'setModule', module: 'versus' }, { type: 'selectModel', side: 0, model: model('a') },
    { type: 'setSideMode', side: 1, mode: 'manual' },
    { type: 'setSideField', side: 1, patch: { name: 'Perso', photo: { src: 'data:image/png;base64,AAAA', origin: 'upload', name: 'p.png', type: 'image/png' } } });
  const json = buildExportJson(s, null, { errors: [], warnings: [] }) as any;
  const text = JSON.stringify(json);
  assert.equal(json.version, '3.18');
  assert.equal(json.module, 'versus');
  assert.equal(json.vehicles[0].catalog_id, 'a');
  assert.equal(json.vehicles[1].source, 'manual');
  assert.equal(json.vehicles[1].photo.embedded, false);
  assert.ok(!text.includes('base64'));
  assert.ok(!/token|password|secret|fingerprint/i.test(text));
  assert.equal(exportBaseName(s, null), 'moto-scoot-versus-ip-testbrand-model-a-vs-perso');
  s = run(s, { type: 'setModule', module: 'stats' });
  const st = buildExportJson(s, validateRanking(goodRanking()), { errors: [], warnings: [] }) as any;
  assert.equal(st.data.total_consultations, 200);
  assert.equal(st.filter.timezone, 'Africa/Tunis');
  assert.equal(exportBaseName(s, validateRanking(goodRanking())), 'moto-scoot-statistics-ip-brands-novembre-2026');
});
