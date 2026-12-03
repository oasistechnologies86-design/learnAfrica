-- LearnAfrica production public-schema hardening.
-- APPLIED to Supabase project wydfytrizemuhaehmgwo on 2026-12-03.
-- Enables RLS for all current public base tables, revokes direct PostgREST
-- privileges from anon/authenticated, and removes matching postgres defaults.
-- The trusted backend connection (postgres) and service_role retain access.
-- No data rows were modified and no user-facing RLS policies were added.
BEGIN;
DO $$
DECLARE target record;
BEGIN
  FOR target IN
    SELECT schemaname, tablename
    FROM pg_tables
    WHERE schemaname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE %I.%I ENABLE ROW LEVEL SECURITY',
                   target.schemaname, target.tablename);
  END LOOP;
END
$$;
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL PRIVILEGES ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL PRIVILEGES ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL PRIVILEGES ON FUNCTIONS FROM anon, authenticated;
COMMIT;

-- Verified after application:
-- * 56/56 public base tables have RLS enabled.
-- * anon/authenticated have no public table grants.
-- * has_table_privilege(..., public.users, SELECT) is false for both roles.
-- * postgres and service_role retain SELECT access to public.users.
-- * Supabase critical security advisor findings: 0.
