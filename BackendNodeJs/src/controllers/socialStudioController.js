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
 *   Top 10 of the most consulted brands or models over a period.
 *   Metric — a "consultation" is one visitor (tracker fingerprint, else
 *   session, else IP) opening a fiche technique page on a given Tunis day:
 *   rows of page_views with view_name = 'tech-specs-details' (the opening
 *   row; the closing duration row carries no view_name, same rule as the
 *   Audience tab). page_views only holds visitors who accepted analytics and
 *   bots are refused at ingestion (utils/botDetection). The cumulative
 *   counter model_visits has no date and cannot answer a period.
 *   Scope — fiches visible on the site today (available in Tunisia and
 *   published) of the chosen category; a fiche withdrawn or deleted since is
 *   left out of past periods too, because no status history exists.
 *   Only aggregates leave the server: no individual event, IP or fingerprint.
 */
const { query } = require('../config/database');
const { publishedSql } = require('../utils/techSpecDrafts');
const { resolvePeriod } = require('../utils/studioPeriods');
const { buildRanking } = require('../utils/studioRankings');
const { mapCatalogRow } = require('../utils/studioCatalog');

const ELIGIBLE = `t.available_in_tunisia = TRUE AND ${publishedSql('t')}`;
// Fixed SQL fragments only — the user's value picks one, never enters the SQL.
const CATEGORY_SQL = {
  all: 'TRUE',
  scooter: `t.category ILIKE '%scooter%'`,
  moto: `t.category NOT ILIKE '%scooter%'`,
};
const CATALOG_CATEGORY = { SCOOTER: 'scooter', MOTO: 'moto' };
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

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

    let rows;
    try {
      ({ rows } = await query(
        `WITH v AS (
           SELECT COALESCE(NULLIF(pv.fingerprint, ''), pv.session_id::text, host(pv.ip_address), 'row:' || pv.id::text) AS who,
                  to_char(pv.created_at AT TIME ZONE 'Africa/Tunis', 'YYYY-MM-DD') AS day,
                  LOWER(substring(pv.path from '^/fiche-technique/([^/?#]+)')) AS ref
             FROM page_views pv
            WHERE pv.view_name = 'tech-specs-details'
              AND pv.created_at >= $1 AND pv.created_at < $2
              AND pv.path LIKE '/fiche-technique/%'
         )
         SELECT t.id::text AS id, t.brand, t.model, t.year,
                COUNT(DISTINCT v.who || '|' || v.day)::int AS count
           FROM v
           JOIN tech_specs t
             ON LOWER(t.slug) = v.ref
             OR (v.ref ~ '${UUID}$' AND t.id::text = substring(v.ref from '(${UUID})$'))
          WHERE ${ELIGIBLE} AND ${CATEGORY_SQL[category]}
          GROUP BY t.id, t.brand, t.model, t.year`,
        [p.start.toISOString(), p.endExclusive.toISOString()]
      ));
    } catch (err) {
      if (err && err.code === '42P01') {
        return res.status(503).json({ error: 'Les statistiques de consultation ne sont pas disponibles sur ce serveur (table page_views absente).' });
      }
      throw err;
    }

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
