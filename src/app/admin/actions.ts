'use server'

import { getSupabaseAdmin } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

type ActionResult = { success: true; error?: undefined } | { error: string; success?: undefined }

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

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

export async function createEmployee(formData: FormData): Promise<ActionResult> {
  try {
    const { supabase } = await verifyAdmin()

    const name = String(formData.get('name') ?? '').trim()
    const email = String(formData.get('email') ?? '').trim().toLowerCase()
    const password = String(formData.get('password') ?? '')
    const roleString = String(formData.get('role') ?? '')

    if (!name || !email || !password || !roleString) {
      return { error: 'Todos os campos são obrigatórios.' }
    }
    if (name.length > 80) return { error: 'Nome muito longo.' }
    if (!EMAIL_RE.test(email) || email.length > 254) return { error: 'E-mail inválido.' }
    if (password.length < 8 || password.length > 72) {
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

    const admin = getSupabaseAdmin()
    const { error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      // app_metadata só pode ser gravado com a service role; é dele que o banco lê a função.
      // user_metadata fica só por compatibilidade até a migração de segurança ser aplicada.
      app_metadata: { role },
      user_metadata: { name, role },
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
    const message = err instanceof Error ? err.message : 'Erro desconhecido'
    return { error: message === 'Sem permissão' || message === 'Não autenticado' ? message : 'Erro inesperado.' }
  }
}

export async function deleteEmployee(userId: string): Promise<ActionResult> {
  try {
    const { user, supabase } = await verifyAdmin()

    if (typeof userId !== 'string' || !UUID_RE.test(userId)) return { error: 'Usuário inválido.' }
    if (userId === user.id) return { error: 'Você não pode remover a si mesmo.' }

    // Admins não podem ser removidos por aqui (a interface já esconde, mas a regra vale no servidor)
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
    const message = err instanceof Error ? err.message : 'Erro desconhecido'
    return { error: message === 'Sem permissão' || message === 'Não autenticado' ? message : 'Erro inesperado.' }
  }
}
