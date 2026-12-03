/**
 * Social Media Studio — Canvas 2D engine.
 *
 * Port of the V3.18 reference (drawStats, drawVersus, footerPlan,
 * paintFooter, drawSpecPair, drawSpecLabel, specIcon, text, rect, contain)
 * with the same formulas, fonts and colours. Differences with the prototype
 * are structural only: every input is an explicit argument (no DOM reads),
 * and each draw returns a report (blocking errors, non-blocking warnings,
 * the real sizes) instead of writing to the page. The canvas is always the
 * exact format size; the preview only scales it with CSS.
 */
import {
  FORMATS, SAFE_INNER_PADDING, MIN_CONTENT_HEIGHT, MIN_CONTENT_WIDTH, SPEC_DEFS, STATS_TITLES,
  type Banner, type FormatKey, type Margins, type RankKind, type SpecKey, type StatsComposition,
  type VersusComposition,
} from './studioConfig';
import { displaySpec } from './specValues';

/** The subset of CanvasRenderingContext2D the engine uses (tests fake it). */
export type Ctx = Pick<CanvasRenderingContext2D,
  'fillStyle' | 'strokeStyle' | 'lineWidth' | 'lineJoin' | 'lineCap' | 'font' | 'textAlign' | 'textBaseline'
  | 'beginPath' | 'closePath' | 'moveTo' | 'lineTo' | 'arc' | 'roundRect' | 'fill' | 'stroke' | 'fillRect'
  | 'strokeRect' | 'fillText' | 'measureText' | 'drawImage' | 'save' | 'restore' | 'translate' | 'scale'
  | 'setLineDash'>;

/** A decoded image (HTMLImageElement in the browser). */
export interface Img { width: number; height: number; naturalWidth?: number; naturalHeight?: number }
const nat = (im: Img) => ({ w: im.naturalWidth || im.width, h: im.naturalHeight || im.height });

export interface RenderReport {
  errors: string[];
  warnings: string[];
  width: number;
  height: number;
  info: Record<string, number | string>;
}

const INK = '#171717';
const HI = '#C74200';
const DECOR_LIGHT = '#FFD0B4';
const ARIAL = 'Arial, sans-serif';
const BANNER_FAMILY = 'Inter, Lato, Arial, sans-serif';

/** Deduplicate, and fold "Texte trop petit : x" messages into one line. */
export function summarizeErrors(list: string[]): string[] {
  const small: string[] = [];
  const out: string[] = [];
  for (const e of list) {
    const m = /^Texte trop petit : (.*)$/.exec(e);
    if (m) { if (!small.includes(m[1])) small.push(m[1]); } else if (!out.includes(e)) out.push(e);
  }
  if (small.length) out.push(`Texte trop petit : ${small.join(', ')}`);
  return out;
}

class Painter {
  errors: string[] = [];
  warnings: string[] = [];
  constructor(public ctx: Ctx) {}

  rect(x: number, y: number, w: number, h: number, r: number, c: string) {
    const { ctx } = this;
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(0, w), Math.max(0, h), Math.max(0, Math.min(r, w / 2, h / 2)));
    ctx.fill();
  }

  poly(points: [number, number][], c: string) {
    const { ctx } = this;
    ctx.fillStyle = c;
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath();
    ctx.fill();
  }

  /** Single-line text shrunk until it fits maxW; flags sizes under `min`. */
  text(t: string, x: number, y: number, maxW: number, maxH: number, target: number, weight: number, color: string, align: CanvasTextAlign = 'center', min = 18) {
    const { ctx } = this;
    t = String(t);
    let f = Math.max(1, Math.min(target, maxH * 0.93));
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    const set = () => { ctx.font = `${weight} ${f}px ${ARIAL}`; };
    set();
    while (ctx.measureText(t).width > maxW && f > 1) { f -= 0.5; set(); }
    if (t && f < min) this.errors.push(`Texte trop petit : ${t}`);
    ctx.fillStyle = color;
    ctx.fillText(t, x, y);
    return f;
  }

  /** Draw the whole image inside the box: no crop, no distortion. */
  contain(im: Img | null, x: number, y: number, w: number, h: number) {
    if (!im) return;
    const { w: iw, h: ih } = nat(im);
    if (!iw || !ih) return;
    const s = Math.min(w / iw, h / ih);
    this.ctx.drawImage(im as CanvasImageSource, x + (w - iw * s) / 2, y + (h - ih * s) / 2, iw * s, ih * s);
  }

  decor(H: number, orange: string) {
    this.poly([[0, 0], [86, 0], [0, 94]], orange);
    this.poly([[105, 0], [145, 0], [0, 159], [0, 116]], DECOR_LIGHT);
    this.poly([[1080, H], [994, H], [1080, H - 94]], orange);
  }
}

