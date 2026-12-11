-- =============================================================================
-- WishNest Migration: Add "position" column to wishes for drag-to-reorder
-- Run this script in the Supabase Dashboard -> SQL Editor
-- =============================================================================

-- 1. Add the position column (lower number appears first within the same priority)
alter table public.wishes
  add column if not exists position integer not null default 0;

-- 2. Backfill existing wishes so each (user_id, priority) group starts at 0, 1, 2...
--    preserving the existing newest-first order.
with ranked as (
  select
    id,
    row_number() over (
      partition by user_id, priority
      order by created_at desc, id asc
    ) - 1 as new_position
  from public.wishes
)
update public.wishes w
set position = r.new_position
from ranked r
where w.id = r.id;

-- 3. Composite index for fast priority + position sorting per user
create index if not exists wishes_user_priority_position_idx
  on public.wishes (user_id, priority, position);
