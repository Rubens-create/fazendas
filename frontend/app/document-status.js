/** @param {Date} date */
function getLocalDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * @param {string | null | undefined} status
 * @param {string | null | undefined} dueDate
 * @param {string} todayKey
 */
function getEffectiveDocumentStatus(status, dueDate, todayKey) {
  const savedStatus = status?.trim() ?? '';
  const normalizedStatus = savedStatus.toUpperCase();

  if (normalizedStatus === 'PAGO') return 'PAGO';

  const dueDateKey = dueDate?.slice(0, 10) ?? '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(dueDateKey) && dueDateKey < todayKey)
    return 'VENCIDO';

  if (normalizedStatus === 'PENDENTE' || normalizedStatus === 'VENCIDO')
    return normalizedStatus;

  return savedStatus || 'PENDENTE';
}

module.exports = { getEffectiveDocumentStatus, getLocalDateKey };
