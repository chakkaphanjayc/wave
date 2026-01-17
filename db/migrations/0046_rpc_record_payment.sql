-- Migration: 0046_rpc_record_payment.sql
-- Record a payment and allocate amounts to invoices atomically

BEGIN;

DROP FUNCTION IF EXISTS rpc_record_payment(uuid, date, numeric, text, text, json);

CREATE FUNCTION rpc_record_payment(p_supplier_id uuid, p_payment_date date, p_amount numeric, p_method text, p_reference text, p_allocations json)
RETURNS TABLE(payment_id uuid)
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  pay_id uuid;
  alloc json;
  inv_id uuid;
  alloc_amount numeric;
BEGIN
  -- Insert payment
  INSERT INTO payments (payment_no, supplier_id, payment_date, amount, method, reference, created_by)
  VALUES (generate_financial_no('PAY-'), p_supplier_id, p_payment_date, p_amount, p_method, p_reference, current_setting('jwt.claims.user_id')::uuid)
  RETURNING id INTO pay_id;

  -- Iterate allocations array: [{invoice_id, amount},...]
  FOREACH alloc IN ARRAY (SELECT json_array_elements(p_allocations)) LOOP
    inv_id := (alloc->>'invoice_id')::uuid;
    alloc_amount := (alloc->>'amount')::numeric;
    INSERT INTO payment_allocations (payment_id, invoice_id, amount) VALUES (pay_id, inv_id, alloc_amount);

    -- Update invoice status
    UPDATE supplier_invoices
    SET total_amount = total_amount, -- unchanged
        updated_at = now()
    WHERE id = inv_id;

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

GRANT EXECUTE ON FUNCTION rpc_record_payment(uuid, date, numeric, text, text, json) TO authenticated;

COMMIT;
