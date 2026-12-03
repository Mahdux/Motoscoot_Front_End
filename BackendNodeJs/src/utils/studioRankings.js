/**
 * Social Media Studio — Top 10 of the most consulted brands or models.
 *
 * Input: one row per eligible fiche technique with its number of
 * consultations in the period ({ id, brand, model, year, count }).
 * Output: the groups (brands or models) sorted by consultations, the total
 * of the whole eligible scope and, for each of the first `limit` groups,
 * percentage = 100 × group / total. The total is taken BEFORE the Top 10
 * cut, so the Top 10 may add up to less than 100 % — it is never
 * renormalised. Ties are broken by the stable identifier (ascending), so the
 * same data always gives the same order.
 */

/** Stable brand identifier: brand names are free text in tech_specs. */
function brandId(brand) {
  return String(brand || '').trim().replace(/\s+/g, ' ').toUpperCase();
}

function buildRanking(rows, { kind, limit = 10 } = {}) {
  if (kind !== 'brands' && kind !== 'models') throw new Error('kind must be brands or models');
  const groups = new Map();
  let total = 0;

  for (const r of rows || []) {
    const count = Number(r.count);
    if (!Number.isInteger(count) || count < 0) throw new Error('invalid consultation count');
    if (count === 0) continue;
    total += count;
    const id = kind === 'brands' ? brandId(r.brand) : String(r.id);
    if (!id) continue;
    const g = groups.get(id) || {
      id,
      label: kind === 'brands' ? brandId(r.brand) : `${String(r.brand || '').trim()} ${String(r.model || '').trim()}`.trim(),
      year: r.year == null ? null : String(r.year),
      count: 0,
    };
    g.count += count;
    groups.set(id, g);
  }

  const sorted = [...groups.values()].sort((a, b) => b.count - a.count || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const top = sorted.slice(0, limit);

  // Two fiches of the same model (different years) keep apart: name the year.
  if (kind === 'models') {
    const seen = new Map();
    for (const g of top) seen.set(g.label.toUpperCase(), (seen.get(g.label.toUpperCase()) || 0) + 1);
    for (const g of top) if (seen.get(g.label.toUpperCase()) > 1 && g.year) g.label = `${g.label} ${g.year}`;
  }

  return {
    totalConsultations: total,
    groupsCount: sorted.length,
    items: total === 0 ? [] : top.map((g) => ({
      id: g.id,
      label: g.label,
      count: g.count,
      percentage: (100 * g.count) / total,
    })),
  };
}

module.exports = { buildRanking, brandId };
