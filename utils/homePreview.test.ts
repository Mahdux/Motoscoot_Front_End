import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { homePreviewUrl, isHomePreview } from './homePreviewUrl';
import {
  AROUND_ME, BUDGET_STEPS, CC_BANDS, EMPTY_CHOICE, countMatches, distinctNames, listingRow, matches,
  modelsOf, nextStep, proofLine, searchTarget, sheetRow, yearSteps, type Choice, type Row,
} from '../components/home-preview/searchModel';
import type { TechSpec } from '../types';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const pick = (patch: Partial<Choice>): Choice => ({ ...EMPTY_CHOICE, ...patch });

const LISTINGS: Row[] = [
  { type: 'Scooter', brand: 'SYM', model: 'Jet X 125', year: 2023, price: 9500, governorate: 'Tunis', city: 'La Marsa' },
  { type: 'Scooter', brand: 'Sym', model: 'Jet 14', year: 2019, price: 6000, governorate: 'Sousse', city: 'Sousse' },
  { type: 'Moto', brand: 'Yamaha', model: 'MT-07 ABS', year: 2021, price: 32000, governorate: 'Tunis', city: 'Tunis' },
  { type: 'Moto', brand: 'BMW', model: 'GS 1200', year: null, price: null, governorate: 'Bizerte', city: 'Bizerte' },
];
const SHEETS: Row[] = [
  { type: 'Scooter', brand: 'SYM', model: 'Jet X', year: 2025, price: 9990, cc: 124.9, slug: 'sym-jet-x' },
  { type: 'Scooter', brand: 'Honda', model: 'PCX', year: 2025, price: 15000, cc: 125.8, slug: 'honda-pcx' },
  { type: 'Moto', brand: 'Honda', model: 'CB500F', year: 2024, price: null, cc: 471, slug: 'honda-cb500f' },
];

test('the test page is a variant of the home address, never a page of its own', () => {
  assert.equal(homePreviewUrl(), '/?apercu=hero');
  assert.equal(homePreviewUrl('casque'), '/?apercu=hero&photo=casque');
  assert.equal(homePreviewUrl('anything'), '/?apercu=hero');
  assert.equal(isHomePreview('home', { apercu: 'hero' }), true);
  assert.equal(isHomePreview('home', {}), false, 'the public home page is untouched');
  assert.equal(isHomePreview('search', { apercu: 'hero' }), false);
  const urls = read('utils/urlUtils.ts');
  assert.match(urls, /case 'home': path = '\/'; break;/);
  assert.match(urls, /case 'home-preview': return homePreviewUrl\(params\.photo\);/);
});

test('SEO: canonical is the home page and nothing a crawler reads leads to it', () => {
  const page = read('components/home-preview/HomePreview.tsx');
  assert.match(page, /<SEO title=\{HOME_SEO\.title\} rawTitle description=\{HOME_SEO\.description\} url="\/" \/>/);
  // The footer opens it with a button: no href to follow, on any page.
  const footer = read('components/Footer.tsx');
  assert.match(footer, /<button[^]*?onNavigate\?\.\('home-preview'\)[^]*?>©<\/button>/);
  assert.doesNotMatch(footer, /(?:to|href|view)=[^>]*(?:apercu|home-preview)/);
  const crawled = [
    'index.html', 'vercel.json', 'utils/footerLinks.ts', 'utils/detailHtml.ts', 'BackendNodeJs/src/routes/sitemap.js',
    ...readdirSync(new URL('../src/seo', import.meta.url)).filter((f) => f.endsWith('.ts')).map((f) => `src/seo/${f}`),
    ...readdirSync(new URL('../public', import.meta.url)).filter((f) => /\.(txt|xml|json)$/.test(f)).map((f) => `public/${f}`),
  ];
  for (const file of crawled) assert.doesNotMatch(read(file), /apercu|home-preview/, file);
});

