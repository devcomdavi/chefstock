'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Pencil, Trash2 } from 'lucide-react';
import type { SupabaseClient } from '@supabase/supabase-js';
import Modal from '@/components/ui/Modal';
import Field from '@/components/ui/Field';
import Button from '@/components/ui/Button';
import Switch from '@/components/ui/Switch';
import CategoryPicker from './CategoryPicker';
import type { Category, Ingredient } from '@/types';

interface EditIngredientModalProps {
  supabase: SupabaseClient;
  ingredient: Ingredient | null;
  categories: Category[];
  onClose: () => void;
  onChanged: () => void;
}

/** O componente interno é montado de novo a cada insumo (key), então o estado inicial vem das props. */
export default function EditIngredientModal(props: EditIngredientModalProps) {
  if (!props.ingredient) return null;
  return <EditIngredientForm key={props.ingredient.id} {...props} ingredient={props.ingredient} />;
}

function EditIngredientForm({
  supabase,
  ingredient,
  categories,
  onClose,
  onChanged,
}: EditIngredientModalProps & { ingredient: Ingredient }) {
  const [name, setName] = useState(ingredient.name);
  const [unit, setUnit] = useState(ingredient.unit);
  const [minStock, setMinStock] = useState(String(ingredient.minStock));
  const [unitPrice, setUnitPrice] = useState(String(ingredient.unitPrice ?? 0));
  const [category, setCategory] = useState(ingredient.category);
  const [isCountable, setIsCountable] = useState(ingredient.isCountable);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const min = Number(minStock.replace(',', '.'));
    if (!name.trim() || !unit.trim() || !Number.isFinite(min) || min < 0) {
      toast.error('Preencha nome, unidade e um estoque mínimo válido.');
      return;
    }
    setIsSaving(true);
    try {
      const { error } = await supabase
        .from('ingredients')
        .update({
          name: name.trim(),
          unit: unit.trim(),
          min_stock: min,
          unit_price: Number(unitPrice.replace(',', '.')) || 0,
          category,
          is_countable: isCountable,
        })
        .eq('id', ingredient.id);
      if (error) throw error;
      toast.success('Insumo atualizado.');
      onClose();
      onChanged();
    } catch (error) {
      console.error('Erro ao atualizar insumo:', error);
      toast.error('Erro ao atualizar o insumo.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    setIsSaving(true);
    try {
      const { error } = await supabase.from('ingredients').update({ active: false }).eq('id', ingredient.id);
      if (error) throw error;
      toast.success(`"${ingredient.name}" excluído.`);
      onClose();
      onChanged();
    } catch (error) {
      console.error('Erro ao excluir insumo:', error);
      toast.error('Erro ao excluir o insumo.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      busy={isSaving}
      title="Editar insumo"
      description={ingredient.name}
      icon={<Pencil className="size-5" />}
      footer={
        confirmDelete ? (
          <div className="space-y-3">
            <p className="text-sm text-red-700 font-medium">
              Excluir &quot;{ingredient.name}&quot;? Ele deixa de aparecer na contagem e na lista de compras.
            </p>
            <div className="flex gap-2">
              <Button variant="secondary" fullWidth onClick={() => setConfirmDelete(false)} disabled={isSaving}>
                Voltar
              </Button>
              <Button variant="danger" fullWidth onClick={handleDelete} loading={isSaving}>
                Sim, excluir
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Button variant="ghost" onClick={() => setConfirmDelete(true)} disabled={isSaving} className="!text-red-600 hover:!bg-red-50">
              <Trash2 className="size-4" />
              <span className="hidden sm:inline">Excluir</span>
            </Button>
            <div className="flex-1" />
            <Button variant="secondary" onClick={onClose} disabled={isSaving}>
              Cancelar
            </Button>
            <Button type="submit" form="edit-ingredient-form" loading={isSaving}>
              Salvar
            </Button>
          </div>
        )
      }
    >
      <form id="edit-ingredient-form" onSubmit={handleSave} className="px-5 sm:px-6 py-5 space-y-4">
        <Field label="Nome" required value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus />
        <CategoryPicker categories={categories} value={category} onChange={setCategory} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Unidade" required value={unit} onChange={(e) => setUnit(e.target.value)} maxLength={20} />
          <Field
            label="Estoque mínimo"
            required
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={minStock}
            onChange={(e) => setMinStock(e.target.value)}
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
          prefix="R$"
        />
        <Switch
          checked={isCountable}
          onChange={setIsCountable}
          label="Contar quantidade"
          description={isCountable ? 'O contador informa quanto tem.' : 'O contador só marca se precisa comprar.'}
        />
      </form>
    </Modal>
  );
}
