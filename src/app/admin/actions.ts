'use server'

import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabaseAdmin } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

type ActionResult = { success: true; error?: undefined } | { error: string; success?: undefined }

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i

// Verifica no servidor se quem chama é admin (esconder botão na tela não é controle de acesso)
async function verifyAdmin() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Não autenticado')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (!profile?.role?.includes('admin')) throw new Error('Sem permissão')
  return { user, supabase }
}

function toResultError(err: unknown): { error: string } {
  const message = err instanceof Error ? err.message : ''
  return { error: message === 'Sem permissão' || message === 'Não autenticado' ? message : 'Erro inesperado.' }
}

/** Lê e valida nome, e-mail, senha e funções enviados pelo formulário de funcionário. */
async function parseEmployeeForm(
  supabase: SupabaseClient,
  formData: FormData,
  { passwordRequired }: { passwordRequired: boolean },
): Promise<{ error: string } | { name: string; email: string; password: string; role: string[] }> {
  const name = String(formData.get('name') ?? '').trim()
  const email = String(formData.get('email') ?? '').trim().toLowerCase()
  const password = String(formData.get('password') ?? '')
  const roleString = String(formData.get('role') ?? '')

  if (!name || !email || !roleString || (passwordRequired && !password)) {
    return { error: 'Preencha todos os campos obrigatórios.' }
  }
  if (name.length > 80) return { error: 'Nome muito longo.' }
  if (!EMAIL_RE.test(email) || email.length > 254) return { error: 'E-mail inválido.' }
  if (password && (password.length < 8 || password.length > 72)) {
    return { error: 'A senha deve ter entre 8 e 72 caracteres.' }
  }

  let requested: unknown
  try {
    requested = JSON.parse(roleString)
  } catch {
    return { error: 'Funções inválidas.' }
  }
  if (!Array.isArray(requested) || requested.length === 0) {
    return { error: 'Escolha pelo menos uma função.' }
  }

  // Só aceita "admin" ou "contador_<setor existente>"
  const { data: cats } = await supabase.from('categories').select('name')
  const allowed = new Set(['admin', ...(cats ?? []).map((c) => `contador_${String(c.name).toLowerCase()}`)])
  const role = [...new Set(requested.map(String))]
  if (role.some((r) => !allowed.has(r))) return { error: 'Função inválida.' }

  return { name, email, password, role }
}

export async function createEmployee(formData: FormData): Promise<ActionResult> {
  try {
    const { supabase } = await verifyAdmin()
    const parsed = await parseEmployeeForm(supabase, formData, { passwordRequired: true })
    if ('error' in parsed) return parsed
    const { name, email, password, role } = parsed

    const admin = getSupabaseAdmin()
    const { error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      // app_metadata só pode ser gravado com a service role; é dele que o gatilho do banco lê a função.
      app_metadata: { role },
      user_metadata: { name },
    })

    if (error) {
      if (/already|registered|exists/i.test(error.message)) {
        return { error: 'Já existe um usuário com esse e-mail.' }
      }
      console.error('createEmployee:', error.message)
      return { error: 'Não foi possível cadastrar o funcionário.' }
    }
    return { success: true }
  } catch (err) {
    return toResultError(err)
  }
}

