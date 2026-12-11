-- =============================================================================
-- Migration: Public share profile access & comment length limits (Phase 9)
-- Run this in Supabase Dashboard -> SQL Editor
-- =============================================================================

-- 1. Allow unauthenticated visitors (anon) to read profiles through the Data API
--    (RLS below restricts access ONLY to users who currently have an active share).
grant select on table public.profiles to anon;

-- 2. Allow public visitors (both logged-out and logged-in friends) to see the
--    owner's display name and avatar on /w/[slug].
drop policy if exists "Public can view profiles of users with an active share" on public.profiles;

create policy "Public can view profiles of users with an active share"
  on public.profiles for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.shares s
      where s.user_id = profiles.id
    )
  );

-- 3. Enforce max lengths on public comments at the database level (basic spam guard)
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'comments_author_name_length_check'
  ) then
    alter table public.comments
      add constraint comments_author_name_length_check
      check (char_length(trim(author_name)) between 1 and 60);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'comments_body_length_check'
  ) then
    alter table public.comments
      add constraint comments_body_length_check
      check (char_length(trim(body)) between 1 and 500);
  end if;
end $$;
