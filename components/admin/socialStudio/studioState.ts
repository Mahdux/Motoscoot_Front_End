/**
 * Social Media Studio — single source of truth (pure reducer).
 *
 * Scopes (spec state_policy):
 *   - composition, banner and the Safe Zones switch: per module × format.
 *     All 14 drafts are created from the JSON presets up front, each one its
 *     own object, so editing one never leaks into another.
 *   - manual margins: per format, shared by the two studios.
 *   - Statistics filters and the two Versus vehicles: global, kept when the
 *     format or the tab changes.
 * Switching tab or format only changes the pointer (module, format); the
 * outgoing draft is already in the state, the incoming one is read as is,
 * and the component draws once from the new state.
 */
import {
  FORMAT_ORDER, SPEC_KEYS, initialMargins, initialStatsDraft, initialVersusDraft,
  type Banner, type FormatKey, type Margins, type ModuleKey, type RankCategory, type RankKind,
  type RankPeriod, type SpecKey, type StatsComposition, type StatsDraft, type VersusComposition,
  type VersusDraft,
} from './studioConfig';
import { formatSpecNumber, type CatalogModel } from './specValues';

export interface StatsFilter {
  kind: RankKind;
  period: RankPeriod;
  month: string; // YYYY-MM when period = specific
  from: string; // YYYY-MM-DD when period = custom
  to: string;
  category: RankCategory;
}

export interface PhotoRef {
  src: string;
  origin: 'catalog' | 'upload';
  name?: string;
  type?: string;
}

export interface VehicleFields {
  name: string;
  year: string;
  photo: PhotoRef | null;
  specs: Record<SpecKey, string>;
}

export interface VehicleSide {
  mode: 'catalog' | 'manual';
  catalogId: string | null;
  /** Catalogue fiche shown, or the one a manual copy started from. */
  record: CatalogModel | null;
  fields: VehicleFields;
}

export interface VersusData {
  category: 'SCOOTER' | 'MOTO';
  sides: [VehicleSide, VehicleSide];
  manualDrafts: [VehicleFields | null, VehicleFields | null];
}

export interface StudioState {
  module: ModuleKey;
  format: FormatKey;
  drafts: { stats: Record<FormatKey, StatsDraft>; versus: Record<FormatKey, VersusDraft> };
  margins: Record<FormatKey, Margins>;
  rtl: boolean;
  guides: boolean;
  statsFilter: StatsFilter;
  versus: VersusData;
}

export const emptyFields = (): VehicleFields => ({
  name: '',
  year: '',
  photo: null,
  specs: Object.fromEntries(SPEC_KEYS.map((k) => [k, ''])) as Record<SpecKey, string>,
});

const emptySide = (): VehicleSide => ({ mode: 'catalog', catalogId: null, record: null, fields: emptyFields() });

/** Previous calendar month in Tunis, as YYYY-MM. */
export function previousMonth(now = new Date()): string {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Tunis', year: 'numeric', month: '2-digit' }).formatToParts(now);
  const y = Number(p.find((x) => x.type === 'year')!.value);
  const m = Number(p.find((x) => x.type === 'month')!.value);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}

export function createInitialState(now = new Date()): StudioState {
  const month = previousMonth(now);
  const [y, m] = month.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return {
    module: 'stats',
    format: 'ip',
    drafts: {
      stats: Object.fromEntries(FORMAT_ORDER.map((f) => [f, initialStatsDraft(f)])) as Record<FormatKey, StatsDraft>,
      versus: Object.fromEntries(FORMAT_ORDER.map((f) => [f, initialVersusDraft(f)])) as Record<FormatKey, VersusDraft>,
    },
    margins: Object.fromEntries(FORMAT_ORDER.map((f) => [f, initialMargins(f)])) as Record<FormatKey, Margins>,
    rtl: false,
    guides: false,
    statsFilter: {
      kind: 'brands',
      period: 'last_month',
      month,
      from: `${month}-01`,
      to: `${month}-${String(lastDay).padStart(2, '0')}`,
      category: 'all',
    },
    versus: { category: 'SCOOTER', sides: [emptySide(), emptySide()], manualDrafts: [null, null] },
  };
}

export function fieldsFromModel(m: CatalogModel): VehicleFields {
  return {
    name: [m.brand, m.model].filter(Boolean).join(' '),
    year: m.year ?? '',
    photo: m.image ? { src: m.image, origin: 'catalog' } : null,
    specs: Object.fromEntries(SPEC_KEYS.map((k) => [k, formatSpecNumber(m.specs[k], k)])) as Record<SpecKey, string>,
  };
}

