'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Printer } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { safeColor } from '@/lib/format';
import AdminHeader from './_components/AdminHeader';
import StatCards from './_components/StatCards';
import IngredientForm from './_components/IngredientForm';
import StockTable from './_components/StockTable';
import EditIngredientModal from './_components/EditIngredientModal';
import CategoryModal from './_components/CategoryModal';
import TeamModal from './_components/TeamModal';
import { printPurchaseList } from './_components/printPurchaseList';
import type { Category, Ingredient, PurchasingReportItem } from '@/types';

export default function AdminDashboardPage() {
  const supabase = useMemo(() => createClient(), []);

  const [categories, setCategories] = useState<Category[]>([]);
  const [report, setReport] = useState<PurchasingReportItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [adminName, setAdminName] = useState('Gestor');
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const [editingIngredient, setEditingIngredient] = useState<Ingredient | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showBulkDelete, setShowBulkDelete] = useState(false);
  const [isDeletingBulk, setIsDeletingBulk] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showTeamModal, setShowTeamModal] = useState(false);

  // ─── DADOS ───

  const fetchDashboardData = useCallback(async () => {
    try {
      const [catsRes, ingredientsRes, countsRes] = await Promise.all([
        supabase.from('categories').select('*').order('name'),
        supabase.from('ingredients').select('*').eq('active', true),
        supabase
          .from('daily_counts')
          .select('ingredient_id, actual_amount, counted_at')
          .gte('counted_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
          .order('counted_at', { ascending: false }),
      ]);
      if (catsRes.error) throw catsRes.error;
      if (ingredientsRes.error) throw ingredientsRes.error;
      if (countsRes.error) throw countsRes.error;

      setCategories((catsRes.data ?? []).map((c) => ({ id: c.id, name: c.name, color: safeColor(c.color) })));

      // Contagem mais recente de cada insumo (a lista já vem ordenada da mais nova para a mais antiga)
      const latest = new Map<string, { actual_amount: number; counted_at: string }>();
      for (const c of countsRes.data ?? []) if (!latest.has(c.ingredient_id)) latest.set(c.ingredient_id, c);

      const generated: PurchasingReportItem[] = (ingredientsRes.data ?? []).map((ing) => {
        const last = latest.get(ing.id);
        const minStock = Number(ing.min_stock);
        const isCountable = ing.is_countable ?? true;
        // Não contável sem marcação recente: assume que está no mínimo (não entra na lista de compras)
        const actualAmount = last ? Number(last.actual_amount) : isCountable ? 0 : minStock;
        const amountToBuy = actualAmount < minStock ? Math.round((minStock - actualAmount) * 100) / 100 : 0;
        return {
          id: ing.id,
          name: ing.name,
          unit: ing.unit,
          minStock,
          unitPrice: Number(ing.unit_price) || 0,
          category: ing.category,
          isCountable,
          actualAmount,
          amountToBuy,
          isCritical: actualAmount === 0 || actualAmount < minStock / 2,
          countedAt: last?.counted_at ?? null,
        };
      });

      generated.sort((a, b) => {
        const aCrit = a.isCritical && a.amountToBuy > 0;
        const bCrit = b.isCritical && b.amountToBuy > 0;
        if (aCrit !== bCrit) return aCrit ? -1 : 1;
        if (b.amountToBuy !== a.amountToBuy) return b.amountToBuy - a.amountToBuy;
        return a.name.localeCompare(b.name, 'pt-BR');
      });

      setReport(generated);
      // Remove da seleção itens que não existem mais
      setSelectedIds((prev) => prev.filter((id) => generated.some((g) => g.id === id)));
    } catch (error) {
      console.error('Erro ao carregar dashboard:', error);
      toast.error('Erro ao carregar os dados do painel.');
    } finally {
      setIsLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    // Busca inicial: o setState só ocorre após o await (o lint não enxerga isso)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchDashboardData();
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setCurrentUserId(user.id);
      const { data: profile } = await supabase.from('profiles').select('name').eq('id', user.id).single();
      if (profile?.name) setAdminName(profile.name);
    })();
  }, [supabase, fetchDashboardData]);

  // ─── AÇÕES ───

  const handleBulkDelete = async () => {
    setIsDeletingBulk(true);
    const { error } = await supabase.from('ingredients').update({ active: false }).in('id', selectedIds);
    setIsDeletingBulk(false);
    if (error) {
      console.error('Erro ao excluir insumos:', error);
      toast.error('Erro ao excluir os insumos.');
      return;
    }
    toast.success(`${selectedIds.length} ${selectedIds.length === 1 ? 'insumo excluído' : 'insumos excluídos'}.`);
    setSelectedIds([]);
    setShowBulkDelete(false);
    fetchDashboardData();
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    // Recarga completa de propósito: descarta todo o estado do cliente após sair
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = '/login';
  };

  const handlePrint = () => {
    if (!printPurchaseList(report, categories, adminName)) {
      toast.error('O navegador bloqueou a nova aba. Permita pop-ups para este site.');
    }
  };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const firstName = adminName.split(' ')[0];

  return (
    <div className="min-h-dvh bg-stone-50">
      <AdminHeader
        adminName={adminName}
        onOpenCategories={() => setShowCategoryModal(true)}
        onOpenTeam={() => setShowTeamModal(true)}
        onLogout={handleLogout}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-stone-900">
              {greeting}, {firstName}
            </h1>
            <p className="text-stone-500 mt-1">Veja o que está faltando e gere a lista de compras do dia.</p>
          </div>
          <Button variant="dark" size="lg" onClick={handlePrint} disabled={isLoading} className="sm:self-auto">
            <Printer className="size-5" />
            Lista de compras
          </Button>
        </div>

        <StatCards report={report} isLoading={isLoading} />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-1 order-2 lg:order-1">
            <IngredientForm
              supabase={supabase}
              categories={categories}
              onCreated={fetchDashboardData}
              onOpenCategories={() => setShowCategoryModal(true)}
            />
          </div>
          <div className="lg:col-span-2 order-1 lg:order-2">
            <StockTable
              report={report}
              categories={categories}
              isLoading={isLoading}
              selectedIds={selectedIds}
              onSelectedIdsChange={setSelectedIds}
              onEdit={(item) =>
                setEditingIngredient({
                  id: item.id,
                  name: item.name,
                  unit: item.unit,
                  minStock: item.minStock,
                  unitPrice: item.unitPrice,
                  category: item.category,
                  isCountable: item.isCountable,
                })
              }
              onBulkDelete={() => setShowBulkDelete(true)}
            />
          </div>
        </div>
      </main>

      <EditIngredientModal
        supabase={supabase}
        ingredient={editingIngredient}
        categories={categories}
        onClose={() => setEditingIngredient(null)}
        onChanged={fetchDashboardData}
      />

      <CategoryModal
        open={showCategoryModal}
        onClose={() => setShowCategoryModal(false)}
        supabase={supabase}
        categories={categories}
        report={report}
        onChanged={fetchDashboardData}
      />

      {showTeamModal && (
      <TeamModal
        open
        onClose={() => setShowTeamModal(false)}
        supabase={supabase}
        categories={categories}
        currentUserId={currentUserId}
      />
      )}

      <ConfirmDialog
        open={showBulkDelete}
        title={`Excluir ${selectedIds.length} ${selectedIds.length === 1 ? 'insumo' : 'insumos'}?`}
        description="Eles deixam de aparecer na contagem e na lista de compras."
        loading={isDeletingBulk}
        onConfirm={handleBulkDelete}
        onCancel={() => setShowBulkDelete(false)}
      />
    </div>
  );
}
