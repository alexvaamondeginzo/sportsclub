-- Structural guards. These catch the mistakes that cause leaks before
-- any data exists: a table without RLS, a tenant table without a
-- mandatory club_id, privileges left to anon, unsafe definer functions.
begin;
set search_path = public, tap;
select plan(13);

select is_empty(
  $$ select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity $$,
  'every table in public has RLS enabled'
);

select is_empty(
  $$ select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
        and not exists (select 1 from pg_policy p where p.polrelid = c.oid) $$,
  'every RLS table has at least one policy'
);

select is_empty(
  $$ select t.table_name::text from information_schema.tables t
      where t.table_schema = 'public' and t.table_type = 'BASE TABLE'
        and not exists (select 1 from information_schema.columns c
                         where c.table_schema = 'public' and c.table_name = t.table_name and c.column_name = 'club_id')
        -- institution-scoped tables (fase 2) carry institution_id instead
        and not exists (select 1 from information_schema.columns c
                         where c.table_schema = 'public' and c.table_name = t.table_name and c.column_name = 'institution_id')
        and t.table_name not in ('clubs', 'profiles', 'platform_admins', 'roles', 'permissions',
                                 'role_permissions', 'modules', 'plans', 'plan_modules', 'push_subscriptions',
                                 'vip_leads', 'institutions', 'sticker_cards', 'exercise_templates') $$,
  'every table is tenant-scoped (club_id), institution-scoped (institution_id) or in the global allow-list'
);

select is_empty(
  $$ select c.table_name::text from information_schema.columns c
       join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name
      where c.table_schema = 'public' and c.column_name = 'institution_id' and t.table_type = 'BASE TABLE'
        and c.is_nullable = 'YES' $$,
  'institution_id is NOT NULL in every institution table'
);

select is_empty(
  $$ select c.table_name::text from information_schema.columns c
       join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name
      where c.table_schema = 'public' and c.column_name = 'club_id' and t.table_type = 'BASE TABLE'
        -- volcano_chats: personal (one owner); club_id null = the platform console's assistant.
        and c.is_nullable = 'YES' and c.table_name not in ('audit_log', 'volcano_chats') $$,
  'club_id is NOT NULL in every tenant table'
);

select is_empty(
  $$ select c.table_name::text from information_schema.columns c
       join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name
      where c.table_schema = 'public' and c.column_name = 'club_id' and t.table_type = 'BASE TABLE'
        and c.table_name <> 'audit_log'
        and not exists (select 1 from pg_trigger tg
                         where tg.tgrelid = ('public.' || c.table_name)::regclass
                           and tg.tgname = c.table_name || '_prevent_club_change') $$,
  'every tenant table blocks moving rows to another club'
);

select is_empty(
  $$ select table_name::text || ':' || privilege_type from information_schema.role_table_grants
      where grantee = 'anon' and table_schema = 'public' $$,
  'anon has no privileges on any table or view'
);

select is_empty(
  $$ select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind in ('r', 'v')
        and not (has_table_privilege('authenticated', c.oid, 'select')
                 and has_table_privilege('service_role', c.oid, 'select')) $$,
  'every table and view is explicitly granted to authenticated and service_role (no reliance on auto-expose)'
);

select is_empty(
  $$ select p.proname::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute') $$,
  'anon cannot execute any function in public'
);

select is_empty(
  $$ select n.nspname || '.' || p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ('public', 'private') and p.prosecdef
        and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) cfg where cfg like 'search_path=%') $$,
  'every SECURITY DEFINER function pins its search_path'
);

select tests.seed();

select tests.login_anon();
select throws_ok(
  $$ select count(*) from public.players $$,
  '42501', null,
  'an anonymous request cannot read players at all'
);
select tests.logout();

select tests.login_as('outsider');
select is_empty(
  $$ select slug from public.clubs $$,
  'a signed-in user with no membership sees no clubs'
);
select tests.logout();

-- Every SECURITY DEFINER function a signed-in user can call checks who is
-- calling (auth.uid() or one of the private permission helpers). Server-only
-- functions (cron, webhooks) are not executable by `authenticated`.
select is_empty(
  $$ select p.proname::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.prosecdef
        and has_function_privilege('authenticated', p.oid, 'execute')
        and p.prosrc !~* '(auth\.uid\(\)|auth\.jwt\(\)|private\.(is_|has_|can_|coaches_|am_|institution_|school_|my_|handles_|require_)|am_platform_admin)' $$,
  'every definer function callable by users checks who is calling'
);

select * from finish();
rollback;
