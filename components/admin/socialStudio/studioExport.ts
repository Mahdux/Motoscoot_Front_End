/**
 * Social Media Studio — PNG / JSON export helpers.
 * PNG: drawn again on a fresh canvas at the exact format size, without
 * guides, then canvas.toBlob('image/png'). JSON: versioned settings + the
 * data shown, with source ids; never a token, an analytics event or the
 * bytes of an uploaded photo.
 */
import {
  STUDIO_VERSION, STATS_TEMPLATE, VERSUS_TEMPLATE, FORMATS, initialStatsDraft, initialVersusDraft,
  type FormatKey,
} from './studioConfig';
import type { StudioState, VehicleSide } from './studioState';
import type { RankingResult } from './studioDataContract';

export function slug(s: string): string {
  return String(s || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'sans-titre';
}

export function exportBaseName(state: StudioState, ranking: RankingResult | null): string {
  if (state.module === 'stats') {
    return `moto-scoot-statistics-${state.format}-${slug(`${state.statsFilter.kind} ${ranking?.periodLabel || state.statsFilter.period}`)}`;
  }
  const [a, b] = state.versus.sides;
  return `moto-scoot-versus-${state.format}-${slug(`${a.fields.name} vs ${b.fields.name}`)}`;
}

export function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Le navigateur n’a pas produit de PNG.'))), 'image/png');
    } catch (e) {
      // SecurityError: a cross-origin photo without CORS tainted the canvas.
      reject(new Error('Export impossible : une photo provient d’un autre site sans autorisation CORS. Importez-la manuellement.'));
      void e;
    }
  });
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function vehicleSnapshot(side: VehicleSide) {
  const photo = side.fields.photo;
  return {
    source: side.mode,
    catalog_id: side.mode === 'catalog' ? side.catalogId : null,
    copied_from_catalog_id: side.mode === 'manual' && side.record ? side.record.id : null,
    catalog_updated_at: side.record?.updated_at ?? null,
    bases: side.record ? {
      weight_basis: side.record.weight_basis,
      fuel_protocol: side.record.fuel_protocol,
      price_basis: side.record.price_basis,
    } : null,
    displayed: { name: side.fields.name, year: side.fields.year, specs: { ...side.fields.specs } },
    photo: !photo ? null : photo.origin === 'catalog'
      ? { source: 'catalog', url: photo.src }
      : { source: 'upload', name: photo.name ?? null, type: photo.type ?? null, embedded: false },
  };
}

export function buildExportJson(state: StudioState, ranking: RankingResult | null, report: { errors: string[]; warnings: string[] }) {
  const f: FormatKey = state.format;
  const fmt = FORMATS[f];
  const common = {
    schema: 'moto-scoot-social-media-studio',
    version: STUDIO_VERSION,
    generated_at: new Date().toISOString(),
    format: { key: f, label: fmt.label, width: fmt.width, height: fmt.height },
    margins: { safe_zones: state.drafts[state.module][f].safe, manual_px: { ...state.margins[f] }, tiktok_rtl: state.rtl },
    validation: { errors: report.errors, warnings: report.warnings },
  };
  if (state.module === 'stats') {
    const d = state.drafts.stats[f];
    return {
      ...common,
      module: 'statistics',
      template_version: STATS_TEMPLATE,
      settings: { composition: d.composition, banner: d.banner },
      preset: initialStatsDraft(f),
      filter: { ...state.statsFilter, timezone: 'Africa/Tunis', limit: 10 },
      data: ranking ? {
        metric: 'Consultations des fiches techniques sur Moto-Scoot.tn (pas des ventes ni des parts de marché)',
        period_label: ranking.periodLabel,
        period_start: ranking.periodStart,
        period_end_exclusive: ranking.periodEndExclusive,
        data_through: ranking.dataThrough,
        total_consultations: ranking.totalConsultations,
        generated_at: ranking.generatedAt,
        items: ranking.items.map((i) => ({ id: i.id, label: i.label, count: i.count, percentage: i.percentage })),
      } : null,
    };
  }
  const d = state.drafts.versus[f];
  return {
    ...common,
    module: 'versus',
    template_version: VERSUS_TEMPLATE,
    settings: { composition: d.composition, banner: d.banner },
    preset: initialVersusDraft(f),
    category: state.versus.category,
    vehicles: state.versus.sides.map(vehicleSnapshot),
  };
}
