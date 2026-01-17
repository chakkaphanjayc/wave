-- Migration: 0045_rpc_create_invoice_from_grns.sql
-- Create RPC function to create supplier invoice from posted GRNs

BEGIN;

DROP FUNCTION IF EXISTS rpc_create_invoice_from_grns(uuid, uuid[], date);

CREATE FUNCTION rpc_create_invoice_from_grns(p_supplier_id uuid, p_grn_ids uuid[], p_due_date date)
RETURNS TABLE(invoice_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  total_amount numeric(18,2);
  inv_id uuid;
  gen_no text;
BEGIN
  -- Ensure we have POSTED GRNs
  SELECT COALESCE(SUM(grand_total),0)::numeric(18,2) INTO total_amount
  FROM purchase_grn
  WHERE id = ANY(p_grn_ids) AND status = 'POSTED';

  IF total_amount <= 0 THEN
    RAISE EXCEPTION 'No posted GRNs found or total is zero';
  END IF;

  gen_no := generate_financial_no('INV-');

  INSERT INTO supplier_invoices (invoice_no, supplier_id, grn_ids, due_date, invoice_date, total_amount, tax_amount, created_by)
  VALUES (gen_no, p_supplier_id, p_grn_ids, p_due_date, now()::date, total_amount, 0, current_setting('jwt.claims.user_id')::uuid)
  RETURNING id INTO inv_id;

  -- Insert invoice lines based on GRN lines
  INSERT INTO supplier_invoice_lines (invoice_id, product_id, description, qty, unit_price, line_total)
  SELECT inv_id, pgl.product_id, pgl.description, pgl.qty_received, pgl.unit_price, (pgl.qty_received * pgl.unit_price)::numeric(18,2)
  FROM purchase_grn_lines pgl
  WHERE pgl.grn_id = ANY(p_grn_ids);

  RETURN QUERY SELECT inv_id;
END;
$$;

-- Grant execute to authenticated role
GRANT EXECUTE ON FUNCTION rpc_create_invoice_from_grns(uuid, uuid[], date) TO authenticated;

COMMIT;
