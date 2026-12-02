/**
 * Admin « Marques et modèles les plus consultés » (Audience tab): periods,
 * share rounding and the JSON export (to be replaced later by a social-media export studio).
 * Data: GET /api/admin/catalog-popularity (BackendNodeJs/src/services/catalogPopularity.js).
 */

export type Evolution = number | 'new' | null;

export interface PopularityBrand {
  rank: number;
  key: string;
  name: string;
  views: number;
  visitors: number;
  share: number;
  previous_views: number;
  evolution: Evolution;
}

export interface PopularityModel extends PopularityBrand {
  brand_key: string;
  brand: string;
  share_in_brand: number;
}

export interface CatalogPopularity {
  days: number;
  from: string;
  to: string;
  data_since: string | null;
  comparable: boolean;
  totals: {
    views: number;
    visitors: number;
    previous_views: number;
    evolution: Evolution;
    brands: number;
    models: number;
    brand_views: number;
    model_views: number;
  };
  brands: PopularityBrand[];
  models: PopularityModel[];
}

export const POPULARITY_PERIODS: { value: number; label: string; long: string }[] = [
  { value: 7, label: '1 sem.', long: 'la dernière semaine' },
  { value: 30, label: '1 mois', long: 'le dernier mois' },
  { value: 90, label: '3 mois', long: 'les 3 derniers mois' },
  { value: 180, label: '6 mois', long: 'les 6 derniers mois' },
  { value: 365, label: '1 an', long: 'la dernière année' },
];

export const periodLong = (days: number) =>
  POPULARITY_PERIODS.find((p) => p.value === days)?.long ?? `les ${days} derniers jours`;

/**
 * Shares in % with one decimal that add up to exactly 100 (largest
 * remainder): plain rounding makes « 33.3 + 33.3 + 33.3 = 99.9 ».
 */
export function roundShares(values: number[], total = values.reduce((s, v) => s + v, 0)): number[] {
  if (total <= 0) return values.map(() => 0);
  // A part of the total only (no « autres »): plain rounding.
  if (values.reduce((s, v) => s + v, 0) !== total) return values.map((v) => Math.round((v / total) * 1000) / 10);
  const exact = values.map((v) => (v / total) * 1000);
  const floors = exact.map(Math.floor);
  let left = 1000 - floors.reduce((s, v) => s + v, 0);
  const order = exact.map((e, i) => [e - floors[i], i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (const [, i] of order) {
    if (left <= 0) break;
    floors[i] += 1;
    left -= 1;
  }
  return floors.map((f) => f / 10);
}

export const fmtShare = (v: number) => `${v.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;

const fmtDay = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
};

export const periodRange = (data: Pick<CatalogPopularity, 'from' | 'to'>) => `du ${fmtDay(data.from)} au ${fmtDay(data.to)}`;

/** What the export contains. */
export type ExportKind = { type: 'brands' } | { type: 'models' } | { type: 'brand-models'; brandKey: string };

const evolutionOut = (e: Evolution) => (e === 'new' ? 'nouveau' : e);

/** JSON of the ranking (for a visual): top N with shares that add up to 100 % with « autres ». */
export function buildPopularityExport(data: CatalogPopularity, kind: ExportKind, top = 10, now = new Date()) {
  const label = POPULARITY_PERIODS.find((p) => p.value === data.days)?.label ?? `${data.days} j`;
  const periode = {
    libelle: periodLong(data.days),
    duree: label,
    jours: data.days,
    du: data.from,
    au: data.to,
  };
  const common = {
    site: 'moto-scoot.tn',
    source: 'Fiches techniques moto et scooter de moto-scoot.tn',
    periode,
    mesure: 'Part des consultations : un visiteur est compté une fois par jour pour une même marque ou un même modèle.',
    comparaison: data.comparable ? `évolution comparée aux ${data.days} jours précédents (en %)` : null,
  };

  let rows: (PopularityBrand | PopularityModel)[];
  let titre: string;
  let brandName: string | undefined;
  if (kind.type === 'brands') {
    rows = data.brands;
    titre = `Top ${Math.min(top, rows.length)} des marques les plus consultées`;
  } else if (kind.type === 'models') {
    rows = data.models;
    titre = `Top ${Math.min(top, rows.length)} des modèles les plus consultés`;
  } else {
    const ofBrand = data.models.filter((m) => m.brand_key === kind.brandKey);
    rows = ofBrand;
    brandName = ofBrand[0]?.brand ?? data.brands.find((b) => b.key === kind.brandKey)?.name ?? kind.brandKey;
    titre = `Top ${Math.min(top, rows.length)} des modèles ${brandName} les plus consultés`;
  }

  const total = rows.reduce((s, r) => s + r.views, 0);
  const head = rows.slice(0, top);
  const rest = rows.slice(top);
  const restViews = rest.reduce((s, r) => s + r.views, 0);
  const shares = roundShares([...head.map((r) => r.views), ...(rest.length ? [restViews] : [])], total);

  type Line = { rang: number; marque?: string; modele?: string; part_pct: number; consultations: number; visiteurs_uniques: number; evolution_pct: number | string | null };
  const classement: Line[] = head.map((r, i) => {
    const base: Pick<Line, 'rang' | 'marque' | 'modele'> = { rang: i + 1 };
    if ('brand_key' in r) {
      if (kind.type === 'models') base.marque = r.brand;
      base.modele = r.name;
    } else {
      base.marque = r.name;
    }
    return {
      ...base,
      part_pct: shares[i],
      consultations: r.views,
      visiteurs_uniques: r.visitors,
      evolution_pct: evolutionOut(r.evolution),
    };
  });

  return {
    ...common,
    titre,
    sous_titre: `${label.replace('sem.', 'semaine')} · ${periodRange(data)}`,
    type: kind.type === 'brands' ? 'marques' : 'modeles',
    ...(brandName ? { marque: brandName } : {}),
    total_consultations: total,
    nombre_total: rows.length,
    classement,
    autres: rest.length
      ? { nombre: rest.length, part_pct: shares[shares.length - 1], consultations: restViews }
      : null,
    genere_le: now.toISOString(),
  };
}

export function exportFileName(data: CatalogPopularity, kind: ExportKind, brandName?: string): string {
  const what = kind.type === 'brands' ? 'marques' : kind.type === 'models' ? 'modeles' : `modeles-${(brandName || kind.brandKey).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return `motoscoot-top-${what}-${data.days}j-${data.to}.json`;
}
