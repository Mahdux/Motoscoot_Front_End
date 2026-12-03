/**
 * Social Media Studio — typed view of the V3.18 spec: formats, control
 * definitions and the initial draft of every module × format.
 */
import { STUDIO_SPEC } from './studioSpec';

export type ModuleKey = 'stats' | 'versus';
export type FormatKey = 'ip' | 'is' | 'fp' | 'fs' | 'tp' | 'ts' | 'i34';
export type SpecKey = 'cc' | 'power_ch' | 'torque_nm' | 'weight_kg' | 'fuel_l_100km' | 'price_tnd';
export type StatsControlKey =
  | 'rTitle' | 'rLogo' | 'rPeriodGap' | 'rGap' | 'rRadius' | 'rBrandNames'
  | 'rModelNames' | 'rValues' | 'rNoteSize' | 'rNoteGap' | 'rNoteFooterGap';
export type VersusControlKey = 'title' | 'photo' | 'vs' | 'gap' | 'val' | 'label' | 'radius' | 'top';
export type BannerControlKey = 'inter' | 'pad' | 'fs';
export type MarginKey = 'top' | 'bottom' | 'left' | 'right';

export interface ControlDef {
  key: string;
  label: string;
  min: number;
  max: number;
  default: number;
  unit: string;
  step: number;
}

export interface Margins { top: number; bottom: number; left: number; right: number }

export interface FormatDef {
  key: FormatKey;
  label: string;
  width: number;
  height: number;
  ratio: string;
  safe: Margins;
  manualDefault: Margins;
}

/** Order of the format picker (same as the prototype). */
export const FORMAT_ORDER: FormatKey[] = ['ip', 'is', 'fp', 'fs', 'tp', 'ts', 'i34'];

const ratioOf = (h: number) => (h === 1920 ? '9:16' : h === 1440 ? '3:4' : '4:5');

export const FORMATS: Record<FormatKey, FormatDef> = Object.fromEntries(
  FORMAT_ORDER.map((k) => {
    const f = STUDIO_SPEC.formats[k];
    return [k, {
      key: k,
      label: f.label,
      width: f.width,
      height: f.height,
      ratio: ratioOf(f.height),
      safe: { ...f.safe_margins },
      manualDefault: { ...f.manual_margins_default },
    }];
  }),
) as Record<FormatKey, FormatDef>;

const toDefs = (o: Record<string, { label: string; min: number; max: number; default: number; unit: string; step: number }>) =>
  Object.entries(o).map(([key, d]) => ({ key, ...d }));

export const STATS_CONTROLS = toDefs(STUDIO_SPEC.statistics.controls) as (ControlDef & { key: StatsControlKey })[];
export const VERSUS_CONTROLS = toDefs(STUDIO_SPEC.versus.controls) as (ControlDef & { key: VersusControlKey })[];
export const BANNER_CONTROLS = toDefs(STUDIO_SPEC.banner.controls) as (ControlDef & { key: BannerControlKey })[];
export const MARGIN_CONTROLS: (ControlDef & { margin: MarginKey })[] = [
  { margin: 'top', ...STUDIO_SPEC.margin_policy.controls.marginTop, key: 'marginTop' },
  { margin: 'bottom', ...STUDIO_SPEC.margin_policy.controls.marginBottom, key: 'marginBottom' },
  { margin: 'left', ...STUDIO_SPEC.margin_policy.controls.marginLeft, key: 'marginLeft' },
  { margin: 'right', ...STUDIO_SPEC.margin_policy.controls.marginRight, key: 'marginRight' },
];

export const SAFE_INNER_PADDING = STUDIO_SPEC.margin_policy.safe_inner_padding;
export const MIN_CONTENT_WIDTH = STUDIO_SPEC.margin_policy.minimum_content_width;
export const MIN_CONTENT_HEIGHT = STUDIO_SPEC.margin_policy.minimum_content_height;

export interface SpecDef {
  key: SpecKey;
  label: string;
  unit: string;
  icon: number;
  comparison: 'neutral' | 'higher' | 'lower_if_same_basis' | 'lower_if_same_protocol';
}
export const SPEC_DEFS: SpecDef[] = STUDIO_SPEC.versus.specs.map((s, i) => ({
  key: s.key as SpecKey,
  label: s.label,
  unit: s.display_unit,
  icon: i,
  comparison: s.comparison as SpecDef['comparison'],
}));
export const SPEC_KEYS = SPEC_DEFS.map((s) => s.key);

export interface Banner {
  footer: boolean;
  footerLayout: 'inline' | 'stacked';
  line1: string;
  line2: string;
  inter: number;
  pad: number;
  fs: number;
}

