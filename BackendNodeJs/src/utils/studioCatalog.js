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

const BASIS_PATTERNS = [
  ['ordre de marche', /ordre de marche|tous pleins(?: faits)?|pleins faits|en charge/gi],
  // \b does not see « à » as a letter: use Unicode letter look-arounds.
  ['à sec', /(?<![\p{L}\d])[àa] sec(?![\p{L}])|\bdry\b/giu],
];

/**
 * Weight and its basis, taken from the SAME figure. A text can carry two
 * weights ("120 kg à sec / 135 kg en ordre de marche"): each basis phrase
 * is given to the nearest "… kg" figure, then the running-order figure is
 * kept (else the dry one). A figure claimed by both phrases, or several
 * figures without any phrase, give no basis — nothing is guessed.
 */
function weightWithBasis(raw) {
  const s = asText(raw);
  if (!s) return { value: null, basis: null };
  const bare = PURE.exec(s);
  if (bare) return { value: toNumber(bare[1]), basis: null };
  const figures = [];
  const re = new RegExp(`${NUM}\\s*kg(?![a-z])`, 'gi');
  for (let m; (m = re.exec(s));) {
    figures.push({ start: m.index, end: m.index + m[0].length, value: toNumber(m[1]), bases: new Set() });
  }
  if (!figures.length) return { value: null, basis: null };
  for (const [basis, pattern] of BASIS_PATTERNS) {
    pattern.lastIndex = 0;
    for (let m; (m = pattern.exec(s));) {
      const ps = m.index;
      const pe = m.index + m[0].length;
      let best = null;
      let bestDist = Infinity;
      for (const f of figures) {
        const dist = pe <= f.start ? f.start - pe : ps >= f.end ? ps - f.end : 0;
        if (dist < bestDist) { best = f; bestDist = dist; }
      }
      best.bases.add(basis);
    }
  }
  const clear = (f) => (f.bases.size === 1 ? [...f.bases][0] : null);
  for (const wanted of ['ordre de marche', 'à sec']) {
    const f = figures.find((x) => clear(x) === wanted && x.value != null);
    if (f) return { value: f.value, basis: wanted };
  }
  const values = [...new Set(figures.map((f) => f.value).filter((v) => v != null))];
  return values.length === 1 ? { value: values[0], basis: null } : { value: null, basis: null };
}

function weightBasis(raw) {
  return weightWithBasis(raw).basis;
}

function fuelProtocol(raw) {
  const m = /\b(WMTC(?:\s*\d)?|NEDC|WLTP|ECE\s*R?\s*\d*)\b/i.exec(asText(raw));
  return m ? m[1].toUpperCase().replace(/\s+/g, ' ') : null;
}

/**
 * Plain new price in dinars. A dot between groups of three digits is a
 * thousands separator ("12.500 DT" = 12 500 DT, as the site shows it:
 * utils/formatUtils.formatPrice keeps the digits only).
 */
function priceTnd(raw) {
  const s = asText(raw);
  const dotted = /^(\d{1,3}(?:\.\d{3})+)\s*(?:dt|tnd|dinars?)?$/i.exec(s);
  if (dotted) return toNumber(dotted[1].replace(/\./g, ''));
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
  const weight = weightWithBasis(dims.weight);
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
      weight_kg: weight.value,
      fuel_l_100km: fuel,
      price_tnd: price,
    },
    weight_basis: weight.value == null ? null : weight.basis,
    fuel_protocol: fuel == null ? null : fuelProtocol(r.consumption),
    price_basis: price == null ? null : 'prix_neuf_moto_scoot_tnd',
    updated_at: r.updated_at ? new Date(r.updated_at).toISOString() : null,
  };
}

module.exports = { mapCatalogRow, numberWithUnit, weightBasis, weightWithBasis, fuelProtocol, priceTnd, category };
