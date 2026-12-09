// src/app/login/page.tsx
'use client';

import { useState } from 'react';
import { AlertCircle, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import Logo from '@/components/ui/Logo';
import Field from '@/components/ui/Field';
import Button from '@/components/ui/Button';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    const supabase = createClient();
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (authError) {
      // Mensagem genérica: não revela se o e-mail existe nem detalhes internos
      setError(
        authError.message === 'Invalid login credentials'
          ? 'E-mail ou senha incorretos.'
          : 'Não foi possível entrar agora. Tente novamente em instantes.',
      );
      setIsLoading(false);
      return;
    }

    // Recarrega a página para o proxy redirecionar de acordo com a função do usuário
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = '/';
  };

  return (
    <main className="relative min-h-dvh flex items-center justify-center px-4 py-10 overflow-hidden bg-stone-50">
      {/* Fundo decorativo */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 -right-32 size-[28rem] rounded-full bg-brand-200/50 blur-3xl" />
        <div className="absolute -bottom-40 -left-32 size-[28rem] rounded-full bg-amber-100/70 blur-3xl" />
      </div>

      <div className="relative w-full max-w-sm">
        <div className="flex flex-col items-center text-center mb-8">
          <Logo size="lg" showText={false} />
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-stone-900">
            Chef<span className="text-brand-600">Stock</span>
          </h1>
          <p className="text-stone-500 text-sm mt-1">Gestão inteligente de estoque</p>
        </div>

        <div className="bg-white/90 backdrop-blur rounded-2xl shadow-xl shadow-stone-900/5 ring-1 ring-stone-200/70 p-6 sm:p-7">
          <h2 className="text-lg font-semibold text-stone-900">Entrar na sua conta</h2>
          <p className="text-sm text-stone-500 mt-0.5 mb-6">Use o acesso criado pelo seu gestor.</p>

          <form onSubmit={handleLogin} className="space-y-4">
            <Field
              label="E-mail"
              type="email"
              required
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seu@email.com"
              prefix={<Mail className="size-4" />}
              autoFocus
            />

            <Field
              label="Senha"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              prefix={<Lock className="size-4" />}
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

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 text-sm p-3 rounded-xl"
              >
                <AlertCircle className="size-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button type="submit" size="lg" fullWidth loading={isLoading}>
              {isLoading ? 'Entrando...' : 'Entrar'}
            </Button>
          </form>
        </div>

        <p className="text-center text-xs text-stone-400 mt-6">
          Acesso restrito a funcionários cadastrados pelo gestor.
        </p>
      </div>
    </main>
  );
}