export type StudioAction =
  | { type: 'setModule'; module: ModuleKey }
  | { type: 'setFormat'; format: FormatKey }
  | { type: 'setStatsComposition'; patch: Partial<Omit<StatsComposition, 'controls'>> }
  | { type: 'setStatsControl'; key: keyof StatsComposition['controls']; value: number }
  | { type: 'setVersusComposition'; patch: Partial<Omit<VersusComposition, 'controls' | 'enabledSpecs'>> }
  | { type: 'setVersusControl'; key: keyof VersusComposition['controls']; value: number }
  | { type: 'toggleSpec'; key: SpecKey; enabled: boolean }
  | { type: 'setBanner'; patch: Partial<Banner> }
  | { type: 'setSafe'; safe: boolean }
  | { type: 'setMargin'; key: keyof Margins; value: number }
  | { type: 'resetPreset' }
  | { type: 'resetMargins' }
  | { type: 'resetAll' }
  | { type: 'setRtl'; rtl: boolean }
  | { type: 'setGuides'; guides: boolean }
  | { type: 'setStatsFilter'; patch: Partial<StatsFilter> }
  | { type: 'setVersusCategory'; category: 'SCOOTER' | 'MOTO' }
  | { type: 'selectModel'; side: 0 | 1; model: CatalogModel | null }
  | { type: 'setSideMode'; side: 0 | 1; mode: 'catalog' | 'manual' }
  | { type: 'setSideField'; side: 0 | 1; patch: Partial<Omit<VehicleFields, 'specs'>> }
  | { type: 'setSideSpec'; side: 0 | 1; key: SpecKey; value: string }
  | { type: 'blankSide'; side: 0 | 1 }
  | { type: 'restoreDraft'; side: 0 | 1 }
  | { type: 'swapSides' }
  | { type: 'catalogLoaded'; category: 'SCOOTER' | 'MOTO'; models: CatalogModel[] }
  /** "Annuler" after a reset: puts back the state from just before it. */
  | { type: 'restoreState'; state: StudioState };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function updateSide(s: StudioState, i: 0 | 1, fn: (side: VehicleSide) => VehicleSide): StudioState {
  const sides = [...s.versus.sides] as [VehicleSide, VehicleSide];
  sides[i] = fn(sides[i]);
  return { ...s, versus: { ...s.versus, sides } };
}

function setDraft(s: StudioState, i: 0 | 1, fields: VehicleFields | null): StudioState {
  const manualDrafts = [...s.versus.manualDrafts] as VersusData['manualDrafts'];
  manualDrafts[i] = fields;
  return { ...s, versus: { ...s.versus, manualDrafts } };
}

