-- =============================================================================
-- WishNest Storage Bucket & RLS Policies (Phase 7: Photo Upload)
-- Run this entire script in the Supabase Dashboard -> SQL Editor
-- =============================================================================

-- 1. Create (or update) the public "wish-images" bucket
--    - public = true: images can be viewed on your list and shared public links
--    - file_size_limit = 5 MB (compressed photos are usually ~80–250 KB)
--    - allowed_mime_types: only standard web image formats
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'wish-images',
  'wish-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 2. Drop existing policies if you re-run this script
drop policy if exists "Public can view wish images" on storage.objects;
drop policy if exists "Users can upload images into their own folder" on storage.objects;
drop policy if exists "Users can update images in their own folder" on storage.objects;
drop policy if exists "Users can delete images in their own folder" on storage.objects;

-- 3. Anyone can view images in "wish-images" (needed for shared wishlists)
create policy "Public can view wish images"
  on storage.objects for select
  to public
  using (bucket_id = 'wish-images');

-- 4. Signed-in users can upload ONLY into their own folder: <user_id>/<filename>
create policy "Users can upload images into their own folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'wish-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- 5. Signed-in users can update/replace ONLY files inside their own folder
create policy "Users can update images in their own folder"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'wish-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'wish-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- 6. Signed-in users can delete ONLY files inside their own folder
create policy "Users can delete images in their own folder"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'wish-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
