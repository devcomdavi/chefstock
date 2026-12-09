// src/components/ui/Switch.tsx
'use client';

import { useId } from 'react';

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
}

/** Interruptor liga/desliga com rótulo e descrição clicáveis. */
export default function Switch({ checked, onChange, label, description }: SwitchProps) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border border-stone-200 p-3">
      <label htmlFor={id} className="cursor-pointer">
        <span className="block text-sm font-medium text-stone-800">{label}</span>
        {description && <span className="block text-xs text-stone-500 mt-0.5">{description}</span>}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative shrink-0 mt-0.5 h-6 w-11 rounded-full transition-colors ${checked ? 'bg-brand-500' : 'bg-stone-300'}`}
      >
        <span
          className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : ''}`}
        />
      </button>
    </div>
  );
}
