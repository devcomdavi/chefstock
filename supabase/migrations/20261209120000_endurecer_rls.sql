-- ChefStock — endurecimento de segurança (auditoria de 2026-12-09)
-- Ver docs/07-seguranca-privacidade/auditorias/2026-12-09.md
--
-- Corrige:
--  C1. ingredients: política "Service role can manage ingredients" valia para PUBLIC (inclusive anônimos)
--      com USING (true) → qualquer pessoa com a chave pública lia/alterava/apagava insumos sem login.
--  C2. handle_new_user lia a função (role) de raw_user_meta_data, que o próprio usuário controla no signUp
--      → qualquer um podia se cadastrar como admin (se o cadastro público estiver ligado no Supabase Auth).
--  A1. categories / ingredients / departments: qualquer usuário logado (ex.: contador) podia criar, editar e apagar.
--  A2. profiles: qualquer usuário logado lia nome e e-mail de toda a equipe (dado pessoal — LGPD).
--  M1. daily_counts: contador podia lançar contagem de setor que não é o dele; sem registro de quem contou.
--
-- Tudo em uma transação: se algo falhar, nada é aplicado.

begin;

-- ─── Função auxiliar: o usuário atual é admin? ───
-- security definer para ler profiles sem cair na própria RLS (evita recursão).
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and 'admin' = any(role)
  );
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ─── C2: função do usuário passa a vir de app_metadata (só a service role grava) ───
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  role_array text[];
begin
  if jsonb_typeof(new.raw_app_meta_data->'role') = 'array' then
    role_array := array(select jsonb_array_elements_text(new.raw_app_meta_data->'role'));
  end if;
  if role_array is null or cardinality(role_array) = 0 then
    role_array := array['employee'];
  end if;

  insert into public.profiles (id, email, name, role, department_id)
  values (
    new.id,
    new.email,
    coalesce(nullif(new.raw_user_meta_data->>'name', ''), new.email),
    role_array,
    null
  );
  return new;
end;
$$;

-- ─── C1 + A1: ingredients ───
drop policy if exists "Service role can manage ingredients" on public.ingredients; -- service_role já ignora RLS
drop policy if exists "Enable all for authenticated users" on public.ingredients;
drop policy if exists "Authenticated users can read ingredients" on public.ingredients;

create policy "ingredients_select_logados" on public.ingredients
  for select to authenticated using (true);
create policy "ingredients_admin_insert" on public.ingredients
  for insert to authenticated with check (public.is_admin());
create policy "ingredients_admin_update" on public.ingredients
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "ingredients_admin_delete" on public.ingredients
  for delete to authenticated using (public.is_admin());

-- ─── A1: categories ───
drop policy if exists "Enable read access for all users" on public.categories;
drop policy if exists "Enable insert for authenticated users only" on public.categories;
drop policy if exists "Enable update for authenticated users only" on public.categories;
drop policy if exists "Enable delete for authenticated users only" on public.categories;

create policy "categories_select_logados" on public.categories
  for select to authenticated using (true);
create policy "categories_admin_insert" on public.categories
  for insert to authenticated with check (public.is_admin());
create policy "categories_admin_update" on public.categories
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "categories_admin_delete" on public.categories
  for delete to authenticated using (public.is_admin());

-- ─── A1: departments (tabela não usada pelo app hoje) ───
drop policy if exists "Admin users can insert departments" on public.departments;
drop policy if exists "Admin users can update/delete departments" on public.departments;
drop policy if exists "Authenticated users can read departments" on public.departments;

create policy "departments_select_logados" on public.departments
  for select to authenticated using (true);
create policy "departments_admin_all" on public.departments
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ─── A2: profiles — cada um lê o próprio; admin lê todos ───
drop policy if exists "Authenticated can read all profiles" on public.profiles;
drop policy if exists "Users can read own profile" on public.profiles;

create policy "profiles_select_proprio" on public.profiles
  for select to authenticated using (id = auth.uid());
create policy "profiles_select_admin" on public.profiles
  for select to authenticated using (public.is_admin());
-- Sem políticas de insert/update/delete: ninguém altera o próprio role pelo cliente.

-- ─── M1: daily_counts — só conta o setor que tem permissão; registra quem contou ───
alter table public.daily_counts
  add column if not exists counted_by uuid default auth.uid() references auth.users(id) on delete set null;

drop policy if exists "Authenticated users can insert counts" on public.daily_counts;
drop policy if exists "Authenticated users can read counts" on public.daily_counts;

create policy "daily_counts_select_logados" on public.daily_counts
  for select to authenticated using (true);
create policy "daily_counts_insert_setor_permitido" on public.daily_counts
  for insert to authenticated
  with check (
    counted_by = auth.uid()
    and (
      public.is_admin()
      or exists (
        select 1
        from public.ingredients i
        join public.profiles p on p.id = auth.uid()
        where i.id = ingredient_id
          and ('contador_' || lower(i.category)) = any(p.role)
      )
    )
  );

commit;
