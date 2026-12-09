import { AlertTriangle, Package, ShoppingCart, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';
import Skeleton from '@/components/Skeleton';
import { formatCurrency } from '@/lib/format';
import type { PurchasingReportItem } from '@/types';

function Stat({
  icon,
  label,
  value,
  hint,
  tone,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  hint: string;
  tone: 'brand' | 'red' | 'emerald' | 'stone';
}) {
  const tones = {
    brand: 'bg-brand-50 text-brand-600',
    red: 'bg-red-50 text-red-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    stone: 'bg-stone-100 text-stone-600',
  };
  return (
    <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-stone-500">{label}</span>
        <span className={`size-9 rounded-xl flex items-center justify-center ${tones[tone]}`}>{icon}</span>
      </div>
      <div className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-stone-900 tabular-nums">{value}</div>
      <div className="mt-1 text-xs text-stone-500">{hint}</div>
    </div>
  );
}

export default function StatCards({ report, isLoading }: { report: PurchasingReportItem[]; isLoading: boolean }) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[124px] rounded-2xl" />
        ))}
      </div>
    );
  }

  const toBuy = report.filter((i) => i.amountToBuy > 0);
  const critical = toBuy.filter((i) => i.isCritical);
  const total = toBuy.reduce((s, i) => s + i.amountToBuy * (i.unitPrice || 0), 0);
  const notCounted = report.filter((i) => i.isCountable && !i.countedAt).length;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      <Stat
        icon={<Package className="size-5" />}
        label="Insumos ativos"
        value={String(report.length)}
        hint={notCounted > 0 ? `${notCounted} sem contagem nas últimas 24h` : 'Todos contados nas últimas 24h'}
        tone="stone"
      />
      <Stat
        icon={<ShoppingCart className="size-5" />}
        label="Para comprar"
        value={String(toBuy.length)}
        hint={toBuy.length === 0 ? 'Estoque em dia' : 'Abaixo do estoque mínimo'}
        tone="brand"
      />
      <Stat
        icon={<AlertTriangle className="size-5" />}
        label="Críticos"
        value={String(critical.length)}
        hint="Zerados ou abaixo da metade do mínimo"
        tone="red"
      />
      <Stat
        icon={<Wallet className="size-5" />}
        label="Custo estimado"
        value={formatCurrency(total)}
        hint="Total da lista de compras"
        tone="emerald"
      />
    </div>
  );
}
