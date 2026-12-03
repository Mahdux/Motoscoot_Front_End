/**
 * Social Media Studio — Top 10 of the most consulted brands or models.
 *
 * Input: one row per eligible model with its consultations in the period,
 * already keyed by services/catalogPopularity (spellings merged):
 *   { modelKey, modelLabel, brandKey, brandLabel, count }.
 * Output: the groups (brands or models) sorted by consultations, the total
 * of the whole eligible scope and, for each of the first `limit` groups,
 * percentage = 100 × group / total. A brand is the sum of its models. The
 * total is taken BEFORE the Top 10 cut, so the Top 10 may add up to less
 * than 100 % — it is never renormalised. Ties are broken by the stable key
 * (ascending), so the same data always gives the same order.
 */

function buildRanking(rows, { kind, limit = 10 } = {}) {
  if (kind !== 'brands' && kind !== 'models') throw new Error('kind must be brands or models');
  const groups = new Map();
  let total = 0;

  for (const r of rows || []) {
    const count = Number(r.count);
    if (!Number.isInteger(count) || count < 0) throw new Error('invalid consultation count');
    if (count === 0) continue;
    total += count;
    const brandLabel = String(r.brandLabel || '').trim();
    const id = String((kind === 'brands' ? r.brandKey : r.modelKey) || '');
    if (!id) continue;
    const g = groups.get(id) || {
      id,
      label: kind === 'brands' ? brandLabel : `${brandLabel} ${String(r.modelLabel || '').trim()}`.trim(),
      count: 0,
    };
    g.count += count;
    groups.set(id, g);
  }

  const sorted = [...groups.values()].sort((a, b) => b.count - a.count || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const top = sorted.slice(0, limit);

  return {
    totalConsultations: total,
    groupsCount: sorted.length,
    items: total === 0 ? [] : top.map((g) => ({
      id: g.id,
      label: g.label || g.id,
      count: g.count,
      percentage: (100 * g.count) / total,
    })),
  };
}

module.exports = { buildRanking };
