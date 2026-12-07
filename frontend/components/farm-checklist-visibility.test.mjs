import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { getHiddenChecklistResources } = require('./farm-checklist-visibility.js');

const groups = {
  propriedade: [['prop_matricula', 'Matrícula do imóvel rural']],
  ambientais: [],
  pecuarios: [],
};

test('hides an unselected checklist folder, its descendants, and linked file keys', () => {
  const farm = { id: 'farm-1', checklist: [] };
  const folders = [
    { id: 'docs', farmId: farm.id, name: 'Documentos' },
    { id: 'property-docs', farmId: farm.id, parentFolderId: 'docs', name: 'DOCUMENTOS DA PROPRIEDADE' },
    { id: 'matricula', farmId: farm.id, parentFolderId: 'property-docs', name: 'Matrícula do imóvel rural' },
    { id: 'annexes', farmId: farm.id, parentFolderId: 'matricula', name: 'Anexos' },
  ];

  const result = getHiddenChecklistResources([farm], folders, groups);

  assert.deepEqual(result.hiddenFolderIds, new Set(['matricula', 'annexes']));
  assert.deepEqual(result.hiddenChecklistDocumentKeys, new Set(['farm-1:prop_matricula']));
});

test('shows the folder and file again when the checklist item is selected', () => {
  const farm = { id: 'farm-1', checklist: [{ documentKey: 'prop_matricula' }] };
  const folders = [
    { id: 'property-docs', farmId: farm.id, name: 'DOCUMENTOS DA PROPRIEDADE' },
    { id: 'matricula', farmId: farm.id, parentFolderId: 'property-docs', name: 'Matrícula do imóvel rural' },
  ];

  const result = getHiddenChecklistResources([farm], folders, groups);

  assert.equal(result.hiddenFolderIds.size, 0);
  assert.equal(result.hiddenChecklistDocumentKeys.size, 0);
});
