import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSpecNumber } from './specNumber';
import { ccValue, sortTechSpecs } from './techSpecSort';
import { ccLabel } from './techSpecDisplay';
import { ccBandOf } from './techSpecFacets';
import { brandSummaryParts } from './techSpecBrandHeading';
import { techSpecProperties, techSpecFaq } from './techSpecSeo';
import type { TechSpec } from '../types';

// Values written in the catalogue (28 Nov 2026). « 1 649 cc » was read 1.
test('a space before three digits is a thousands separator', () => {
  assert.equal(parseSpecNumber('1 649 cc'), 1649);
  assert.equal(parseSpecNumber('1 200 cc'), 1200);
  assert.equal(parseSpecNumber('1 084 cc'), 1084); // non-breaking space
  assert.equal(parseSpecNumber('1 833 cc'), 1833); // thin space
  assert.equal(parseSpecNumber('1200cc'), 1200);
  assert.equal(parseSpecNumber('1 000 cc'), 1000);
});

test('a comma or a dot is the decimal mark, never a thousands separator', () => {
  assert.equal(parseSpecNumber('124,9 cc'), 124.9);
  assert.equal(parseSpecNumber('124.9 cc'), 124.9);
  assert.equal(parseSpecNumber('124,49 cc'), 124.49);
  assert.equal(parseSpecNumber('999,9 cc'), 999.9);
  assert.equal(parseSpecNumber('124.6 CC'), 124.6);
  assert.equal(parseSpecNumber('399 cm³'), 399);
});

test('nothing readable gives null', () => {
  assert.equal(parseSpecNumber(''), null);
  assert.equal(parseSpecNumber(undefined), null);
  assert.equal(parseSpecNumber('N/A'), null);
});

test('the site reads 1 649 cc as 1649: card label, band, sort', () => {
  assert.equal(ccValue('1 649 cc'), 1649);
  assert.equal(ccLabel('1 649 cc'), '1649 cc');
  assert.equal(ccLabel('124,9 cc'), '124,9 cc');
  assert.equal(ccBandOf({ engine: { cc: '1 833 cc' } } as TechSpec), 'Plus de 500 cc');
  const list = [{ engine: { cc: '1 649 cc' } }, { engine: { cc: '125 cc' } }] as TechSpec[];
  assert.deepEqual(sortTechSpecs(list, 'cc-asc').map((m) => m.engine?.cc), ['125 cc', '1 649 cc']);
});

test('the brand summary shows the real range (Honda showed « 1 à 1000 cm³ »)', () => {
  const parts = brandSummaryParts([{ price: null, cc: '50 cc' }, { price: null, cc: '1 833 cc' }, { price: null, cc: '1 000 cc' }]);
  assert.equal(parts.at(-1), '50 à 1833 cm³');
});

test('JSON-LD: Cylindrée is 1649 cm³, not 1', () => {
  const cc = techSpecProperties({ cc: '1 649 cc' } as any).find((p) => p.name === 'Cylindrée');
  assert.equal(cc?.value, 1649);
  const decimal = techSpecProperties({ cc: '124,9 cc' } as any).find((p) => p.name === 'Cylindrée');
  assert.equal(decimal?.value, 124.9);
});

test('FAQ answer uses the real displacement', () => {
  const faq = techSpecFaq({ brand: 'BMW Motorrad', model: 'K 1600 GTL', cc: '1 649 cc' } as any);
  const answer = faq.map((q: any) => q.answer).join(' ');
  assert.match(answer, /1\s?649 cm³/);
  assert.doesNotMatch(answer, /moteur de 1 cm³/);
});
