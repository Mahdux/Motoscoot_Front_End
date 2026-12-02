// Admin « Marques et modèles les plus consultés » — acceptance rules:
//  1. Displayed shares add up to exactly 100 % (no 99.9 / 100.1).
//  2. The JSON export follows the chosen period and content (brands,
//     every model, or the models of one brand), keeps the top N and puts
//     the rest in « autres » so the visual still adds up to 100 %.
//  3. A brand-models export uses shares inside that brand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roundShares, buildPopularityExport, exportFileName, type CatalogPopularity } from './catalogPopularity';

const sum = (a: number[]) => Math.round(a.reduce((s, v) => s + v, 0) * 10) / 10;

test('rule 1 — shares add up to 100', () => {
  assert.deepEqual(roundShares([1, 1, 1]), [33.4, 33.3, 33.3]);
  assert.equal(sum(roundShares([7, 13, 29, 51, 3, 3])), 100);
  assert.deepEqual(roundShares([0, 0]), [0, 0]);
  assert.deepEqual(roundShares([1], 3), [33.3], 'part of a total: plain rounding');
});

const b = (rank: number, key: string, name: string, views: number) => ({ rank, key, name, views, visitors: views - 1, share: 0, previous_views: 0, evolution: rank === 1 ? 12.5 : ('new' as const) });
const m = (rank: number, brand: string, name: string, views: number) => ({ ...b(rank, `${brand.toLowerCase()}|${name}`, name, views), brand_key: brand.toLowerCase(), brand, share_in_brand: 0 });

const DATA: CatalogPopularity = {
  days: 90, from: '2026-09-04', to: '2026-12-02', data_since: '2025-01-01T00:00:00Z', comparable: true,
  totals: { views: 100, visitors: 80, previous_views: 90, evolution: 11.1, brands: 3, models: 4, brand_views: 100, model_views: 60 },
  brands: [b(1, 'sym', 'SYM', 50), b(2, 'kymco', 'KYMCO', 30), b(3, 'voge', 'Voge', 20)],
  models: [m(1, 'SYM', 'Jet 14', 30), m(2, 'KYMCO', 'Agility 125', 15), m(3, 'SYM', 'Symphony', 10), m(4, 'SYM', 'Orbit', 5)],
};

test('rule 2 — brands export with « autres »', () => {
  const out = buildPopularityExport(DATA, { type: 'brands' }, 2, new Date('2026-12-02T10:00:00Z'));
  assert.equal(out.type, 'marques');
  assert.equal(out.titre, 'Top 2 des marques les plus consultées');
  assert.deepEqual(out.periode, { libelle: 'les 3 derniers mois', duree: '3 mois', jours: 90, du: '2026-09-04', au: '2026-12-02' });
  assert.deepEqual(out.classement.map((r) => [r.rang, r.marque, r.part_pct, r.evolution_pct]), [[1, 'SYM', 50, 12.5], [2, 'KYMCO', 30, 'nouveau']]);
  assert.deepEqual(out.autres, { nombre: 1, part_pct: 20, consultations: 20 });
  assert.equal(out.total_consultations, 100);
});

test('rule 2 — models export names the brand of each model', () => {
  const out = buildPopularityExport(DATA, { type: 'models' }, 10);
  assert.equal(out.autres, null);
  assert.deepEqual(out.classement[0], { rang: 1, marque: 'SYM', modele: 'Jet 14', part_pct: 50, consultations: 30, visiteurs_uniques: 29, evolution_pct: 12.5 });
  assert.equal(sum(out.classement.map((r) => r.part_pct)), 100);
});

test('rule 3 — models of one brand', () => {
  const out = buildPopularityExport(DATA, { type: 'brand-models', brandKey: 'sym' }, 2);
  assert.equal(out.titre, 'Top 2 des modèles SYM les plus consultés');
  assert.equal(out.marque, 'SYM');
  assert.deepEqual(out.classement.map((r) => [r.modele, r.part_pct]), [['Jet 14', 66.7], ['Symphony', 22.2]]);
  assert.equal(out.autres?.part_pct, 11.1);
  assert.equal(exportFileName(DATA, { type: 'brand-models', brandKey: 'sym' }, 'SYM'), 'motoscoot-top-modeles-sym-90j-2026-12-02.json');
});
