import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { groupExistingChecklist, getChecklistUncheckWarning } = require('./farm-checklist-selection.js');

test('preselects previously saved checklist items in their edit groups', () => {
  assert.deepEqual(groupExistingChecklist([
    { documentKey: 'prop_matricula' },
    { documentKey: 'amb_car' },
    { documentKey: 'pec_gta' },
  ]), {
    propriedade: ['prop_matricula'],
    ambientais: ['amb_car'],
    pecuarios: ['pec_gta'],
  });
});

test('warns that a linked file will be hidden but not deleted when unchecking', () => {
  const warning = getChecklistUncheckWarning(
    [{ checklistDocumentKey: 'prop_matricula' }],
    'prop_matricula',
    'Matrícula do imóvel rural',
  );

  assert.match(warning, /oculto/i);
  assert.match(warning, /não será excluído/i);
});

test('does not warn when the checklist item has no linked file', () => {
  assert.equal(getChecklistUncheckWarning([], 'prop_matricula', 'Matrícula'), null);
});
