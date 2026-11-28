/**
 * First number of a free-text spec value (« 1 649 cc », « 124,9 cm³ »,
 * « 1200cc », « 9.3 kW »), the one rule for the page, the crawler HTML and
 * both JSON-LD.
 * - A space (also non-breaking or thin) before a group of exactly three
 *   digits is a thousands separator: « 1 649 cc » → 1649, « 1 200 cc » → 1200.
 *   It used to stop at the space and read 1.
 * - A comma or a dot is the decimal mark: « 124,9 cc » → 124.9, never 1249.
 */
export function parseSpecNumber(v: unknown): number | null {
  const s = String(v ?? '').replace(/(\d)[\s  ](?=\d{3}(?!\d))/g, '$1');
  const m = s.match(/\d+(?:[.,]\d+)?/);
  if (!m) return null;
  const n = parseFloat(m[0].replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
}
