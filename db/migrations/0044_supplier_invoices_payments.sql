-- Migration: 0044_supplier_invoices_payments.sql
-- Add supplier invoices, invoice lines, payments and allocations

BEGIN;

-- Suppliers should exist already (suppliers table created in 0040)

-- Supplier Invoices
CREATE TABLE IF NOT EXISTS supplier_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_no text NOT NULL UNIQUE,
  supplier_id uuid NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT,
  grn_ids uuid[] DEFAULT '{}'::uuid[], -- optional links to GRNs
  status text NOT NULL DEFAULT 'OPEN', -- OPEN, PARTIALLY_PAID, PAID, CANCELLED
  due_date date,
  invoice_date date NOT NULL DEFAULT now()::date,
  total_amount numeric(18,2) NOT NULL DEFAULT 0,
  tax_amount numeric(18,2) NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_supplier_invoices_supplier_id ON supplier_invoices(supplier_id);
CREATE INDEX IF NOT EXISTS idx_supplier_invoices_status ON supplier_invoices(status);

-- Invoice lines
CREATE TABLE IF NOT EXISTS supplier_invoice_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES supplier_invoices(id) ON DELETE CASCADE,
  product_id uuid NULL REFERENCES master_products(id),
  description text,
  qty numeric(18,4) NOT NULL DEFAULT 0,
  unit_price numeric(18,4) NOT NULL DEFAULT 0,
  line_total numeric(18,2) NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_invoice_lines_invoice_id ON supplier_invoice_lines(invoice_id);

-- Payments
CREATE TABLE IF NOT EXISTS payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_no text NOT NULL UNIQUE,
  supplier_id uuid NULL REFERENCES suppliers(id) ON DELETE SET NULL,
  payment_date date NOT NULL DEFAULT now()::date,
  amount numeric(18,2) NOT NULL,
  method text NOT NULL, -- CASH, BANK_TRANSFER, CHEQUE, OTHER
  reference text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payments_supplier_id ON payments(supplier_id);

-- Payment allocations (link payments to invoices)
CREATE TABLE IF NOT EXISTS payment_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
  invoice_id uuid NOT NULL REFERENCES supplier_invoices(id) ON DELETE CASCADE,
  amount numeric(18,2) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_payment_allocations_payment_id ON payment_allocations(payment_id);
CREATE INDEX IF NOT EXISTS idx_payment_allocations_invoice_id ON payment_allocations(invoice_id);

-- Helper function to generate invoice_no and payment_no
CREATE OR REPLACE FUNCTION generate_financial_no(prefix text)
RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  seq_val bigint;
BEGIN
  -- Simple sequential approach
  PERFORM setval(pg_get_serial_sequence('supplier_invoices','id')::regclass, coalesce((select max((id::text::uuid)::text::bigint) from supplier_invoices), 0));
  seq_val := (extract(epoch from now())::bigint % 1000000);
  RETURN prefix || to_char(now(), 'YYMMDD') || '-' || seq_val;
END;
$$;

-- Trigger to update updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_supplier_invoices_updated_at ON supplier_invoices;
CREATE TRIGGER trg_supplier_invoices_updated_at
BEFORE UPDATE ON supplier_invoices
FOR EACH ROW
EXECUTE PROCEDURE update_updated_at_column();

COMMIT;