export function studioReducer(s: StudioState, a: StudioAction): StudioState {
  const { module: m, format: f } = s;
  switch (a.type) {
    case 'setModule':
      return a.module === m ? s : { ...s, module: a.module };
    case 'setFormat':
      return a.format === f ? s : { ...s, format: a.format };

    case 'setStatsComposition': {
      const d = s.drafts.stats[f];
      return { ...s, drafts: { ...s.drafts, stats: { ...s.drafts.stats, [f]: { ...d, composition: { ...d.composition, ...a.patch } } } } };
    }
    case 'setStatsControl': {
      const d = s.drafts.stats[f];
      return { ...s, drafts: { ...s.drafts, stats: { ...s.drafts.stats, [f]: { ...d, composition: { ...d.composition, controls: { ...d.composition.controls, [a.key]: a.value } } } } } };
    }
    case 'setVersusComposition': {
      const d = s.drafts.versus[f];
      return { ...s, drafts: { ...s.drafts, versus: { ...s.drafts.versus, [f]: { ...d, composition: { ...d.composition, ...a.patch } } } } };
    }
    case 'setVersusControl': {
      const d = s.drafts.versus[f];
      return { ...s, drafts: { ...s.drafts, versus: { ...s.drafts.versus, [f]: { ...d, composition: { ...d.composition, controls: { ...d.composition.controls, [a.key]: a.value } } } } } };
    }
    case 'toggleSpec': {
      const d = s.drafts.versus[f];
      return { ...s, drafts: { ...s.drafts, versus: { ...s.drafts.versus, [f]: { ...d, composition: { ...d.composition, enabledSpecs: { ...d.composition.enabledSpecs, [a.key]: a.enabled } } } } } };
    }
    case 'setBanner': {
      const d = s.drafts[m][f];
      return { ...s, drafts: { ...s.drafts, [m]: { ...s.drafts[m], [f]: { ...d, banner: { ...d.banner, ...a.patch } } } } };
    }
    case 'setSafe': {
      const d = s.drafts[m][f];
      return { ...s, drafts: { ...s.drafts, [m]: { ...s.drafts[m], [f]: { ...d, safe: a.safe } } } };
    }
    case 'setMargin': {
      const max = a.key === 'top' || a.key === 'bottom' ? 700 : 400;
      return { ...s, margins: { ...s.margins, [f]: { ...s.margins[f], [a.key]: clamp(Math.round(a.value), 0, max) } } };
    }
    case 'resetPreset': {
      // Composition, banner and Safe Zones of this module × format only.
      const fresh = m === 'stats' ? initialStatsDraft(f) : initialVersusDraft(f);
      return { ...s, drafts: { ...s.drafts, [m]: { ...s.drafts[m], [f]: fresh } } };
    }
    case 'resetMargins':
      return { ...s, margins: { ...s.margins, [f]: initialMargins(f) } };
    case 'resetAll': {
      // Explicit global reset: presets, margins and options; data choices
      // (filters, vehicles) stay so the admin does not lose the selection.
      const init = createInitialState();
      return { ...init, module: m, format: f, statsFilter: s.statsFilter, versus: s.versus };
    }
    case 'restoreState':
      return a.state;
    case 'setRtl':
      return { ...s, rtl: a.rtl };
    case 'setGuides':
      return { ...s, guides: a.guides };
    case 'setStatsFilter':
      return { ...s, statsFilter: { ...s.statsFilter, ...a.patch } };

    case 'setVersusCategory': {
      if (a.category === s.versus.category) return s;
      // Catalogue choices of another category are no longer valid.
      const sides = s.versus.sides.map((side) =>
        side.mode === 'catalog' && side.record && side.record.category !== a.category ? emptySide() : side,
      ) as [VehicleSide, VehicleSide];
      return { ...s, versus: { ...s.versus, category: a.category, sides } };
    }
    case 'selectModel': {
      if (!a.model) return updateSide(s, a.side, () => emptySide());
      const other = s.versus.sides[1 - a.side];
      if (other.mode === 'catalog' && other.catalogId === a.model.id) return s; // same fiche twice
      if (a.model.category !== s.versus.category) return s;
      const model = a.model;
      return updateSide(s, a.side, () => ({ mode: 'catalog', catalogId: model.id, record: model, fields: fieldsFromModel(model) }));
    }
    case 'setSideMode': {
      const side = s.versus.sides[a.side];
      if (side.mode === a.mode) return s;
      if (a.mode === 'catalog') {
        // Keep what was typed, so "Restaurer" can bring it back.
        const kept = setDraft(s, a.side, side.fields);
        return updateSide(kept, a.side, () => emptySide());
      }
      // Manual: a local copy of what is displayed (nothing goes back to the site).
      const draft = s.versus.manualDrafts[a.side];
      return updateSide(s, a.side, (cur) => ({
        mode: 'manual',
        catalogId: null,
        record: cur.record,
        fields: cur.record ? { ...cur.fields, specs: { ...cur.fields.specs } } : draft ? { ...draft, specs: { ...draft.specs } } : cur.fields,
      }));
    }
    case 'setSideField':
      if (s.versus.sides[a.side].mode !== 'manual') return s; // catalogue fields are read-only
      return updateSide(s, a.side, (side) => ({ ...side, fields: { ...side.fields, ...a.patch } }));
    case 'setSideSpec':
      if (s.versus.sides[a.side].mode !== 'manual') return s;
      return updateSide(s, a.side, (side) => ({ ...side, fields: { ...side.fields, specs: { ...side.fields.specs, [a.key]: a.value } } }));
    case 'blankSide': {
      const kept = setDraft(s, a.side, s.versus.sides[a.side].fields);
      return updateSide(kept, a.side, () => ({ mode: 'manual', catalogId: null, record: null, fields: emptyFields() }));
    }
    case 'restoreDraft': {
      const draft = s.versus.manualDrafts[a.side];
      if (!draft) return s;
      return updateSide(s, a.side, () => ({ mode: 'manual', catalogId: null, record: null, fields: { ...draft, specs: { ...draft.specs } } }));
    }
    case 'swapSides': {
      const [x, y] = s.versus.sides;
      const [dx, dy] = s.versus.manualDrafts;
      return { ...s, versus: { ...s.versus, sides: [y, x], manualDrafts: [dy, dx] } };
    }
    case 'catalogLoaded': {
      if (a.category !== s.versus.category) return s;
      // A selected fiche that disappeared from the catalogue is cleared;
      // one that is still there is refreshed with the current values.
      const sides = s.versus.sides.map((side) => {
        if (side.mode !== 'catalog' || !side.catalogId) return side;
        const fresh = a.models.find((x) => x.id === side.catalogId);
        return fresh ? { mode: 'catalog', catalogId: fresh.id, record: fresh, fields: fieldsFromModel(fresh) } : emptySide();
      }) as [VehicleSide, VehicleSide];
      return { ...s, versus: { ...s.versus, sides } };
    }
    default:
      return s;
  }
}