/* ------------------------------------------------------------------ */
/* Frame: content box from Safe Zones or manual margins                */
/* ------------------------------------------------------------------ */

export interface Frame {
  W: number; H: number;
  L: number; R: number; T: number; B: number;
  safe: boolean;
  social: { mt: number; mb: number; ml: number; mr: number };
  manual: Margins;
}

export function computeFrame(format: FormatKey, safe: boolean, manual: Margins, rtl: boolean, extraTop = 0): Frame {
  const fmt = FORMATS[format];
  let { left: ml, right: mr } = fmt.safe;
  const { top: mt, bottom: mb } = fmt.safe;
  // TikTok RTL mirrors the social side margins only (reference behaviour).
  if (rtl && format.startsWith('t')) [ml, mr] = [mr, ml];
  const H = fmt.height;
  const pad = SAFE_INNER_PADDING;
  return {
    W: fmt.width,
    H,
    L: safe ? ml + pad : manual.left,
    R: fmt.width - (safe ? mr + pad : manual.right),
    T: (safe ? mt + pad : manual.top) + extraTop,
    B: H - (safe ? mb + pad : manual.bottom),
    safe,
    social: { mt, mb, ml, mr },
    manual,
  };
}

function frameIsValid(fr: Frame, p: Painter) {
  if (fr.R - fr.L >= MIN_CONTENT_WIDTH && fr.B - fr.T >= MIN_CONTENT_HEIGHT) return true;
  p.errors.push('Marges trop importantes : surface de contenu insuffisante.');
  return false;
}

function drawGuides(ctx: Ctx, fr: Frame) {
  const { H, social: { mt, mb, ml, mr } } = fr;
  ctx.fillStyle = '#e1353526';
  ctx.fillRect(0, 0, 1080, mt);
  ctx.fillRect(0, H - mb, 1080, mb);
  ctx.fillRect(0, mt, ml, H - mt - mb);
  ctx.fillRect(1080 - mr, mt, mr, H - mt - mb);
  ctx.strokeStyle = '#19824b';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 8]);
  ctx.strokeRect(ml, mt, 1080 - ml - mr, H - mt - mb);
  ctx.setLineDash([]);
  if (!fr.safe) {
    const m = fr.manual;
    ctx.strokeStyle = '#2575b8';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 5]);
    if (1080 - m.left - m.right > 0 && H - m.top - m.bottom > 0) ctx.strokeRect(m.left, m.top, 1080 - m.left - m.right, H - m.top - m.bottom);
    ctx.setLineDash([]);
  }
}

/** Manual margins that leave the social safe zone: warning, never blocking. */
function warnOutsideSafe(fr: Frame, contentTop: number, contentBottom: number, p: Painter) {
  if (fr.safe) return;
  const { mt, mb, ml, mr } = fr.social;
  if (contentTop < mt || fr.L < ml || fr.R > 1080 - mr || contentBottom > fr.H - mb) {
    p.warnings.push('Contenu hors Safe Zones sociales (marges manuelles).');
  }
}

/* ------------------------------------------------------------------ */
/* Banner                                                              */
/* ------------------------------------------------------------------ */

interface Run { t: string; weight: number; w?: number }
export interface FooterPlan {
  enabled: boolean;
  h: number;
  stacked: boolean;
  runs: Run[];
  /** stacked: one size per line */
  sizes: number[];
  /** inline: shared size, gap between the two runs and measured total width */
  size: number;
  gap: number;
  total: number;
  pad: number;
  inter: number;
}

