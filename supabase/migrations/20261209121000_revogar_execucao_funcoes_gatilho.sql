-- Funções de gatilho não devem ser expostas via /rest/v1/rpc (apontado pelo Security Advisor do Supabase).
-- Gatilhos continuam disparando normalmente: o privilégio EXECUTE não é checado no disparo.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
