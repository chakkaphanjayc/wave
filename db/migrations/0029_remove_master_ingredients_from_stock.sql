-- =====================================================
-- Migration: Remove master ingredients from stock workflows
-- Version: 0029
-- Description: Make stock + stock requests product-only and drop ingredient references
-- =====================================================

BEGIN;

-- Cleanup legacy ingredient-based rows to avoid constraint failures
DELETE FROM stock_requests WHERE product_id IS NULL;
DELETE FROM central_stock WHERE product_id IS NULL;

-- Drop unused function
DROP FUNCTION IF EXISTS init_central_stock_for_ingredient(UUID, NUMERIC, UUID, NUMERIC, NUMERIC, NUMERIC);

-- Drop old overloaded functions before redefinition
DROP FUNCTION IF EXISTS create_stock_request(UUID, INT, UUID, UUID, TEXT);
DROP FUNCTION IF EXISTS create_stock_request(UUID, INTEGER, UUID, UUID, TEXT);
DROP FUNCTION IF EXISTS create_stock_request(UUID, INT, UUID, TEXT);
DROP FUNCTION IF EXISTS create_stock_request(UUID, INTEGER, UUID, TEXT);
DROP FUNCTION IF EXISTS transfer_to_store_from_central(UUID, NUMERIC);
DROP FUNCTION IF EXISTS receive_stock(UUID, INT);

-- Central stock: remove ingredient column and constraints
ALTER TABLE central_stock DROP CONSTRAINT IF EXISTS check_product_or_ingredient;
ALTER TABLE central_stock DROP CONSTRAINT IF EXISTS central_stock_ingredient_id_key;
ALTER TABLE central_stock DROP COLUMN IF EXISTS ingredient_id;
ALTER TABLE central_stock ALTER COLUMN product_id SET NOT NULL;
ALTER TABLE central_stock ADD CONSTRAINT central_stock_product_required CHECK (product_id IS NOT NULL);
DROP INDEX IF EXISTS idx_central_stock_ingredient;

-- Stock requests: product-only
ALTER TABLE stock_requests DROP CONSTRAINT IF EXISTS check_product_or_ingredient;
ALTER TABLE stock_requests DROP COLUMN IF EXISTS ingredient_id;
ALTER TABLE stock_requests ALTER COLUMN product_id SET NOT NULL;

-- Refresh create_stock_request to accept only product_id
CREATE OR REPLACE FUNCTION create_stock_request(
  p_store_id UUID,
  p_quantity INT,
  p_product_id UUID,
  p_notes TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_request_id UUID;
  v_user_id UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = v_user_id 
    AND store_id = p_store_id 
    AND role IN ('shop_manager', 'shop_owner')
  ) THEN
    RAISE EXCEPTION 'No permission to create request for this store';
  END IF;

  IF p_product_id IS NULL THEN
    RAISE EXCEPTION 'product_id is required';
  END IF;

  IF p_quantity <= 0 THEN
    RAISE EXCEPTION 'Quantity must be positive';
  END IF;

  INSERT INTO stock_requests (
    store_id,
    product_id,
    requested_quantity,
    request_notes,
    requested_by,
    status
  ) VALUES (
    p_store_id,
    p_product_id,
    p_quantity,
    p_notes,
    v_user_id,
    'pending'
  )
  RETURNING id INTO v_request_id;
  RETURN v_request_id;
END;
$$;

-- Refresh transfer_to_store_from_central to product-only
CREATE OR REPLACE FUNCTION transfer_to_store_from_central(
  p_stock_request_id UUID,
  p_quantity NUMERIC
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_request RECORD;
  v_central_stock_id UUID;
  v_available_quantity NUMERIC;
  v_result JSON;
BEGIN
  SELECT * INTO v_request FROM stock_requests WHERE id = p_stock_request_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Stock request not found';
  END IF;

  SELECT id, quantity_in_stock INTO v_central_stock_id, v_available_quantity
  FROM central_stock
  WHERE product_id = v_request.product_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Item not found in central stock';
  END IF;

  IF v_available_quantity < p_quantity THEN
    RAISE EXCEPTION 'Insufficient stock in central warehouse. Available: %, Requested: %', v_available_quantity, p_quantity;
  END IF;

  PERFORM update_central_stock(
    v_central_stock_id,
    -p_quantity,
    'transfer_out',
    v_request.store_id,
    p_stock_request_id,
    'Transferred to store for request #' || p_stock_request_id
  );

  v_result := json_build_object(
    'success', true,
    'transferred_quantity', p_quantity,
    'remaining_central_stock', v_available_quantity - p_quantity
  );
  RETURN v_result;
END;
$$;

-- Refresh receive_stock to match new schema (product-only)
CREATE OR REPLACE FUNCTION receive_stock(
  p_request_id UUID,
  p_received_quantity INT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID;
  v_store_id UUID;
  v_product_id UUID;
  v_product_stock_id UUID;
  v_approved_quantity INT;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT store_id, product_id, approved_quantity
  INTO v_store_id, v_product_id, v_approved_quantity
  FROM stock_requests
  WHERE id = p_request_id AND status IN ('approved', 'in_transit');

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Request not found or not ready for delivery';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = v_user_id 
    AND store_id = v_store_id
  ) THEN
    RAISE EXCEPTION 'No permission to receive stock for this store';
  END IF;

  IF p_received_quantity != v_approved_quantity THEN
    RAISE EXCEPTION 'Received quantity (%) does not match approved quantity (%)', p_received_quantity, v_approved_quantity;
  END IF;

  IF v_product_id IS NOT NULL THEN
    SELECT id INTO v_product_stock_id
    FROM product_stock
    WHERE store_id = v_store_id AND product_id = v_product_id;

    IF v_product_stock_id IS NULL THEN
      INSERT INTO product_stock (store_id, product_id, quantity_in_stock)
      VALUES (v_store_id, v_product_id, 0)
      RETURNING id INTO v_product_stock_id;
    END IF;

    PERFORM update_product_stock(
      v_product_stock_id,
      p_received_quantity,
      'purchase',
      'Stock request #' || p_request_id || ' received'
    );
  END IF;

  UPDATE stock_requests
  SET
    status = 'delivered',
    received_quantity = p_received_quantity,
    delivered_at = now(),
    received_by = v_user_id,
    updated_at = now()
  WHERE id = p_request_id;

  RETURN TRUE;
END;
$$;

COMMENT ON FUNCTION create_stock_request IS 'Shop creates new stock request (product-only)';
COMMENT ON FUNCTION transfer_to_store_from_central IS 'Transfer product stock from central to store when fulfilling request';
COMMENT ON FUNCTION receive_stock IS 'Shop receives and confirms delivery (product-only)';

COMMIT;
