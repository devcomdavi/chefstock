// src/components/ui/Field.tsx
import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';

export const inputClass =
  'w-full h-11 px-3.5 rounded-xl border border-stone-300 bg-white text-stone-900 placeholder:text-stone-400 shadow-sm transition-colors outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 disabled:bg-stone-100';

interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'prefix'> {
  label: string;
  hint?: string;
  /** Conteúdo à esquerda do input (ex.: "R$") */
  prefix?: ReactNode;
  /** Conteúdo à direita do input (ex.: botão de mostrar senha) */
  suffix?: ReactNode;
}

const Field = forwardRef<HTMLInputElement, FieldProps>(function Field(
  { label, hint, prefix, suffix, id, className = '', ...props },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = hint ? `${inputId}-hint` : undefined;

  return (
    <div className={className}>
      <label htmlFor={inputId} className="block text-sm font-medium text-stone-700 mb-1.5">
        {label}
      </label>
      <div className="relative">
        {prefix && (
          <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-sm text-stone-500">
            {prefix}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-describedby={hintId}
          className={`${inputClass} ${prefix ? 'pl-10' : ''} ${suffix ? 'pr-11' : ''}`}
          {...props}
        />
        {suffix && <span className="absolute inset-y-0 right-0 flex items-center pr-1.5">{suffix}</span>}
      </div>
      {hint && (
        <p id={hintId} className="mt-1.5 text-xs text-stone-500">
          {hint}
        </p>
      )}
    </div>
  );
});

export default Field;
