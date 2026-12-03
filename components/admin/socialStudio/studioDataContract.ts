/**
 * Contract of the studio's data adapter: types and response validation.
 * Kept free of network code so it runs in unit tests.
 */
import type { CatalogModel } from './specValues';
import type { StatsFilter } from './studioState';

export interface RankingItem { id: string; label: string; count: number; percentage: number }

export interface RankingResult {
  periodLabel: string;
  periodStart: string;
  periodEndExclusive: string;
  dataThrough: string;
  partial: boolean;
  totalConsultations: number;
  generatedAt: string;
  items: RankingItem[];
}

export interface RankingQuery extends StatsFilter { timezone: 'Africa/Tunis'; limit: 10 }

export interface StudioDataAdapter {
  catalog(q: { category: 'SCOOTER' | 'MOTO' }, signal?: AbortSignal): Promise<CatalogModel[]>;
  rankings(q: RankingQuery, signal?: AbortSignal): Promise<RankingResult>;
}

const isIso = (v: unknown) => typeof v === 'string' && !Number.isNaN(Date.parse(v));

/** Reject any answer that could not be exported as a real ranking. */
export function validateRanking(raw: any): RankingResult {
  if (!raw || typeof raw !== 'object') throw new Error('Réponse analytics vide.');
  if (typeof raw.periodLabel !== 'string' || !raw.periodLabel.trim()) throw new Error('Libellé de période manquant.');
  if (!Array.isArray(raw.items)) throw new Error('Liste du classement manquante.');
  if (!isIso(raw.periodStart) || !isIso(raw.periodEndExclusive)) throw new Error('Bornes de période invalides.');
  const total = Number(raw.totalConsultations);
  if (!Number.isInteger(total) || total < 0) throw new Error('Total des consultations invalide.');
  if (raw.items.length > 10) throw new Error('Plus de dix lignes reçues.');
  if (total === 0 && raw.items.length) throw new Error('Lignes reçues sans consultation.');
  const items: RankingItem[] = raw.items.map((it: any) => ({
    id: String(it?.id ?? ''),
    label: String(it?.label ?? '').trim(),
    count: Number(it?.count),
    percentage: Number(it?.percentage),
  }));
  let sum = 0;
  let prev = Infinity;
  for (const it of items) {
    if (!it.id || !it.label) throw new Error('Ligne sans identifiant ou sans libellé.');
    if (!Number.isInteger(it.count) || it.count <= 0) throw new Error(`Consultations invalides pour ${it.label}.`);
    if (!Number.isFinite(it.percentage) || it.percentage <= 0 || it.percentage > 100) throw new Error(`Pourcentage invalide pour ${it.label}.`);
    if (Math.abs(it.percentage - (100 * it.count) / total) > 0.01) throw new Error(`Pourcentage incohérent pour ${it.label}.`);
    if (it.count > prev) throw new Error('Classement non trié.');
    prev = it.count;
    sum += it.percentage;
  }
  if (sum > 100.01) throw new Error('La somme des pourcentages dépasse 100 %.');
  return {
    periodLabel: raw.periodLabel.trim(),
    periodStart: raw.periodStart,
    periodEndExclusive: raw.periodEndExclusive,
    dataThrough: isIso(raw.dataThrough) ? raw.dataThrough : raw.periodEndExclusive,
    partial: Boolean(raw.partial),
    totalConsultations: total,
    generatedAt: isIso(raw.generatedAt) ? raw.generatedAt : new Date().toISOString(),
    items,
  };
}

/** Query sent for a filter: month / from / to only when the period uses them. */
export function rankingParams(q: RankingQuery): Record<string, string> {
  const out: Record<string, string> = {
    kind: q.kind,
    period: q.period,
    category: q.category,
    timezone: q.timezone,
    limit: String(q.limit),
  };
  if (q.period === 'specific') out.month = q.month;
  if (q.period === 'custom') { out.from = q.from; out.to = q.to; }
  return out;
}

