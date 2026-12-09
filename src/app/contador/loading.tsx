import Skeleton from '@/components/Skeleton';

export default function ContadorLoading() {
  return (
    <div className="min-h-dvh bg-stone-50" aria-busy="true" aria-label="Carregando contagem">
      <div className="h-14 bg-white border-b border-stone-200" />
      <div className="max-w-2xl mx-auto px-4 py-5 space-y-3">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-12 w-full" />
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
    </div>
  );
}
