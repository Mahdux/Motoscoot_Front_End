/**
 * Versus — spec values: unit normalisation, French display and the rule
 * that decides which side gets the orange highlight.
 *
 * Display units never change stored data: a catalogue value stays the
 * number the API returned, a manual value stays what was typed. Only the
 * drawn text and the comparison number are normalised ("125 cm³" → "125"
 * + unit "cc", "2,2 L/100 km" → "2,2" + "L/100").
 */
import { SPEC_DEFS, type SpecKey } from './studioConfig';

export interface CatalogModel {
  id: string;
  brand: string;
  model: string;
  year: string | null;
  category: 'SCOOTER' | 'MOTO';
  image: string | null;
  specs: Record<SpecKey, number | null>;
  weight_basis: string | null;
  fuel_protocol: string | null;
  price_basis: string | null;
  updated_at: string | null;
}

/** Unit spellings accepted at the end of a typed value, per spec. */
const UNIT_SUFFIX: Record<SpecKey, RegExp> = {
  cc: /\s*(?:cm\s*[³3]|cc)\s*$/i,
  power_ch: /\s*(?:ch|cv)\s*$/i,
  torque_nm: /\s*(?:n\s*[.·]?\s*m)\s*$/i,
  weight_kg: /\s*kg\s*$/i,
  fuel_l_100km: /\s*l\s*\/\s*100(?:\s*km)?\s*$/i,
  price_tnd: /\s*(?:dt|tnd)\s*$/i,
};

const UNKNOWN = /^(n[. ]?c\.?|[—–-]|non renseign[ée]e?)$/i;

export interface DisplayValue { v: string; u: string; n: number | null }

/** Parse a French number ("10 500", "2,2"); null when not a positive number. */
export function parseFrenchNumber(raw: string): number | null {
  const s = String(raw ?? '').trim().replace(/[\s  ]/g, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Text drawn for one value: number part, unit (empty for N.C.), numeric value. */
export function displaySpec(raw: string, key: SpecKey): DisplayValue {
  const unit = SPEC_DEFS.find((d) => d.key === key)!.unit;
  let v = String(raw ?? '').trim().replace(/\s+/g, ' ');
  if (!v || UNKNOWN.test(v)) return { v: 'N.C.', u: '', n: null };
  v = v.replace(UNIT_SUFFIX[key], '').trim();
  if (!v || UNKNOWN.test(v)) return { v: 'N.C.', u: '', n: null };
  return { v, u: unit, n: parseFrenchNumber(v) };
}

/** Catalogue number → field text (grouping only for prices, ≤ 3 decimals). */
export function formatSpecNumber(v: number | null, key: SpecKey): string {
  if (v == null) return '';
  return new Intl.NumberFormat('fr-FR', { useGrouping: key === 'price_tnd', maximumFractionDigits: 3 })
    .format(v)
    .replace(/[  ]/g, ' ');
}

export interface SideForCompare {
  mode: 'catalog' | 'manual';
  record: CatalogModel | null;
}

const BASIS: Partial<Record<SpecKey, keyof CatalogModel>> = {
  weight_kg: 'weight_basis',
  fuel_l_100km: 'fuel_protocol',
  price_tnd: 'price_basis',
};

/**
 * Can the two values of this criterion be ranked at all?
 * - cylindrée: never (neutral);
 * - power, torque: yes;
 * - weight / consumption / price: only two catalogue fiches whose basis
 *   (weighing, test protocol, price kind) is known and identical. Manual
 *   data never lets us assume the same basis.
 */
export function isComparable(key: SpecKey, a: SideForCompare, b: SideForCompare): boolean {
  const def = SPEC_DEFS.find((d) => d.key === key)!;
  if (def.comparison === 'neutral') return false;
  if (def.comparison === 'higher') return true;
  if (a.mode !== 'catalog' || b.mode !== 'catalog' || !a.record || !b.record) return false;
  const field = BASIS[key]!;
  const ba = a.record[field];
  const bb = b.record[field];
  return Boolean(ba) && ba === bb;
}

/** +1 = A highlighted, -1 = B highlighted, 0 = neutral. */
export function winner(key: SpecKey, rawA: string, rawB: string, a: SideForCompare, b: SideForCompare): number {
  const na = displaySpec(rawA, key).n;
  const nb = displaySpec(rawB, key).n;
  if (na == null || nb == null || na === nb) return 0;
  if (!isComparable(key, a, b)) return 0;
  const def = SPEC_DEFS.find((d) => d.key === key)!;
  return def.comparison === 'higher' ? Math.sign(na - nb) : Math.sign(nb - na);
}

/** Validate & normalise the catalogue answer (one adapter, one place). */
export function normalizeCatalog(raw: unknown): CatalogModel[] {
  const list = Array.isArray(raw) ? raw : (raw as { models?: unknown })?.models;
  if (!Array.isArray(list)) throw new Error('Réponse catalogue invalide : tableau « models » attendu.');
  const seen = new Set<string>();
  return list.map((m: any, i: number) => {
    const id = m?.id == null ? '' : String(m.id).trim();
    const cat = /scoot/i.test(String(m?.category ?? '')) ? 'SCOOTER' : /^(moto|motorcycle)$/i.test(String(m?.category ?? '')) ? 'MOTO' : null;
    if (!id || !String(m?.model ?? '').trim() || !cat) throw new Error(`Fiche ${i + 1} : id, modèle et catégorie scooter/moto requis.`);
    if (seen.has(id)) throw new Error(`Identifiant dupliqué : ${id}`);
    seen.add(id);
    const specs = {} as Record<SpecKey, number | null>;
    for (const d of SPEC_DEFS) {
      const v = m?.specs?.[d.key];
      if (v === null || v === undefined || v === '') { specs[d.key] = null; continue; }
      const n = typeof v === 'number' ? v : parseFrenchNumber(String(v));
      if (n == null || !Number.isFinite(n) || n <= 0) throw new Error(`Fiche ${id} : ${d.key} doit être positif ou null.`);
      specs[d.key] = n;
    }
    const image = m?.image ? String(m.image) : null;
    if (image && !/^(https?:\/\/|\/)/i.test(image)) throw new Error(`URL photo non prise en charge : ${id}`);
    return {
      id,
      brand: String(m.brand ?? '').trim(),
      model: String(m.model).trim(),
      year: m.year == null || m.year === '' ? null : String(m.year),
      category: cat,
      image,
      specs,
      weight_basis: m.weight_basis || null,
      fuel_protocol: m.fuel_protocol || null,
      price_basis: m.price_basis || null,
      updated_at: m.updated_at || null,
    };
  });
}
