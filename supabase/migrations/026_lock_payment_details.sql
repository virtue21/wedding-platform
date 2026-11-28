-- Security: couples' bank / crypto details were readable by anyone holding
-- the public anon key, for every wedding at once. Guest pages now fetch a
-- single wedding's payment methods on the server, so public read is removed.
-- Run in the Supabase SQL editor. Safe to re-run.

-- 1. Move any details still kept only in the old weddings columns into
--    wedding_payment_methods, so nothing a guest sees is lost.
insert into wedding_payment_methods
  (wedding_id, currency, bank_name, bank_code, account_number, account_name, crypto_chain, crypto_address, sort_order)
select w.id,
       coalesce(w.currency, 'NGN'),
       case when w.currency in ('USDT','USDC') then null else w.bank_name end,
       case when w.currency in ('USDT','USDC') then null else w.bank_code end,
       case when w.currency in ('USDT','USDC') then null else w.account_number end,
       case when w.currency in ('USDT','USDC') then null else w.account_name end,
       case when w.currency in ('USDT','USDC') then w.crypto_chain end,
       case when w.currency in ('USDT','USDC') then w.crypto_address end,
       0
from weddings w
where (w.bank_name is not null or w.account_number is not null or w.crypto_address is not null)
  and not exists (select 1 from wedding_payment_methods m where m.wedding_id = w.id);

-- 2. Empty the old columns (weddings stays publicly readable for guest pages).
update weddings
set bank_name = null, bank_code = null, account_number = null,
    account_name = null, crypto_chain = null, crypto_address = null
where bank_name is not null or bank_code is not null or account_number is not null
   or account_name is not null or crypto_chain is not null or crypto_address is not null;

-- 3. Only the couple can read their own payment methods now.
drop policy if exists "Public can view payment methods" on wedding_payment_methods;
