-- =====================================================
-- Migration: Verify and Fix Core Functions
-- Version: 0033
-- Description: Ensure critical RPC functions exist and work correctly.
--              This is a safety check/fix migration.
-- =====================================================

BEGIN;

-- =====================================================
-- Ensure create_measurement_unit exists
-- =====================================================

CREATE OR REPLACE FUNCTION create_measurement_unit(
  p_name TEXT,
  p_name_th TEXT DEFAULT NULL,
  p_abbreviation TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_unit_id UUID;
  v_sort_order INT;
BEGIN
  -- Check if unit already exists by name or abbreviation (case-insensitive)
  IF EXISTS (
    SELECT 1 FROM measurement_units 
    WHERE LOWER(name) = LOWER(p_name) 
       OR (p_abbreviation IS NOT NULL AND LOWER(abbreviation) = LOWER(p_abbreviation))
  ) THEN
    RAISE EXCEPTION 'Unit with this name or abbreviation already exists';
  END IF;

  -- Get next sort_order
  SELECT COALESCE(MAX(sort_order), 0) + 1 INTO v_sort_order
  FROM measurement_units;

  -- Insert new unit
  INSERT INTO measurement_units (
    name,
    name_th,
    abbreviation,
    sort_order
  ) VALUES (
    p_name,
    p_name_th,
    p_abbreviation,
    v_sort_order
  )
  RETURNING id INTO v_unit_id;

  RETURN v_unit_id;
END;
$$;

-- =====================================================
-- Ensure init_central_stock_for_custom_item exists
-- =====================================================

CREATE OR REPLACE FUNCTION init_central_stock_for_custom_item(
  p_item_name TEXT,
  p_item_name_th TEXT DEFAULT NULL,
  p_item_sku TEXT DEFAULT NULL,
  p_category TEXT DEFAULT NULL,
  p_barcode TEXT DEFAULT NULL,
  p_location TEXT DEFAULT NULL,
  p_initial_quantity NUMERIC DEFAULT 0,
  p_unit_id UUID DEFAULT NULL,
  p_min_quantity NUMERIC DEFAULT 0,
  p_reorder_point NUMERIC DEFAULT 0,
  p_max_quantity NUMERIC DEFAULT 0,
  p_unit_cost NUMERIC DEFAULT NULL,
  p_supplier_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_stock_id UUID;
BEGIN
  INSERT INTO central_stock (
    product_id,
    item_name,
    item_name_th,
    item_sku,
    category,
    barcode,
    location,
    quantity_in_stock,
    unit_id,
    minimum_quantity,
    reorder_point,
    maximum_quantity,
    unit_cost,
    last_supplier_id
  ) VALUES (
    NULL,
    p_item_name,
    p_item_name_th,
    p_item_sku,
    p_category,
    p_barcode,
    p_location,
    p_initial_quantity,
    p_unit_id,
    p_min_quantity,
    p_reorder_point,
    p_max_quantity,
    p_unit_cost,
    p_supplier_id
  )
  RETURNING id INTO v_stock_id;

  IF p_initial_quantity > 0 THEN
    INSERT INTO central_stock_movements (
      central_stock_id,
      quantity_change,
      quantity_after,
      movement_type,
      notes
    ) VALUES (
      v_stock_id,
      p_initial_quantity,
      p_initial_quantity,
      'initial_stock',
      'Initial stock setup for custom item'
    );
  END IF;

  RETURN v_stock_id;
END;
$$;

-- =====================================================
-- Ensure update_central_stock exists
-- =====================================================

CREATE OR REPLACE FUNCTION update_central_stock(
  p_central_stock_id UUID,
  p_quantity_change NUMERIC,
  p_movement_type TEXT,
  p_store_id UUID DEFAULT NULL,
  p_stock_request_id UUID DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_new_quantity NUMERIC;
  v_result JSON;
BEGIN
  UPDATE central_stock
  SET 
    quantity_in_stock = quantity_in_stock + p_quantity_change,
    updated_at = now()
  WHERE id = p_central_stock_id
  RETURNING quantity_in_stock INTO v_new_quantity;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Central stock not found';
  END IF;

  INSERT INTO central_stock_movements (
    central_stock_id,
    quantity_change,
    quantity_after,
    movement_type,
    store_id,
    stock_request_id,
    notes,
    performed_by
  ) VALUES (
    p_central_stock_id,
    p_quantity_change,
    v_new_quantity,
    p_movement_type,
    p_store_id,
    p_stock_request_id,
    p_notes,
    auth.uid()
  );

  v_result := json_build_object(
    'success', true,
    'new_quantity', v_new_quantity,
    'central_stock_id', p_central_stock_id
  );

  RETURN v_result;
END;
$$;

COMMIT;

-- =====================================================
-- COMMENTS
-- =====================================================

COMMENT ON FUNCTION create_measurement_unit IS 'Create new measurement unit with duplicate check';
COMMENT ON FUNCTION init_central_stock_for_custom_item IS 'Initialize central stock for custom item (no product reference)';
COMMENT ON FUNCTION update_central_stock IS 'Update central stock quantity and record movement';
