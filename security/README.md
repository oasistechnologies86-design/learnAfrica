# LearnAfrica database security hardening

## Production change applied — 3 December 2026

The public-schema hardening migration in `20261203_public_schema_hardening.sql` was applied to Supabase project `wydfytrizemuhaehmgwo`.

### Verified results
- All 56 public application tables have row-level security enabled.
- Direct table, sequence, and function privileges were revoked from `anon` and `authenticated`.
- `anon` and `authenticated` have zero remaining public table grants and no SELECT permission on `public.users`.
- `postgres` and `service_role` retain SELECT and INSERT access to `public.users`.
- A post-migration read using the trusted `postgres` role succeeded; current aggregate counts were 149 users, 5 courses, 109 lessons, and 171 transactions.
- The Supabase critical security advisor now reports zero findings.
- Supabase performance and health advisors report no lints.
- No customer rows were modified or deleted by the migration.

The backend uses `DATABASE_URL` for direct PostgreSQL access and `SUPABASE_SERVICE_KEY` for Storage. The first-party frontend repository inspection did not find direct Supabase/PostgREST client calls. Supavisor showed pooled connections authenticated as `postgres` after the change. Full authenticated production regression testing is still required before claiming every app workflow has been validated.

### Future-object privilege caveat
All 56 current public application tables and 10 sequences are owned by `postgres`. Default privileges for `postgres` were hardened. Supabase also has separate default ACL entries for its platform-owned `supabase_admin` role; the connected migration role is not a member of `supabase_admin`, so those platform defaults were not changed. Continue creating application schema objects as `postgres` and review ownership/default grants if that changes.

## Storage status — deliberately unchanged
- `learnafrica-uploads` remains a public bucket because application records use public URLs for avatars, thumbnails, course resources, and tutorial media.
- It contains 15 existing objects (approximately 7.06 MB): JPEG, PNG, and MP3.
- Storage tables have RLS enabled and no user-facing policies. Backend uploads use the service key.
- MIME allowlisting was not enabled: the course-resource uploader intentionally sends several document/media formats as `application/octet-stream`, so an incomplete allowlist would break valid uploads.
- A storage upload-size limit is not configured. The backend enforces upload limits, but the bucket-level limit remains a separate hardening task.

## Remaining verification
1. Exercise signup, login/session verification, course list/detail, lesson access/progress, quizzes, discussions/reviews, instructor/admin operations, payment callbacks, certificates/badges, password reset, notifications, and Storage uploads in production.
2. Verify external clients or scripts do not depend on direct `anon`/`authenticated` PostgREST access. First-party source inspection did not find such usage.
3. Consider a dedicated least-privilege database role for the backend instead of using the `postgres` role.
4. Review public Storage objects and decide whether any should be moved to a private bucket with signed URLs.

## Rollback
See `20261203_public_schema_hardening_rollback.sql`. It restores broad API-role grants and therefore reopens the exposure. It is for a confirmed outage only. RLS remains enabled after that script; do not disable RLS as a routine rollback.
