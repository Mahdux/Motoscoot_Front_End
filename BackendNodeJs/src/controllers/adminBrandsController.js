const { PERIODS, getCatalogPopularity } = require('../services/catalogPopularity');

/**
 * GET /api/admin/catalog-popularity?days=30
 * Most viewed brands and models of the fiches techniques catalogue over
 * 7, 30, 90, 180 or 365 days, with shares and the change vs the previous
 * period. See src/services/catalogPopularity.js for the counting rules.
 */
exports.getCatalogPopularity = async (req, res, next) => {
  try {
    const raw = parseInt(req.query.days, 10);
    const days = PERIODS.includes(raw) ? raw : 30;
    res.set('Cache-Control', 'private, no-store');
    res.json(await getCatalogPopularity(days));
  } catch (err) { next(err); }
};
