-- LearnAfrica production security hardening (PREPARED, NOT APPLIED).
-- Apply only after confirming every production consumer uses the trusted backend
-- PostgreSQL connection or service_role, and after a tested backup/rollback plan.
--
-- Effect:
--   * Enables RLS on every current public base table.
--   * Removes direct table/view, sequence, and function privileges from anon/authenticated.
--   * Removes equivalent default privileges for future objects created by postgres.
--   * Preserves postgres ownership and service_role grants.
--
-- The current LearnAfrica backend uses DATABASE_URL for direct PostgreSQL access
-- and SUPABASE_SERVICE_KEY for Storage. Repository search found no frontend
-- Supabase JS client usage, but external integrations must still be checked.
--
-- This intentionally creates no end-user RLS policies: public website data is
-- currently served by authenticated backend routes, not direct PostgREST access.
-- Do NOT apply if any client or integration relies on anon/authenticated
-- PostgREST access; migrate those consumers first.

BEGIN;

DO $$
DECLARE
  target record;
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

-- Prevent new objects created by the current public-table owner from
-- automatically receiving the same broad API-role grants.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL PRIVILEGES ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL PRIVILEGES ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL PRIVILEGES ON FUNCTIONS FROM anon, authenticated;

COMMIT;

-- Post-apply verification:
-- 1. Every public base table should have relrowsecurity = true.
-- 2. anon/authenticated should have no table, sequence, or function privileges
--    in public (excluding ownership/role membership edge cases).
-- 3. service_role and postgres should retain required access.
-- 4. Test signup, login, courses, lessons, quizzes, instructor/admin, payments,
--    certificates, password reset, and backend uploads before considering done.
