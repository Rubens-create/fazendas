import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { FARM_CULTURES } = require('./farm-cultures.js');

test('limits farm culture options to the requested choices', () => {
  assert.deepEqual(FARM_CULTURES, ['Soja', 'Algodão', 'Gado', 'Milheto', 'Sorgo']);
});
