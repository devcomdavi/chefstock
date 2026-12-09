import Skeleton from '@/components/Skeleton';

export default function AdminLoading() {
  return (
    <div className="min-h-dvh bg-stone-50" aria-busy="true" aria-label="Carregando painel">
      <div className="h-16 bg-white border-b border-stone-200" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <Skeleton className="h-9 w-64" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-96" />
          <Skeleton className="h-96 lg:col-span-2" />
        </div>
      </div>
    </div>
  );
}
