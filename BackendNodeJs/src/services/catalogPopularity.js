/**
 * Most viewed brands and models of the fiches techniques catalogue, for the
 * admin « Audience » tab.
 *
 * Source: page_views (the site's own page tracker, bots already filtered at
 * insert). It holds every visit since tracking started, so any period can be
 * computed after the fact, unlike the old running counters
 * (brand_visit_daily only counted clicks on the brand grid, model_visits had
 * no date at all).
 *
 * Rules (same as the views of actualités / conseils, src/utils/contentViews.js):
 *  - one consultation = one visitor on one brand (or model) on one Tunis
 *    calendar day, however many pages they open;
 *  - a brand is consulted when its page (/fiches-techniques/<marque>) or any
 *    of its fiches (/fiche-technique/<slug>) is opened;
 *  - a model groups every fiche of the same brand + model (all years);
 *  - spellings are merged: « KYMCO », « Kymco », « kymco » are one brand,
 *    « Maxsym TL 508 » and « MAXSYM TL508 » one model (no more doubles);
 *  - a share is the line's consultations over the total of its own list,
 *    so every list adds up to 100 %.
 */
const { query } = require('../config/database');

const PERIODS = [7, 30, 90, 180, 365];
const DAY_MS = 24 * 60 * 60 * 1000;
const UUID_TAIL = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

