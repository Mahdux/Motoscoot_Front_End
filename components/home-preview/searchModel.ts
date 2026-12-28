import type { NavigationParams, TechSpec, ViewStateName } from '../../types';
import { ccValue, priceValue } from '../../utils/techSpecSort';

/**
 * Rules of the search card on the test page of the new home hero: what a
 * choice keeps, the line under the button, the − / + steps and the page
 * « Rechercher » opens. No React here, every rule is checked in
 * utils/homePreview.test.ts.
 */

/** « En occasion » (listings) or « Neuf » (technical sheets). */
export type Tab = 'used' | 'new';

/** A listing or a technical sheet, reduced to what the card filters on. */
export interface Row {
  type: string;
  brand: string;
  model: string;
  year: number | null;
  price: number | null;
  /** Listings only. */
  governorate?: string;
  city?: string;
  /** Technical sheets only. */
  cc?: number | null;
  slug?: string;
}

/** What the visitor picked. '' and 0 mean « no limit ». */
export interface Choice {
  tab: Tab;
  type: string;
  place: string;
  cc: string;
  brand: string;
  model: string;
  maxPrice: number;
  minYear: number;
}

export const EMPTY_CHOICE: Choice = {
  tab: 'used', type: '', place: '', cc: '', brand: '', model: '', maxPrice: 0, minYear: 0,
};

/** The visitor's position instead of a governorate. */
export const AROUND_ME = 'Autour de moi';

/** Engine sizes. `below` is exclusive: 124.9 and 125.8 cc are both « 125 ». */
export const CC_BANDS = [
  { key: '50', label: '50 cc et moins', from: 0, below: 51 },
  { key: '125', label: '51 à 125 cc', from: 51, below: 126 },
  { key: '300', label: '126 à 300 cc', from: 126, below: 301 },
  { key: '500', label: '301 à 500 cc', from: 301, below: 501 },
  { key: '800', label: '501 à 800 cc', from: 501, below: 801 },
  { key: 'max', label: 'Plus de 800 cc', from: 801, below: Infinity },
];

const same = (a: string | undefined, b: string) =>
  (a ?? '').trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Listings follow GET /api/listings (buildListingFilters in the backend): a
 * model matches when it contains the text, a place matches the governorate or
 * the city, a missing price or year is left out by a limit. The number under
 * the button is then the number the results page shows.
 */
export function matches(row: Row, c: Choice): boolean {
  if (c.type && !same(row.type, c.type)) return false;
  if (c.brand && !same(row.brand, c.brand)) return false;
  if (c.maxPrice && (row.price === null || row.price > c.maxPrice)) return false;
  if (c.minYear && (row.year === null || row.year < c.minYear)) return false;
  if (c.tab === 'new') {
    if (c.model && !same(row.model, c.model)) return false;
    const band = CC_BANDS.find((b) => b.key === c.cc);
    return !band || (row.cc != null && row.cc >= band.from && row.cc < band.below);
  }
  if (c.model && !row.model.toLowerCase().includes(c.model.toLowerCase())) return false;
  return !c.place || c.place === AROUND_ME || same(row.governorate, c.place) || same(row.city, c.place);
}

export const countMatches = (rows: Row[], c: Choice): number =>
  rows.filter((r) => matches(r, c)).length;

/** Distinct names in French order; « SYM » and « Sym » are one name. */
export function distinctNames(names: (string | null | undefined)[]): string[] {
  const seen = new Map<string, string>();
  for (const raw of names) {
    const name = (raw ?? '').trim();
    if (name && !seen.has(name.toLowerCase())) seen.set(name.toLowerCase(), name);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }));
}

/** A brand's models among these rows. */
export const modelsOf = (rows: Row[], brand: string): string[] =>
  distinctNames(rows.filter((r) => same(r.brand, brand)).map((r) => r.model));

const nf = (n: number) => n.toLocaleString('fr-FR');
const plural = (n: number, word: string) => `${nf(n)} ${word}${n > 1 ? 's' : ''}`;

/** « 179 fiches de 27 marques à comparer avant d’acheter ». */
export const sheetsLine = (sheets: number, brands: number): string =>
  `${plural(sheets, 'fiche')} de ${plural(brands, 'marque')} à comparer avant d’acheter`;

