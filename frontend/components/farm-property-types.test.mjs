import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { FARM_PROPERTY_TYPES, getFarmPropertyTypeLabel } = require('./farm-property-types.js');

test('exposes the two requested farm property categories', () => {
  assert.deepEqual(FARM_PROPERTY_TYPES, [
    { value: 'PROPRIO', label: 'Imóveis próprios' },
    { value: 'ARRENDADO', label: 'Imóveis arrendados' },
  ]);
});

test('resolves the category label from its persisted value', () => {
  assert.equal(getFarmPropertyTypeLabel('PROPRIO'), 'Imóveis próprios');
  assert.equal(getFarmPropertyTypeLabel('ARRENDADO'), 'Imóveis arrendados');
});
