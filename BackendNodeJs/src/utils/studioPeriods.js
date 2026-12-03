/**
 * Social Media Studio — analysis periods, resolved on the server in the
 * Africa/Tunis calendar.
 *
 * Every period is a half-open interval [start, endExclusive) of UTC instants
 * whose bounds are local midnights in Tunisia. "N derniers jours" means N
 * calendar days ending today included (same convention as the admin brand
 * trends panel: CURRENT_DATE - (N - 1)), so today is partial. Weeks start on
 * Monday (French convention). For a period that is not over yet the data
 * only runs until now: `dataThrough` says so and the label names the real
 * interval ("DU 1ER AU 3 DÉCEMBRE 2026").
 */

const TZ = 'Africa/Tunis';
const PERIODS = [
  'today', 'yesterday', '7days', '30days', '90days',
  'current_week', 'last_week', 'current_month', 'last_month',
  'specific', 'current_year', 'last_year', 'custom',
];
const MONTHS = [
  'JANVIER', 'FÉVRIER', 'MARS', 'AVRIL', 'MAI', 'JUIN',
  'JUILLET', 'AOÛT', 'SEPTEMBRE', 'OCTOBRE', 'NOVEMBRE', 'DÉCEMBRE',
];
const MAX_CUSTOM_DAYS = 3 * 366;

function badRequest(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

const partsFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: TZ, hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
});

/** Wall-clock parts of an instant in Tunisia. */
function localParts(instant) {
  const p = {};
  for (const { type, value } of partsFmt.formatToParts(instant)) p[type] = Number(value);
  return p;
}

/** Offset of Tunisia at this instant, in minutes (60 today: UTC+1, no DST). */
function offsetMinutes(instant) {
  const p = localParts(instant);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(instant.getTime() / 1000) * 1000) / 60000);
}

/** A calendar day {y, m, d} (month 1-12); out-of-range values roll over. */
function day(y, m, d) {
  const t = new Date(Date.UTC(y, m - 1, d));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}
const addDays = (c, n) => day(c.y, c.m, c.d + n);
const dayKey = (c) => `${c.y}-${String(c.m).padStart(2, '0')}-${String(c.d).padStart(2, '0')}`;
const cmp = (a, b) => (dayKey(a) < dayKey(b) ? -1 : dayKey(a) > dayKey(b) ? 1 : 0);

/** UTC instant of local midnight at the start of calendar day c. */
function localMidnight(c) {
  const guess = new Date(Date.UTC(c.y, c.m - 1, c.d));
  let t = guess.getTime() - offsetMinutes(guess) * 60000;
  // A second pass settles a day whose offset differs from the guess's.
  t = guess.getTime() - offsetMinutes(new Date(t)) * 60000;
  return new Date(t);
}

function todayIn(now) {
  const p = localParts(now);
  return { y: p.year, m: p.month, d: p.day };
}

function parseDay(value, name) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
  if (!m) throw badRequest(`${name} doit être au format AAAA-MM-JJ`);
  const c = { y: +m[1], m: +m[2], d: +m[3] };
  if (cmp(day(c.y, c.m, c.d), c) !== 0) throw badRequest(`${name} n’est pas une date valide`);
  return c;
}

function dayLabel(c) {
  return `${c.d === 1 ? '1ER' : c.d} ${MONTHS[c.m - 1]} ${c.y}`;
}

/** French label of the inclusive interval [first, last]. */
function rangeLabel(first, last) {
  if (cmp(first, last) === 0) return dayLabel(first);
  const lastDayOfMonth = addDays(day(last.y, last.m + 1, 1), -1);
  if (first.d === 1 && first.y === last.y && first.m === last.m && cmp(last, lastDayOfMonth) === 0) {
    return `${MONTHS[first.m - 1]} ${first.y}`;
  }
  if (first.y === last.y && first.m === 1 && first.d === 1 && last.m === 12 && last.d === 31) {
    return `ANNÉE ${first.y}`;
  }
  const d1 = first.d === 1 ? '1ER' : String(first.d);
  if (first.y !== last.y) return `DU ${dayLabel(first)} AU ${dayLabel(last)}`;
  if (first.m !== last.m) return `DU ${d1} ${MONTHS[first.m - 1]} AU ${dayLabel(last)}`;
  return `DU ${d1} AU ${dayLabel(last)}`;
}

