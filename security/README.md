# LearnAfrica database security hardening — prepared only

## Current confirmed findings
- 56 public application tables; none had RLS enabled at the last inspection.
- `anon` and `authenticated` had broad privileges across the public tables.
- No public RLS policies were present.
- The backend connects with `DATABASE_URL`; code sets `USE_POSTGRES` from that variable.
- Backend uploads use `SUPABASE_SERVICE_KEY`.
- Repository search did not find frontend Supabase client usage. This does not rule out external consumers or integrations.
- The storage bucket `learnafrica-uploads` is public and contains existing course/blog/signature/resource media. This proposal does not change bucket visibility or objects.

## Proposed change
The SQL in `20261203_public_schema_hardening.sql` enables RLS on public base tables and removes direct `anon`/`authenticated` privileges on public tables, sequences, and functions. It also removes matching default privileges for future objects created by `postgres`.

It deliberately retains `postgres` and `service_role` access. It does not create broad user-facing policies. The current app serves website data through backend routes, so direct PostgREST access should not be necessary for the first-party frontend, subject to confirming no external clients depend on it.

## Important limitation
The migration has **not** been applied to Supabase and has not been integration-tested against production. Repository inspection cannot establish every external consumer or prove the live Render `DATABASE_URL` role. Do not apply until that is confirmed.

## Required pre-apply checks
1. Confirm Render's database connection role without exposing the password/connection string.
2. Check for external apps, scripts, analytics, admin tools, and integrations using the Supabase anon key or authenticated PostgREST.
3. Capture a recoverable database backup and verify restore availability.
4. Verify role/default-privilege assumptions and migration SQL in a disposable staging project.
5. Run the full app regression checklist after applying: signup, login/session verify, course list/detail, lesson access/progress, quizzes, discussions/reviews, instructor flows, admin operations, Paystack/payment callbacks, certificates/badges, password reset, notifications, and uploads.
6. Re-run Supabase security advisors and inspect denied/failed requests.

## Rollback
See `20261203_public_schema_hardening_rollback.sql`. It restores broad grants and is intentionally labelled high-risk because it reopens exposure. RLS remains enabled after this rollback; disabling RLS is a separate, explicitly authorized emergency action.