test('the test page weighs nothing on the other pages', () => {
  const routes = read('config/routes.tsx');
  assert.match(routes, /const HomePreview = lazy\(\(\) => import\('\.\.\/components\/home-preview\/HomePreview'\)\);/);
  assert.match(routes, /'home-preview': \{ component: HomePreview, layoutVariant: 'transparent', hideHeader: true \}/);
  // Its styles stay loaded once visited: none may reach another page.
  const css = read('components/home-preview/homePreview.css').replace(/\/\*[^]*?\*\//g, '');
  const selectors = [...css.matchAll(/(?:^|[{}])\s*([^{}@]+)\{/g)].map((m) => m[1].trim())
    .filter((s) => !/^(?:from|to|\d+%)$/.test(s));
  assert.ok(selectors.length > 80);
  for (const list of selectors) for (const s of list.split(/,(?![^(]*\))/)) assert.match(s, /\.hp\b|\.hp-|\[data-photo=\w+\] \.hp-/, s);
});

test('the page brings its own header and keeps the site footer, unlike the back-office', () => {
  const layout = read('components/ui/Layout.tsx');
  assert.match(layout, /\{!hideFooter && \(\s*<Footer/);
  // The footer no longer depends on hideHeader: the other routes without a
  // header (admin, api-test) must keep saying so themselves.
  const bare = read('config/routes.tsx').split('\n').filter((l) => l.includes('hideHeader: true') && !l.includes("'home-preview'"));
  assert.equal(bare.length, 2);
  for (const route of bare) assert.match(route, /hideFooter: true/, route);
});

test('the login window opened from the page keeps the site font', () => {
  const css = read('components/home-preview/homePreview.css');
  for (const [rule] of css.matchAll(/^.*\[data-searchbar-sheet\].*$/gm)) assert.match(rule, /:has\(\[role=listbox\]\)/);
});

test('counts follow the rules of the results page (backend buildListingFilters)', () => {
  assert.equal(countMatches(LISTINGS, EMPTY_CHOICE), 4);
  assert.equal(countMatches(LISTINGS, pick({ type: 'Scooter' })), 2);
  assert.equal(countMatches(LISTINGS, pick({ brand: 'SYM' })), 2, 'brand: whole name, any case');
  assert.equal(countMatches(LISTINGS, pick({ brand: 'Yamaha', model: 'mt-07' })), 1, 'model: contains');
  assert.equal(countMatches(LISTINGS, pick({ place: 'La Marsa' })), 1, 'place: governorate or city');
  assert.equal(countMatches(LISTINGS, pick({ place: AROUND_ME })), 4, 'position: left to the results page');
  assert.equal(countMatches(LISTINGS, pick({ maxPrice: 10000 })), 2, 'no price: left out by a budget');
  assert.equal(countMatches(LISTINGS, pick({ minYear: 2021 })), 2, 'no year: left out by a minimum year');
});

test('technical sheets: exact model, engine bands without a gap', () => {
  assert.equal(countMatches(SHEETS, pick({ tab: 'new', model: 'Jet' })), 0);
  assert.equal(countMatches(SHEETS, pick({ tab: 'new', cc: '125' })), 2, '124.9 and 125.8 cc are both « 125 »');
  assert.equal(countMatches(SHEETS, pick({ tab: 'new', cc: '500' })), 1);
  CC_BANDS.slice(1).forEach((band, i) => assert.equal(band.from, CC_BANDS[i].below, band.label));
  assert.equal(matches({ ...SHEETS[0], cc: null }, pick({ tab: 'new', cc: '125' })), false);
});

test('the line under « Rechercher »', () => {
  assert.equal(proofLine(LISTINGS, EMPTY_CHOICE), '4 annonces dans 3 gouvernorats sont en ligne aujourd’hui');
  assert.equal(proofLine(LISTINGS, pick({ type: 'Moto', place: 'Bizerte' })), '1 annonce dans 1 gouvernorat est en ligne aujourd’hui');
  assert.equal(proofLine(LISTINGS, pick({ type: 'Quad' })), 'Aucune annonce pour ce choix. Enlevez un filtre.');
  assert.equal(proofLine(SHEETS, pick({ tab: 'new' })), '3 fiches de 2 marques à comparer avant d’acheter');
  assert.equal(proofLine(SHEETS, pick({ tab: 'new', brand: 'SYM' })), 'Une seule fiche à lire avant d’acheter');
  assert.equal(proofLine(SHEETS, pick({ tab: 'new', type: 'Quad' })), 'Aucune fiche pour ce choix. Enlevez un filtre.');
});

test('steps: − lowers the budget and the year, + raises them, both stop at the ends', () => {
  const years = yearSteps(2026);
  assert.deepEqual(years, [0, 2010, 2015, 2018, 2020, 2022, 2024, 2025, 2026]);
  assert.equal(nextStep(BUDGET_STEPS, 0, 1), 50000);
  assert.equal(nextStep(BUDGET_STEPS, 50000, -1), 0);
  assert.equal(nextStep(BUDGET_STEPS, 0, -1), null);
  assert.equal(nextStep(BUDGET_STEPS, 2000, 1), null);
  assert.equal(nextStep(years, 0, 1), 2010);
  assert.equal(nextStep(years, 2026, 1), null);
});

test('« Rechercher » opens a page that shows what was picked', () => {
  assert.deepEqual(searchTarget(LISTINGS, pick({ type: 'Scooter', brand: 'SYM', place: 'Tunis', maxPrice: 10000, minYear: 2020 })), {
    view: 'search',
    params: { type: 'Scooter', brand: 'SYM', model: undefined, location: 'Tunis', aroundMe: undefined, maxPrice: 10000, minYear: 2020 },
  });
  const nearby = searchTarget(LISTINGS, pick({ place: AROUND_ME })).params as Record<string, unknown>;
  assert.equal(nearby.aroundMe, true);
  assert.equal(nearby.location, undefined);

  const brands = ['Honda', 'SYM'];
  const target = (patch: Partial<Choice>, rows = SHEETS) => searchTarget(rows, pick({ tab: 'new', ...patch }), brands);
  assert.deepEqual(target({}), { view: 'tech-specs-brands', params: {} });
  assert.deepEqual(target({ brand: 'Honda' }), { view: 'tech-specs-models', params: { brand: 'Honda' } });
  assert.deepEqual(target({ brand: 'SYM' }), { view: 'tech-specs-details', params: { specSlug: 'sym-jet-x' } }, 'a single sheet opens directly');
  assert.deepEqual(target({ type: 'Scooter', cc: '125' }), { view: 'scooter-125-prices', params: {} });
  assert.deepEqual(target({ brand: 'Honda' }, []), { view: 'tech-specs-models', params: { brand: 'Honda' } }, 'before the sheets have loaded');
  assert.deepEqual(target({ brand: 'BMW' }), { view: 'tech-specs-brands', params: {} }, 'a brand without a page');
});

test('names: one entry per name, whatever the case, in French order', () => {
  assert.deepEqual(distinctNames(['SYM', 'Sym', ' ', null, 'Énergie', 'BMW']), ['BMW', 'Énergie', 'SYM']);
  assert.deepEqual(modelsOf(LISTINGS, 'sym'), ['Jet 14', 'Jet X 125']);
});

test('rows read from the API', () => {
  assert.deepEqual(listingRow({ type: 'Moto', brand: 'BMW', model: 'GS', year: '2015', price: '27000.00', governorate: 'Tunis', city: null }),
    { type: 'Moto', brand: 'BMW', model: 'GS', year: 2015, price: 27000, governorate: 'Tunis', city: undefined });
  assert.equal(listingRow({ price: null }).price, null);
  const sheet = (categoryLabel: string) => sheetRow({ brand: 'SYM', model: 'X', year: 2025, categoryLabel, priceNew: '9 990 DT', engine: { cc: '124,9 cm³' } } as unknown as TechSpec);
  assert.equal(sheet('Maxi-scooter ').type, 'Scooter');
  assert.equal(sheet('Trail routier').type, 'Moto');
  assert.equal(sheet('Quad utilitaire').type, 'Quad');
});
