'use client';

import { ChevronDown } from 'lucide-react';
import cultureData from './farm-cultures.js';

const { FARM_CULTURES, getFarmCultureLabel } = cultureData;

type Props = {
  selectedCultures: string[];
  onChange: (cultures: string[]) => void;
  labelledBy: string;
};

export default function FarmCultureSelect({ selectedCultures, onChange, labelledBy }: Props) {
  function toggleCulture(culture: string) {
    onChange(
      selectedCultures.includes(culture)
        ? selectedCultures.filter((selected) => selected !== culture)
        : [...selectedCultures, culture],
    );
  }

  const legacyCultures = selectedCultures.filter(
    (culture) => !FARM_CULTURES.some((option) => option.value === culture),
  );

  return (
    <details className="farm-culture-select">
      <summary className="farm-culture-select-trigger" aria-labelledby={labelledBy}>
        <span>
          {selectedCultures.length
            ? selectedCultures.map(getFarmCultureLabel).join(' / ')
            : 'Selecione uma ou mais culturas'}
        </span>
        <ChevronDown size={16} aria-hidden="true" />
      </summary>
      <div className="farm-culture-select-menu" role="group" aria-labelledby={labelledBy}>
        {legacyCultures.map((culture) => (
          <label className="farm-culture-option legacy" key={`legacy-${culture}`}>
            <input
              type="checkbox"
              checked
              onChange={() => toggleCulture(culture)}
            />
            <span>{getFarmCultureLabel(culture)}</span>
          </label>
        ))}
        {FARM_CULTURES.map((culture) => (
          <label className="farm-culture-option" key={culture.value}>
            <input
              type="checkbox"
              checked={selectedCultures.includes(culture.value)}
              onChange={() => toggleCulture(culture.value)}
            />
            <span>{culture.label}</span>
          </label>
        ))}
      </div>
    </details>
  );
}
