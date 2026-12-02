begin;
alter table public.profiles
  add column avatar_path text check (
    avatar_path is null or (
      split_part(avatar_path, '/', 1) = id::text
      and split_part(avatar_path, '/', 2) ~ '^[a-f0-9-]{36}[.](jpg|png|webp|avif)$'
      and split_part(avatar_path, '/', 3) = ''
      and char_length(avatar_path) = 37 + char_length(split_part(avatar_path, '/', 2))
    )
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-photos', 'profile-photos', false, 5242880, array['image/jpeg','image/png','image/webp','image/avif']);

create policy servezy_read_own_profile_photo on storage.objects
for select to authenticated
using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy servezy_upload_own_profile_photo on storage.objects
for insert to authenticated
with check (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy servezy_remove_own_profile_photo on storage.objects
for delete to authenticated
using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
commit;
