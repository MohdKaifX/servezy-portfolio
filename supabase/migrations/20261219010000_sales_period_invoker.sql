begin;
-- This wrapper only validates the preset and delegates to the staff-checked
-- sales range RPC. It does not need to execute with its owner's privileges.
alter function public.servezy_sales_period(integer) security invoker;
commit;
