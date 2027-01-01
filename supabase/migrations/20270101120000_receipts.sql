-- The receipt queue: photos waiting to be turned into transactions.
--
-- A receipt exists only while there is work to do on it. Once its figures are
-- in the ledger the photo has served its purpose and is deleted, so there is
-- no link from a transaction back to a receipt and nothing here to keep.
--
-- `finished_at` is therefore a tombstone rather than a history. The photo
-- lives in Storage, which a database transaction cannot reach: the row is
-- marked finished in the same transaction that saves the spending, and the
-- client then deletes the photo and, only once that has worked, the row. If
-- the app is closed in between, the finished row still names the photo and the
-- next sweep gets it (`sweepReceipts` in `src/data/api.ts`). Deleting the row
-- first would strand the photo with nothing left pointing at it.

create table public.receipts (
  id uuid primary key default gen_random_uuid(),
  -- The object's name within the `receipts` bucket.
  photo_path text not null unique check (length(photo_path) > 0),
  -- The calendar day on the phone that took it, which is the best first guess
  -- at the purchase date. Not derived from `created_at`, whose day depends on
  -- a timezone the database does not know.
  captured_on date not null,
  finished_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.receipts enable row level security;

create policy "signed in" on public.receipts
  for all to authenticated using (true) with check (true);

grant select, insert, update, delete on table public.receipts to authenticated;

-- Saves a receipt's transaction and takes the receipt off the queue, together.
--
-- `p_transaction_id` null enters a new transaction; otherwise the receipt is
-- for one already in the ledger — typed in at the shop, or budgeted from the
-- bank's record — whose splits it replaces. Everything about the transaction
-- itself, including the rule that splits must sum to it, is left to
-- `save_transaction`.
--
-- The receipt is claimed first. Two people can have the same one open, and the
-- second save has to fail rather than enter the purchase twice; a failure
-- later in the function rolls the claim back with everything else.
create or replace function public.save_receipt(
  p_receipt_id uuid,
  p_transaction_id uuid,
  p_date date,
  p_merchant text,
  p_amount_cents integer,
  p_splits jsonb
) returns uuid
language plpgsql
security invoker
set search_path = public
as $$
begin
  update receipts
     set finished_at = now()
   where id = p_receipt_id
     and finished_at is null;

  if not found then
    raise exception 'this receipt has already been dealt with'
      using errcode = 'unique_violation';
  end if;

  return save_transaction(
    p_transaction_id, p_date, p_merchant, p_amount_cents, p_splits
  );
end;
$$;

grant execute on function public.save_receipt(uuid, uuid, date, text, integer, jsonb) to authenticated;

-- The photos ----------------------------------------------------------------
--
-- A private bucket: reading one takes a signed-in session, or a short-lived
-- URL signed by one. The client shrinks every photo to a JPEG well under the
-- size limit, so the limit and the type are a backstop.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 5242880, array['image/jpeg']);

-- `storage.objects` is shared by every bucket in the project, so each policy
-- names this one. There is no update policy because a photo is never replaced.
create policy "signed in read receipts" on storage.objects
  for select to authenticated using (bucket_id = 'receipts');
create policy "signed in add receipts" on storage.objects
  for insert to authenticated with check (bucket_id = 'receipts');
create policy "signed in delete receipts" on storage.objects
  for delete to authenticated using (bucket_id = 'receipts');
