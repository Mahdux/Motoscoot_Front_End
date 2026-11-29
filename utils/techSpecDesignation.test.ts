import { test } from 'node:test';
import assert from 'node:assert/strict';
import { techSpecTitle, techSpecDescription, techSpecPriceBlock, techSpecLeadPrice, techSpecDesignation } from './techSpecSeo.ts';
import { renderFicheBody } from '../api/og-prerender.ts';

// Google Tunisie, 29/11/2026: the SYM Jet X 125 sheet was 12th on « sym jet x 125 »;
// the shops ranking on « SYM JET X 125 AC E5 » spell the full name, the sheet did not.
const jetX = { brand: 'SYM', model: 'Jet X 125', category: 'Scooter', price: 9400, cc: '124.6 cc', power: '9.3 kW (12.6 ch) à 8000 tr/min', weight: '140 kg' };

test('the Jet X 125 title and description carry the Tunisian name « AC E5 »', () => {
  assert.equal(techSpecTitle(jetX), 'SYM Jet X 125 AC E5 | Prix en Tunisie & Fiche Technique');
  assert.match(techSpecDescription(jetX), /^Prix du SYM Jet X 125 AC E5 en Tunisie : 9\s400\sDT\./);
});

test('the suffix is not repeated when the model already has it, and other sheets are unchanged', () => {
  assert.equal(techSpecTitle({ ...jetX, model: 'Jet X 125 AC E5' }), 'SYM Jet X 125 AC E5 | Prix en Tunisie & Fiche Technique');
  assert.equal(techSpecTitle({ brand: 'SYM', model: 'Jet 14 EVO 125', price: 9000 }), 'SYM Jet 14 EVO 125 | Prix en Tunisie & Fiche Technique');
  assert.equal(techSpecDesignation('SYM', 'Jet 14 EVO 125'), null);
});

test('price block: « Désignation en Tunisie » row for the Jet X only', () => {
  assert.equal(techSpecPriceBlock(jetX).designation, 'SYM JET X 125 AC E5 injection');
  assert.equal(techSpecPriceBlock({ brand: 'SYM', model: 'Jet 14 EVO 125', price: 9000 }).designation, null);
});

test('the price line opens the crawler HTML under the H1 and the photos, before the spec tables', () => {
  assert.match(techSpecLeadPrice(techSpecPriceBlock(jetX))!, /^Prix neuf en Tunisie : 9\s400\sDT\sTTC$/);
  assert.equal(techSpecLeadPrice(techSpecPriceBlock({ price: 'En arrivage' })), null);
  const html = renderFicheBody({ brand: 'SYM', model: 'Jet X 125', category: 'Scooter', price_new: 9400, engine: { cc: '124.6 cc' } } as any);
  const lead = html.search(/<p>Prix neuf en Tunisie : 9\s400\sDT\sTTC<\/p>/);
  assert.ok(lead > html.indexOf('<h1>SYM Jet X 125</h1>'));
  assert.ok(lead < html.indexOf('<h2>Caractéristiques</h2>') || html.indexOf('<h2>Caractéristiques</h2>') === -1);
  assert.ok(lead < html.indexOf('<table>'));
  assert.match(html, /<th scope="row">Désignation en Tunisie<\/th><td>SYM JET X 125 AC E5 injection<\/td>/);
});
