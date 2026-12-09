// src/components/ui/Logo.tsx
import { ChefHat } from 'lucide-react';

export default function Logo({ size = 'md', showText = true }: { size?: 'sm' | 'md' | 'lg'; showText?: boolean }) {
  const box = { sm: 'size-8 rounded-lg', md: 'size-9 rounded-xl', lg: 'size-14 rounded-2xl' }[size];
  const icon = { sm: 'size-4', md: 'size-5', lg: 'size-7' }[size];
  const text = { sm: 'text-base', md: 'text-lg', lg: 'text-2xl' }[size];

  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className={`${box} bg-gradient-to-br from-brand-400 to-brand-600 text-white flex items-center justify-center shadow-sm shadow-brand-500/30`}
      >
        <ChefHat className={icon} aria-hidden />
      </span>
      {showText && (
        <span className={`${text} font-bold tracking-tight text-stone-900`}>
          Chef<span className="text-brand-600">Stock</span>
        </span>
      )}
    </span>
  );
}
