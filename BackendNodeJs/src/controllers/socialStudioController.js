/**
 * Admin › Pilotage › Social Media Studio — read-only data for the two
 * visual studios. Mounted behind authenticate + requireAdmin (routes/admin.js).
 * Nothing here writes to the database.
 *
 * GET /api/admin/social-studio/catalog?category=SCOOTER|MOTO
 *   Every fiche technique visible on the site (available in Tunisia AND
 *   published — the public catalogue rule), mapped by utils/studioCatalog.
 *   No pagination: the whole eligible list comes back in one response so the
 *   picker never works on a first page only.
 *
 * GET /api/admin/social-studio/rankings?kind&period&month&from&to&category&limit
 *   Top 10 of the most consulted brands or models over a period, with the
 *   counting rules of the Audience tab (services/catalogPopularity.js):
 *   - a fiche page (/fiche-technique/<slug> or the old …-<uuid> link) is
 *     resolved to its model by buildCatalog; brand and model spellings are
 *     merged the same way (« CF Moto » = « CFMOTO »), the brands table gives
 *     the displayed brand name;
 *   - one consultation of a model = one visitor (VISITOR_SQL) on that model
 *     (all its years) on one Tunis calendar day;
 *   - a brand = the sum of its eligible models' consultations (spec V3.18),
 *     so brand and model rankings share the same total.
 *   page_views only holds visitors who accepted analytics and bots are
 *   refused at ingestion. The cumulative counter model_visits has no date
 *   and cannot answer a period.
 *   Scope — fiches visible on the site today (available in Tunisia and
 *   published) of the chosen category; a fiche withdrawn or deleted since is
 *   left out of past periods too, because no status history exists.
 *   The page paths are resolved once in Node, then counted with an equality
 *   join, so a long period stays one indexed pass over page_views.
 *   Only aggregates leave the server: no individual event, IP or fingerprint.
 */
const { query } = require('../config/database');
const { publishedSql } = require('../utils/techSpecDrafts');
const { resolvePeriod } = require('../utils/studioPeriods');
const { buildRanking } = require('../utils/studioRankings');
const { mapCatalogRow } = require('../utils/studioCatalog');
const { buildCatalog, CATALOG_FILTER, PATH_SQL, VISITOR_SQL } = require('../services/catalogPopularity');

const ELIGIBLE = `t.available_in_tunisia = TRUE AND ${publishedSql('t')}`;
// Fixed SQL fragments only — the user's value picks one, never enters the SQL.
const CATEGORY_SQL = {
  all: 'TRUE',
  scooter: `t.category ILIKE '%scooter%'`,
  moto: `t.category NOT ILIKE '%scooter%'`,
};
const CATALOG_CATEGORY = { SCOOTER: 'scooter', MOTO: 'moto' };

function noStore(res) {
  res.set('Cache-Control', 'no-store');
}

async function getCatalog(req, res, next) {
  try {
    const cat = CATALOG_CATEGORY[String(req.query.category || '').toUpperCase()];
    if (!cat) return res.status(400).json({ error: 'category doit valoir SCOOTER ou MOTO' });
    const { rows } = await query(
      `SELECT t.id, t.brand, t.model, t.year, t.category, t.image, t.price_new,
              t.engine, t.dimensions, t.consumption, t.updated_at
         FROM tech_specs t
        WHERE ${ELIGIBLE} AND ${CATEGORY_SQL[cat]}
        ORDER BY LOWER(t.brand) ASC, LOWER(t.model) ASC, t.year DESC, t.id ASC`
    );
    noStore(res);
    res.json({ models: rows.map(mapCatalogRow), generatedAt: new Date().toISOString() });
  } catch (e) { next(e); }
}

async function getRankings(req, res, next) {
  try {
    const kind = String(req.query.kind || '');
    if (kind !== 'brands' && kind !== 'models') return res.status(400).json({ error: 'kind doit valoir brands ou models' });
    const category = String(req.query.category || 'all');
    if (!CATEGORY_SQL[category]) return res.status(400).json({ error: 'category doit valoir all, scooter ou moto' });
    const tz = req.query.timezone ? String(req.query.timezone) : 'Africa/Tunis';
    if (tz !== 'Africa/Tunis') return res.status(400).json({ error: 'Seul le fuseau Africa/Tunis est pris en charge' });
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 10);

    let p;
    try {
      p = resolvePeriod({ period: req.query.period, month: req.query.month, from: req.query.from, to: req.query.to });
    } catch (err) {
      return res.status(err.status || 400).json({ error: err.message });
    }

    const [specsRes, brandsRes] = await Promise.all([
      query(
        `SELECT t.id::text AS id, t.slug, t.brand, t.model
           FROM tech_specs t
          WHERE ${ELIGIBLE} AND ${CATEGORY_SQL[category]}`
      ),
      query('SELECT name FROM brands').catch(() => ({ rows: [] })),
    ]);
    const catalog = buildCatalog(specsRes.rows, brandsRes.rows.map((r) => r.name));
    const bounds = [p.start.toISOString(), p.endExclusive.toISOString()];

    let counted = [];
    try {
      const { rows: pathRows } = await query(
        `SELECT DISTINCT ${PATH_SQL} AS p
           FROM page_views pv
          WHERE pv.created_at >= $1 AND pv.created_at < $2 AND ${CATALOG_FILTER}`,
        bounds
      );
      const paths = [];
      const modelKeys = [];
      for (const { p: path } of pathRows) {
        const hit = catalog.resolve(path);
        if (!hit || !hit.modelKey) continue; // brand pages and unknown fiches are not models
        paths.push(path);
        modelKeys.push(hit.modelKey);
      }
      if (paths.length) {
        ({ rows: counted } = await query(
          `WITH m AS (SELECT * FROM unnest($3::text[], $4::text[]) AS t(p, mo))
           SELECT m.mo AS model_key,
                  COUNT(DISTINCT ${VISITOR_SQL} || '|' || ((pv.created_at AT TIME ZONE 'Africa/Tunis')::date)::text)::int AS count
             FROM page_views pv
             JOIN m ON m.p = ${PATH_SQL}
            WHERE pv.created_at >= $1 AND pv.created_at < $2 AND ${CATALOG_FILTER}
            GROUP BY m.mo`,
          [...bounds, paths, modelKeys]
        ));
      }
    } catch (err) {
      if (err && err.code === '42P01') {
        return res.status(503).json({ error: 'Les statistiques de consultation ne sont pas disponibles sur ce serveur (table page_views absente).' });
      }
      throw err;
    }

    const rows = counted.map((r) => {
      const brandKey = catalog.modelBrand.get(r.model_key);
      return {
        modelKey: r.model_key,
        modelLabel: catalog.modelName(r.model_key),
        brandKey,
        brandLabel: catalog.brandName(brandKey),
        count: r.count,
      };
    });

    const ranking = buildRanking(rows, { kind, limit });
    noStore(res);
    res.json({
      metric: 'consultations_fiches_techniques',
      kind,
      category,
      timezone: 'Africa/Tunis',
      periodLabel: p.label,
      periodStart: p.start.toISOString(),
      periodEndExclusive: p.endExclusive.toISOString(),
      dataThrough: p.dataThrough.toISOString(),
      partial: p.partial,
      totalConsultations: ranking.totalConsultations,
      groupsCount: ranking.groupsCount,
      generatedAt: new Date().toISOString(),
      items: ranking.items,
    });
  } catch (e) { next(e); }
}

module.exports = { getCatalog, getRankings };
