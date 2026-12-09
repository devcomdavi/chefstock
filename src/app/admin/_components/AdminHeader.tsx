'use client';

import { ClipboardList, LogOut, Tags, Users } from 'lucide-react';
import Logo from '@/components/ui/Logo';
import { initials } from '@/lib/format';

interface AdminHeaderProps {
  adminName: string;
  onOpenCategories: () => void;
  onOpenTeam: () => void;
  onLogout: () => void;
}

const navBtn =
  'h-9 px-2.5 sm:px-3 rounded-lg inline-flex items-center gap-2 text-sm font-medium text-stone-600 hover:text-stone-900 hover:bg-stone-100 transition-colors';

export default function AdminHeader({ adminName, onOpenCategories, onOpenTeam, onLogout }: AdminHeaderProps) {
  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-stone-200 pt-[env(safe-area-inset-top)]">
      <div className="max-w-7xl mx-auto h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Logo size="sm" />
          <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-stone-100 text-xs font-semibold text-stone-500">
            Gestor
          </span>
        </div>

        <nav aria-label="Ações do painel" className="flex items-center gap-0.5 sm:gap-1">
          <button onClick={onOpenCategories} className={navBtn} title="Setores">
            <Tags className="size-4" />
            <span className="hidden md:inline">Setores</span>
          </button>
          <button onClick={onOpenTeam} className={navBtn} title="Equipe">
            <Users className="size-4" />
            <span className="hidden md:inline">Equipe</span>
          </button>
          <a href="/contador" className={navBtn} title="Fazer contagem">
            <ClipboardList className="size-4" />
            <span className="hidden md:inline">Contagem</span>
          </a>

          <div className="w-px h-6 bg-stone-200 mx-1.5 sm:mx-2" aria-hidden />

          <div className="hidden sm:flex items-center gap-2 pr-1">
            <div className="size-8 rounded-full bg-brand-100 text-brand-700 text-xs font-semibold flex items-center justify-center">
              {initials(adminName)}
            </div>
            <span className="hidden lg:block text-sm font-medium text-stone-700 max-w-32 truncate">{adminName}</span>
          </div>
          <button onClick={onLogout} className={navBtn} title="Sair">
            <LogOut className="size-4" />
            <span className="sr-only sm:not-sr-only">Sair</span>
          </button>
        </nav>
      </div>
    </header>
  );
}
