'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Crown, Eye, EyeOff, Pencil, User, UserMinus, UserPlus, Users } from 'lucide-react';
import type { SupabaseClient } from '@supabase/supabase-js';
import Modal from '@/components/ui/Modal';
import Field from '@/components/ui/Field';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Skeleton from '@/components/Skeleton';
import { initials } from '@/lib/format';
import { createEmployee, deleteEmployee, updateEmployee } from '../actions';
import type { Category, Profile, UserRole } from '@/types';

interface TeamModalProps {
  open: boolean;
  onClose: () => void;
  supabase: SupabaseClient;
  categories: Category[];
  currentUserId: string | null;
}

const roleFor = (cat: Category) => `contador_${cat.name.toLowerCase()}`;

export default function TeamModal({ open, onClose, supabase, categories, currentUserId }: TeamModalProps) {
  const [employees, setEmployees] = useState<Profile[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Formulário (cadastro ou edição)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [roles, setRoles] = useState<UserRole>([]);
  const [isSaving, setIsSaving] = useState(false);

  const [toRemove, setToRemove] = useState<Profile | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);

  const isAdminRole = roles.includes('admin');
  const sectorRoles = categories.map(roleFor);
  const allSectors = sectorRoles.length > 0 && sectorRoles.every((r) => roles.includes(r));

  const fetchEmployees = async () => {
    const { data, error } = await supabase.from('profiles').select('id, email, name, role').order('created_at', { ascending: false });
    if (error) toast.error('Erro ao carregar a equipe.');
    else setEmployees((data ?? []).map((p) => ({ id: p.id, email: p.email, name: p.name, role: (p.role ?? []) as UserRole })));
    setIsLoading(false);
  };

  // O modal só é montado quando aberto (ver page.tsx), então basta buscar ao montar
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchEmployees();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setEmail('');
    setPassword('');
    setShowPassword(false);
    setRoles([]);
  };

  const startEdit = (emp: Profile) => {
    setEditingId(emp.id);
    setName(emp.name);
    setEmail(emp.email);
    setPassword('');
    setRoles(emp.role ?? []);
    document.getElementById('team-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const sectorLabel = (role: string) => {
    const key = role.replace('contador_', '');
    const cat = categories.find((c) => c.name.toLowerCase() === key);
    return { text: cat?.name ?? key, color: cat?.color ?? '#78716c' };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (roles.length === 0) {
      toast.error('Escolha pelo menos um setor ou marque como administrador.');
      return;
    }
    setIsSaving(true);
    const formData = new FormData();
    formData.append('name', name);
    formData.append('email', email);
    formData.append('password', password);
    formData.append('role', JSON.stringify(roles));
    const result = editingId ? await updateEmployee(editingId, formData) : await createEmployee(formData);
    setIsSaving(false);
    if (result.error) {
      toast.error(result.error);
      return;
    }
    toast.success(editingId ? `${name.trim()} atualizado(a).` : `${name.trim()} cadastrado(a).`);
    resetForm();
    fetchEmployees();
  };

  const handleRemove = async () => {
    if (!toRemove) return;
    setIsRemoving(true);
    const result = await deleteEmployee(toRemove.id);
    setIsRemoving(false);
    if (result.error) {
      toast.error(result.error);
      return;
    }
    toast.success(`${toRemove.name} removido(a).`);
    if (editingId === toRemove.id) resetForm();
    setToRemove(null);
    fetchEmployees();
  };

  const typeButton = (admin: boolean) => {
    const selected = isAdminRole === admin;
    return (
      <button
        type="button"
        aria-pressed={selected}
        onClick={() => setRoles(admin ? ['admin'] : [])}
        className={`flex-1 rounded-xl border p-3 text-left transition-colors ${
          selected ? 'border-brand-500 bg-brand-50 ring-1 ring-inset ring-brand-500' : 'border-stone-200 bg-white hover:border-stone-300'
        }`}
      >
        <span className={`flex items-center gap-1.5 text-sm font-semibold ${selected ? 'text-brand-700' : 'text-stone-800'}`}>
          {admin ? <Crown className="size-4" /> : <User className="size-4" />}
          {admin ? 'Administrador' : 'Colaborador'}
        </span>
        <span className="block text-xs text-stone-500 mt-0.5">
          {admin ? 'Acesso total ao painel' : 'Conta só os setores escolhidos'}
        </span>
      </button>
    );
  };

  return (
    <>
      <Modal
        open={open && !toRemove}
        onClose={onClose}
        busy={isSaving}
        size="lg"
        title="Equipe"
        description="Cadastre funcionários e defina o que cada um pode fazer"
        icon={<Users className="size-5" />}
      >
        <form
          id="team-form"
          onSubmit={handleSubmit}
          className={`px-5 sm:px-6 py-5 border-b border-stone-100 space-y-3 scroll-mt-4 ${editingId ? 'bg-brand-50/40' : 'bg-stone-50/60'}`}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-stone-500 uppercase tracking-wide flex items-center gap-1.5">
              {editingId ? <Pencil className="size-4" /> : <UserPlus className="size-4" />}
              {editingId ? 'Editar funcionário' : 'Novo funcionário'}
            </h3>
            {editingId && (
              <Button size="sm" variant="ghost" onClick={resetForm} disabled={isSaving}>
                Cancelar edição
              </Button>
            )}
          </div>

          <Field label="Nome completo" required value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="off" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="E-mail" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
            <Field
              label={editingId ? 'Nova senha' : 'Senha inicial'}
              type={showPassword ? 'text' : 'password'}
              required={!editingId}
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              hint={editingId ? 'Deixe em branco para manter a atual' : 'Mínimo de 8 caracteres'}
              suffix={
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  className="size-9 rounded-lg flex items-center justify-center text-stone-400 hover:text-stone-700 hover:bg-stone-100"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              }
            />
          </div>

          <fieldset>
            <legend className="block text-sm font-medium text-stone-700 mb-1.5">Tipo de acesso</legend>
            <div className="flex gap-2">
              {typeButton(false)}
              {typeButton(true)}
            </div>
          </fieldset>

          {!isAdminRole && (
            <fieldset>
              <div className="flex items-center justify-between mb-1.5">
                <legend className="text-sm font-medium text-stone-700">Setores que pode contar</legend>
                {categories.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setRoles(allSectors ? [] : sectorRoles)}
                    className="text-xs font-semibold text-brand-700 hover:underline"
                  >
                    {allSectors ? 'Desmarcar todos' : 'Selecionar todos'}
                  </button>
                )}
              </div>
              {categories.length === 0 ? (
                <p className="text-sm text-stone-500">Cadastre setores primeiro.</p>
              ) : (
                <div className="flex gap-2 flex-wrap">
                  {categories.map((cat) => {
                    const value = roleFor(cat);
                    const selected = roles.includes(value);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setRoles((prev) => (prev.includes(value) ? prev.filter((r) => r !== value) : [...prev, value]))}
                        style={selected ? { borderColor: cat.color, backgroundColor: `${cat.color}14`, color: cat.color } : undefined}
                        className={`h-9 px-3 rounded-lg text-sm font-semibold border inline-flex items-center gap-1.5 transition-colors ${
                          selected ? 'ring-1 ring-inset' : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300'
                        }`}
                      >
                        <span className="size-2.5 rounded-full" style={{ backgroundColor: cat.color }} aria-hidden />
                        {cat.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </fieldset>
          )}

          <Button type="submit" fullWidth loading={isSaving}>
            {isSaving ? 'Salvando...' : editingId ? 'Salvar alterações' : 'Cadastrar funcionário'}
          </Button>
        </form>

        <div className="px-5 sm:px-6 py-5">
          <h3 className="text-xs font-semibold text-stone-500 uppercase tracking-wide mb-3">
            Funcionários ({employees.length})
          </h3>
          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-xl" />
              ))}
            </div>
          ) : employees.length === 0 ? (
            <p className="text-sm text-stone-500 text-center py-6">Nenhum funcionário cadastrado.</p>
          ) : (
            <ul className="space-y-2">
              {employees.map((emp) => {
                const isAdmin = emp.role?.includes('admin');
                const isSelf = emp.id === currentUserId;
                const canManage = !isAdmin && !isSelf;
                const sectors = (emp.role ?? []).filter((r) => r.startsWith('contador_'));
                return (
                  <li
                    key={emp.id}
                    className={`flex items-start gap-3 p-3 rounded-xl border transition-colors ${
                      editingId === emp.id ? 'border-brand-300 bg-brand-50/40' : 'border-stone-200'
                    }`}
                  >
                    <div
                      className={`size-10 shrink-0 rounded-full font-semibold text-sm flex items-center justify-center ${
                        isAdmin ? 'bg-violet-100 text-violet-700' : 'bg-stone-100 text-stone-600'
                      }`}
                    >
                      {initials(emp.name || emp.email)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-stone-900 text-sm truncate">
                        {emp.name} {isSelf && <span className="text-stone-400 font-normal">(você)</span>}
                      </div>
                      <div className="text-xs text-stone-500 truncate">{emp.email}</div>
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {isAdmin ? (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-violet-50 text-violet-700 inline-flex items-center gap-1">
                            <Crown className="size-3" /> Administrador
                          </span>
                        ) : sectors.length === 0 ? (
                          <span className="text-[11px] text-amber-700">Sem setores liberados</span>
                        ) : sectors.length === categories.length && categories.length > 1 ? (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-stone-100 text-stone-600">
                            Todos os setores
                          </span>
                        ) : (
                          sectors.map((r) => {
                            const { text, color } = sectorLabel(r);
                            return (
                              <span
                                key={r}
                                style={{ backgroundColor: `${color}14`, color }}
                                className="px-2 py-0.5 rounded-full text-[11px] font-semibold"
                              >
                                {text}
                              </span>
                            );
                          })
                        )}
                      </div>
                    </div>
                    {canManage && (
                      <div className="flex shrink-0">
                        <button
                          onClick={() => startEdit(emp)}
                          aria-label={`Editar ${emp.name}`}
                          title="Editar"
                          className="size-8 rounded-lg flex items-center justify-center text-stone-400 hover:text-brand-600 hover:bg-brand-50"
                        >
                          <Pencil className="size-4" />
                        </button>
                        <button
                          onClick={() => setToRemove(emp)}
                          aria-label={`Remover ${emp.name}`}
                          title="Remover"
                          className="size-8 rounded-lg flex items-center justify-center text-stone-400 hover:text-red-600 hover:bg-red-50"
                        >
                          <UserMinus className="size-4" />
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={!!toRemove}
        title={`Remover ${toRemove?.name ?? ''}?`}
        description="O acesso dessa pessoa ao ChefStock será apagado. Esta ação não pode ser desfeita."
        confirmLabel="Sim, remover"
        loading={isRemoving}
        onConfirm={handleRemove}
        onCancel={() => setToRemove(null)}
      />
    </>
  );
}
