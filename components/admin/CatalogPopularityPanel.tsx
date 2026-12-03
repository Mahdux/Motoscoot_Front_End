import React, { useEffect, useMemo, useRef, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { BarChart3, Download, Copy, Check, Eye, Users, Tag, Package, X, Info, TrendingUp, TrendingDown } from 'lucide-react';
import { adminApi } from '../../services/adminApi';
import { KpiCard, SegmentedSwitch } from './AudienceUi';
import {
  POPULARITY_PERIODS, periodLong, periodRange, roundShares, fmtShare,
  buildPopularityExport, exportFileName,
  type CatalogPopularity, type Evolution, type ExportKind,
} from '../../utils/catalogPopularity';

/**
 * Audience tab, section « Marques et modèles les plus consultés ».
 * One period for the whole panel (1 semaine → 1 an), brands and models
 * ranked by their share of consultations (each list adds up to 100 %), the
 * change vs the previous period, and a JSON export of the ranking.
 * Clicking a brand shows its models, with shares inside that brand.
 */

const VISIBLE = 10;
const fmt = (n: number) => n.toLocaleString('fr-FR');

const EvolutionBadge: React.FC<{ value: Evolution }> = ({ value }) => {
  if (value === null) return <span className="text-xs text-muted-foreground" aria-label="pas de comparaison">—</span>;
  if (value === 'new') {
    return <span className="inline-flex text-[10px] font-black uppercase tracking-wide px-1.5 py-0.5 rounded-md bg-blue-100 text-blue-700">Nouveau</span>;
  }
  if (Math.abs(value) < 0.1) return <span className="text-xs font-bold text-muted-foreground tabular-nums">0 %</span>;
  const up = value > 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-black tabular-nums ${up ? 'text-success-700' : 'text-destructive'}`}>
      {up ? <TrendingUp size={12} aria-hidden /> : <TrendingDown size={12} aria-hidden />}
      {up ? '+' : '−'}{Math.abs(value).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %
    </span>
  );
};

type Row = { key: string; name: string; sub?: string; views: number; visitors: number; share: number; evolution: Evolution };

const RankList: React.FC<{
  title: string;
  icon: React.ElementType;
  rows: Row[];
  loading: boolean;
  empty: string;
  selectedKey?: string | null;
  onSelect?: (key: string) => void;
  headerExtra?: React.ReactNode;
}> = ({ title, icon: Icon, rows, loading, empty, selectedKey, onSelect, headerExtra }) => {
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, VISIBLE);
  const max = rows.reduce((m, r) => Math.max(m, r.share), 0);

  return (
    <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 min-w-0">
      <div className="flex items-center justify-between gap-3 mb-3 min-h-[28px]">
        <h4 className="flex items-center gap-2 text-sm font-black text-foreground uppercase tracking-wider min-w-0">
          <Icon size={16} className="text-primary shrink-0" />
          <span className="truncate">{title}</span>
        </h4>
        {headerExtra}
      </div>

      <div className="grid grid-cols-[1.75rem_minmax(0,1fr)_auto_4.5rem] gap-x-3 px-2 pb-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground border-b border-border">
        <span>#</span>
        <span>Nom · part</span>
        <span className="text-right">Consult.</span>
        <span className="text-right">Évol.</span>
      </div>

      {loading ? (
        <ul className="divide-y divide-border" aria-busy="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <li key={i} className="py-3 px-2"><div className="h-4 bg-muted rounded animate-pulse" /></li>
          ))}
        </ul>
      ) : rows.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ol className="divide-y divide-border">
          {shown.map((r, i) => {
            const selected = selectedKey === r.key;
            const body = (
              <>
                <span className="text-xs font-black text-muted-foreground tabular-nums pt-0.5">{i + 1}</span>
                <span className="min-w-0">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-bold text-foreground">
                      {r.name}
                      {r.sub && <span className="ml-1.5 text-xs font-semibold text-muted-foreground">{r.sub}</span>}
                    </span>
                    <span className="text-xs font-black text-foreground tabular-nums shrink-0">{fmtShare(r.share)}</span>
                  </span>
                  <span className="mt-1.5 block h-1.5 w-full bg-muted rounded-full overflow-hidden">
                    <span
                      className={`block h-full rounded-full ${selected ? 'bg-primary' : 'bg-primary/70'}`}
                      style={{ width: `${max > 0 ? Math.max(2, (r.share / max) * 100) : 0}%` }}
                    />
                  </span>
                </span>
                <span className="text-right">
                  <span className="block text-sm font-bold text-foreground tabular-nums">{fmt(r.views)}</span>
                  <span className="block text-[10px] text-muted-foreground tabular-nums" title="Visiteurs uniques">{fmt(r.visitors)} vis.</span>
                </span>
                <span className="text-right pt-0.5"><EvolutionBadge value={r.evolution} /></span>
              </>
            );
            const cls = 'grid grid-cols-[1.75rem_minmax(0,1fr)_auto_4.5rem] gap-x-3 items-start w-full text-left py-2.5 px-2 rounded-lg';
            return (
              <li key={r.key}>
                {onSelect ? (
                  <button
                    type="button"
                    onClick={() => onSelect(r.key)}
                    aria-pressed={selected}
                    className={`${cls} transition-colors ${selected ? 'bg-primary/10' : 'hover:bg-muted'}`}
                  >
                    {body}
                  </button>
                ) : (
                  <div className={cls}>{body}</div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {!loading && rows.length > VISIBLE && (
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          className="mt-2 w-full py-2 rounded-lg text-xs font-bold text-primary hover:bg-primary/10 transition-colors"
        >
          {all ? 'Voir le top 10' : `Voir les ${rows.length}`}
        </button>
      )}
    </div>
  );
};

const TOP_OPTIONS = [5, 10, 15, 20].map((n) => ({ value: n, label: `Top ${n}` }));

const ExportMenu: React.FC<{ data?: CatalogPopularity; brandKey: string | null; brandName?: string }> = ({ data, brandKey, brandName }) => {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<ExportKind['type']>('brands');
  const [top, setTop] = useState(10);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // The « models of a brand » choice follows the brand clicked in the list.
  useEffect(() => { if (!brandKey && type === 'brand-models') setType('models'); }, [brandKey, type]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onDown); };
  }, [open]);

  const kind: ExportKind = type === 'brand-models' && brandKey ? { type, brandKey } : { type: type === 'brand-models' ? 'models' : type };
  const json = () => (data ? JSON.stringify(buildPopularityExport(data, kind, top), null, 2) : '');

  const download = () => {
    if (!data) return;
    const url = URL.createObjectURL(new Blob([json()], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = exportFileName(data, kind, brandName);
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(json());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard refused: the download stays available */ }
  };

  const choices: { value: ExportKind['type']; label: string; disabled?: boolean; hint?: string }[] = [
    { value: 'brands', label: 'Marques les plus consultées' },
    { value: 'models', label: 'Modèles les plus consultés (toutes marques)' },
    {
      value: 'brand-models',
      label: brandName ? `Modèles de ${brandName}` : 'Modèles d’une marque',
      disabled: !brandKey,
      hint: brandKey ? undefined : 'Cliquez d’abord une marque dans la liste',
    },
  ];

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={!data || data.totals.views === 0}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
      >
        <Download size={14} /> Exporter JSON
      </button>
      {open && data && (
        <div
          role="dialog"
          aria-label="Exporter le classement en JSON"
          className="absolute left-0 sm:left-auto sm:right-0 top-full mt-2 z-30 w-[min(22rem,calc(100vw-2rem))] bg-card border border-border rounded-2xl shadow-xl p-4 space-y-4"
        >
          <div>
            <p className="text-sm font-black text-foreground">Exporter le classement</p>
            <p className="text-xs text-muted-foreground mt-0.5">Période : {periodLong(data.days)} ({periodRange(data)})</p>
          </div>
          <fieldset className="space-y-1.5">
            <legend className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5">Contenu</legend>
            {choices.map((c) => (
              <label
                key={c.value}
                className={`flex items-start gap-2.5 p-2 rounded-lg border text-sm ${
                  c.disabled ? 'opacity-50 cursor-not-allowed border-border' : type === c.value ? 'border-primary bg-primary/5 cursor-pointer' : 'border-border hover:bg-muted cursor-pointer'
                }`}
              >
                <input
                  type="radio"
                  name="popularity-export"
                  className="mt-0.5 accent-[hsl(var(--primary))]"
                  checked={type === c.value}
                  disabled={c.disabled}
                  onChange={() => setType(c.value)}
                />
                <span>
                  <span className="font-semibold text-foreground">{c.label}</span>
                  {c.hint && <span className="block text-xs text-muted-foreground">{c.hint}</span>}
                </span>
              </label>
            ))}
          </fieldset>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5">Nombre de lignes</p>
            <SegmentedSwitch options={TOP_OPTIONS} value={top} onChange={setTop} label="Nombre de lignes" />
            <p className="text-xs text-muted-foreground mt-1.5">Les suivantes sont regroupées dans « autres » pour que le total fasse 100 %.</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={download}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-sm font-bold bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              <Download size={15} /> Télécharger
            </button>
            <button
              type="button"
              onClick={copy}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-sm font-bold border border-border text-foreground hover:bg-muted transition-colors"
            >
              {copied ? <Check size={15} className="text-success-700" /> : <Copy size={15} />}
              {copied ? 'Copié' : 'Copier'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

export const CatalogPopularityPanel: React.FC = () => {
  const [days, setDays] = useState(30);
  const [brandKey, setBrandKey] = useState<string | null>(null);
  const modelsRef = useRef<HTMLDivElement>(null);
  const { data, isLoading, isFetching, error } = useQuery<CatalogPopularity>({
    queryKey: ['admin', 'catalog-popularity', days],
    queryFn: ({ signal }) => adminApi.getCatalogPopularity(days, signal),
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });

  const brandRows = useMemo<Row[]>(() => {
    const list = data?.brands ?? [];
    const shares = roundShares(list.map((b) => b.views));
    return list.map((b, i) => ({ key: b.key, name: b.name, views: b.views, visitors: b.visitors, share: shares[i], evolution: b.evolution }));
  }, [data]);

  const brand = data?.brands.find((b) => b.key === brandKey);
  // Brand no longer in the list for the new period → back to every model.
  useEffect(() => { if (data && brandKey && !brand) setBrandKey(null); }, [data, brandKey, brand]);

  const modelRows = useMemo<Row[]>(() => {
    const list = (data?.models ?? []).filter((m) => !brandKey || m.brand_key === brandKey);
    const shares = roundShares(list.map((m) => m.views));
    return list.map((m, i) => ({
      key: m.key, name: m.name, sub: brandKey ? undefined : m.brand,
      views: m.views, visitors: m.visitors, share: shares[i], evolution: m.evolution,
    }));
  }, [data, brandKey]);

  const loading = isLoading && !data;
  const partial = data?.data_since && data.data_since.slice(0, 10) > data.from;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedSwitch options={POPULARITY_PERIODS} value={days} onChange={setDays} label="Période des consultations" stretch />
        <ExportMenu data={data} brandKey={brand ? brandKey : null} brandName={brand?.name} />
      </div>

      {data && (
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {isFetching ? 'Mise à jour…' : `Consultations ${periodRange(data)}`}
          {data.comparable && !isFetching && ` · évolution comparée aux ${data.days} jours précédents`}
        </p>
      )}

      {error && (
        <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-xl p-3">
          Impossible de charger les consultations. Le backend a-t-il été redéployé&nbsp;?
        </div>
      )}

      {data && (partial || !data.comparable) && data.data_since && (
        <div className="flex gap-2 text-xs text-muted-foreground bg-muted rounded-xl p-3">
          <Info size={14} className="shrink-0 mt-0.5" />
          <span>
            Historique enregistré depuis le {fmtDate(data.data_since)}
            {partial ? ' : cette période est donc plus courte que prévu.' : '.'}
            {!data.comparable && ' Pas encore assez d’historique pour comparer à la période précédente.'}
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          icon={Eye}
          label="Consultations"
          value={loading ? '—' : fmt(data?.totals.views ?? 0)}
          hint="Fiches et pages marque"
          tone="primary"
          delta={typeof data?.totals.evolution === 'number' ? data.totals.evolution : undefined}
        />
        <KpiCard icon={Users} label="Visiteurs uniques" value={loading ? '—' : fmt(data?.totals.visitors ?? 0)} hint="Sur la période" tone="blue" />
        <KpiCard icon={Tag} label="Marques consultées" value={loading ? '—' : fmt(data?.totals.brands ?? 0)} tone="violet" />
        <KpiCard icon={Package} label="Modèles consultés" value={loading ? '—' : fmt(data?.totals.models ?? 0)} tone="amber" />
      </div>

      {!loading && data && data.totals.views === 0 ? (
        <div className="h-48 flex flex-col items-center justify-center text-muted-foreground gap-2 bg-card border border-border rounded-2xl">
          <BarChart3 size={32} />
          <p className="text-sm font-semibold">Aucune consultation sur cette période</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          <RankList
            title="Marques les plus consultées"
            icon={Tag}
            rows={brandRows}
            loading={loading}
            empty="Aucune marque consultée."
            selectedKey={brandKey}
            onSelect={(k) => {
              const opening = brandKey !== k;
              setBrandKey(opening ? k : null);
              // One column (phone, tablet): the models list is below — bring it into view.
              if (opening && !window.matchMedia('(min-width: 1024px)').matches) {
                requestAnimationFrame(() => modelsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
              }
            }}
            headerExtra={<span className="hidden sm:inline text-[11px] text-muted-foreground">Cliquez pour ses modèles</span>}
          />
          <div ref={modelsRef} className="scroll-mt-4 min-w-0">
          <RankList
            key={brandKey ?? 'all'}
            title={brand ? `Modèles ${brand.name}` : 'Modèles les plus consultés'}
            icon={Package}
            rows={modelRows}
            loading={loading}
            empty={brand ? `Aucune fiche ${brand.name} consultée (seulement la page de la marque).` : 'Aucun modèle consulté.'}
            headerExtra={brand && (
              <button
                type="button"
                onClick={() => setBrandKey(null)}
                className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-lg bg-primary/10 text-primary hover:bg-primary/15 shrink-0"
              >
                Toutes les marques <X size={12} />
              </button>
            )}
          />
          </div>
        </div>
      )}

      <p className="text-xs text-muted-foreground leading-relaxed">
        <strong className="font-semibold text-foreground">Consultation</strong> : un visiteur qui ouvre la page d’une marque
        ou une de ses fiches techniques, compté une fois par jour. Un modèle regroupe toutes ses fiches (toutes années).
        La <strong className="font-semibold text-foreground">part</strong> est calculée sur le total de la liste affichée
        {brand ? ` (ici : les modèles ${brand.name})` : ''}, qui fait toujours 100 %. Visiteurs ayant accepté la mesure d’audience, robots exclus.
      </p>
    </div>
  );
};

export default CatalogPopularityPanel;
