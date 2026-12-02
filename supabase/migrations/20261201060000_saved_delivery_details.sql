begin;
alter table public.profiles
  add column delivery_phone text check (delivery_phone is null or delivery_phone ~ '^[6-9][0-9]{9}$'),
  add column delivery_address text check (
    delivery_address is null or char_length(btrim(delivery_address)) between 10 and 500
  );
commit;
