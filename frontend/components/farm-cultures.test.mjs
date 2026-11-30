import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { FARM_CULTURES, parseFarmCultures, formatFarmCultures, getFarmCultureLabel } = require('./farm-cultures.js');

test('limits farm culture options to the requested choices', () => {
  assert.deepEqual(FARM_CULTURES, [
    { value: 'SOJA', label: 'Soja' },
    { value: 'ALGODAO', label: 'Algodão' },
    { value: 'GADO', label: 'Gado' },
    { value: 'MILHETO', label: 'Milheto' },
    { value: 'SORGO', label: 'Sorgo' },
    { value: 'CAPIM', label: 'Capim' },
  ]);
});

test('parses existing slash-separated cultures with or without spaces', () => {
  assert.deepEqual(parseFarmCultures('SOJA/GADO'), ['SOJA', 'GADO']);
  assert.deepEqual(parseFarmCultures('SOJA / GADO'), ['SOJA', 'GADO']);
});

test('matches uppercase accentless production values to culture options', () => {
  assert.deepEqual(parseFarmCultures('ALGODAO/MILHETO/SORGO/CAPIM'), [
    'ALGODAO', 'MILHETO', 'SORGO', 'CAPIM',
  ]);
  assert.deepEqual(parseFarmCultures('Algodão / Soja'), ['ALGODAO', 'SOJA']);
});

test('serializes selections as uppercase slash-separated values', () => {
  assert.equal(formatFarmCultures(['SOJA', 'GADO']), 'SOJA/GADO');
});

test('preserves existing cultures that are not in the new option list', () => {
  const parsed = parseFarmCultures('CAFÉ / SOJA');
  assert.deepEqual(parsed, ['CAFÉ', 'SOJA']);
  assert.equal(formatFarmCultures(parsed), 'CAFÉ/SOJA');
  assert.equal(getFarmCultureLabel('CAFÉ'), 'CAFÉ');
});

test('removes duplicate cultures when parsing old values', () => {
  assert.deepEqual(parseFarmCultures('SOJA / SOJA / GADO'), ['SOJA', 'GADO']);
});
