-- Migration: 0047_financial_journal_and_rpc.sql
-- Add financial_journal table and a combined RPC to record payment+allocations+journal

BEGIN;

-- Financial Journal
CREATE TABLE IF NOT EXISTS financial_journal (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_no text NOT NULL UNIQUE,
  entry_date date NOT NULL DEFAULT now()::date,
  description text,
  debit_account text,
  credit_account text,
  amount numeric(18,2) NOT NULL,
  source_table text,
  source_id uuid,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_financial_journal_source ON financial_journal(source_table, source_id);

-- Combined RPC: record payment, allocate, update invoices, and insert journal entries
DROP FUNCTION IF EXISTS rpc_record_payment_with_journal(uuid, date, numeric, text, text, json);

CREATE FUNCTION rpc_record_payment_with_journal(p_supplier_id uuid, p_payment_date date, p_amount numeric, p_method text, p_reference text, p_allocations json)
RETURNS TABLE(payment_id uuid)
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  pay_id uuid;
  alloc json;
  inv_id uuid;
  alloc_amount numeric;
  journal_desc text;
BEGIN
  -- Insert payment
  INSERT INTO payments (payment_no, supplier_id, payment_date, amount, method, reference, created_by)
  VALUES (generate_financial_no('PAY-'), p_supplier_id, p_payment_date, p_amount, p_method, p_reference, current_setting('jwt.claims.user_id')::uuid)
  RETURNING id INTO pay_id;

  -- Insert journal for payment (credit cash/bank, debit AP)
  journal_desc := 'Payment ' || pay_id::text || ' for supplier ' || p_supplier_id::text;
  INSERT INTO financial_journal (entry_no, entry_date, description, debit_account, credit_account, amount, source_table, source_id, created_by)
  VALUES (generate_financial_no('JRN-'), p_payment_date, journal_desc, 'Accounts Payable', 'Cash/Bank', p_amount, 'payments', pay_id, current_setting('jwt.claims.user_id')::uuid);

  -- Iterate allocations array: [{invoice_id, amount},...]
  FOREACH alloc IN ARRAY (SELECT json_array_elements(p_allocations)) LOOP
    inv_id := (alloc->>'invoice_id')::uuid;
    alloc_amount := (alloc->>'amount')::numeric;
    INSERT INTO payment_allocations (payment_id, invoice_id, amount) VALUES (pay_id, inv_id, alloc_amount);

    -- Create journal entries per allocation: debit AP, credit Cash/Bank (alloc_amount)
    INSERT INTO financial_journal (entry_no, entry_date, description, debit_account, credit_account, amount, source_table, source_id, created_by)
    VALUES (generate_financial_no('JRN-'), p_payment_date, 'Allocation to invoice ' || inv_id::text, 'Accounts Payable', 'Cash/Bank', alloc_amount, 'payment_allocations', pay_id, current_setting('jwt.claims.user_id')::uuid);

    -- After allocation, check outstanding
    PERFORM 1 FROM (
      SELECT s.id, s.total_amount - COALESCE(SUM(pa.amount),0) AS outstanding
      FROM supplier_invoices s
      LEFT JOIN payment_allocations pa ON pa.invoice_id = s.id
      WHERE s.id = inv_id
      GROUP BY s.id, s.total_amount
    ) res WHERE res.outstanding <= 0;

    IF FOUND THEN
      UPDATE supplier_invoices SET status = 'PAID' WHERE id = inv_id;
    ELSE
      UPDATE supplier_invoices SET status = 'PARTIALLY_PAID' WHERE id = inv_id;
    END IF;
  END LOOP;

  RETURN QUERY SELECT pay_id;
END;
$$;

GRANT EXECUTE ON FUNCTION rpc_record_payment_with_journal(uuid, date, numeric, text, text, json) TO authenticated;

COMMIT;
