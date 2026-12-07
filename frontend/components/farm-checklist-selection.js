/** @typedef {'propriedade' | 'ambientais' | 'pecuarios'} ChecklistGroup */

const groupPrefixes = [
  ['prop_', 'propriedade'],
  ['amb_', 'ambientais'],
  ['pec_', 'pecuarios'],
];

/** @param {Array<{ documentKey: string }> | null | undefined} checklist */
function groupExistingChecklist(checklist) {
  const selected = { propriedade: [], ambientais: [], pecuarios: [] };
  for (const item of checklist ?? []) {
    const group = groupPrefixes.find(([prefix]) => item.documentKey.startsWith(prefix))?.[1];
    if (group && !selected[group].includes(item.documentKey)) selected[group].push(item.documentKey);
  }
  return selected;
}

/**
 * @param {Array<{ checklistDocumentKey?: string | null }> | null | undefined} documents
 * @param {string} documentKey
 * @param {string} label
 */
function getChecklistUncheckWarning(documents, documentKey, label) {
  const hasAttachment = (documents ?? []).some((document) => document.checklistDocumentKey === documentKey);
  if (!hasAttachment) return null;
  return `O item "${label}" possui um arquivo anexado. Ao desmarcá-lo, ficará oculto na Planilha de Documentos, mas o arquivo não será excluído. Deseja continuar?`;
}

module.exports = { groupExistingChecklist, getChecklistUncheckWarning };
