-- Fuera la verificación en dos pasos (decisión de producto, 7 de diciembre de 2026).
--
-- Nadie vuelve a ver el código de 6 cifras al entrar, tampoco el equipo de la
-- plataforma: la consola se abre con la sesión normal. Los factores que ya
-- existían en auth.mfa_factors se quedan donde están, pero la app ya no los
-- pide y la base de datos ya no mira el nivel de la sesión (claim `aal`).

create or replace function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid());
$$;

-- For the app: is this person a platform admin? ('needs_mfa' no longer exists.)
create or replace function public.platform_admin_status()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when exists (select 1 from public.platform_admins where user_id = auth.uid()) then 'ok'
    else 'none'
  end;
$$;
revoke execute on function public.platform_admin_status() from public, anon;
grant execute on function public.platform_admin_status() to authenticated, service_role;
