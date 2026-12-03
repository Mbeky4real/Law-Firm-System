-- Keep inactive bank accounts out of default-account selection.
-- Historical/inactive records are preserved; only their default flag is cleared.
UPDATE public.firm_bank_accounts
SET is_default = FALSE
WHERE COALESCE(is_active, FALSE) = FALSE
  AND COALESCE(is_default, FALSE) = TRUE;

ALTER TABLE public.firm_bank_accounts
  ADD CONSTRAINT firm_bank_accounts_inactive_not_default
  CHECK (COALESCE(is_active, FALSE) OR NOT COALESCE(is_default, FALSE));

-- A currency can have at most one active default account.
CREATE UNIQUE INDEX IF NOT EXISTS firm_bank_accounts_one_active_default_per_currency
  ON public.firm_bank_accounts (currency)
  WHERE is_active IS TRUE AND is_default IS TRUE;
