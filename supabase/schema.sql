-- =============================================================================
-- WishNest Database Schema (Phase 1)
-- Run this entire script in the Supabase Dashboard -> SQL Editor
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. ENUMS
-- -----------------------------------------------------------------------------
create type public.wish_priority as enum (
  'need_it_badly',
  'want_so_bad',
  'would_be_nice',
  'just_a_wish',
  'dream_big'
);

create type public.wish_status as enum (
  'wanted',
  'got'
);

-- -----------------------------------------------------------------------------
-- 2. TABLES
-- -----------------------------------------------------------------------------

-- Profiles: 1-to-1 with Supabase Auth users
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text,
  avatar_url text,
  currency text not null default 'INR',
  created_at timestamptz not null default now()
);

-- Categories: User-owned wish groupings (colored pills with Lucide icon ID)
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  emoji text not null default 'sparkles',
  color text not null default '#F5C842',
  created_at timestamptz not null default now()
);

-- Wishes: Individual wishlist items
create table public.wishes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text,
  link text,
  price numeric(12, 2) check (price is null or price >= 0),
  currency text not null default 'INR',
  image_url text,
  category_id uuid references public.categories(id) on delete set null,
  priority public.wish_priority not null default 'just_a_wish',
  status public.wish_status not null default 'wanted',
  position integer not null default 0,
  created_at timestamptz not null default now()
);

-- Shares: Public links to share all or selected categories with friends
-- Note: An empty category_ids array ('{}') means ALL of the user's categories are shared.
create table public.shares (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  slug text not null unique,
  hide_prices boolean not null default false,
  allow_comments boolean not null default true,
  category_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

-- Comments: Public friend comments left on a shared wish
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  share_id uuid not null references public.shares(id) on delete cascade,
  wish_id uuid not null references public.wishes(id) on delete cascade,
  author_name text not null check (char_length(trim(author_name)) between 1 and 60),
  body text not null check (char_length(trim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 3. INDEXES (keeps queries fast as data grows)
-- -----------------------------------------------------------------------------
create index categories_user_id_idx on public.categories(user_id);
create index wishes_user_id_idx on public.wishes(user_id);
create index wishes_category_id_idx on public.wishes(category_id);
create index wishes_user_priority_position_idx on public.wishes(user_id, priority, position);
create index shares_user_id_idx on public.shares(user_id);
create index shares_slug_idx on public.shares(slug);
create index comments_share_id_idx on public.comments(share_id);
create index comments_wish_id_idx on public.comments(wish_id);

-- -----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS) & DATA API GRANTS
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.wishes enable row level security;
alter table public.shares enable row level security;
alter table public.comments enable row level security;

-- Explicit table grants (required on newer Supabase projects where new tables
-- are not automatically exposed to anon/authenticated in the Data API).
-- RLS policies below control which rows each role can actually access.
grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on table public.profiles to authenticated;
grant select, insert, update, delete on table public.categories to authenticated;
grant select, insert, update, delete on table public.wishes to authenticated;
grant select, insert, update, delete on table public.shares to authenticated;
grant select, insert, delete on table public.comments to authenticated;

grant select on table public.profiles to anon;
grant select on table public.categories to anon;
grant select on table public.wishes to anon;
grant select on table public.shares to anon;
grant select, insert on table public.comments to anon;

-- ---- PROFILES POLICIES ----
-- Users can read, create, update, and delete only their own profile
create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Users can delete their own profile"
  on public.profiles for delete
  using (auth.uid() = id);

-- Public visitors can view the owner's name/avatar when they have an active share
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

-- ---- CATEGORIES POLICIES ----
-- Owners have full access to their own categories
create policy "Users can view their own categories"
  on public.categories for select
  using (auth.uid() = user_id);

create policy "Users can create their own categories"
  on public.categories for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own categories"
  on public.categories for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own categories"
  on public.categories for delete
  using (auth.uid() = user_id);

-- Public can view categories that belong to an active share (for category pills)
create policy "Public can view categories included in a share"
  on public.categories for select
  using (
    exists (
      select 1
      from public.shares s
      where s.user_id = categories.user_id
        and (
          cardinality(s.category_ids) = 0
          or categories.id = any(s.category_ids)
        )
    )
  );

-- ---- WISHES POLICIES ----
-- Owners have full access to their own wishes
create policy "Users can view their own wishes"
  on public.wishes for select
  using (auth.uid() = user_id);

create policy "Users can create their own wishes"
  on public.wishes for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own wishes"
  on public.wishes for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own wishes"
  on public.wishes for delete
  using (auth.uid() = user_id);

-- Public can read ONLY wishes included in an active share
create policy "Public can view wishes included in a share"
  on public.wishes for select
  using (
    exists (
      select 1
      from public.shares s
      where s.user_id = wishes.user_id
        and (
          cardinality(s.category_ids) = 0
          or wishes.category_id = any(s.category_ids)
        )
    )
  );

-- ---- SHARES POLICIES ----
-- Public can read a share record (your app queries by unique slug)
create policy "Public can view shares"
  on public.shares for select
  using (true);

-- Only the owner can create, update, or delete their shares
create policy "Users can create their own shares"
  on public.shares for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own shares"
  on public.shares for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own shares"
  on public.shares for delete
  using (auth.uid() = user_id);

-- ---- COMMENTS POLICIES ----
-- Share owners can view and delete comments on their shares (for moderation)
create policy "Share owners can view comments on their shares"
  on public.comments for select
  using (
    exists (
      select 1
      from public.shares s
      where s.id = comments.share_id
        and s.user_id = auth.uid()
    )
  );

create policy "Share owners can delete comments on their shares"
  on public.comments for delete
  using (
    exists (
      select 1
      from public.shares s
      where s.id = comments.share_id
        and s.user_id = auth.uid()
    )
  );

-- Public can read comments when comments are enabled on the share
create policy "Public can view comments on shares that allow comments"
  on public.comments for select
  using (
    exists (
      select 1
      from public.shares s
      where s.id = comments.share_id
        and s.allow_comments = true
    )
  );

-- Public can post a comment only if the share allows comments AND the wish belongs to that share
create policy "Public can add comments when allowed on a share"
  on public.comments for insert
  with check (
    exists (
      select 1
      from public.shares s
      join public.wishes w on w.id = comments.wish_id
      where s.id = comments.share_id
        and s.allow_comments = true
        and w.user_id = s.user_id
        and (
          cardinality(s.category_ids) = 0
          or w.category_id = any(s.category_ids)
        )
    )
  );

-- -----------------------------------------------------------------------------
-- 5. SIGNUP TRIGGER: Auto-create profile + 6 default categories
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- 1. Create the user's profile (works for both Google OAuth and email signup)
  insert into public.profiles (id, name, avatar_url, currency)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      split_part(new.email, '@', 1)
    ),
    coalesce(
      new.raw_user_meta_data ->> 'avatar_url',
      new.raw_user_meta_data ->> 'picture'
    ),
    'INR'
  );

  -- 2. Seed 6 default categories for the new user
  insert into public.categories (user_id, name, emoji, color)
  values
    (new.id, 'Home',              'home',       '#F97316'),
    (new.id, 'Electronics',       'laptop',     '#3B82F6'),
    (new.id, 'Books',             'book-open',  '#10B981'),
    (new.id, 'Clothes and shoes', 'footprints', '#EC4899'),
    (new.id, 'Creativity',        'palette',    '#A855F7'),
    (new.id, 'Food',              'utensils',   '#F59E0B');

  return new;
end;
$$;

-- Re-create trigger safely if script is re-run
drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute procedure public.handle_new_user();
