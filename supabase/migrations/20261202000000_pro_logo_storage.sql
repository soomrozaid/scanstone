-- Private Storage bucket for Pro center logos. Additive only: no change to
-- qr_codes, profiles, or redirects. A code's design jsonb stores the object
-- path; the file itself is read by the owner's own session and embedded into
-- the QR artwork, so nothing here is public and no URL is ever served.
--
-- Files are PNG only, 300 KB at most. The app rasterizes whatever a user
-- picks (PNG, JPEG, WebP or SVG) to a PNG in the browser before uploading,
-- and the server re-checks the PNG signature and dimensions, so an SVG with
-- script in it never reaches Storage. Objects live under <user id>/<file>.png.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('code-logos', 'code-logos', false, 307200, array['image/png'])
on conflict (id) do update
  set public = false,
      file_size_limit = 307200,
      allowed_mime_types = array['image/png'];

-- Owners can always read their own logos, on any plan, so a code that was
-- branded on Pro can still be downloaded and reprinted after a downgrade.
create policy "code_logos_select_own" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'code-logos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Only Pro accounts can add a logo, and only into their own folder.
create policy "code_logos_insert_own_pro" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'code-logos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.plan = 'pro'
    )
  );

-- Owners can delete their own logos on any plan (removing never needs Pro).
create policy "code_logos_delete_own" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'code-logos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- No update policy: a logo is replaced by uploading a new object.
