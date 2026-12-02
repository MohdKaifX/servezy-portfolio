begin;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dish-photos', 'dish-photos', true, 5242880, array['image/jpeg','image/png','image/webp','image/avif']);

create policy servezy_staff_upload_dish_photos on storage.objects
for insert to authenticated
with check (
  bucket_id = 'dish-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select public.is_servezy_staff())
);

commit;
