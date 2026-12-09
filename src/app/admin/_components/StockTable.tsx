'use client';

import { useState } from 'react';
import { CheckCircle2, Clock, PackageSearch, Pencil, Search, Trash2 } from 'lucide-react';
import Skeleton from '@/components/Skeleton';
import Button from '@/components/ui/Button';
import { formatCurrency, formatNumber } from '@/lib/format';
import type { Category, PurchasingReportItem } from '@/types';

type StatusFilter = 'all' | 'buy' | 'critical' | 'uncounted';

interface StockTableProps {
  report: PurchasingReportItem[];
  categories: Category[];
  isLoading: boolean;
  selectedIds: string[];
  onSelectedIdsChange: (ids: string[]) => void;
  onEdit: (item: PurchasingReportItem) => void;
  onBulkDelete: () => void;
}

function BuyBadge({ item }: { item: PurchasingReportItem }) {
  if (item.amountToBuy <= 0) {
    return (
      <span className="inline-flex items-center gap-1 text-sm font-medium text-emerald-600">
        <CheckCircle2 className="size-4" /> OK
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-lg text-sm font-semibold tabular-nums ${
        item.isCritical ? 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-200' : 'bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-200'
      }`}
    >
      +{formatNumber(item.amountToBuy)} {item.unit}
    </span>
  );
}

function NotCountableTag() {
  return (
    <span
      title="Não contável: o contador só marca se precisa comprar"
      className="shrink-0 px-1.5 py-0.5 rounded bg-stone-100 text-[10px] font-semibold uppercase tracking-wide text-stone-500"
    >
      sim/não
    </span>
  );
}

function CategoryBadge({ name, color }: { name: string; color: string }) {
  return (
    <span
      style={{ backgroundColor: `${color}14`, color }}
      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-semibold"
    >
      <span className="size-1.5 rounded-full" style={{ backgroundColor: color }} aria-hidden />
      {name}
    </span>
  );
}

function StockBar({ item }: { item: PurchasingReportItem }) {
  const pct = item.minStock > 0 ? Math.min(100, (item.actualAmount / item.minStock) * 100) : 100;
  const color = item.amountToBuy <= 0 ? 'bg-emerald-500' : item.isCritical ? 'bg-red-500' : 'bg-brand-500';
  return (
    <div className="h-1.5 w-full rounded-full bg-stone-100 overflow-hidden" aria-hidden>
      <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export default function StockTable({
  report,
  categories,
  isLoading,
  selectedIds,
  onSelectedIdsChange,
  onEdit,
  onBulkDelete,
}: StockTableProps) {
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');

  const colorOf = (name: string) => categories.find((c) => c.name === name)?.color ?? '#78716c';

  const q = search.trim().toLowerCase();
  const filtered = report.filter((item) => {
    if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
    if (statusFilter === 'buy' && item.amountToBuy <= 0) return false;
    if (statusFilter === 'critical' && !(item.isCritical && item.amountToBuy > 0)) return false;
    if (statusFilter === 'uncounted' && (item.countedAt || !item.isCountable)) return false;
    if (q && !item.name.toLowerCase().includes(q)) return false;
    return true;
  });

  const filteredTotal = filtered.reduce((acc, i) => acc + i.amountToBuy * (i.unitPrice || 0), 0);
  const allSelected = filtered.length > 0 && filtered.every((i) => selectedIds.includes(i.id));
  const toggle = (id: string, on: boolean) =>
    onSelectedIdsChange(on ? [...selectedIds, id] : selectedIds.filter((x) => x !== id));
  const toggleAll = (on: boolean) => onSelectedIdsChange(on ? filtered.map((i) => i.id) : []);

  const statusTabs: { key: StatusFilter; label: string; count: number }[] = [
    { key: 'all', label: 'Todos', count: report.length },
    { key: 'buy', label: 'Comprar', count: report.filter((i) => i.amountToBuy > 0).length },
    { key: 'critical', label: 'Críticos', count: report.filter((i) => i.isCritical && i.amountToBuy > 0).length },
    { key: 'uncounted', label: 'Sem contagem', count: report.filter((i) => i.isCountable && !i.countedAt).length },
  ];

  return (
    <section className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
      {/* Cabeçalho e filtros */}
      <div className="p-4 sm:p-5 border-b border-stone-100 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-stone-900">Status do estoque</h2>
            <p className="text-xs text-stone-500">Base: contagem mais recente das últimas 24h</p>
          </div>
          <div className="text-right">
            <div className="text-xs text-stone-500">Total filtrado</div>
            <div className="font-bold text-emerald-700 tabular-nums">{formatCurrency(filteredTotal)}</div>
          </div>
        </div>

        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-stone-400" aria-hidden />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar insumo..."
              aria-label="Buscar insumo"
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-stone-200 bg-white text-sm text-stone-900 placeholder:text-stone-400 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filtrar por setor"
            className="h-10 px-3 rounded-xl border border-stone-200 bg-white text-sm text-stone-700 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15"
          >
            <option value="all">Todos os setores</option>
            {categories.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-1 overflow-x-auto -mx-1 px-1" role="tablist" aria-label="Filtrar por situação">
          {statusTabs.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={statusFilter === t.key}
              onClick={() => setStatusFilter(t.key)}
              className={`shrink-0 h-8 px-3 rounded-lg text-sm font-medium inline-flex items-center gap-1.5 transition-colors ${
                statusFilter === t.key ? 'bg-stone-900 text-white' : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              {t.label}
              <span
                className={`text-xs tabular-nums ${statusFilter === t.key ? 'text-stone-300' : 'text-stone-400'}`}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Barra de seleção em massa */}
      {selectedIds.length > 0 && (
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-2.5 bg-brand-50 border-b border-brand-100 animate-fade-in">
          <span className="text-sm font-medium text-brand-900">
            {selectedIds.length} {selectedIds.length === 1 ? 'selecionado' : 'selecionados'}
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => onSelectedIdsChange([])}>
              Limpar
            </Button>
            <Button size="sm" variant="danger-soft" onClick={onBulkDelete}>
              <Trash2 className="size-4" /> Excluir
            </Button>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="p-5 space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-16 px-6 text-center">
          <div className="mx-auto size-14 rounded-2xl bg-stone-100 text-stone-400 flex items-center justify-center mb-3">
            <PackageSearch className="size-7" />
          </div>
          <p className="font-medium text-stone-700">
            {report.length === 0 ? 'Nenhum insumo cadastrado ainda.' : 'Nenhum insumo corresponde aos filtros.'}
          </p>
          <p className="text-sm text-stone-500 mt-1">
            {report.length === 0 ? 'Use o formulário ao lado para cadastrar o primeiro.' : 'Tente limpar a busca ou trocar o filtro.'}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop: tabela */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-medium text-stone-500 uppercase tracking-wide bg-stone-50/70 border-b border-stone-100">
                  <th className="py-3 pl-5 pr-2 w-10">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={(e) => toggleAll(e.target.checked)}
                      aria-label="Selecionar todos"
                      className="size-4 rounded accent-brand-500 cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-3">Insumo</th>
                  <th className="py-3 px-3">Setor</th>
                  <th className="py-3 px-3 w-44">Estoque / mínimo</th>
                  <th className="py-3 px-3 text-right">Preço un.</th>
                  <th className="py-3 px-3 text-right">Comprar</th>
                  <th className="py-3 px-3 text-right">Subtotal</th>
                  <th className="py-3 pl-2 pr-5 w-12">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filtered.map((item) => {
                  const selected = selectedIds.includes(item.id);
                  return (
                    <tr key={item.id} className={`group transition-colors ${selected ? 'bg-brand-50/50' : 'hover:bg-stone-50'}`}>
                      <td className="py-3 pl-5 pr-2">
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={(e) => toggle(item.id, e.target.checked)}
                          aria-label={`Selecionar ${item.name}`}
                          className="size-4 rounded accent-brand-500 cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-stone-900 flex items-center gap-2">
                          {item.name}
                          {!item.isCountable && <NotCountableTag />}
                        </div>
                        {item.isCountable && !item.countedAt && (
                          <div className="text-xs text-amber-700 inline-flex items-center gap-1 mt-0.5">
                            <Clock className="size-3" /> Sem contagem em 24h
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <CategoryBadge name={item.category} color={colorOf(item.category)} />
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-baseline justify-between gap-2 mb-1 tabular-nums">
                          <span className="font-semibold text-stone-900">
                            {formatNumber(item.actualAmount)} <span className="font-normal text-stone-500">{item.unit}</span>
                          </span>
                          <span className="text-xs text-stone-500">mín. {formatNumber(item.minStock)}</span>
                        </div>
                        <StockBar item={item} />
                      </td>
                      <td className="py-3 px-3 text-right text-stone-600 tabular-nums">{formatCurrency(item.unitPrice || 0)}</td>
                      <td className="py-3 px-3 text-right">
                        <BuyBadge item={item} />
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-stone-900 tabular-nums">
                        {item.amountToBuy > 0 ? formatCurrency(item.amountToBuy * (item.unitPrice || 0)) : <span className="text-stone-300">—</span>}
                      </td>
                      <td className="py-3 pl-2 pr-5 text-right">
                        <button
                          onClick={() => onEdit(item)}
                          aria-label={`Editar ${item.name}`}
                          title="Editar"
                          className="size-8 rounded-lg inline-flex items-center justify-center text-stone-400 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                        >
                          <Pencil className="size-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile: cartões */}
          <ul className="md:hidden divide-y divide-stone-100">
            <li className="flex items-center gap-3 px-4 py-2.5 bg-stone-50/70">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={(e) => toggleAll(e.target.checked)}
                id="select-all-mobile"
                className="size-4 rounded accent-brand-500"
              />
              <label htmlFor="select-all-mobile" className="text-xs font-medium text-stone-500 uppercase tracking-wide">
                Selecionar todos ({filtered.length})
              </label>
            </li>
            {filtered.map((item) => {
              const selected = selectedIds.includes(item.id);
              return (
                <li key={item.id} className={`px-4 py-3.5 ${selected ? 'bg-brand-50/50' : ''}`}>
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={(e) => toggle(item.id, e.target.checked)}
                      aria-label={`Selecionar ${item.name}`}
                      className="size-4 mt-1 rounded accent-brand-500"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-medium text-stone-900 truncate flex items-center gap-2">
                            {item.name}
                            {!item.isCountable && <NotCountableTag />}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <CategoryBadge name={item.category} color={colorOf(item.category)} />
                            {item.isCountable && !item.countedAt && (
                              <span className="text-xs text-amber-700 inline-flex items-center gap-1">
                                <Clock className="size-3" /> Sem contagem
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          onClick={() => onEdit(item)}
                          aria-label={`Editar ${item.name}`}
                          className="size-9 -mr-1 shrink-0 rounded-lg inline-flex items-center justify-center text-stone-400 hover:text-brand-600 hover:bg-brand-50"
                        >
                          <Pencil className="size-4" />
                        </button>
                      </div>
                      <div className="mt-3 flex items-end justify-between gap-3">
                        <div className="flex-1 max-w-40">
                          <div className="text-xs text-stone-500 mb-1 tabular-nums">
                            {formatNumber(item.actualAmount)} / {formatNumber(item.minStock)} {item.unit}
                          </div>
                          <StockBar item={item} />
                        </div>
                        <div className="text-right">
                          <BuyBadge item={item} />
                          {item.amountToBuy > 0 && (
                            <div className="text-xs text-stone-500 mt-1 tabular-nums">
                              {formatCurrency(item.amountToBuy * (item.unitPrice || 0))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
