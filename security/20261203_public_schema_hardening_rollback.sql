-- LearnAfrica public-schema hardening rollback (HIGH RISK).
-- This restores the broad grants that existed before hardening and therefore
-- re-opens direct public API access. Use only for a confirmed outage and only
-- after assessing the security exposure. Prefer fixing the missing backend
-- permission instead of running this script.
--
-- Run as a database owner/admin. This rollback intentionally leaves RLS enabled;
-- without policies, anon/authenticated remain blocked by RLS. To fully restore
-- the previous insecure state, disable RLS on affected tables separately.
--
-- Restore the previous broad table/view and sequence privileges:
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated;

-- Restore default grants for future objects created by postgres:
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT ALL PRIVILEGES ON TABLES TO anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT ALL PRIVILEGES ON SEQUENCES TO anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  GRANT EXECUTE ON FUNCTIONS TO anon, authenticated;

-- Do not disable RLS casually. If an emergency requires restoring the previous
-- behavior, first enumerate public base tables and get explicit authorization.