export function footerPlan(ctx: Ctx, b: Banner, W: number, errors: string[]): FooterPlan {
  const runs: Run[] = [
    { t: b.line1.trim().replace(/\s+/g, ' '), weight: 400 },
    { t: b.line2.trim().replace(/\s+/g, ' '), weight: 700 },
  ].filter((r) => r.t);
  if (!b.footer || runs.length === 0) return { enabled: false, h: 0, stacked: false, runs: [], sizes: [], size: 0, gap: 0, total: 0, pad: 0, inter: 0 };
  const pad = b.pad;
  if (b.footerLayout === 'stacked') {
    const sizes = [(27 * b.fs) / 100, (34 * b.fs) / 100];
    const h = 2 * pad + runs.reduce((acc, _r, i) => acc + sizes[i] * 1.18, 0) + (runs.length === 2 ? b.inter : 0);
    return { enabled: true, h, stacked: true, runs, sizes, size: 0, gap: 0, total: 0, pad, inter: b.inter };
  }
  let size = (34 * b.fs) / 100;
  let gap = 0;
  let total = 0;
  const maxW = W - 2 * Math.max(14, pad);
  const measure = () => {
    gap = runs.length === 2 ? size * 0.34 : 0;
    total = gap;
    for (const r of runs) {
      ctx.font = `${r.weight} ${size}px ${BANNER_FAMILY}`;
      r.w = ctx.measureText(r.t).width;
      total += r.w;
    }
  };
  measure();
  while (total > maxW && size > 1) { size = Math.max(1, size - 0.25); measure(); }
  if (size < 20 || total > maxW) errors.push('Bandeau trop long pour une ligne lisible : réduire le texte ou les marges.');
  return { enabled: true, h: 2 * pad + size * 1.25, stacked: false, runs, sizes: [], size, gap, total, pad, inter: 0 };
}

