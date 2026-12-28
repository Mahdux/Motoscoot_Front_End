import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, Disc, Gauge, MapPin, Minus, Motorbike, Navigation, Plus, Tag, type LucideIcon } from 'lucide-react';
import { ChoiceSheet } from '../search/ChoiceSheet';
import { useGovernorates, useVehicleCategories } from '../../hooks/useReferenceData';
import { useTechSpecsBrandRows } from '../../hooks/useTechSpecs';
import { governoratesList } from '../../constants/reference';
import { analytics } from '../../src/lib/posthog';
import { getUrlFromState } from '../../utils/urlUtils';
import { useListingRows, useSheetRows } from './useSearchRows';
import {
  AROUND_ME, BUDGET_STEPS, CC_BANDS, EMPTY_CHOICE, countMatches, distinctNames, modelsOf,
  nextStep, proofLine, searchTarget, sheetsLine, yearSteps, type Choice, type Tab,
} from './searchModel';

const VEHICLE_TYPES = ['Moto', 'Scooter', 'Quad', 'Accessoires'];
const YEAR_STEPS = yearSteps();

const isMenu = () => window.matchMedia('(min-width: 768px)').matches;
const hasMouse = () => window.matchMedia('(pointer: fine)').matches;
/** The open choice list: components/search/ChoiceSheet.tsx draws it in document.body. */
const openList = () => document.querySelector<HTMLElement>('[data-searchbar-sheet]:not([data-state="closed"])');

// Same rows as the home search bar (components/search/SearchBar.tsx).
const ROW = 'w-full text-left px-4 py-2.5 text-[14px] font-medium transition-colors flex items-center justify-between gap-2';
const ROW_TONE = {
  picked: 'bg-primary-50 text-primary-700 font-semibold',
  empty: 'text-gray-500 hover:bg-gray-50',
  normal: 'text-gray-900 hover:bg-gray-50',
};

interface OptionProps {
  picked?: boolean;
  /** How many listings or sheets this choice would show. */
  count?: number;
  onPick: () => void;
  children: React.ReactNode;
}

const Option: React.FC<OptionProps> = ({ picked = false, count, onPick, children }) => (
  <button
    type="button"
    role="option"
    aria-selected={picked}
    onClick={onPick}
    className={`${ROW} ${ROW_TONE[picked ? 'picked' : count === 0 ? 'empty' : 'normal']}`}
  >
    <span className="flex items-center gap-2 min-w-0 truncate">{children}</span>
    {count !== undefined && <span className="text-[12px] font-medium text-gray-500 tabular-nums">{count.toLocaleString('fr-FR')}</span>}
  </button>
);

/**
 * Mounted with the choices. The shared list moves the focus into itself on
 * phones only: as a menu, the keyboard starts on the current choice (or in the
 * search field, already focused with a mouse).
 */
const FocusChoice: React.FC = () => {
  useEffect(() => {
    const list = openList();
    if (!list || !isMenu() || list.contains(document.activeElement)) return;
    const option = list.querySelector<HTMLElement>('[aria-selected="true"]') ?? list.querySelector<HTMLElement>('[role="option"]');
    option?.focus({ preventScroll: true });
    option?.scrollIntoView({ block: 'nearest' });
  }, []);
  return null;
};

interface FieldProps {
  icon: LucideIcon;
  label: string;
  placeholder: string;
  value: string;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  search?: React.ComponentProps<typeof ChoiceSheet>['search'];
  children: React.ReactNode;
}