export async function updateEmployee(userId: string, formData: FormData): Promise<ActionResult> {
  try {
    const { user, supabase } = await verifyAdmin()

    if (typeof userId !== 'string' || !UUID_RE.test(userId)) return { error: 'Usuário inválido.' }
    if (userId === user.id) return { error: 'Você não pode alterar a própria conta por aqui.' }

    // Administradores não são editados por aqui (a interface já esconde, mas a regra vale no servidor)
    const { data: target } = await supabase.from('profiles').select('role').eq('id', userId).single()
    if (!target) return { error: 'Funcionário não encontrado.' }
    if (target.role?.includes('admin')) return { error: 'Administradores não podem ser editados por aqui.' }

    const parsed = await parseEmployeeForm(supabase, formData, { passwordRequired: false })
    if ('error' in parsed) return parsed
    const { name, email, password, role } = parsed

    const admin = getSupabaseAdmin()
    const { error: authError } = await admin.auth.admin.updateUserById(userId, {
      email,
      app_metadata: { role },
      user_metadata: { name },
      ...(password ? { password } : {}),
    })
    if (authError) {
      if (/already|registered|exists/i.test(authError.message)) {
        return { error: 'Já existe um usuário com esse e-mail.' }
      }
      console.error('updateEmployee(auth):', authError.message)
      return { error: 'Não foi possível atualizar o funcionário.' }
    }

    // profiles não tem política de UPDATE para usuários: só a service role altera nome/funções
    const { error: profileError } = await admin.from('profiles').update({ name, email, role } as never).eq('id', userId)
    if (profileError) {
      console.error('updateEmployee(profiles):', profileError.message)
      return { error: 'Acesso atualizado, mas houve erro ao salvar o perfil. Tente de novo.' }
    }

    return { success: true }
  } catch (err) {
    return toResultError(err)
  }
}

export async function deleteEmployee(userId: string): Promise<ActionResult> {
  try {
    const { user, supabase } = await verifyAdmin()

    if (typeof userId !== 'string' || !UUID_RE.test(userId)) return { error: 'Usuário inválido.' }
    if (userId === user.id) return { error: 'Você não pode remover a si mesmo.' }

    const { data: target } = await supabase.from('profiles').select('role').eq('id', userId).single()
    if (target?.role?.includes('admin')) return { error: 'Administradores não podem ser removidos por aqui.' }

    const admin = getSupabaseAdmin()
    // Apaga do auth (o CASCADE apaga o profile)
    const { error } = await admin.auth.admin.deleteUser(userId)
    if (error) {
      console.error('deleteEmployee:', error.message)
      return { error: 'Não foi possível remover o funcionário.' }
    }

    return { success: true }
  } catch (err) {
    return toResultError(err)
  }
}

/**
 * Edita nome e cor de um setor. Ao renomear, leva junto os insumos do setor e as
 * funções "contador_<setor>" dos funcionários (senão eles perderiam o acesso).
 */
export async function updateCategory(categoryId: string, rawName: string, color: string): Promise<ActionResult> {
  try {
    const { supabase } = await verifyAdmin()

    const name = String(rawName ?? '').trim()
    if (typeof categoryId !== 'string' || !UUID_RE.test(categoryId)) return { error: 'Setor inválido.' }
    if (!name || name.length > 40) return { error: 'Informe um nome de até 40 caracteres.' }
    if (!COLOR_RE.test(color)) return { error: 'Cor inválida.' }

    const { data: cats } = await supabase.from('categories').select('id, name')
    const current = cats?.find((c) => c.id === categoryId)
    if (!current) return { error: 'Setor não encontrado.' }
    if (cats!.some((c) => c.id !== categoryId && String(c.name).toLowerCase() === name.toLowerCase())) {
      return { error: 'Já existe um setor com esse nome.' }
    }

    const { error } = await supabase.from('categories').update({ name, color }).eq('id', categoryId)
    if (error) {
      console.error('updateCategory:', error.message)
      return { error: 'Não foi possível salvar o setor.' }
    }

    const oldName = String(current.name)
    if (oldName !== name) {
      const { error: ingError } = await supabase.from('ingredients').update({ category: name }).eq('category', oldName)
      if (ingError) console.error('updateCategory(ingredients):', ingError.message)

      const oldRole = `contador_${oldName.toLowerCase()}`
      const newRole = `contador_${name.toLowerCase()}`
      if (oldRole !== newRole) {
        const admin = getSupabaseAdmin()
        const { data: affected } = await admin.from('profiles').select('id, role').contains('role', [oldRole])
        for (const p of (affected ?? []) as { id: string; role: string[] }[]) {
          const role = [...new Set(p.role.map((r) => (r === oldRole ? newRole : r)))]
          await admin.from('profiles').update({ role } as never).eq('id', p.id)
          await admin.auth.admin.updateUserById(p.id, { app_metadata: { role } })
        }
      }
    }

    return { success: true }
  } catch (err) {
    return toResultError(err)
  }
}
