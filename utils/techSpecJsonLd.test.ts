import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { techSpecJsonLd } from './techSpecSeo';

// Real sheet (SYM Jet 14 EVO 125, 28 Nov 2026).
const base = {
  canonical: 'https://www.moto-scoot.tn/fiche-technique/sym-jet-14-evo-125',
  brand: 'SYM', model: 'Jet 14 EVO 125', year: 2026,
  category: 'Scooter', description: 'Prix du SYM Jet 14 EVO 125 en Tunisie : 9 000 DT.',
  images: ['https://www.moto-scoot.tn/m/sym-jet-14-evo-125-2026/a.webp?v=2'],
  price: '9 000 DT', engineType: 'Monocylindre, 4 temps', cc: '124.7 cc', power: '9.3 kW (12.6 ch)',
  torque: '11.5 Nm', topSpeed: '99 km/h', consumption: '2.5 L/100 km', weight: '136 kg', tank: '7.2 L',
  importerName: 'Megacycle', importerCity: 'Sousse',
};

test('with a price: Product (snippet) and Motorcycle (vehicle specs) in one entity', () => {
  const ld = techSpecJsonLd(base) as any;
  assert.equal(ld['@context'], 'https://schema.org');
  assert.deepEqual(ld['@type'], ['Product', 'Motorcycle']);
  assert.equal(ld['@id'], `${base.canonical}#fiche`);
  assert.equal(ld.name, 'SYM Jet 14 EVO 125 2026');
  assert.equal(ld.url, base.canonical);
  assert.deepEqual(ld.brand, { '@type': 'Brand', name: 'SYM' });
  assert.deepEqual(ld.manufacturer, { '@type': 'Organization', name: 'SYM' });
  assert.equal(ld.vehicleModelDate, '2026');
  assert.equal(ld.bodyType, 'Scooter');
  // Only what the visitor can read (Google: no markup for invisible content):
  // the internal « MS-<uuid> » sku was not on the page.
  assert.equal(ld.sku, undefined);
});

test('fuel: « Essence », « Électrique » when the engine says so; no stock status', () => {
  assert.equal((techSpecJsonLd(base) as any).fuelType, 'Essence');
  assert.equal((techSpecJsonLd({ ...base, price: 'Sur demande' }) as any).fuelType, 'Essence');
  assert.equal((techSpecJsonLd({ ...base, engineType: 'Moteur électrique brushless' }) as any).fuelType, 'Électrique');
  assert.equal((techSpecJsonLd(base) as any).offers.availability, undefined);
});

test('the fuel is visible: a « Carburant » row on the page and in the crawler HTML', () => {
  const page = readFileSync(new URL('../components/TechSpecsDetails.tsx', import.meta.url), 'utf8');
  const server = readFileSync(new URL('../api/og-prerender.ts', import.meta.url), 'utf8');
  assert.match(page, /<SpecRow label="Carburant" value=\{techSpecFuel\(spec\.engine\.type\)\} \/>/);
  assert.match(server, /\['Carburant', \(d\) => techSpecFuel\(d\.engine\?\.type\)\]/);
  const seo = readFileSync(new URL('./techSpecSeo.ts', import.meta.url), 'utf8');
  assert.match(seo, /fuelType: techSpecFuel\(s\.engineType\)/);
});

test('engine and measures with UN/CEFACT units', () => {
  const ld = techSpecJsonLd(base) as any;
  assert.deepEqual(ld.vehicleEngine, {
    '@type': 'EngineSpecification', engineType: 'Monocylindre, 4 temps',
    engineDisplacement: { '@type': 'QuantitativeValue', value: 124.7, unitCode: 'CMQ', unitText: 'cm³' },
    enginePower: { '@type': 'QuantitativeValue', value: 12.6, unitCode: 'N12', unitText: 'ch' },
    torque: { '@type': 'QuantitativeValue', value: 11.5, unitCode: 'NU', unitText: 'Nm' },
  });
  assert.deepEqual(ld.speed, { '@type': 'QuantitativeValue', maxValue: 99, unitCode: 'KMH', unitText: 'km/h' });
  assert.deepEqual(ld.weight, { '@type': 'QuantitativeValue', value: 136, unitCode: 'KGM', unitText: 'kg' });
  assert.deepEqual(ld.fuelCapacity, { '@type': 'QuantitativeValue', value: 7.2, unitCode: 'LTR', unitText: 'L' });
  assert.deepEqual(ld.fuelConsumption, { '@type': 'QuantitativeValue', value: 2.5, unitText: 'L/100 km' });
});

test('the offer: importer catalogue price, importer as seller, nothing invented', () => {
  const offer = (techSpecJsonLd(base) as any).offers;
  assert.equal(offer.price, 9000);
  assert.equal(offer.priceCurrency, 'TND');
  assert.equal(offer.itemCondition, 'https://schema.org/NewCondition');
  assert.equal(offer.url, base.canonical);
  assert.deepEqual(offer.seller, { '@type': 'Organization', name: 'Megacycle', address: { '@type': 'PostalAddress', addressLocality: 'Sousse', addressCountry: 'TN' } });
  assert.equal(offer.availability, undefined);
  assert.equal(offer.priceValidUntil, undefined);
  assert.equal((techSpecJsonLd({ ...base, importerName: null }) as any).offers.seller, undefined);
});

test('without a price (« En arrivage »): Motorcycle only, no empty offer', () => {
  const ld = techSpecJsonLd({ ...base, price: 'En arrivage' }) as any;
  assert.equal(ld['@type'], 'Motorcycle');
  assert.equal(ld.offers, undefined);
  assert.equal(ld.vehicleEngine.engineDisplacement.value, 124.7);
});

test('category as written, extra spaces removed; missing values left out, never empty', () => {
  const ld = techSpecJsonLd({ canonical: base.canonical, brand: 'Zontes', model: '350D', category: ' Maxi-scooter ', description: 'x', images: [], price: 'N/A', cc: '', power: 'N/A' }) as any;
  assert.equal(ld.category, 'Maxi-scooter');
  assert.equal(ld.bodyType, 'Maxi-scooter');
  for (const key of ['image', 'vehicleEngine', 'speed', 'weight', 'fuelCapacity', 'fuelConsumption', 'offers', 'additionalProperty', 'vehicleModelDate']) {
    assert.equal(ld[key], undefined, key);
  }
});

test('the page and the crawler HTML build it the same way', () => {
  const page = readFileSync(new URL('../components/TechSpecsDetails.tsx', import.meta.url), 'utf8');
  const server = readFileSync(new URL('../api/og-prerender.ts', import.meta.url), 'utf8');
  for (const src of [page, server]) {
    assert.match(src, /return techSpecJsonLd\(\{/);
    assert.match(src, /importerName: (spec|d)\.importer\?\.name/);
    assert.match(src, /techSpecPhotos\((spec|d)\)\.filter\(isOwnImage\)/);
  }
  assert.match(page, /category: spec\.categoryLabel \|\| spec\.category/);
  assert.doesNotMatch(page, /"@type": "Vehicle"|'@type': 'Vehicle'/);
  assert.doesNotMatch(server, /'@type': 'Vehicle'/);
});