function paintFooter(p: Painter, plan: FooterPlan, L: number, y: number, W: number, orange: string) {
  if (!plan.enabled) return;
  const { ctx } = p;
  p.rect(L, y, W, plan.h, 18, orange);
  const C = L + W / 2;
  if (plan.stacked) {
    let yy = y + plan.pad;
    plan.runs.forEach((r, i) => {
      const fs = plan.sizes[i];
      p.text(r.t, C, yy + (fs * 1.18) / 2, W - 26, fs * 1.18, fs, r.weight, '#fff', 'center', 20);
      yy += fs * 1.18 + plan.inter;
    });
    return;
  }
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#fff';
  let x = C - plan.total / 2;
  const baseline = y + plan.h / 2 + plan.size * 0.34;
  for (const r of plan.runs) {
    ctx.font = `${r.weight} ${plan.size}px ${BANNER_FAMILY}`;
    ctx.fillText(r.t, x, baseline);
    x += (r.w || 0) + plan.gap;
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Statistics                                                          */
/* ------------------------------------------------------------------ */

export interface RankRow { label: string; percentage: number }

export interface StatsInput {
  format: FormatKey;
  safe: boolean;
  margins: Margins;
  rtl: boolean;
  guides: boolean;
  comp: StatsComposition;
  banner: Banner;
  kind: RankKind;
  rows: RankRow[];
  periodLabel: string;
  available: boolean;
  logo: Img | null;
}

export const fmtPct = (v: number | null) => (v == null ? '—' : `${v.toFixed(1).replace('.', ',')}%`);

export function drawStats(ctx: Ctx, input: StatsInput): RenderReport {
  const p = new Painter(ctx);
  const c = input.comp;
  const n = c.controls;
  const fr = computeFrame(input.format, input.safe, input.margins, input.rtl);
  const { H, L, R, T, B } = fr;
  const W = R - L;
  const C = (L + R) / 2;
  const A = B - T;
  const orange = c.rankOrange;
  const report = (info: Record<string, number | string> = {}): RenderReport => ({ errors: summarizeErrors(p.errors), warnings: [...new Set(p.warnings)], width: 1080, height: H, info });

  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 1080, H);
  if (!frameIsValid(fr, p)) return report();
  if (c.rankDecor) p.decor(H, orange);

  const compact = A < 1100;
  const scale = n.rTitle / 100;
  let y = T;
  const h1 = (compact ? 52.5 : 69.5) * scale;
  const h2 = h1;
  const brands = input.kind === 'brands';
  const [titlePrimary, titleSecondary] = brands ? STATS_TITLES.brands : STATS_TITLES.models;
  const regularFamily = 'Inter, Lato, Arial, sans-serif';
  const blackFamily = 'Inter, Lato, "Arial Black", Arial, sans-serif';
  const logoW = c.rankLogo ? Math.min((128 * n.rLogo) / 100, W * 0.18, (h1 + h2 - 12) * 1.57) : 0;
  const logoGap = logoW ? Math.min(24, W * 0.032) : 0;
  const titleW = W - logoW - logoGap;
  let titleFont = Math.max(1, Math.min(68 * scale, titleW * 0.105 * scale, h1 * 0.93));
  const titleFits = () => {
    ctx.font = `400 ${titleFont}px ${regularFamily}`;
    const w1 = ctx.measureText(titlePrimary).width;
    ctx.font = `900 ${titleFont}px ${blackFamily}`;
    return Math.max(w1, ctx.measureText(titleSecondary).width) <= titleW;
  };
  while (titleFont > 1 && !titleFits()) titleFont = Math.max(1, titleFont - 0.5);
  if (titleFont < 25) p.errors.push('Titres trop petits');
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = INK;
  ctx.font = `400 ${titleFont}px ${regularFamily}`;
  if (logoW) {
    if (input.logo && nat(input.logo).w) {
      const { w: lw, h: lh } = nat(input.logo);
      const logoH = (logoW * lh) / lw;
      ctx.drawImage(input.logo as CanvasImageSource, R - logoW, T + (h1 + h2 - logoH) / 2, logoW, logoH);
    } else p.errors.push('Logo M en cours de chargement');
  }
  ctx.fillStyle = INK;
  ctx.font = `400 ${titleFont}px ${regularFamily}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(titlePrimary, L, y + h1 / 2);
  y += h1;
  ctx.font = `900 ${titleFont}px ${blackFamily}`;
  ctx.fillText(titleSecondary, L, y + h2 / 2);
  y += h2 + 8;
  const dateH = 42;
  p.rect(L, y + 4, 5, dateH - 8, 2, orange);
  const periodFont = p.text(input.periodLabel || 'PÉRIODE', L + 14, y + dateH / 2, W - 35, dateH, Math.min(32, W * 0.05), 400, INK, 'left', 19);
  y += dateH + n.rPeriodGap;

  const footer = footerPlan(ctx, input.banner, W, p.errors);
  const foot = footer.enabled;
  const fh = footer.h;
  const noteText = c.rankNoteText.trim().replace(/\s+/g, ' ');
  const showNote = c.rankNote && !!noteText;
  const noteMaxW = W - 24;
  let noteFont = n.rNoteSize;
  let noteLines: string[] = [];
  let noteH = 0;
  const wrapNote = (f2: number) => {
    ctx.font = `400 ${f2}px ${ARIAL}`;
    const out: string[] = [];
    let line = '';
    for (const word of noteText.split(' ')) {
      const trial = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(trial).width > noteMaxW) { out.push(line); line = word; } else line = trial;
    }
    if (line) out.push(line);
    return out;
  };
  if (showNote) {
    for (; noteFont >= 18; noteFont--) {
      noteLines = wrapNote(noteFont);
      if (noteLines.length <= 2 && noteLines.every((t) => ctx.measureText(t).width <= noteMaxW)) break;
    }
    if (noteFont < 18) {
      noteFont = 18;
      p.errors.push('Note trop longue pour deux lignes lisibles : raccourcir le texte.');
      noteLines = wrapNote(noteFont).slice(0, 2);
    }
    noteH = noteLines.length * noteFont * 1.28;
  }
  const noteReserve = showNote ? n.rNoteGap + noteH + (foot ? n.rNoteFooterGap : 0) : foot ? 16 : 0;
  const count = input.rows.length || 10;
  const gap = n.rGap;
  const end = B - fh - noteReserve;
  const rh = Math.min(H === 1920 ? 146 : 110, (end - y - (count - 1) * gap) / count);
  if (rh < 43) p.errors.push('Classement trop serré');
  const bar = c.rankBars && W >= 620;
  const axis = Math.max(20, Math.ceil(Math.max(0, ...input.rows.map((r) => r.percentage)) / 10) * 10);
  if (!input.available) p.errors.push('Statistiques non disponibles');
  const rows: { label: string; percentage: number | null }[] = input.available
    ? input.rows
    : Array.from({ length: 10 }, () => ({ label: '—', percentage: null }));
  const rowH0 = Math.max(1, rh);
  const availableRowH = Math.max(1, (end - y - (count - 1) * gap) / count);
  const nameScale = (brands ? n.rBrandNames : n.rModelNames) / 100;
  const pad0 = Math.min(18, W * 0.023);
  const rr0 = Math.max(6, Math.min(27, (rowH0 - 10) / 2));
  const barX0 = L + W * 0.55;
  const valW0 = W * 0.24;
  const right0 = R - pad0;
  const fitColumn = (labels: string[], target: number, width: number, height: number) => {
    let f2 = Math.max(1, Math.min(target, height * 0.93));
    while (f2 > 1) {
      ctx.font = `800 ${f2}px ${ARIAL}`;
      if (labels.every((t) => ctx.measureText(t).width <= width)) break;
      f2 = Math.max(1, f2 - 0.5);
    }
    return f2;
  };
  const nameTarget = Math.min(43, rowH0 * 0.6) * nameScale;
  const pctTarget = (Math.min(46, rowH0 * 0.68) * n.rValues) / 100;
  const pctFont = fitColumn(rows.map((r) => fmtPct(r.percentage)), pctTarget, valW0 - 3, availableRowH - 8);
  const rowH = Math.max(1, Math.min(availableRowH, Math.max(rowH0 * nameScale, pctFont / 0.93 + 8, 34)));
  const rr = Math.max(1, Math.min(rr0 * nameScale, (rowH - 8) / 2, 36));
  const x0 = L + pad0 + rr * 2 + 15;
  const maxName0 = (bar ? barX0 : right0 - valW0) - x0 - 12;
  const nameFont = fitColumn(rows.map((r) => r.label.toUpperCase()), nameTarget, maxName0, rowH - 8);
  const rankFont = fitColumn(rows.map((_r, i) => String(i + 1)), rr, rr * 2 - 5, rr * 2);
  const barH = Math.min(12, rowH * 0.23);
  rows.forEach((r, i) => {
    const mid = y + rowH / 2;
    if (c.rankRowBg) p.rect(L, y, W, rowH, Math.min(n.rRadius, rowH / 2), c.rankGray);
    p.rect(L + pad0, mid - rr, rr * 2, rr * 2, rr, orange);
    p.text(String(i + 1), L + pad0 + rr, mid, rr * 2 - 5, rr * 2, rankFont, 800, '#fff', 'center', 15);
    p.text(r.label.toUpperCase(), x0, mid, maxName0, rowH - 8, nameFont, 800, INK, 'left', 18);
    if (bar) {
      const bw = W * 0.18;
      p.rect(barX0, mid - barH / 2, bw, barH, barH / 2, '#DCDCE0');
      if (r.percentage != null) p.rect(barX0, mid - barH / 2, (bw * r.percentage) / axis, barH, barH / 2, orange);
    }
    p.text(fmtPct(r.percentage), right0, mid, valW0 - 3, rowH - 8, pctFont, 800, HI, 'right', 24);
    y += rowH + gap;
  });
  if (y - gap > end + 1) p.errors.push('Débordement du classement');
  let contentEnd = y - gap;
  if (showNote) {
    const noteY = contentEnd + n.rNoteGap;
    ctx.font = `400 ${noteFont}px ${ARIAL}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#626262';
    noteLines.forEach((line, i) => ctx.fillText(line, C, noteY + (i + 0.5) * noteFont * 1.28));
    contentEnd = noteY + noteH;
    if (contentEnd > B - fh - (foot ? n.rNoteFooterGap : 0) + 1) p.errors.push('Débordement de la note');
  }
  if (foot) paintFooter(p, footer, L, B - fh, W, orange);
  if (input.guides) drawGuides(ctx, fr);
  warnOutsideSafe(fr, T, foot ? B : contentEnd, p);
  return report({
    titleFont: Math.round(titleFont),
    periodFont: Math.round(periodFont),
    nameFont: Math.round(nameFont),
    rankFont: Math.round(rankFont),
    pctFont: Math.round(pctFont),
    rowH: Math.round(rowH),
    minHeightKept: rowH > rowH0 * nameScale + 0.5 ? 1 : 0,
    autoFit: nameFont < nameTarget - 0.5 || pctFont < pctTarget - 0.5 ? 1 : 0,
    noteFont: showNote ? noteFont : 0,
    noteLines: noteLines.length,
    bannerFont: footer.enabled && !footer.stacked ? Math.round(footer.size * 10) / 10 : 0,
    contentEnd: Math.round(contentEnd),
    footerTop: foot ? Math.round(B - fh) : 0,
  });
}

