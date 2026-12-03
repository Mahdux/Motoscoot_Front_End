/** Statistics Studio — sections 01 Statistiques, 02 Composition, 03 Note. */
import React from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { PERIOD_LABELS, STATS_CONTROLS, type RankPeriod, type StatsDraft } from './studioConfig';
import type { StatsFilter, StudioAction } from './studioState';
import type { RankingResult } from './studioDataContract';
import { ColorField, Field, Section, Slider, SmallButton, Toggle, inputCls } from './StudioControls';

export type RankingStatus =
  /** previous: the last ranking shown, kept on screen (dimmed) while the next one loads. */
  | { status: 'loading'; previous?: RankingResult }
  | { status: 'invalid'; message: string }
  | { status: 'error'; message: string }
  | { status: 'ok'; data: RankingResult };

const pct = (v: number) => `${v.toFixed(1).replace('.', ',')} %`;

export const StatsPanel: React.FC<{
  draft: StatsDraft;
  filter: StatsFilter;
  ranking: RankingStatus;
  info: Record<string, number | string>;
  dispatch: React.Dispatch<StudioAction>;
  onRetry: () => void;
}> = ({ draft, filter, ranking, info, dispatch, onRetry }) => {
  const c = draft.composition;
  const setFilter = (patch: Partial<StatsFilter>) => dispatch({ type: 'setStatsFilter', patch });
  const setComp = (patch: Partial<Omit<StatsDraft['composition'], 'controls'>>) => dispatch({ type: 'setStatsComposition', patch });
  // While a new filter loads, the previous table stays in place (dimmed): no jump of the settings below.
  const stale = ranking.status === 'loading' && ranking.previous ? ranking.previous : null;
  const shown = ranking.status === 'ok' ? ranking.data : stale;

  return (
    <>
      <Section title="01 · Statistiques" tag={`STATISTICS`}>
        <Field label="Classement">
          {(id) => (
            <select id={id} className={inputCls} value={filter.kind} onChange={(e) => setFilter({ kind: e.target.value as StatsFilter['kind'] })}>
              <option value="brands">Top 10 marques</option>
              <option value="models">Top 10 modèles</option>
            </select>
          )}
        </Field>
        <Field label="Période d’analyse">
          {(id) => (
            <select id={id} className={inputCls} value={filter.period} onChange={(e) => setFilter({ period: e.target.value as RankPeriod })}>
              {(Object.keys(PERIOD_LABELS) as RankPeriod[]).map((p) => <option key={p} value={p}>{PERIOD_LABELS[p]}</option>)}
            </select>
          )}
        </Field>
        {filter.period === 'specific' && (
          <Field label="Mois">
            {(id) => <input id={id} type="month" className={inputCls} value={filter.month} onChange={(e) => setFilter({ month: e.target.value })} />}
          </Field>
        )}
        {filter.period === 'custom' && (
          <div className="grid grid-cols-2 gap-2">
            <Field label="Du">{(id) => <input id={id} type="date" className={inputCls} value={filter.from} onChange={(e) => setFilter({ from: e.target.value })} />}</Field>
            <Field label="Au (inclus)">{(id) => <input id={id} type="date" className={inputCls} value={filter.to} onChange={(e) => setFilter({ to: e.target.value })} />}</Field>
          </div>
        )}
        <Field label="Catégorie">
          {(id) => (
            <select id={id} className={inputCls} value={filter.category} onChange={(e) => setFilter({ category: e.target.value as StatsFilter['category'] })}>
              <option value="all">Toutes</option>
              <option value="scooter">Scooters</option>
              <option value="moto">Motos</option>
            </select>
          )}
        </Field>

        <div aria-live="polite" className="text-xs">
          {ranking.status === 'loading' && <p className="flex items-center gap-1.5 text-slate-600"><Loader2 size={13} className="animate-spin" /> {stale ? 'Mise à jour des consultations…' : 'Chargement des consultations…'}</p>}
          {ranking.status === 'invalid' && <p className="text-amber-700">{ranking.message}</p>}
          {ranking.status === 'error' && (
            <div className="flex items-start justify-between gap-2 text-red-700">
              <p>Erreur analytics : {ranking.message}</p>
              <SmallButton onClick={onRetry}><RefreshCw size={13} /> Réessayer</SmallButton>
            </div>
          )}
          {ranking.status === 'ok' && (
            <p className="text-slate-600">
              {ranking.data.items.length
                ? <>Données du site · {ranking.data.periodLabel} · {ranking.data.totalConsultations.toLocaleString('fr-FR')} consultations · Top {ranking.data.items.length} = {pct(ranking.data.items.reduce((a, i) => a + i.percentage, 0))}</>
                : <>Aucune consultation sur cette période ({ranking.data.periodLabel}).</>}
              {ranking.data.partial && <> · période en cours, données jusqu’à maintenant</>}
            </p>
          )}
        </div>
        {shown && shown.items.length > 0 && (
          <table aria-busy={stale ? true : undefined} className={`w-full text-xs transition-opacity duration-150 ${stale ? 'opacity-50' : ''}`}>
            <thead><tr className="text-left text-slate-500"><th className="font-semibold py-1">#</th><th className="font-semibold">{filter.kind === 'brands' ? 'Marque' : 'Modèle'}</th><th className="font-semibold text-right">Consult.</th><th className="font-semibold text-right">Part</th></tr></thead>
            <tbody>
              {shown.items.map((r, i) => (
                <tr key={r.id} className="border-t border-slate-100">
                  <td className="py-1 tabular-nums">{i + 1}</td>
                  <td className="font-semibold text-slate-900">{r.label}</td>
                  <td className="text-right tabular-nums">{r.count.toLocaleString('fr-FR')}</td>
                  <td className="text-right tabular-nums">{pct(r.percentage)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="text-[11px] text-slate-500">
          Mesure : consultations des fiches techniques sur Moto-Scoot.tn (un visiteur par modèle, toutes années confondues, et par jour, fuseau Africa/Tunis ; une marque = la somme de ses modèles). Ce ne sont ni des ventes ni des parts de marché.
        </p>
      </Section>

      <Section title="02 · Composition du Top 10">
        <Toggle label="Logo M en haut à droite" checked={c.rankLogo} onChange={(v) => setComp({ rankLogo: v })} />
        <Toggle label="Barres statistiques" checked={c.rankBars} onChange={(v) => setComp({ rankBars: v })} />
        {STATS_CONTROLS.filter((d) => !['rNoteSize', 'rNoteGap', 'rNoteFooterGap'].includes(d.key)).map((d) => (
          <Slider key={d.key} def={d} value={c.controls[d.key]} onChange={(v) => dispatch({ type: 'setStatsControl', key: d.key, value: v })} />
        ))}
        <p className="text-[11px] text-slate-500" aria-live="polite">
          {info.nameFont
            ? <>Tailles rendues : noms {info.nameFont} px · classement {info.rankFont} px · pourcentages {info.pctFont} px · hauteur du bloc {info.rowH} px{info.minHeightKept ? ' · hauteur minimale préservée pour les pourcentages' : ''}{info.autoFit ? ' · ajustement automatique à la place disponible' : ''}.</>
            : 'La taille des noms ajuste aussi le classement et la hauteur des blocs gris ; les pourcentages restent indépendants.'}
        </p>
        <Toggle label="Fond gris des lignes" checked={c.rankRowBg} onChange={(v) => setComp({ rankRowBg: v })} />
        <div className="grid grid-cols-2 gap-2">
          <ColorField label="Gris des lignes" value={c.rankGray} onChange={(v) => setComp({ rankGray: v })} />
          <ColorField label="Orange" value={c.rankOrange} onChange={(v) => setComp({ rankOrange: v })} />
        </div>
        <Toggle label="Décorations diagonales" checked={c.rankDecor} onChange={(v) => setComp({ rankDecor: v })} />
      </Section>

      <Section title="03 · Note informative">
        <Toggle label="Afficher la note NB" checked={c.rankNote} onChange={(v) => setComp({ rankNote: v })} />
        <Field label="Texte de la note">
          {(id) => <textarea id={id} rows={3} className={inputCls} value={c.rankNoteText} onChange={(e) => setComp({ rankNoteText: e.target.value })} />}
        </Field>
        {STATS_CONTROLS.filter((d) => ['rNoteSize', 'rNoteGap', 'rNoteFooterGap'].includes(d.key)).map((d) => (
          <Slider key={d.key} def={d} value={c.controls[d.key]} onChange={(v) => dispatch({ type: 'setStatsControl', key: d.key, value: v })} />
        ))}
        <p className="text-[11px] text-slate-500" aria-live="polite">
          {c.rankNote && info.noteFont
            ? `Note : ${info.noteFont} px · ${info.noteLines} ligne(s) · espace sous la note : minimum ${c.controls.rNoteFooterGap} px avant le bandeau.`
            : 'Note masquée.'}
        </p>
      </Section>
    </>
  );
};
