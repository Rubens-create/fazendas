import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { getEffectiveDocumentStatus } = require('./document-status.js');

const today = '2026-10-20';

test('defaults an unset document status to pending', () => {
  assert.equal(getEffectiveDocumentStatus(null, null, today), 'PENDENTE');
});

test('marks an unpaid document overdue after its due date', () => {
  assert.equal(getEffectiveDocumentStatus('PENDENTE', '2026-10-19T00:00:00.000Z', today), 'VENCIDO');
});

test('keeps a document due today pending', () => {
  assert.equal(getEffectiveDocumentStatus(null, '2026-10-20', today), 'PENDENTE');
});

test('keeps a paid document paid after its due date', () => {
  assert.equal(getEffectiveDocumentStatus('PAGO', '2026-10-19', today), 'PAGO');
});

test('preserves a manually selected overdue status before the due date', () => {
  assert.equal(getEffectiveDocumentStatus('VENCIDO', '2026-10-21', today), 'VENCIDO');
});

test('preserves an existing custom status until the due date passes', () => {
  assert.equal(getEffectiveDocumentStatus('EM ANÁLISE', '2026-10-21', today), 'EM ANÁLISE');
});
