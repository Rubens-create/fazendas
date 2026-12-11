/**
 * @param {Array<{id: string, checklist?: Array<{documentKey: string}> | null}>} farms
 * @param {Array<{id: string, name: string, farmId?: string | null, parentFolderId?: string | null}>} folders
 * @param {Readonly<Record<string, ReadonlyArray<readonly [string, string]>>>} checklistGroups
 */
function getHiddenChecklistResources(farms, folders, checklistGroups) {
  const hiddenFolderIds = new Set();
  const hiddenChecklistDocumentKeys = new Set();
  const categoryFolders = {
    propriedade: 'DOCUMENTOS DA PROPRIEDADE',
    ambientais: 'DOCUMENTOS AMBIENTAIS',
    pecuarios: 'DOCUMENTOS PECUARIOS - ADAB',
  };

  for (const farm of farms) {
    const selectedKeys = new Set((farm.checklist ?? []).map((item) => item.documentKey));
    for (const [group, categoryName] of Object.entries(categoryFolders)) {
      const categoryFolder = folders.find((folder) =>
        folder.farmId === farm.id && folder.name === categoryName,
      );
      for (const [documentKey, label] of checklistGroups[group] ?? []) {
        if (selectedKeys.has(documentKey)) continue;
        hiddenChecklistDocumentKeys.add(`${farm.id}:${documentKey}`);
        if (!categoryFolder) continue;

        const queue = folders.filter((folder) =>
          folder.farmId === farm.id &&
          folder.parentFolderId === categoryFolder.id &&
          folder.name === label,
        );
        while (queue.length) {
          const current = queue.shift();
          if (!current || hiddenFolderIds.has(current.id)) continue;
          hiddenFolderIds.add(current.id);
          queue.push(...folders.filter((folder) =>
            folder.farmId === farm.id && folder.parentFolderId === current.id,
          ));
        }
      }
    }
  }

  return { hiddenFolderIds, hiddenChecklistDocumentKeys };
}

module.exports = { getHiddenChecklistResources };
