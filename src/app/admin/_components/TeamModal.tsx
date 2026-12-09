'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Crown, Eye, EyeOff, UserMinus, UserPlus, Users } from 'lucide-react';
import type { SupabaseClient } from '@supabase/supabase-js';
import Modal from '@/components/ui/Modal';
import Field from '@/components/ui/Field';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Skeleton from '@/components/Skeleton';
import { initials } from '@/lib/format';
import { createEmployee, deleteEmployee } from '../actions';
import type { Category, Profile, UserRole } from '@/types';

interface TeamModalProps {
  open: boolean;
  onClose: () => void;
  supabase: SupabaseClient;
  categories: Category[];
  currentUserId: string | null;
}

export default function TeamModal({ open, onClose, supabase, categories, currentUserId }: TeamModalProps) {
  const [employees, setEmployees] = useState<Profile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [roles, setRoles] = useState<UserRole>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [toRemove, setToRemove] = useState<Profile | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);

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

  const roleLabel = (role: string) => {
    if (role === 'admin') return { text: 'Administrador', color: '#7c3aed' };
    if (role.startsWith('contador_')) {
      const key = role.replace('contador_', '');
      const cat = categories.find((c) => c.name.toLowerCase() === key);
      return { text: `Contador ${cat?.name ?? key}`, color: cat?.color ?? '#78716c' };
    }
    return { text: role, color: '#78716c' };
  };

  const toggleRole = (role: string) =>
    setRoles((prev) => (prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]));

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (roles.length === 0) {
      toast.error('Escolha pelo menos uma função.');
      return;
    }
    setIsCreating(true);
    const formData = new FormData();
    formData.append('name', name);
    formData.append('email', email);
    formData.append('password', password);
    formData.append('role', JSON.stringify(roles));
    const result = await createEmployee(formData);
    setIsCreating(false);
    if (result.error) {
      toast.error(result.error);
      return;
    }
    toast.success(`${name.trim()} cadastrado(a).`);
    setName('');
    setEmail('');
    setPassword('');
    setRoles([]);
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
    setToRemove(null);
    fetchEmployees();
  };

  const roleChip = (value: string, label: React.ReactNode, color: string) => {
    const selected = roles.includes(value);
    return (
      <button
        key={value}
        type="button"
        aria-pressed={selected}
        onClick={() => toggleRole(value)}
        style={selected ? { borderColor: color, backgroundColor: `${color}14`, color } : undefined}
        className={`h-9 px-3 rounded-lg text-sm font-semibold border inline-flex items-center gap-1.5 transition-colors ${
          selected ? 'ring-1 ring-inset' : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300'
        }`}
      >
        {label}
      </button>
    );
  };

  return (
    <>
      <Modal
        open={open && !toRemove}
        onClose={onClose}
        busy={isCreating}
        size="lg"
        title="Equipe"
        description="Cadastre funcionários e defina o que cada um pode fazer"
        icon={<Users className="size-5" />}
      >
        <form onSubmit={handleCreate} className="px-5 sm:px-6 py-5 bg-stone-50/60 border-b border-stone-100 space-y-3">
          <h3 className="text-xs font-semibold text-stone-500 uppercase tracking-wide flex items-center gap-1.5">
            <UserPlus className="size-4" /> Novo funcionário
          </h3>
          <Field label="Nome completo" required value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="off" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="E-mail" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
            <Field
              label="Senha inicial"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              hint="Mínimo de 8 caracteres"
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
            <legend className="block text-sm font-medium text-stone-700 mb-1.5">Funções</legend>
            <div className="flex gap-2 flex-wrap">
              {roleChip('admin', <><Crown className="size-4" /> Administrador</>, '#7c3aed')}
              {categories.map((cat) =>
                roleChip(
                  `contador_${cat.name.toLowerCase()}`,
                  <>
                    <span className="size-2.5 rounded-full" style={{ backgroundColor: cat.color }} aria-hidden /> Contador {cat.name}
                  </>,
                  cat.color,
                ),
              )}
            </div>
          </fieldset>
          <Button type="submit" fullWidth loading={isCreating}>
            {isCreating ? 'Cadastrando...' : 'Cadastrar funcionário'}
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
                return (
                  <li key={emp.id} className="flex items-start gap-3 p-3 rounded-xl border border-stone-200">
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
                        {emp.role?.map((r) => {
                          const { text, color } = roleLabel(r);
                          return (
                            <span
                              key={r}
                              style={{ backgroundColor: `${color}14`, color }}
                              className="px-2 py-0.5 rounded-full text-[11px] font-semibold"
                            >
                              {text}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                    {!isAdmin && !isSelf && (
                      <button
                        onClick={() => setToRemove(emp)}
                        aria-label={`Remover ${emp.name}`}
                        title="Remover"
                        className="size-8 shrink-0 rounded-lg flex items-center justify-center text-stone-400 hover:text-red-600 hover:bg-red-50"
                      >
                        <UserMinus className="size-4" />
                      </button>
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
