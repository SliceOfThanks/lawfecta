-- Fix (Stacey 2026-12-10): a freelancer's listing photo did not show on the profile attorneys see.
-- The website keeps listing photos as WEBP files. DELA copies the listing photo into its own file store
-- (app.ts listingPhotoFile), but the dela-files bucket allowed only PNG and JPEG pictures, so every copy
-- of a WEBP photo was refused (storage_put_400 in the logs) and attorneys saw the member's initial.
-- Additive and safe to run twice: image/webp joins the allowed types; nothing is removed.
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    execute $b$update storage.buckets
      set allowed_mime_types = (select array_agg(distinct t order by t) from unnest(coalesce(allowed_mime_types, '{}') || array['image/webp']) t)
      where id = 'dela-files'$b$;
  end if;
end $$;
