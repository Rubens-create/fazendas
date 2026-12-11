/** @typedef {'PROPRIO' | 'ARRENDADO'} FarmPropertyType */

/** @type {readonly { value: FarmPropertyType, label: string }[]} */
const FARM_PROPERTY_TYPES = Object.freeze([
  { value: 'PROPRIO', label: 'Imóveis próprios' },
  { value: 'ARRENDADO', label: 'Imóveis arrendados' },
]);

/** @param {string} value */
function getFarmPropertyTypeLabel(value) {
  return FARM_PROPERTY_TYPES.find((option) => option.value === value)?.label ?? value;
}

module.exports = { FARM_PROPERTY_TYPES, getFarmPropertyTypeLabel };
