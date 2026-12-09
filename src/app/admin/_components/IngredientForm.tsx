'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { PackagePlus } from 'lucide-react';
import type { SupabaseClient } from '@supabase/supabase-js';
import Field from '@/components/ui/Field';
import Button from '@/components/ui/Button';
import Switch from '@/components/ui/Switch';
import CategoryPicker from './CategoryPicker';
import type { Category } from '@/types';

interface IngredientFormProps {
  supabase: SupabaseClient;
  categories: Category[];
  onCreated: () => void;
  onOpenCategories: () => void;
}

export default function IngredientForm({ supabase, categories, onCreated, onOpenCategories }: IngredientFormProps) {
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('');
  const [minStock, setMinStock] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [chosenCategory, setChosenCategory] = useState('');
  const [isCountable, setIsCountable] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Se o setor escolhido não existe mais (ou nada foi escolhido), usa o primeiro
  const category = categories.some((c) => c.name === chosenCategory) ? chosenCategory : categories[0]?.name ?? '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!category) {
      toast.error('Crie um setor antes de adicionar insumos.');
      return;
    }
    setIsSubmitting(true);
    try {
      const { error } = await supabase.from('ingredients').insert([
        {
          name: name.trim(),
          unit: unit.trim(),
          min_stock: Number(minStock.replace(',', '.')),
          unit_price: Number(unitPrice.replace(',', '.')) || 0,
          category,
          is_countable: isCountable,
        },
      ]);
      if (error) throw error;
      toast.success(`"${name.trim()}" cadastrado!`);
      setName('');
      setUnit('');
      setMinStock('');
      setUnitPrice('');
      setIsCountable(true);
      onCreated();
    } catch (error) {
      console.error('Erro ao cadastrar insumo:', error);
      toast.error('Não foi possível cadastrar o insumo.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="bg-white rounded-2xl border border-stone-200 lg:sticky lg:top-24">
      <div className="flex items-center gap-3 px-5 pt-5 pb-4 border-b border-stone-100">
        <span className="size-9 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
          <PackagePlus className="size-5" />
        </span>
        <div>
          <h2 className="font-semibold text-stone-900">Novo insumo</h2>
          <p className="text-xs text-stone-500">Cadastre o que deve ser contado</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        <Field
          label="Nome do insumo"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ex.: Alho descascado"
          maxLength={80}
        />

        {categories.length === 0 ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            Cadastre um setor primeiro.{' '}
            <button type="button" onClick={onOpenCategories} className="font-semibold underline underline-offset-2">
              Criar setor
            </button>
          </div>
        ) : (
          <CategoryPicker categories={categories} value={category} onChange={setChosenCategory} />
        )}

        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Unidade"
            required
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            placeholder="kg, L, pct"
            maxLength={20}
          />
          <Field
            label="Estoque mínimo"
            required
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={minStock}
            onChange={(e) => setMinStock(e.target.value)}
            placeholder="5"
          />
        </div>

        <Field
          label="Preço unitário"
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          value={unitPrice}
          onChange={(e) => setUnitPrice(e.target.value)}
          placeholder="0,00"
          prefix="R$"
          hint="Usado para estimar o custo da lista de compras."
        />

        <Switch
          checked={isCountable}
          onChange={setIsCountable}
          label="Contar quantidade"
          description={isCountable ? 'O contador informa quanto tem.' : 'O contador só marca se precisa comprar.'}
        />

        <Button type="submit" fullWidth loading={isSubmitting} disabled={categories.length === 0}>
          {isSubmitting ? 'Cadastrando...' : 'Cadastrar insumo'}
        </Button>
      </form>
    </section>
  );
}