/* ------------------------------------------------------------------ */
/* Versus                                                              */
/* ------------------------------------------------------------------ */

export function specIcon(ctx: Ctx, i: number, x: number, y: number, size: number, color: string) {
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2);
  ctx.scale(size / 24, size / 24);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.7;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const path = (pts: [number, number][]) => { ctx.beginPath(); pts.forEach(([a, b], j) => (j ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.stroke(); };
  const box = (a: number, b: number, w: number, h: number, r = 1.5) => { ctx.beginPath(); ctx.roundRect(a, b, w, h, r); ctx.stroke(); };
  const circle = (a: number, b: number, r: number) => { ctx.beginPath(); ctx.arc(a, b, r, 0, Math.PI * 2); ctx.stroke(); };
  switch (i) {
    case 0: // piston
      box(6, 3, 12, 8, 1); path([[6, 7], [18, 7]]); path([[10, 11], [10, 16], [7, 20], [9, 22], [13, 18], [14, 11]]); break;
    case 1: // lightning
      path([[13, 2], [4, 13], [11, 13], [10, 22], [20, 10], [13, 10], [13, 2]]); break;
    case 2: // torque gauge
      ctx.beginPath(); ctx.arc(12, 12, 8, 0.1, Math.PI * 1.78); ctx.stroke(); path([[15, 3], [19, 6], [20, 1]]); circle(12, 12, 2); path([[12, 12], [16, 8]]); break;
    case 3: // weight
      box(4, 8, 16, 14, 2); ctx.beginPath(); ctx.arc(12, 7, 3, Math.PI, 0); ctx.stroke(); path([[9, 7], [9, 8]]); path([[15, 7], [15, 8]]); break;
    case 4: // fuel pump
      box(3, 3, 12, 18, 1); box(6, 6, 6, 6, 1); path([[1, 21], [17, 21]]); path([[15, 12], [18, 12], [18, 17], [21, 17], [21, 8], [18, 5]]); break;
    case 5: // price tag
      path([[3, 3], [12, 3], [22, 13], [13, 22], [3, 12], [3, 3]]); circle(8, 8, 1.6); break;
  }
  ctx.restore();
}

function drawSpecPair(p: Painter, va: string, vb: string, key: SpecKey, x1: number, x2: number, mid: number, width: number, height: number, target: number, win: number, ink: string) {
  const { ctx } = p;
  const parts = [displaySpec(va, key), displaySpec(vb, key)];
  let f = Math.max(1, Math.min(target, height * 0.82));
  let uf = 0;
  let gap = 0;
  const set = (weight: number, size: number) => { ctx.font = `${weight} ${size}px ${ARIAL}`; };
  const measure = (q: { v: string; u: string }) => {
    set(800, f);
    let w = ctx.measureText(q.v).width;
    if (q.u) { set(500, uf); w += gap + ctx.measureText(q.u).width; }
    return w;
  };
  do {
    uf = Math.max(1, Math.min(f, Math.max(18, f * 0.54)));
    gap = Math.max(3, f * 0.14);
    if (parts.every((q) => measure(q) <= width)) break;
    f -= 0.5;
  } while (f > 1);
  if (f < 26 || parts.some((q) => q.u && uf < 18)) p.errors.push(`Valeurs ou unités trop petites : ${SPEC_DEFS.find((d) => d.key === key)!.unit}`);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  parts.forEach((q, i) => {
    let x = (i ? x2 : x1) - measure(q) / 2;
    set(800, f);
    const baseline = mid + f * 0.34;
    ctx.fillStyle = (i === 0 && win > 0) || (i === 1 && win < 0) ? HI : ink;
    ctx.fillText(q.v, x, baseline);
    if (q.u) {
      x += ctx.measureText(q.v).width + gap;
      set(500, uf);
      ctx.fillStyle = '#555555';
      ctx.fillText(q.u, x, baseline);
    }
  });
  return f;
}

function drawSpecLabel(p: Painter, label: string, icon: number, c: number, mid: number, width: number, height: number, target: number, ink: string) {
  const { ctx } = p;
  let f = Math.max(1, Math.min(target, height * 0.8));
  let size = 0;
  let gap = 0;
  let tw = 0;
  do {
    size = Math.min(34, f * 1.05);
    gap = Math.max(5, f * 0.28);
    ctx.font = `700 ${f}px ${ARIAL}`;
    tw = ctx.measureText(label).width;
    if (size + gap + tw <= width) break;
    f -= 0.5;
  } while (f > 1);
  if (f < 20) p.errors.push(`Caractéristique trop petite : ${label}`);
  const x = c - (size + gap + tw) / 2;
  specIcon(ctx, icon, x + size / 2, mid, size, ink);
  ctx.font = `700 ${f}px ${ARIAL}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = ink;
  ctx.fillText(label, x + size + gap, mid);
}

export interface VersusSideInput {
  name: string;
  year: string;
  image: Img | null;
  /** Message when the photo is missing / failed (blocks export). */
  imageError: string | null;
  /** No vehicle picked yet (catalogue side): imageError already says so, no "name required" on top. */
  unselected?: boolean;
  specs: Record<SpecKey, string>;
}

export interface VersusInput {
  format: FormatKey;
  safe: boolean;
  margins: Margins;
  rtl: boolean;
  guides: boolean;
  comp: VersusComposition;
  banner: Banner;
  category: 'SCOOTER' | 'MOTO';
  sides: [VersusSideInput, VersusSideInput];
  /** Highlight per spec: +1 A, -1 B, 0 neutral (from specValues.winner). */
  winners: Record<SpecKey, number>;
  /** Extra blocking messages from the data layer (same fiche twice…). */
  dataErrors: string[];
}

export function drawVersus(ctx: Ctx, input: VersusInput): RenderReport {
  const p = new Painter(ctx);
  const c = input.comp;
  const n = c.controls;
  const fr = computeFrame(input.format, input.safe, input.margins, input.rtl, n.top);
  const { H, L, R, T, B } = fr;
  const W = R - L;
  const C = (L + R) / 2;
  const A = B - T;
  const orange = c.orange;
  const report = (info: Record<string, number | string> = {}): RenderReport => ({ errors: summarizeErrors(p.errors), warnings: [...new Set(p.warnings)], width: 1080, height: H, info });

  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 1080, H);
  p.errors.push(...input.dataErrors);
  if (!frameIsValid(fr, p)) return report();
  if (c.decor) p.decor(H, orange);

  input.sides.forEach((s, i) => {
    const tag = i ? 'B' : 'A';
    if (!s.name.trim() && !s.unselected) p.errors.push(`Nom du véhicule ${tag} requis`);
    if (s.imageError) p.errors.push(s.imageError);
  });
  const rows = SPEC_DEFS.filter((d) => c.enabledSpecs[d.key]);
  if (!rows.length) p.errors.push('Sélectionner au moins un critère');

  const footer = footerPlan(ctx, input.banner, W, p.errors);
  const foot = footer.enabled;
  const fh = footer.h;
  const compact = A < 1100;
  const titleH = (Math.min(compact ? 66 : 99, A * 0.105) * n.title) / 100;
  const subH = c.subtitle ? (compact ? 29 : 35) : 0;
  const heroH = (Math.min(W * 0.31, A * (compact ? 0.18 : 0.24)) * n.photo) / 100;
  const namesH = c.year ? (compact ? 59 : 73) : 47;
  const gap = n.gap;
  const topSpace = compact ? 10 : 18;
  const midSpace = compact ? 12 : 20;
  const footGap = foot ? (compact ? 12 : 20) : 0;
  const left = A - titleH - subH - topSpace - heroH - namesH - midSpace - fh - footGap - Math.max(0, rows.length - 1) * gap;
  let rowH = left / Math.max(1, rows.length);
  if (rowH < 62) p.errors.push('Hauteur des lignes insuffisante : réduire les photos, le titre ou les marges.');
  if (rowH < 15) rowH = 15;
  let y = T;
  const titleFont = p.text(c.headline.toUpperCase(), C, y + titleH / 2, W - 12, titleH, (Math.min(80, W * 0.12) * n.title) / 100, 900, INK, 'center', 30);
  y += titleH;
  if (c.subtitle) {
    p.text(`${input.category} VS ${input.category}`, C, y + subH / 2, W - 12, subH, 29, 800, HI, 'center', 20);
    y += subH;
  }
  y += topSpace;
  const vsR = (Math.min(47, W * 0.065) * n.vs) / 100;
  const iw = Math.max(10, W / 2 - vsR - 14);
  p.contain(input.sides[0].image, L, y, iw, heroH);
  p.contain(input.sides[1].image, R - iw, y, iw, heroH);
  p.rect(C - vsR, y + heroH / 2 - vsR, 2 * vsR, 2 * vsR, vsR, orange);
  p.text('VS', C, y + heroH / 2, 2 * vsR - 10, 2 * vsR, vsR, 900, '#fff', 'center', 18);
  y += heroH;
  for (let i = 0; i < 2; i++) {
    const x = i ? R - W * 0.25 : L + W * 0.25;
    const s = input.sides[i];
    p.text(s.name.toUpperCase(), x, y + (compact ? 18 : 24), W * 0.46, compact ? 35 : 43, compact ? 35 : 43, 900, INK, 'center', 24);
    if (c.year) p.text(s.year, x, y + (compact ? 45 : 57), W * 0.46, compact ? 22 : 26, compact ? 22 : 24, 400, '#666', 'center', 18);
  }
  y += namesH + midSpace;
  let valueFont = Infinity;
  rows.forEach((d) => {
    const r = n.radius;
    if (c.rowStyle === 'full') p.rect(L, y, W, rowH, r, c.gray);
    else p.rect(L + W * 0.31, y, W * 0.38, rowH, r, c.gray);
    if (c.dividers) {
      ctx.strokeStyle = '#d9d9d9';
      ctx.lineWidth = 1.5;
      [L + W * 0.31, L + W * 0.69].forEach((x) => { ctx.beginPath(); ctx.moveTo(x, y + 10); ctx.lineTo(x, y + rowH - 10); ctx.stroke(); });
    }
    const va = input.sides[0].specs[d.key].trim() || 'N.C.';
    const vb = input.sides[1].specs[d.key].trim() || 'N.C.';
    const win = c.highlight ? input.winners[d.key] || 0 : 0;
    const target = (Math.min(52, rowH * 0.62) * n.val) / 100;
    valueFont = Math.min(valueFont, drawSpecPair(p, va, vb, d.key, L + W * 0.155, R - W * 0.155, y + rowH / 2, W * 0.31 - 22, rowH - 12, target, win, INK));
    drawSpecLabel(p, d.label, d.icon, C, y + rowH / 2, W * 0.38 - 20, rowH - 12, (Math.min(34, rowH * 0.45) * n.label) / 100, INK);
    y += rowH + gap;
  });
  if (rows.length) y -= gap;
  if (foot) {
    y += footGap;
    paintFooter(p, footer, L, y, W, orange);
    y += fh;
  }
  if (y > B + 1) p.errors.push('Débordement vertical');
  if (input.guides) drawGuides(ctx, fr);
  warnOutsideSafe(fr, T, y, p);
  return report({
    titleFont: Math.round(titleFont),
    rowH: Math.round(rowH),
    valueFont: Number.isFinite(valueFont) ? Math.round(valueFont) : 0,
    bannerFont: footer.enabled && !footer.stacked ? Math.round(footer.size * 10) / 10 : 0,
    contentEnd: Math.round(y),
  });
}
