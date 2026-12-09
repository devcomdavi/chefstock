'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Tags, Trash2 } from 'lucide-react';
import type { SupabaseClient } from '@supabase/supabase-js';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { inputClass } from '@/components/ui/Field';
import type { Category, PurchasingReportItem } from '@/types';

// Paleta sugerida: cores com bom contraste sobre fundo branco
const PRESET_COLORS = ['#f97316', '#ef4444', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#8b5cf6', '#ec4899', '#78716c'];

interface CategoryModalProps {
  open: boolean;
  onClose: () => void;
  supabase: SupabaseClient;
  categories: Category[];
  report: PurchasingReportItem[];
  onChanged: () => void;
}

export default function CategoryModal({ open, onClose, supabase, categories, report, onChanged }: CategoryModalProps) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(PRESET_COLORS[0]);
  const [isSaving, setIsSaving] = useState(false);
  const [toDelete, setToDelete] = useState<Category | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const itemCount = (cat: string) => report.filter((i) => i.category === cat).length;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    if (categories.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) {
      toast.error('Já existe um setor com esse nome.');
      return;
    }
    setIsSaving(true);
    const { error } = await supabase.from('categories').insert([{ name: trimmed, color }]);
    setIsSaving(false);
    if (error) {
      toast.error('Erro ao criar setor.');
      return;
    }
    toast.success(`Setor "${trimmed}" criado.`);
    setName('');
    onChanged();
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    setIsDeleting(true);
    const { error } = await supabase.from('categories').delete().eq('id', toDelete.id);
    setIsDeleting(false);
    if (error) {
      toast.error('Erro ao excluir setor.');
      return;
    }
    toast.success(`Setor "${toDelete.name}" excluído.`);
    setToDelete(null);
    onChanged();
  };

  return (
    <>
      <Modal
        open={open && !toDelete}
        onClose={onClose}
        title="Setores"
        description="Organize os insumos por área da cozinha"
        icon={<Tags className="size-5" />}
      >
        <form onSubmit={handleCreate} className="px-5 sm:px-6 py-5 border-b border-stone-100 space-y-3">
          <label htmlFor="new-category" className="block text-sm font-medium text-stone-700">
            Novo setor
          </label>
          <div className="flex gap-2">
            <input
              id="new-category"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={40}
              placeholder="Ex.: Bar, Confeitaria"
              className={inputClass}
            />
            <Button type="submit" loading={isSaving} className="shrink-0 h-11">
              {!isSaving && <Plus className="size-4" />} Adicionar
            </Button>
          </div>
          <div className="flex items-center gap-2 flex-wrap" role="radiogroup" aria-label="Cor do setor">
            {PRESET_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={color === c}
                aria-label={`Cor ${c}`}
                onClick={() => setColor(c)}
                style={{ backgroundColor: c }}
                className={`size-7 rounded-full transition-transform ${color === c ? 'ring-2 ring-offset-2 ring-stone-900 scale-110' : 'hover:scale-110'}`}
              />
            ))}
            <label className="relative size-7 rounded-full border-2 border-dashed border-stone-300 cursor-pointer overflow-hidden" title="Outra cor">
              <span className="sr-only">Escolher outra cor</span>
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="absolute inset-0 opacity-0 cursor-pointer"
              />
              <span className="absolute inset-0 flex items-center justify-center text-stone-400 text-xs">+</span>
            </label>
          </div>
        </form>

        <div className="px-5 sm:px-6 py-4">
          {categories.length === 0 ? (
            <p className="text-sm text-stone-500 text-center py-6">Nenhum setor cadastrado ainda.</p>
          ) : (
            <ul className="space-y-1.5">
              {categories.map((cat) => {
                const n = itemCount(cat.name);
                return (
                  <li key={cat.id} className="flex items-center gap-3 p-2.5 pl-3 rounded-xl hover:bg-stone-50">
                    <span className="size-3 rounded-full shrink-0" style={{ backgroundColor: cat.color }} aria-hidden />
                    <span className="flex-1 font-medium text-stone-900 text-sm">{cat.name}</span>
                    <span className="text-xs text-stone-500 tabular-nums">
                      {n} {n === 1 ? 'insumo' : 'insumos'}
                    </span>
                    <button
                      onClick={() => setToDelete(cat)}
                      aria-label={`Excluir setor ${cat.name}`}
                      className="size-8 rounded-lg flex items-center justify-center text-stone-400 hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={!!toDelete}
        title={`Excluir o setor "${toDelete?.name ?? ''}"?`}
        description={
          toDelete && itemCount(toDelete.name) > 0
            ? `${itemCount(toDelete.name)} insumo(s) deste setor ficarão sem setor e não aparecerão para os contadores.`
            : 'Esta ação não pode ser desfeita.'
        }
        loading={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
