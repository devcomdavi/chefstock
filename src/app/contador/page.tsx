'use client';

import { useState, useEffect, useMemo } from 'react';
import toast from 'react-hot-toast';
import { Check, ClipboardList, LayoutDashboard, LogOut, Minus, Plus, Search, Save } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import Skeleton from '@/components/Skeleton';
import Logo from '@/components/ui/Logo';
import Button from '@/components/ui/Button';
import { formatNumber, initials, safeColor } from '@/lib/format';
import { Ingredient, UserRole, Category } from '@/types';

const todayLabel = () =>
  new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

/** "2,5" ou "2.5" → 2.5; vazio/ inválido → null */
function parseAmount(raw: string): number | null {
  const n = Number(raw.replace(',', '.'));
  return raw.trim() === '' || !Number.isFinite(n) ? null : Math.max(0, n);
}

export default function ContadorPage() {
  const supabase = useMemo(() => createClient(), []);

  const [categories, setCategories] = useState<Category[]>([]);
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [userName, setUserName] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('');
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  // Só itens tocados entram aqui: "não contado" ≠ "contado como 0"
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [editing, setEditing] = useState<{ id: string; value: string } | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    async function init() {
      setIsLoading(true);
      const { data: cats } = await supabase.from('categories').select('*').order('name');
      const loadedCats: Category[] = (cats || []).map((c) => ({ ...c, color: safeColor(c.color) }));
      setCategories(loadedCats);

      const { data: { user } } = await supabase.auth.getUser();
      let role: string[] = [];
      if (user) {
        const { data: profile } = await supabase.from('profiles').select('role, name').eq('id', user.id).single();
        if (profile) {
          role = profile.role || [];
          setUserRole(role);
          setUserName(profile.name);
        }
      }

      let initialCat = loadedCats.length > 0 ? loadedCats[0].name : '';
      if (!role.includes('admin')) {
        const allowed = loadedCats.find((c) => role.includes(`contador_${c.name.toLowerCase()}`));
        initialCat = allowed ? allowed.name : '';
      }
      setActiveCategory(initialCat);

      const { data, error } = await supabase
        .from('ingredients')
        .select('*')
        .eq('active', true)
        .order('name');

      if (error) {
        toast.error('Erro ao carregar insumos.');
      } else if (data) {
        setIngredients(data.map((item) => ({
          id: item.id,
          name: item.name,
          unit: item.unit,
          minStock: item.min_stock,
          unitPrice: item.unit_price || 0,
          category: item.category,
          isCountable: item.is_countable ?? true,
        })));
      }
      setIsLoading(false);
    }
    init();
  }, [supabase]);

  const isAdmin = !!userRole?.includes('admin');
  const hasAccess = (cat: Category) =>
    isAdmin || !!userRole?.includes(`contador_${cat.name.toLowerCase()}`);

  const categoryItems = ingredients.filter((item) => item.category === activeCategory);
  const visibleItems = search.trim()
    ? categoryItems.filter((i) => i.name.toLowerCase().includes(search.trim().toLowerCase()))
    : categoryItems;
  const countedInCategory = categoryItems.filter((i) => i.id in counts).length;
  const progress = categoryItems.length ? Math.round((countedInCategory / categoryItems.length) * 100) : 0;

  const pendingByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    for (const ing of ingredients) if (ing.id in counts) map[ing.category] = (map[ing.category] || 0) + 1;
    return map;
  }, [ingredients, counts]);

  const totalPending = Object.keys(counts).length;

  // Avisa antes de sair da página com contagem não salva
  useEffect(() => {
    if (totalPending === 0) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [totalPending]);

  const handleUpdateCount = (id: string, delta: number) => {
    setCounts((prev) => ({ ...prev, [id]: Math.max(0, Math.round(((prev[id] ?? 0) + delta) * 100) / 100) }));
  };

  const commitEditing = () => {
    if (!editing) return;
    const n = parseAmount(editing.value);
    if (n !== null) setCounts((prev) => ({ ...prev, [editing.id]: n }));
    setEditing(null);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const activeIds = new Set(categoryItems.map((i) => i.id));
      const inserts = Object.entries(counts)
        .filter(([ingredientId]) => activeIds.has(ingredientId))
        .map(([ingredientId, amount]) => ({ ingredient_id: ingredientId, actual_amount: amount }));

      if (inserts.length === 0) {
        toast.error('Conte pelo menos um item antes de salvar.');
        return;
      }

      const { error } = await supabase.from('daily_counts').insert(inserts);
      if (error) throw error;

      toast.success(`Contagem de ${activeCategory} salva (${inserts.length} ${inserts.length === 1 ? 'item' : 'itens'}).`);
      setCounts((prev) => {
        const next = { ...prev };
        for (const id of activeIds) delete next[id];
        return next;
      });
    } catch (error) {
      console.error('Erro ao salvar:', error);
      toast.error('Erro ao salvar a contagem. Tente novamente.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = async () => {
    if (totalPending > 0 && !window.confirm('Há contagens não salvas. Sair mesmo assim?')) return;
    await supabase.auth.signOut();
    // Recarga completa de propósito: descarta todo o estado do cliente após sair
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = '/login';
  };

  const activeColor = categories.find((c) => c.name === activeCategory)?.color || '#f97316';
  const pendingHere = pendingByCategory[activeCategory] || 0;
  const accessibleCategories = categories.filter(hasAccess);

  return (
    <div className="min-h-dvh bg-stone-50 flex flex-col">
      {/* Barra superior */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-stone-200 pt-[env(safe-area-inset-top)]">
        <div className="max-w-2xl mx-auto h-14 px-4 flex items-center justify-between gap-2">
          <Logo size="sm" />
          <div className="flex items-center gap-1">
            {isAdmin && (
              <a
                href="/admin"
                className="h-9 px-3 rounded-lg inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:bg-stone-100"
              >
                <LayoutDashboard className="size-4" />
                <span className="hidden sm:inline">Painel</span>
              </a>
            )}
            <button
              onClick={handleLogout}
              className="h-9 px-3 rounded-lg inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:bg-stone-100"
            >
              <LogOut className="size-4" />
              Sair
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-2xl mx-auto px-4 pt-5 pb-32">
        {/* Saudação */}
        <div className="flex items-center gap-3 mb-5">
          {userName && (
            <div className="size-11 shrink-0 rounded-full bg-brand-100 text-brand-700 font-semibold flex items-center justify-center">
              {initials(userName)}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-stone-900 leading-tight">
              {userName ? `Olá, ${userName.split(' ')[0]}!` : 'Contagem diária'}
            </h1>
            <p className="text-sm text-stone-500 first-letter:uppercase">{todayLabel()}</p>
          </div>
        </div>

        {/* Setores */}
        {!isLoading && categories.length === 0 ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 text-amber-800 text-sm p-4">
            Nenhum setor cadastrado no sistema. Peça ao gestor para criar os setores.
          </div>
        ) : !isLoading && accessibleCategories.length === 0 ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 text-amber-800 text-sm p-4">
            Você ainda não tem acesso a nenhum setor. Peça ao gestor para liberar sua função de contagem.
          </div>
        ) : (
          <div role="tablist" aria-label="Setores" className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 snap-x">
            {isLoading
              ? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-11 w-28 shrink-0 rounded-full" />)
              : categories.map((cat) => {
                  const disabled = !hasAccess(cat);
                  const active = activeCategory === cat.name;
                  const pending = pendingByCategory[cat.name] || 0;
                  if (disabled) return null; // funcionário só vê os setores que pode contar
                  return (
                    <button
                      key={cat.id}
                      role="tab"
                      aria-selected={active}
                      onClick={() => { setActiveCategory(cat.name); setSearch(''); }}
                      style={active ? { backgroundColor: cat.color, borderColor: cat.color } : undefined}
                      className={`snap-start shrink-0 h-11 px-4 rounded-full border text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
                        active
                          ? 'text-white shadow-md'
                          : 'bg-white border-stone-200 text-stone-700 hover:border-stone-300'
                      }`}
                    >
                      {!active && (
                        <span className="size-2.5 rounded-full" style={{ backgroundColor: cat.color }} aria-hidden />
                      )}
                      {cat.name}
                      {pending > 0 && (
                        <span
                          className={`min-w-5 h-5 px-1.5 rounded-full text-[11px] font-bold inline-flex items-center justify-center ${
                            active ? 'bg-white/25 text-white' : 'bg-brand-100 text-brand-700'
                          }`}
                        >
                          {pending}
                        </span>
                      )}
                    </button>
                  );
                })}
          </div>
        )}

        {/* Progresso + busca */}
        {!isLoading && activeCategory && categoryItems.length > 0 && (
          <div className="mt-5 space-y-3">
            <div className="bg-white rounded-xl border border-stone-200 p-3.5">
              <div className="flex items-center justify-between text-sm mb-2">
                <span className="font-medium text-stone-700">Progresso em {activeCategory}</span>
                <span className="text-stone-500 tabular-nums">
                  {countedInCategory} de {categoryItems.length}
                </span>
              </div>
              <div
                className="h-2 rounded-full bg-stone-100 overflow-hidden"
                role="progressbar"
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Itens contados"
              >
                <div
                  className="h-full rounded-full transition-[width] duration-300"
                  style={{ width: `${progress}%`, backgroundColor: activeColor }}
                />
              </div>
            </div>

            {categoryItems.length > 6 && (
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-stone-400" aria-hidden />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar insumo..."
                  aria-label="Buscar insumo"
                  className="w-full h-11 pl-10 pr-3 rounded-xl border border-stone-200 bg-white text-stone-900 placeholder:text-stone-400 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15"
                />
              </div>
            )}
          </div>
        )}

        {/* Lista de insumos */}
        <ul className="mt-4 space-y-2.5">
          {isLoading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <li key={i}>
                <Skeleton className="h-[76px] w-full rounded-2xl" />
              </li>
            ))
          ) : !activeCategory ? null : visibleItems.length === 0 ? (
            <li className="text-center py-14 px-6">
              <div className="mx-auto size-14 rounded-2xl bg-stone-100 text-stone-400 flex items-center justify-center mb-3">
                <ClipboardList className="size-7" />
              </div>
              <p className="text-stone-700 font-medium">
                {search ? 'Nenhum insumo encontrado.' : `Nenhum insumo em ${activeCategory}.`}
              </p>
              {!search && (
                <p className="text-stone-500 text-sm mt-1">Peça ao gestor para adicionar insumos neste setor.</p>
              )}
            </li>
          ) : (
            visibleItems.map((item) => {
              const counted = item.id in counts;
              const value = counts[item.id] ?? 0;
              const isEditing = editing?.id === item.id;
              return (
                <li
                  key={item.id}
                  className={`bg-white rounded-2xl border p-3 pl-4 flex items-center gap-3 transition-colors ${
                    counted ? 'border-emerald-300 ring-1 ring-emerald-100' : 'border-stone-200'
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <h2 className="font-semibold text-stone-900 truncate flex items-center gap-1.5">
                      {counted && <Check className="size-4 text-emerald-600 shrink-0" aria-label="Contado" />}
                      {item.name}
                    </h2>
                    <p className="text-xs text-stone-500 mt-0.5">
                      {!item.isCountable
                        ? counted
                          ? value < item.minStock ? 'Marcado para comprar' : 'Marcado como suficiente'
                          : 'Tem o suficiente?'
                        : `${counted ? 'Contado' : 'Não contado'} · em ${item.unit}`}
                    </p>
                  </div>

                  {!item.isCountable ? (
                    <div className="flex shrink-0 rounded-xl bg-stone-100 p-1" role="radiogroup" aria-label={`Situação de ${item.name}`}>
                      {[
                        { label: 'Tem', buy: false },
                        { label: 'Comprar', buy: true },
                      ].map((opt) => {
                        const selected = counted && (value < item.minStock) === opt.buy;
                        return (
                          <button
                            key={opt.label}
                            role="radio"
                            aria-checked={selected}
                            onClick={() => setCounts((prev) => ({ ...prev, [item.id]: opt.buy ? 0 : item.minStock }))}
                            className={`h-10 px-3.5 rounded-lg text-sm font-semibold transition-colors ${
                              selected
                                ? opt.buy
                                  ? 'bg-brand-500 text-white shadow-sm'
                                  : 'bg-emerald-500 text-white shadow-sm'
                                : 'text-stone-600 hover:text-stone-900'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => handleUpdateCount(item.id, -1)}
                      aria-label={`Diminuir ${item.name}`}
                      className="size-12 rounded-xl bg-stone-100 text-stone-700 flex items-center justify-center hover:bg-stone-200 active:scale-95 transition"
                    >
                      <Minus className="size-5" />
                    </button>

                    {isEditing ? (
                      <input
                        type="text"
                        inputMode="decimal"
                        autoFocus
                        value={editing.value}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => setEditing({ id: item.id, value: e.target.value })}
                        onBlur={commitEditing}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitEditing();
                          if (e.key === 'Escape') setEditing(null);
                        }}
                        aria-label={`Quantidade de ${item.name}`}
                        className="w-16 h-12 text-center text-lg font-bold tabular-nums rounded-xl border-2 border-brand-500 bg-white text-stone-900 outline-none"
                      />
                    ) : (
                      <button
                        onClick={() => setEditing({ id: item.id, value: counted ? String(value).replace('.', ',') : '' })}
                        aria-label={`Digitar quantidade de ${item.name}`}
                        className={`w-16 h-12 rounded-xl text-lg font-bold tabular-nums border border-dashed transition-colors ${
                          counted
                            ? 'border-transparent text-stone-900 hover:border-stone-300'
                            : 'border-stone-300 text-stone-300 hover:text-stone-500'
                        }`}
                      >
                        {counted ? formatNumber(value) : '—'}
                      </button>
                    )}

                    <button
                      onClick={() => handleUpdateCount(item.id, 1)}
                      aria-label={`Aumentar ${item.name}`}
                      className="size-12 rounded-xl bg-brand-500 text-white flex items-center justify-center hover:bg-brand-600 active:scale-95 transition shadow-sm"
                    >
                      <Plus className="size-5" />
                    </button>
                  </div>
                  )}
                </li>
              );
            })
          )}
        </ul>
      </main>

      {/* Barra fixa de salvar */}
      {activeCategory && (
        <div className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-stone-200 pb-[env(safe-area-inset-bottom)]">
          <div className="max-w-2xl mx-auto p-3 sm:p-4 flex items-center gap-3">
            <div className="hidden sm:block text-sm text-stone-500 min-w-0">
              {pendingHere > 0 ? (
                <>
                  <span className="font-semibold text-stone-900">{pendingHere}</span> {pendingHere === 1 ? 'item' : 'itens'} para salvar
                </>
              ) : (
                'Nada para salvar ainda'
              )}
            </div>
            <Button
              size="lg"
              fullWidth
              onClick={handleSave}
              loading={isSaving}
              disabled={pendingHere === 0}
              style={pendingHere > 0 && !isSaving ? { backgroundColor: activeColor } : undefined}
              className="sm:ml-auto sm:w-auto sm:min-w-64"
            >
              {!isSaving && <Save className="size-5" />}
              {isSaving ? 'Salvando...' : `Salvar ${activeCategory}${pendingHere > 0 ? ` (${pendingHere})` : ''}`}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