/**
 * Resolve { period, month, from, to } to an interval.
 * Throws an Error with status 400 on an invalid query.
 */
function resolvePeriod(q, now = new Date()) {
  const period = String(q.period || '');
  if (!PERIODS.includes(period)) throw badRequest('Période inconnue');
  const today = todayIn(now);
  let first;
  let lastExclusive; // calendar day after the last included day

  switch (period) {
    case 'today': first = today; lastExclusive = addDays(today, 1); break;
    case 'yesterday': first = addDays(today, -1); lastExclusive = today; break;
    case '7days':
    case '30days':
    case '90days': {
      const n = parseInt(period, 10);
      first = addDays(today, -(n - 1));
      lastExclusive = addDays(today, 1);
      break;
    }
    case 'current_week':
    case 'last_week': {
      const dow = (new Date(Date.UTC(today.y, today.m - 1, today.d)).getUTCDay() + 6) % 7; // Monday = 0
      const monday = addDays(today, -dow);
      first = period === 'current_week' ? monday : addDays(monday, -7);
      lastExclusive = addDays(first, 7);
      break;
    }
    case 'current_month': first = day(today.y, today.m, 1); lastExclusive = day(today.y, today.m + 1, 1); break;
    case 'last_month': first = day(today.y, today.m - 1, 1); lastExclusive = day(today.y, today.m, 1); break;
    case 'specific': {
      const m = /^(\d{4})-(\d{2})$/.exec(String(q.month || ''));
      if (!m || +m[2] < 1 || +m[2] > 12) throw badRequest('Le mois doit être au format AAAA-MM');
      first = day(+m[1], +m[2], 1);
      if (cmp(first, today) > 0) throw badRequest('Ce mois n’a pas encore commencé');
      lastExclusive = day(first.y, first.m + 1, 1);
      break;
    }
    case 'current_year': first = day(today.y, 1, 1); lastExclusive = day(today.y + 1, 1, 1); break;
    case 'last_year': first = day(today.y - 1, 1, 1); lastExclusive = day(today.y, 1, 1); break;
    case 'custom': {
      first = parseDay(q.from, 'La date de début');
      const last = parseDay(q.to, 'La date de fin');
      if (cmp(first, last) > 0) throw badRequest('La date de début doit précéder la date de fin');
      if (cmp(first, today) > 0) throw badRequest('La période commence dans le futur');
      const span = Math.round((Date.UTC(last.y, last.m - 1, last.d) - Date.UTC(first.y, first.m - 1, first.d)) / 86400000) + 1;
      if (span > MAX_CUSTOM_DAYS) throw badRequest('Période personnalisée limitée à trois ans');
      lastExclusive = addDays(last, 1);
      break;
    }
    default: throw badRequest('Période inconnue');
  }

  const start = localMidnight(first);
  const endExclusive = localMidnight(lastExclusive);
  const partial = endExclusive.getTime() > now.getTime();
  // The label names the days that really carry data.
  const lastIncluded = partial && cmp(addDays(lastExclusive, -1), today) > 0 ? today : addDays(lastExclusive, -1);
  return {
    period,
    start,
    endExclusive,
    dataThrough: partial ? now : endExclusive,
    partial,
    firstDay: dayKey(first),
    lastDay: dayKey(lastIncluded),
    label: rangeLabel(first, lastIncluded),
  };
}

module.exports = { resolvePeriod, localMidnight, todayIn, rangeLabel, PERIODS, TZ };
