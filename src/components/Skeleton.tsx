// src/components/Skeleton.tsx

export default function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse bg-stone-200/80 rounded-lg ${className}`} />;
}
