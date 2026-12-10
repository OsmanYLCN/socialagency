CREATE INDEX IF NOT EXISTS profiles_agency_id_idx ON public.profiles(agency_id);
CREATE INDEX IF NOT EXISTS profiles_brand_id_idx ON public.profiles(brand_id);
CREATE INDEX IF NOT EXISTS tasks_agency_id_idx ON public.tasks(agency_id);
CREATE INDEX IF NOT EXISTS tasks_brand_id_idx ON public.tasks(brand_id);
CREATE INDEX IF NOT EXISTS tasks_assignee_id_idx ON public.tasks(assignee_id);
CREATE INDEX IF NOT EXISTS tasks_status_idx ON public.tasks(status);
CREATE INDEX IF NOT EXISTS tasks_due_date_idx ON public.tasks(due_date);
CREATE INDEX IF NOT EXISTS notifications_profile_id_idx ON public.notifications(profile_id);
CREATE INDEX IF NOT EXISTS transactions_agency_id_idx ON public.transactions(agency_id);
CREATE INDEX IF NOT EXISTS transactions_transaction_date_idx ON public.transactions(transaction_date);

-- Finans bütünlüğü & eşzamanlı ödeme yarış durumlarını önleyen benzersiz indeksler
CREATE UNIQUE INDEX IF NOT EXISTS invoices_agency_invoice_number_uidx
  ON public.invoices(agency_id, invoice_number);
CREATE UNIQUE INDEX IF NOT EXISTS invoices_monthly_outgoing_uidx
  ON public.invoices(agency_id, brand_id, billing_period)
  WHERE direction = 'outgoing' AND brand_id IS NOT NULL AND billing_period IS NOT NULL AND status <> 'cancelled';
CREATE UNIQUE INDEX IF NOT EXISTS transactions_invoice_id_uidx
  ON public.transactions(invoice_id)
  WHERE invoice_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS transactions_payroll_id_uidx
  ON public.transactions(payroll_id)
  WHERE payroll_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS transactions_tax_record_id_uidx
  ON public.transactions(tax_record_id)
  WHERE tax_record_id IS NOT NULL;

-- Çalışan silindiğinde geçmiş maaş bordrolarının cascade ile silinmesini önler (ON DELETE RESTRICT)
DO $$
DECLARE
  fk_name text;
BEGIN
  SELECT c.conname
  INTO fk_name
  FROM pg_constraint c
  JOIN pg_class t ON c.conrelid = t.oid
  JOIN pg_namespace n ON t.relnamespace = n.oid
  JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(c.conkey)
  WHERE n.nspname = 'public'
    AND t.relname = 'payroll_records'
    AND c.contype = 'f'
    AND a.attname = 'employee_id'
  LIMIT 1;

  IF fk_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.payroll_records DROP CONSTRAINT %I', fk_name);
  END IF;

  ALTER TABLE public.payroll_records
    ADD CONSTRAINT payroll_records_employee_id_fkey
    FOREIGN KEY (employee_id) REFERENCES public.profiles(id)
    ON DELETE RESTRICT ON UPDATE NO ACTION;
END $$;