/** Lower case, no accents, no spaces / hyphens / dots (same as utils/brandPicker.ts). */
function nameKey(v) {
  return String(v || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[\s\-_.'’/]+/g, '');
}

/** "/Fiche-Technique/abc/?x=1" → "/fiche-technique/abc" (the form used in SQL too). */
function normPath(p) {
  return String(p || '').split('?')[0].split('#')[0].toLowerCase().replace(/\/+$/, '');
}

function safeDecode(v) {
  try { return decodeURIComponent(v); } catch { return v; }
}

/** Most frequent spelling, ties → first A → Z. */
function preferredSpelling(counts) {
  let best = null;
  for (const [name, n] of counts) {
    if (!best || n > best[1] || (n === best[1] && name.localeCompare(best[0], 'fr') < 0)) best = [name, n];
  }
  return best ? best[0] : '';
}

/**
 * Catalogue index: canonical brand / model names and the lookups that turn a
 * page path into (brandKey, modelKey).
 * specs: [{ id, slug, brand, model }], brands: ['SYM', …] (brands table).
 */
function buildCatalog(specs, brands = []) {
  const brandSpellings = new Map(); // brandKey → Map(spelling → n)
  const modelSpellings = new Map(); // modelKey → Map(spelling → n)
  const modelBrand = new Map();     // modelKey → brandKey
  const bySlug = new Map();
  const byId = new Map();
  const bump = (map, key, name) => {
    if (!map.has(key)) map.set(key, new Map());
    const m = map.get(key);
    m.set(name, (m.get(name) || 0) + 1);
  };

  for (const s of specs) {
    const brand = String(s.brand || '').trim().replace(/\s+/g, ' ');
    const bk = nameKey(brand);
    if (!bk) continue;
    bump(brandSpellings, bk, brand);
    const model = String(s.model || '').trim().replace(/\s+/g, ' ');
    const mk = nameKey(model) ? `${bk}|${nameKey(model)}` : null;
    if (mk) { bump(modelSpellings, mk, model); modelBrand.set(mk, bk); }
    const ref = { brandKey: bk, modelKey: mk };
    if (s.slug) bySlug.set(String(s.slug).toLowerCase(), ref);
    if (s.id) byId.set(String(s.id).toLowerCase(), ref);
  }

  // The brands table holds the official spelling (« CFMoto », « KYMCO »…).
  const official = new Map();
  for (const b of brands) {
    const name = String(b || '').trim();
    if (nameKey(name)) official.set(nameKey(name), name);
  }

  const brandName = (bk) => official.get(bk) || preferredSpelling(brandSpellings.get(bk) || new Map()) || bk;
  const modelName = (mk) => preferredSpelling(modelSpellings.get(mk) || new Map()) || mk;
  const knownBrand = (bk) => brandSpellings.has(bk);

  /** Page path → { brandKey, modelKey } or null when it is not a catalogue page. */
  function resolve(path) {
    const p = normPath(path);
    let m = p.match(/^\/fiches-techniques\/([^/]+)$/);
    if (m) {
      const bk = nameKey(safeDecode(m[1]));
      return knownBrand(bk) ? { brandKey: bk, modelKey: null } : null;
    }
    m = p.match(/^\/fiche-technique\/([^/]+)$/);
    if (m) {
      const seg = safeDecode(m[1]);
      if (bySlug.has(seg)) return bySlug.get(seg);
      const id = seg.match(UUID_TAIL);
      if (id && byId.has(id[1])) return byId.get(id[1]);
    }
    return null;
  }

  return { resolve, brandName, modelName, modelBrand };
}

/** Tunis midnight (UTC+1, no DST) of the day `back` days before `now`'s Tunis day. */
function tunisMidnight(now, back) {
  const t = new Date(now.getTime() + 60 * 60 * 1000);
  const day = Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()) - back * DAY_MS;
  return new Date(day - 60 * 60 * 1000);
}

/** Period window: current = last `days` Tunis days (today included), previous = the `days` before. */
function periodWindow(days, now = new Date()) {
  return {
    currentStart: tunisMidnight(now, days - 1),
    previousStart: tunisMidnight(now, 2 * days - 1),
  };
}

const pct = (part, total) => (total > 0 ? Math.round((part / total) * 1000) / 10 : 0);

/** Change vs the previous period, in %. null when it cannot be compared. */
function evolution(cur, prev, comparable) {
  if (!comparable) return null;
  if (prev === 0) return cur > 0 ? 'new' : null;
  return Math.round(((cur - prev) / prev) * 1000) / 10;
}

function rank(list) {
  return list
    .sort((a, b) => b.views - a.views || b.visitors - a.visitors || a.name.localeCompare(b.name, 'fr'))
    .map((row, i) => ({ rank: i + 1, ...row }));
}

/**
 * Turns the SQL rows into the payload. rows: [{ level: 'brand'|'model'|'total',
 * brand, model, cur, views, visitors }] where brand / model are keys.
 */
function shapeResult({ rows, catalog, days, window, dataSince, now = new Date() }) {
  const comparable = !!dataSince && new Date(dataSince) <= window.previousStart;
  const get = (map, key) => {
    if (!map.has(key)) map.set(key, { cur: { views: 0, visitors: 0 }, prev: { views: 0, visitors: 0 } });
    return map.get(key);
  };
  const brands = new Map();
  const models = new Map();
  const total = { cur: { views: 0, visitors: 0 }, prev: { views: 0, visitors: 0 } };

  for (const r of rows) {
    const slot = r.cur ? 'cur' : 'prev';
    const v = { views: Number(r.views) || 0, visitors: Number(r.visitors) || 0 };
    if (r.level === 'total') total[slot] = v;
    else if (r.level === 'brand') get(brands, r.brand)[slot] = v;
    else if (r.level === 'model' && r.model) get(models, r.model)[slot] = v;
  }

  const brandTotal = [...brands.values()].reduce((s, b) => s + b.cur.views, 0);
  const modelTotal = [...models.values()].reduce((s, m) => s + m.cur.views, 0);
  const brandModelTotal = new Map();
  for (const [mk, m] of models) {
    const bk = catalog.modelBrand.get(mk);
    brandModelTotal.set(bk, (brandModelTotal.get(bk) || 0) + m.cur.views);
  }

  const brandList = rank(
    [...brands.entries()]
      .filter(([, b]) => b.cur.views > 0)
      .map(([bk, b]) => ({
        key: bk,
        name: catalog.brandName(bk),
        views: b.cur.views,
        visitors: b.cur.visitors,
        share: pct(b.cur.views, brandTotal),
        previous_views: b.prev.views,
        evolution: evolution(b.cur.views, b.prev.views, comparable),
      })),
  );

  const modelList = rank(
    [...models.entries()]
      .filter(([, m]) => m.cur.views > 0)
      .map(([mk, m]) => {
        const bk = catalog.modelBrand.get(mk);
        return {
          key: mk,
          name: catalog.modelName(mk),
          brand_key: bk,
          brand: catalog.brandName(bk),
          views: m.cur.views,
          visitors: m.cur.visitors,
          share: pct(m.cur.views, modelTotal),
          share_in_brand: pct(m.cur.views, brandModelTotal.get(bk) || 0),
          previous_views: m.prev.views,
          evolution: evolution(m.cur.views, m.prev.views, comparable),
        };
      }),
  );

  const end = new Date(now.getTime() + 60 * 60 * 1000).toISOString().slice(0, 10);
  const start = new Date(window.currentStart.getTime() + 60 * 60 * 1000).toISOString().slice(0, 10);
  return {
    days,
    from: start,
    to: end,
    data_since: dataSince ? new Date(dataSince).toISOString() : null,
    comparable,
    totals: {
      views: total.cur.views,
      visitors: total.cur.visitors,
      previous_views: total.prev.views,
      evolution: evolution(total.cur.views, total.prev.views, comparable),
      brands: brandList.length,
      models: modelList.length,
      brand_views: brandTotal,
      model_views: modelTotal,
    },
    brands: brandList,
    models: modelList,
  };
}

const CATALOG_FILTER = `pv.path LIKE '/fiche%'`;
const PATH_SQL = `lower(rtrim(split_part(pv.path, '?', 1), '/'))`;
/** One visitor: tracker fingerprint, else session, else the row itself. */
const VISITOR_SQL = `COALESCE(pv.fingerprint, pv.session_id::text, 'r' || pv.id::text)`;

/** Runs the queries for one period. days must be one of PERIODS. */
async function getCatalogPopularity(days, now = new Date()) {
  const window = periodWindow(days, now);

  const [specsRes, brandsRes, pathsRes, sinceRes] = await Promise.all([
    query(`SELECT id::text AS id, slug, brand, model FROM tech_specs`),
    query(`SELECT name FROM brands`).catch(() => ({ rows: [] })),
    query(
      `SELECT DISTINCT ${PATH_SQL} AS p
         FROM page_views pv
        WHERE pv.created_at >= $1 AND ${CATALOG_FILTER}`,
      [window.previousStart],
    ),
    query(`SELECT MIN(created_at) AS since FROM page_views`),
  ]);

  const catalog = buildCatalog(specsRes.rows, brandsRes.rows.map((r) => r.name));
  const paths = [];
  const brandKeys = [];
  const modelKeys = [];
  for (const { p } of pathsRes.rows) {
    const hit = catalog.resolve(p);
    if (!hit) continue;
    paths.push(p);
    brandKeys.push(hit.brandKey);
    modelKeys.push(hit.modelKey);
  }

  let rows = [];
  if (paths.length) {
    const who = VISITOR_SQL;
    const res = await query(
      `WITH m AS (
         SELECT * FROM unnest($3::text[], $4::text[], $5::text[]) AS t(p, b, mo)
       ),
       v AS (
         SELECT m.b, m.mo, ${who} AS who,
                ${who} || '|' || ((pv.created_at AT TIME ZONE 'Africa/Tunis')::date)::text AS visit,
                pv.created_at >= $2 AS cur
           FROM page_views pv
           JOIN m ON m.p = ${PATH_SQL}
          WHERE pv.created_at >= $1 AND ${CATALOG_FILTER}
       )
       SELECT 'brand' AS level, b AS brand, NULL::text AS model, cur,
              COUNT(DISTINCT visit)::int AS views, COUNT(DISTINCT who)::int AS visitors
         FROM v GROUP BY b, cur
       UNION ALL
       SELECT 'model', b, mo, cur, COUNT(DISTINCT visit)::int, COUNT(DISTINCT who)::int
         FROM v WHERE mo IS NOT NULL GROUP BY b, mo, cur
       UNION ALL
       SELECT 'total', NULL, NULL, cur, COUNT(DISTINCT visit)::int, COUNT(DISTINCT who)::int
         FROM v GROUP BY cur`,
      [window.previousStart, window.currentStart, paths, brandKeys, modelKeys],
    );
    rows = res.rows;
  }

  return shapeResult({ rows, catalog, days, window, dataSince: sinceRes.rows[0]?.since || null, now });
}

module.exports = {
  PERIODS,
  nameKey,
  normPath,
  buildCatalog,
  periodWindow,
  shapeResult,
  getCatalogPopularity,
  // Shared with the Social Media Studio rankings (same counting rules).
  CATALOG_FILTER,
  PATH_SQL,
  VISITOR_SQL,
};