/** The line under « Rechercher ». */
export function proofLine(rows: Row[], c: Choice): string {
  if (c.tab === 'used' && c.place === AROUND_ME) return 'Annonces à moins de 50 km, la plus proche en premier';
  const found = rows.filter((r) => matches(r, c));
  const n = found.length;
  if (c.tab === 'new') {
    if (n === 0) return 'Aucune fiche pour ce choix. Enlevez un filtre.';
    if (n === 1) return 'Une seule fiche à lire avant d’acheter';
    return sheetsLine(n, distinctNames(found.map((r) => r.brand)).length);
  }
  if (n === 0) return 'Aucune annonce pour ce choix. Enlevez un filtre.';
  const places = distinctNames(found.map((r) => r.governorate)).length;
  return `${plural(n, 'annonce')}${places ? ` dans ${plural(places, 'gouvernorat')}` : ''} ${n > 1 ? 'sont' : 'est'} en ligne aujourd’hui`;
}

/** Budget and year steps, from the widest to the tightest (0: no limit). */
export const BUDGET_STEPS = [0, 50000, 30000, 20000, 15000, 10000, 5000, 2000];
export const yearSteps = (now = new Date().getFullYear()): number[] =>
  [0, ...[16, 11, 8, 6, 4, 2, 1, 0].map((ago) => now - ago)];

/** The step after `current` (+1: tighter, −1: wider); null at either end. */
export const nextStep = (steps: number[], current: number, by: 1 | -1): number | null =>
  steps[steps.indexOf(current) + by] ?? null;

export interface Target { view: ViewStateName; params: NavigationParams }

/**
 * The page « Rechercher » opens. /annonces reads every filter from its
 * address. The technical-sheet pages read none, so « Neuf » opens the closest
 * page that exists: the only matching sheet, the brand, the 125 scooters
 * guide, else every brand. `sheetBrands`: brands that have a page, known
 * before the sheets themselves have loaded.
 */
export function searchTarget(rows: Row[], c: Choice, sheetBrands: string[] = []): Target {
  if (c.tab === 'used') {
    const around = c.place === AROUND_ME;
    return {
      view: 'search',
      params: {
        type: c.type || undefined,
        brand: c.brand || undefined,
        model: c.model || undefined,
        location: (!around && c.place) || undefined,
        aroundMe: around || undefined,
        maxPrice: c.maxPrice || undefined,
        minYear: c.minYear || undefined,
      },
    };
  }
  const found = rows.filter((r) => matches(r, c));
  if (found.length === 1 && found[0].slug) {
    return { view: 'tech-specs-details', params: { specSlug: found[0].slug } };
  }
  const brands = distinctNames(found.map((r) => r.brand));
  const brand = c.brand ? sheetBrands.find((b) => same(b, c.brand)) : brands.length === 1 ? brands[0] : undefined;
  if (brand) return { view: 'tech-specs-models', params: { brand } };
  if (found.length && c.type === 'Scooter' && c.cc === '125') return { view: 'scooter-125-prices', params: {} };
  return { view: 'tech-specs-brands', params: {} };
}

/** A listing as the API sends it. */
export const listingRow = (l: {
  type?: string; brand?: string; model?: string; year?: number | string | null;
  price?: number | string | null; governorate?: string | null; city?: string | null;
}): Row => ({
  type: l.type ?? '',
  brand: l.brand ?? '',
  model: l.model ?? '',
  year: Number(l.year) || null,
  price: l.price == null || l.price === '' || Number.isNaN(Number(l.price)) ? null : Number(l.price),
  governorate: l.governorate ?? undefined,
  city: l.city ?? undefined,
});

/** The sheets' free-text category (« Maxi-scooter », « Trail routier »…) as one of the card's types. */
export function vehicleType(category?: string): string {
  if (/scoot/i.test(category ?? '')) return 'Scooter';
  if (/quad|atv/i.test(category ?? '')) return 'Quad';
  return 'Moto';
}

export const sheetRow = (s: TechSpec): Row => ({
  type: vehicleType(s.categoryLabel ?? s.category),
  brand: s.brand,
  model: s.model,
  year: s.year || null,
  price: priceValue(s.priceNew),
  cc: ccValue(s.engine?.cc),
  slug: s.slug,
});
