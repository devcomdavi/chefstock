'use client';

import type { Category } from '@/types';

interface CategoryPickerProps {
  categories: Category[];
  value: string;
  onChange: (name: string) => void;
  label?: string;
}

/** Seletor de setor em "chips" coloridos (substitui um <select>). */
export default function CategoryPicker({ categories, value, onChange, label = 'Setor' }: CategoryPickerProps) {
  return (
    <fieldset>
      <legend className="block text-sm font-medium text-stone-700 mb-1.5">{label}</legend>
      <div className="flex gap-2 flex-wrap">
        {categories.map((cat) => {
          const selected = value === cat.name;
          return (
            <button
              key={cat.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(cat.name)}
              style={selected ? { borderColor: cat.color, backgroundColor: `${cat.color}14`, color: cat.color } : undefined}
              className={`h-9 px-3 rounded-lg text-sm font-semibold border inline-flex items-center gap-2 transition-colors ${
                selected ? 'ring-1 ring-inset' : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300'
              }`}
            >
              <span className="size-2.5 rounded-full" style={{ backgroundColor: cat.color }} aria-hidden />
              {cat.name}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