/** One of the three stacked fields and its list (menu from 768 px, sheet on phones). */
const Field: React.FC<FieldProps> = ({ icon: Icon, label, placeholder, value, open, onOpen, onClose, search, children }) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  // A closed menu gives the keyboard back to its field, unless the visitor has
  // already moved on (phone sheet: components/search/ChoiceSheet.tsx does it).
  useEffect(() => {
    if (!open && wasOpen.current && isMenu()) {
      const { activeElement } = document;
      if (activeElement === document.body || activeElement?.closest('[data-searchbar-sheet]')) {
        buttonRef.current?.focus({ preventScroll: true });
      }
    }
    wasOpen.current = open;
  }, [open]);

  // Keys typed in the list reach here too (React events cross the portal).
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open || !isMenu()) return;
    if (e.key === 'Tab') {
      // Leaves the menu: the browser then moves on from the field.
      buttonRef.current?.focus({ preventScroll: true });
      onClose();
    } else if (e.key.length === 1 && e.key !== ' ' && !e.metaKey && !e.ctrlKey && (e.target as HTMLElement).tagName !== 'INPUT') {
      // A letter goes to the next choice starting with it, as in a native list.
      const options = [...(openList()?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])];
      const from = options.indexOf(document.activeElement as HTMLElement) + 1;
      [...options.slice(from), ...options.slice(0, from)]
        .find((o) => o.textContent?.trim().toLowerCase().startsWith(e.key.toLowerCase()))
        ?.focus();
    }
  };

  return (
    <div ref={boxRef} className="hp-fieldbox" data-open={open || undefined} onKeyDown={onKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        className={`hp-field${value ? ' is-filled' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={value ? `${label} : ${value}` : undefined}
        onClick={open ? onClose : onOpen}
      >
        <Icon size={20} aria-hidden="true" />
        <span>{value || placeholder}</span>
      </button>
      <ChoiceSheet open={open} anchor={boxRef} returnFocus={buttonRef} label={label} onClose={onClose} search={search}>
        <FocusChoice />
        {children}
      </ChoiceSheet>
    </div>
  );
};

interface StepperProps {
  title: string;
  value: string;
  /** Read out after the number (« DT maximum »). */
  unit?: string;
  less: { label: string; to: number | null };
  more: { label: string; to: number | null };
  onStep: (value: number) => void;
}

/** A label over « − value + ». At either end the button stays focusable. */
const Stepper: React.FC<StepperProps> = ({ title, value, unit, less, more, onStep }) => (
  <div className="hp-step" role="group" aria-label={title}>
    <b>{title}</b>
    <div>
      <button type="button" aria-label={less.label} aria-disabled={less.to === null} onClick={() => less.to !== null && onStep(less.to)}>
        <Minus size={18} aria-hidden="true" />
      </button>
      <output>{value}{unit && <span className="sr-only"> {unit}</span>}</output>
      <button type="button" aria-label={more.label} aria-disabled={more.to === null} onClick={() => more.to !== null && onStep(more.to)}>
        <Plus size={18} aria-hidden="true" />
      </button>
    </div>
  </div>
);

type FieldKey = 'type' | 'place' | 'cc' | 'brand';
type Locating = 'idle' | 'loading' | 'refused';
const LOCATING_LABEL: Record<Locating, string> = {
  idle: AROUND_ME,
  loading: 'Localisation…',
  refused: 'Position indisponible, choisissez une ville',
};

export const PreviewSearch: React.FC = () => {
  const [choice, setChoice] = useState<Choice>(EMPTY_CHOICE);
  const [open, setOpen] = useState<FieldKey | null>(null);
  const [query, setQuery] = useState('');
  // The third list has two levels: the brands, then the brand's models.
  const [inModels, setInModels] = useState(false);
  const [locating, setLocating] = useState<Locating>('idle');

  const isNew = choice.tab === 'new';
  const listings = useListingRows();
  const sheets = useSheetRows(isNew);
  const { data: sheetBrandRows = [] } = useTechSpecsBrandRows();
  const { data: categories = VEHICLE_TYPES } = useVehicleCategories();
  const { data: governorates = governoratesList } = useGovernorates();
  const { data: rows, isError } = isNew ? sheets : listings;

  const set = (patch: Partial<Choice>) => setChoice((c) => ({ ...c, ...patch }));
  const close = () => setOpen(null);
  const pick = (patch: Partial<Choice>) => { set(patch); close(); };
  const countFor = (patch: Partial<Choice>) => (rows ? countMatches(rows, { ...choice, ...patch }) : undefined);

  // A press outside closes the menu (a phone sheet has its own scrim).
  useEffect(() => {
    if (!open) return;
    const onPress = (e: PointerEvent) => {
      if (!(e.target as Element).closest('[data-searchbar-sheet], .hp-fieldbox[data-open]')) setOpen(null);
    };
    document.addEventListener('pointerdown', onPress);
    return () => document.removeEventListener('pointerdown', onPress);
  }, [open]);

  // Between brands and models the rows are replaced under the focus: back to
  // the search field with a mouse, to the first row otherwise.
  const showModels = (next: boolean) => {
    setInModels(next);
    setQuery('');
    requestAnimationFrame(() => {
      const list = openList();
      const listbox = list?.querySelector<HTMLElement>('[role="listbox"]');
      if (listbox) listbox.scrollTop = 0;
      list?.querySelector<HTMLElement>(hasMouse() ? 'input' : '[role="option"]')?.focus({ preventScroll: true });
    });
  };

  const openField = (field: FieldKey) => {
    if (field === 'brand') { setQuery(''); setInModels(!!choice.model); }
    setOpen(field);
  };

  const pickBrand = (brand: string) => {
    set({ brand, model: '' });
    if (brand && rows && modelsOf(rows, brand).length > 1) showModels(true);
    else close();
  };

  const changeTab = (tab: Tab) => {
    if (tab === choice.tab) return;
    // A place only exists for a listing, an engine size only for a new model.
    set({ tab, place: '', cc: '', model: '' });
    close();
  };

  const locate = () => {
    if (!navigator.geolocation) { setLocating('refused'); return; }
    setLocating('loading');
    navigator.geolocation.getCurrentPosition(
      () => { setLocating('idle'); pick({ place: AROUND_ME }); },
      () => setLocating('refused'),
      { timeout: 8000 },
    );
  };

  const sheetBrands = useMemo(() => sheetBrandRows.map((b) => b.brand), [sheetBrandRows]);
  const brands = useMemo(
    () => distinctNames([...(listings.data ?? []).map((r) => r.brand), ...sheetBrands]),
    [listings.data, sheetBrands],
  );
  const models = inModels && rows ? modelsOf(rows, choice.brand) : [];
  const typed = query.trim().toLowerCase();
  const shown = (names: string[]) => (typed ? names.filter((n) => n.toLowerCase().includes(typed)) : names);
  const results = shown(inModels ? models : brands);

  const proof = (() => {
    if (rows) return proofLine(rows, choice);
    if (isError) return isNew ? 'Toutes les fiches à comparer avant d’acheter' : 'Les annonces en ligne partout en Tunisie';
    // The totals come first, the sheets themselves a moment later.
    const { type, cc, brand, maxPrice, minYear } = choice;
    if (isNew && sheetBrands.length && !type && !cc && !brand && !maxPrice && !minYear) {
      return sheetsLine(sheetBrandRows.reduce((n, b) => n + (b.modelsCount ?? 0), 0), sheetBrands.length);
    }
    return '';
  })();

  const target = searchTarget(rows ?? [], choice, sheetBrands);
  const onSearch = () => {
    if (isNew) return;
    analytics.capture('listing_search_submitted', {
      category: choice.type || 'all',
      has_brand_filter: Boolean(choice.brand),
      has_model_filter: Boolean(choice.model),
      has_accessory_filter: false,
      has_location_filter: Boolean(choice.place),
      is_nearby_search: choice.place === AROUND_ME,
      has_max_price_filter: Boolean(choice.maxPrice),
      has_min_year_filter: Boolean(choice.minYear),
      hero: 'preview',
    });
  };

  return (
    <div className="hp-card hp-in hp-in--fade" style={{ '--i': 3 } as React.CSSProperties} role="search" aria-label="Trouver une moto ou un scooter">
      <div className="hp-seg" role="group" aria-label="État du véhicule" data-tab={choice.tab}>
        <button type="button" aria-pressed={!isNew} onClick={() => changeTab('used')}>En occasion</button>
        <button type="button" aria-pressed={isNew} onClick={() => changeTab('new')}>Neuf</button>
      </div>

      <div className="hp-fields">
        <Field icon={Disc} label="Catégorie" placeholder="Catégorie (moto, scooter, quad)" value={choice.type}
          open={open === 'type'} onOpen={() => openField('type')} onClose={close}>
          <Option picked={!choice.type} count={countFor({ type: '' })} onPick={() => pick({ type: '' })}>Toutes les catégories</Option>
          {categories.map((type) => (
            <Option key={type} picked={choice.type === type} count={countFor({ type })} onPick={() => pick({ type })}>{type}</Option>
          ))}
        </Field>

        {isNew ? (
          <Field key="cc" icon={Gauge} label="Cylindrée" placeholder="Cylindrée (50, 125, 300)" value={CC_BANDS.find((b) => b.key === choice.cc)?.label ?? ''}
            open={open === 'cc'} onOpen={() => openField('cc')} onClose={close}>
            <Option picked={!choice.cc} count={countFor({ cc: '' })} onPick={() => pick({ cc: '' })}>Toutes les cylindrées</Option>
            {CC_BANDS.map((band) => (
              <Option key={band.key} picked={choice.cc === band.key} count={countFor({ cc: band.key })} onPick={() => pick({ cc: band.key })}>{band.label}</Option>
            ))}
          </Field>
        ) : (
          <Field key="place" icon={MapPin} label="Ville" placeholder="Ville (Tunis, Sousse, Bizerte)" value={choice.place}
            open={open === 'place'} onOpen={() => openField('place')} onClose={close}>
            <Option picked={!choice.place} count={countFor({ place: '' })} onPick={() => pick({ place: '' })}>Toute la Tunisie</Option>
            <Option picked={choice.place === AROUND_ME} onPick={locate}>
              <Navigation size={14} className="shrink-0 fill-current text-primary-700" aria-hidden="true" />{LOCATING_LABEL[locating]}
            </Option>
            {governorates.map((place) => (
              <Option key={place} picked={choice.place === place} count={countFor({ place })} onPick={() => pick({ place })}>{place}</Option>
            ))}
          </Field>
        )}

        <Field icon={Tag} label={inModels && open === 'brand' ? `Modèles ${choice.brand}` : 'Marque et modèle'} placeholder="Choisir marque & modèle"
          value={[choice.brand, choice.model].filter(Boolean).join(' ')}
          open={open === 'brand'} onOpen={() => openField('brand')} onClose={close}
          search={{ value: query, placeholder: inModels ? 'Rechercher un modèle…' : 'Rechercher une marque…', onChange: setQuery }}>
          {inModels ? (
            <>
              <Option onPick={() => showModels(false)}><ChevronLeft size={16} className="shrink-0" aria-hidden="true" />Toutes les marques</Option>
              {!typed && <Option picked={!choice.model} count={countFor({ model: '' })} onPick={() => pick({ model: '' })}>{`Tous les modèles ${choice.brand}`}</Option>}
              {results.map((model) => (
                <Option key={model} picked={choice.model === model} count={countFor({ model })} onPick={() => pick({ model })}>{model}</Option>
              ))}
            </>
          ) : (
            <>
              {!typed && <Option picked={!choice.brand} count={countFor({ brand: '', model: '' })} onPick={() => pickBrand('')}>Toutes les marques</Option>}
              {results.map((brand) => (
                <Option key={brand} picked={choice.brand === brand} count={countFor({ brand, model: '' })} onPick={() => pickBrand(brand)}>{brand}</Option>
              ))}
            </>
          )}
          {typed && !results.length && <p className="px-4 py-3 text-[14px] text-gray-600">Aucun résultat pour « {query.trim()} »</p>}
        </Field>
      </div>

      <div className="hp-pair">
        <Stepper title="Budget" value={choice.maxPrice ? choice.maxPrice.toLocaleString('fr-FR') : 'Tous'} unit={choice.maxPrice ? 'DT maximum' : 'les budgets'}
          less={{ label: 'Baisser le budget maximum', to: nextStep(BUDGET_STEPS, choice.maxPrice, 1) }}
          more={{ label: 'Augmenter le budget maximum', to: nextStep(BUDGET_STEPS, choice.maxPrice, -1) }}
          onStep={(maxPrice) => set({ maxPrice })} />
        <Stepper title="Année minimum" value={choice.minYear ? String(choice.minYear) : 'Toutes'}
          less={{ label: 'Année plus ancienne', to: nextStep(YEAR_STEPS, choice.minYear, -1) }}
          more={{ label: 'Année plus récente', to: nextStep(YEAR_STEPS, choice.minYear, 1) }}
          onStep={(minYear) => set({ minYear })} />
      </div>

      <Link to={getUrlFromState(target.view, target.params)} className="hp-go" onClick={onSearch}>Rechercher</Link>

      <p className="hp-proof">
        <span><Motorbike size={20} aria-hidden="true" /></span>
        <span className="tabular-nums" aria-live="polite">{proof}</span>
      </p>
    </div>
  );
};
