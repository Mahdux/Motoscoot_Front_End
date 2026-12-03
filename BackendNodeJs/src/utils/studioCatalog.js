/**
 * Social Media Studio — maps a tech_specs row to the Versus catalogue
 * contract (read-only).
 *
 * The fiches store their figures as French text ("124,6 cc",
 * "11,3 ch (8,3 kW)", "128 kg en ordre de marche", "2,5 L/100 km (WMTC 3)",
 * price_new "7999" or "Prochainement"). This module extracts the number in
 * the unit the studio displays, and returns null whenever the unit is not
 * the expected one: nothing is guessed or converted (a power given only in
 * kW stays unknown). The measurement basis that makes two values comparable
 * is kept beside the number:
 *   - weight_basis : "ordre de marche" | "à sec" | null
 *   - fuel_protocol: the test cycle named in the text (e.g. "WMTC 3") | null
 *   - price_basis  : "prix_neuf_moto_scoot_tnd" when price_new is a plain
 *                    amount in dinars; "Prochainement", "Sur demande" or
 *                    "À partir de …" give null.
 */

const NUM = String.raw`(\d{1,3}(?:[   ]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?)`;

function toNumber(token) {
  if (token == null) return null;
  const n = Number(String(token).replace(/[   ]/g, '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
}

const asText = (v) => (v == null ? '' : String(v).trim());
const PURE = new RegExp(`^${NUM}$`);

/** First number followed by one of the unit spellings, or a bare number. */
function numberWithUnit(raw, unitPattern) {
  const s = asText(raw);
  if (!s) return null;
  const bare = PURE.exec(s);
  if (bare) return toNumber(bare[1]);
  const m = new RegExp(`${NUM}\\s*(?:${unitPattern})(?![a-z])`, 'i').exec(s);
  return m ? toNumber(m[1]) : null;
}

function weightBasis(raw) {
  const s = asText(raw).toLowerCase();
  if (/ordre de marche|tous pleins|pleins faits|en charge/.test(s)) return 'ordre de marche';
  if (/\b[àa] sec\b|\bdry\b/.test(s)) return 'à sec';
  return null;
}

function fuelProtocol(raw) {
  const m = /\b(WMTC(?:\s*\d)?|NEDC|WLTP|ECE\s*R?\s*\d*)\b/i.exec(asText(raw));
  return m ? m[1].toUpperCase().replace(/\s+/g, ' ') : null;
}

function priceTnd(raw) {
  const s = asText(raw);
  const m = new RegExp(`^${NUM}\\s*(?:dt|tnd|dinars?)?$`, 'i').exec(s);
  return m ? toNumber(m[1]) : null;
}

function category(raw) {
  return /scooter/i.test(asText(raw)) ? 'SCOOTER' : 'MOTO';
}

function obj(v) {
  if (v && typeof v === 'object') return v;
  if (typeof v === 'string') { try { return JSON.parse(v) || {}; } catch { return {}; } }
  return {};
}

function mapCatalogRow(r) {
  const engine = obj(r.engine);
  const dims = obj(r.dimensions);
  const weightRaw = dims.weight;
  const price = priceTnd(r.price_new);
  const fuel = numberWithUnit(r.consumption, String.raw`l\s*\/\s*100(?:\s*km)?`);
  return {
    id: String(r.id),
    brand: asText(r.brand),
    model: asText(r.model),
    year: r.year == null ? null : String(r.year),
    category: category(r.category),
    image: asText(r.image) || null,
    specs: {
      cc: numberWithUnit(engine.cc, String.raw`cc|cm3|cm³`),
      power_ch: numberWithUnit(engine.power, String.raw`ch|cv`),
      torque_nm: numberWithUnit(engine.torque, String.raw`nm|n\.m|n·m`),
      weight_kg: numberWithUnit(weightRaw, 'kg'),
      fuel_l_100km: fuel,
      price_tnd: price,
    },
    weight_basis: weightBasis(weightRaw),
    fuel_protocol: fuel == null ? null : fuelProtocol(r.consumption),
    price_basis: price == null ? null : 'prix_neuf_moto_scoot_tnd',
    updated_at: r.updated_at ? new Date(r.updated_at).toISOString() : null,
  };
}

module.exports = { mapCatalogRow, numberWithUnit, weightBasis, fuelProtocol, priceTnd, category };
