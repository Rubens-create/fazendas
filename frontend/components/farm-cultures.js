/** @typedef {{ value: string, label: string }} FarmCultureOption */

/** @type {readonly FarmCultureOption[]} */
const FARM_CULTURES = Object.freeze([
  { value: 'SOJA', label: 'Soja' },
  { value: 'ALGODAO', label: 'Algodão' },
  { value: 'GADO', label: 'Gado' },
  { value: 'MILHETO', label: 'Milheto' },
  { value: 'SORGO', label: 'Sorgo' },
  { value: 'CAPIM', label: 'Capim' },
]);

/** @param {string} value */
function normalizeCulture(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase();
}

/** @param {string | null | undefined} value */
function parseFarmCultures(value) {
  const seen = new Set();
  return (value ?? '').split('/').map((culture) => culture.trim()).filter(Boolean)
    .map((culture) => {
      const normalized = normalizeCulture(culture);
      return FARM_CULTURES.find((option) =>
        normalizeCulture(option.value) === normalized || normalizeCulture(option.label) === normalized,
      )?.value ?? culture;
    })
    .filter((culture) => {
      const normalized = normalizeCulture(culture);
      if (seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    });
}

/** @param {readonly string[]} cultures */
function formatFarmCultures(cultures) {
  const seen = new Set();
  return cultures.map((culture) => {
    const trimmed = culture.trim();
    const normalized = normalizeCulture(trimmed);
    return FARM_CULTURES.find((option) =>
      normalizeCulture(option.value) === normalized || normalizeCulture(option.label) === normalized,
    )?.value ?? trimmed;
  }).filter((culture) => {
    const normalized = normalizeCulture(culture);
    if (seen.has(normalized)) return false;
    seen.add(normalized);
    return true;
  }).join('/');
}

/** @param {string} value */
function getFarmCultureLabel(value) {
  const normalized = normalizeCulture(value);
  return FARM_CULTURES.find((option) =>
    normalizeCulture(option.value) === normalized || normalizeCulture(option.label) === normalized,
  )?.label ?? value;
}

module.exports = { FARM_CULTURES, parseFarmCultures, formatFarmCultures, getFarmCultureLabel };