export interface StatsComposition {
  controls: Record<StatsControlKey, number>;
  rankLogo: boolean;
  rankBars: boolean;
  rankRowBg: boolean;
  rankGray: string;
  rankOrange: string;
  rankDecor: boolean;
  rankNote: boolean;
  rankNoteText: string;
}

export interface VersusComposition {
  controls: Record<VersusControlKey, number>;
  headline: string;
  subtitle: boolean;
  year: boolean;
  highlight: boolean;
  gray: string;
  orange: string;
  rowStyle: 'full' | 'center';
  dividers: boolean;
  decor: boolean;
  enabledSpecs: Record<SpecKey, boolean>;
}

export interface FormatDraft<C> {
  composition: C;
  banner: Banner;
  safe: boolean;
}
export type StatsDraft = FormatDraft<StatsComposition>;
export type VersusDraft = FormatDraft<VersusComposition>;

function banner(c: { inter: number; pad: number; fs: number }): Banner {
  const d = STUDIO_SPEC.banner.defaults;
  return {
    footer: d.footer,
    footerLayout: d.footerLayout as Banner['footerLayout'],
    line1: d.line1,
    line2: d.line2,
    inter: c.inter,
    pad: c.pad,
    fs: c.fs,
  };
}

/** Fresh initial draft of Statistics for a format (never shared). */
export function initialStatsDraft(f: FormatKey): StatsDraft {
  const p = STUDIO_SPEC.statistics.presets[f];
  const d = STUDIO_SPEC.statistics.defaults;
  const controls = Object.fromEntries(STATS_CONTROLS.map((c) => [c.key, (p.controls as Record<string, number>)[c.key]])) as Record<StatsControlKey, number>;
  return {
    safe: p.safe,
    banner: banner(p.controls),
    composition: {
      controls,
      rankLogo: d.rankLogo,
      rankBars: d.rankBars,
      rankRowBg: d.rankRowBg,
      rankGray: d.rankGray,
      rankOrange: d.rankOrange,
      rankDecor: d.rankDecor,
      rankNote: d.rankNote,
      rankNoteText: d.rankNoteText,
    },
  };
}

/** Fresh initial draft of Versus for a format (never shared). */
export function initialVersusDraft(f: FormatKey): VersusDraft {
  const p = STUDIO_SPEC.versus.presets[f];
  const d = STUDIO_SPEC.versus.defaults;
  const controls = Object.fromEntries(VERSUS_CONTROLS.map((c) => [c.key, (p.controls as Record<string, number>)[c.key]])) as Record<VersusControlKey, number>;
  const enabled = d.enabled_spec_keys as readonly string[];
  return {
    safe: p.safe,
    banner: banner(p.controls),
    composition: {
      controls,
      headline: d.headline,
      subtitle: d.subtitle,
      year: d.year,
      highlight: d.highlight,
      gray: d.gray,
      orange: d.orange,
      rowStyle: d.rowStyle as VersusComposition['rowStyle'],
      dividers: d.dividers,
      decor: d.decor,
      enabledSpecs: Object.fromEntries(SPEC_KEYS.map((k) => [k, enabled.includes(k)])) as Record<SpecKey, boolean>,
    },
  };
}

export const initialMargins = (f: FormatKey): Margins => ({ ...FORMATS[f].manualDefault });

/** Statistics presets the commanditaire has not validated graphically. */
export const NON_VALIDATED_STATS_FORMATS = STUDIO_SPEC.statistics.non_validated_formats as readonly FormatKey[];

export type RankKind = 'brands' | 'models';
export type RankCategory = 'all' | 'scooter' | 'moto';
export type RankPeriod =
  | 'today' | 'yesterday' | '7days' | '30days' | '90days' | 'current_week' | 'last_week'
  | 'current_month' | 'last_month' | 'specific' | 'current_year' | 'last_year' | 'custom';

export const PERIOD_LABELS: Record<RankPeriod, string> = {
  today: 'Aujourd’hui',
  yesterday: 'Hier',
  '7days': '7 derniers jours',
  '30days': '30 derniers jours',
  '90days': '90 derniers jours',
  current_week: 'Cette semaine',
  last_week: 'Semaine dernière',
  current_month: 'Ce mois-ci',
  last_month: 'Mois dernier',
  specific: 'Mois spécifique',
  current_year: 'Cette année',
  last_year: 'Année dernière',
  custom: 'Période personnalisée',
};

export const STATS_TITLES = STUDIO_SPEC.statistics.titles;
export const STUDIO_VERSION = STUDIO_SPEC.studio_version;
export const STATS_TEMPLATE = STUDIO_SPEC.statistics.template_version;
export const VERSUS_TEMPLATE = STUDIO_SPEC.versus.template_version;
export const PHOTO_TYPES = STUDIO_SPEC.versus.photos.manual_upload_types as readonly string[];
