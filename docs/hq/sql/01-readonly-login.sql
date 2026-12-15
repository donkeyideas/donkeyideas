-- HQ read-only login. Run once in each product database (Supabase: SQL editor).
-- Before running: replace CHANGE_ME (both places) with a long random password.
-- That password goes into the HQ_DB_<PRODUCT> connection string in Vercel.
--
-- What it does:
--   * creates the login hq_reader, which can SELECT and nothing else
--   * makes every session read-only by default and caps queries at 15 seconds
--   * lets hq_reader see rows in tables protected by row-level security,
--     without changing what your app's users can see
-- Safe to run again: it updates the password and refreshes the grants.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'hq_reader') then
    create role hq_reader with login password 'CHANGE_ME' noinherit;
  else
    alter role hq_reader with login password 'CHANGE_ME';
  end if;
end $$;

alter role hq_reader set default_transaction_read_only = on;
alter role hq_reader set statement_timeout = '15s';
alter role hq_reader set idle_in_transaction_session_timeout = '30s';
alter role hq_reader connection limit 5;

do $$ begin
  execute format('grant connect on database %I to hq_reader', current_database());
end $$;
grant usage on schema public to hq_reader;
grant select on all tables in schema public to hq_reader;
alter default privileges in schema public grant select on tables to hq_reader;

-- Row-level security. Preferred: let hq_reader bypass RLS (covers future
-- tables too). Where Postgres does not allow that, add a read-only policy
-- for hq_reader on each RLS-protected table instead.
do $$
declare r record;
begin
  begin
    execute 'alter role hq_reader bypassrls';
    raise notice 'hq_reader: bypassrls set';
  exception when insufficient_privilege then
    for r in select schemaname, tablename from pg_tables where schemaname = 'public' and rowsecurity loop
      execute format('drop policy if exists hq_reader_select on %I.%I', r.schemaname, r.tablename);
      execute format('create policy hq_reader_select on %I.%I for select to hq_reader using (true)', r.schemaname, r.tablename);
    end loop;
    raise notice 'hq_reader: select policies added (re-run this file after adding tables)';
  end;
end $$;

-- Check: should list your tables with SELECT only.
select table_name, string_agg(privilege_type, ', ') as can
  from information_schema.role_table_grants
 where grantee = 'hq_reader' and table_schema = 'public'
 group by table_name order by table_name;
