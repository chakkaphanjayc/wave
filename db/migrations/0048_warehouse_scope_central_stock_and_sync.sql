-- =====================================================
-- Migration: Warehouse scope for central_stock + GRN sync
-- Version: 0048
-- Author: GitHub Copilot (assistant)
-- Date: 2026-01-15
-- Description: Add warehouse support to central_stock, ensure unique per (warehouse, product/ingredient), sync stock when GRN is posted
-- =====================================================

BEGIN;

-- 1) Add warehouse_id to central_stock and populate existing rows with central warehouse
ALTER TABLE central_stock ADD COLUMN IF NOT EXISTS warehouse_id UUID;

-- Backfill strategy:
-- 1) Ensure a CENTRAL warehouse exists (create one if missing)
-- 2) Set all NULL warehouse_id in central_stock to that CENTRAL warehouse
DO $$
DECLARE
  v_wh UUID;
BEGIN
  SELECT id INTO v_wh FROM stores WHERE warehouse_type = 'CENTRAL' LIMIT 1;
  IF v_wh IS NULL THEN
    INSERT INTO stores (name, code, warehouse_type, is_active, created_at)
    VALUES ('Central Warehouse', 'CW', 'CENTRAL', true, now())
    RETURNING id INTO v_wh;
  END IF;

  UPDATE central_stock
  SET warehouse_id = v_wh
  WHERE warehouse_id IS NULL;
END
$$;

-- Require warehouse_id (safe after backfill)
ALTER TABLE central_stock ALTER COLUMN warehouse_id SET NOT NULL;

-- 2) Ensure uniqueness per warehouse
-- Drop old global unique constraints and replace with warehouse-scoped indexes
ALTER TABLE central_stock DROP CONSTRAINT IF EXISTS central_stock_product_id_key;
ALTER TABLE central_stock DROP CONSTRAINT IF EXISTS central_stock_ingredient_id_key;
ALTER TABLE central_stock DROP CONSTRAINT IF EXISTS central_stock_item_identifier;
ALTER TABLE central_stock DROP CONSTRAINT IF EXISTS uq_central_stock_sku;
ALTER TABLE central_stock DROP CONSTRAINT IF EXISTS uq_central_stock_barcode;

-- Drop old unique indexes if they exist (by name patterns)
DROP INDEX IF EXISTS uq_central_stock_sku;
DROP INDEX IF EXISTS uq_central_stock_barcode;
DROP INDEX IF EXISTS central_stock_item_identifier;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'central_stock' AND column_name = 'product_id') THEN
    EXECUTE 'CREATE UNIQUE INDEX IF NOT EXISTS idx_central_stock_unique_product_warehouse ON central_stock (warehouse_id, product_id) WHERE product_id IS NOT NULL';
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'central_stock' AND column_name = 'ingredient_id') THEN
    EXECUTE 'CREATE UNIQUE INDEX IF NOT EXISTS idx_central_stock_unique_ingredient_warehouse ON central_stock (warehouse_id, ingredient_id) WHERE ingredient_id IS NOT NULL';
  END IF;

  -- Create warehouse-scoped unique indexes for item_sku and barcode
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'central_stock' AND column_name = 'item_sku') THEN
    EXECUTE 'CREATE UNIQUE INDEX IF NOT EXISTS idx_central_stock_sku_warehouse ON central_stock (warehouse_id, item_sku) WHERE item_sku IS NOT NULL';
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'central_stock' AND column_name = 'barcode') THEN
    EXECUTE 'CREATE UNIQUE INDEX IF NOT EXISTS idx_central_stock_barcode_warehouse ON central_stock (warehouse_id, barcode) WHERE barcode IS NOT NULL';
  END IF;
END
$$;

-- 3) Add warehouse_id to movements and populate
ALTER TABLE central_stock_movements ADD COLUMN IF NOT EXISTS warehouse_id UUID REFERENCES stores(id) DEFAULT NULL;

UPDATE central_stock_movements m
SET warehouse_id = cs.warehouse_id
FROM central_stock cs
WHERE m.central_stock_id = cs.id AND m.warehouse_id IS NULL;

-- 3.5) Add warehouse_id to storage_locations so locations are scoped to warehouses
ALTER TABLE storage_locations ADD COLUMN IF NOT EXISTS warehouse_id UUID DEFAULT NULL REFERENCES stores(id);

-- Backfill storage_locations: set to CENTRAL warehouse if NULL
DO $$
DECLARE
  v_wh UUID;
BEGIN
  SELECT id INTO v_wh FROM stores WHERE warehouse_type = 'CENTRAL' LIMIT 1;
  IF v_wh IS NULL THEN
    INSERT INTO stores (name, code, warehouse_type, is_active, created_at)
    VALUES ('Central Warehouse', 'CW', 'CENTRAL', true, now())
    RETURNING id INTO v_wh;
  END IF;

  UPDATE storage_locations SET warehouse_id = v_wh WHERE warehouse_id IS NULL;
END
$$;

CREATE INDEX IF NOT EXISTS idx_storage_locations_warehouse ON storage_locations (warehouse_id);

-- Update storage_locations RLS: restrict visibility to warehouse owners/admins and warehouse access list
ALTER TABLE storage_locations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "locations_read" ON storage_locations;
CREATE POLICY "locations_read" ON storage_locations FOR SELECT USING (
  (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  )
  OR (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.store_id = warehouse_id)
  )
  OR (
    EXISTS (SELECT 1 FROM user_warehouse_access uwa WHERE uwa.user_id = auth.uid() AND uwa.warehouse_id = warehouse_id)
  )
);

DROP POLICY IF EXISTS "locations_insert" ON storage_locations;
CREATE POLICY "locations_insert" ON storage_locations FOR INSERT WITH CHECK (
  (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  )
  OR (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.store_id = warehouse_id)
  )
  OR (
    EXISTS (SELECT 1 FROM user_warehouse_access uwa WHERE uwa.user_id = auth.uid() AND uwa.warehouse_id = warehouse_id)
  )
);

DROP POLICY IF EXISTS "locations_update" ON storage_locations;
CREATE POLICY "locations_update" ON storage_locations FOR UPDATE USING (
  (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  )
  OR (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.store_id = warehouse_id)
  )
  OR (
    EXISTS (SELECT 1 FROM user_warehouse_access uwa WHERE uwa.user_id = auth.uid() AND uwa.warehouse_id = warehouse_id)
  )
) WITH CHECK (
  (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  )
  OR (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.store_id = warehouse_id)
  )
  OR (
    EXISTS (SELECT 1 FROM user_warehouse_access uwa WHERE uwa.user_id = auth.uid() AND uwa.warehouse_id = warehouse_id)
  )
);

DROP POLICY IF EXISTS "locations_delete" ON storage_locations;
CREATE POLICY "locations_delete" ON storage_locations FOR DELETE USING (
  (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
  )
  OR (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.store_id = warehouse_id)
  )
  OR (
    EXISTS (SELECT 1 FROM user_warehouse_access uwa WHERE uwa.user_id = auth.uid() AND uwa.warehouse_id = warehouse_id)
  )
);

-- 4) Update RLS policies to consider warehouse scope
-- Drop old policies
DROP POLICY IF EXISTS "Admins can view central stock" ON central_stock;
DROP POLICY IF EXISTS "Admins can insert central stock" ON central_stock;
DROP POLICY IF EXISTS "Admins can update central stock" ON central_stock;
DROP POLICY IF EXISTS "Admins can delete central stock" ON central_stock;
DROP POLICY IF EXISTS "Warehouse admins and owners can view central stock" ON central_stock;
DROP POLICY IF EXISTS "Warehouse admins and owners can insert central stock" ON central_stock;
DROP POLICY IF EXISTS "Warehouse admins and owners can update central stock" ON central_stock;
DROP POLICY IF EXISTS "Warehouse admins and owners can delete central stock" ON central_stock;

-- New policies: admins OR warehouse owner (via profiles.store_id) OR users granted access via user_warehouse_access
CREATE POLICY "Warehouse admins and owners can view central stock"
  ON central_stock
  FOR SELECT
  USING (
    (
      EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
    )
    OR (
      EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.store_id = warehouse_id)
    )
    OR (
      EXISTS (SELECT 1 FROM user_warehouse_access uwa WHERE uwa.user_id = auth.uid() AND uwa.warehouse_id = warehouse_id)
    )
  );

CREATE POLICY "Warehouse admins and owners can insert central stock"
  ON central_stock
  FOR INSERT
  WITH CHECK (
    (
      EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
    )
    OR (
      EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.store_id = warehouse_id)
    )
    OR (
      EXISTS (SELECT 1 FROM user_warehouse_access uwa WHERE uwa.user_id = auth.uid() AND uwa.warehouse_id = warehouse_id)
    )
  );

CREATE POLICY "Warehouse admins and owners can update central stock"
  ON central_stock
  FOR UPDATE
  USING (
    (
      EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
    )
    OR (
      EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.store_id = warehouse_id)
    )
    OR (
      EXISTS (SELECT 1 FROM user_warehouse_access uwa WHERE uwa.user_id = auth.uid() AND uwa.warehouse_id = warehouse_id)
    )
  )
  WITH CHECK (
    (
      EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
    )
    OR (
      EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.store_id = warehouse_id)
    )
    OR (
      EXISTS (SELECT 1 FROM user_warehouse_access uwa WHERE uwa.user_id = auth.uid() AND uwa.warehouse_id = warehouse_id)
    )
  );

CREATE POLICY "Warehouse admins and owners can delete central stock"
  ON central_stock
  FOR DELETE
  USING (
    (
      EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
    )
    OR (
      EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.store_id = warehouse_id)
    )
    OR (
      EXISTS (SELECT 1 FROM user_warehouse_access uwa WHERE uwa.user_id = auth.uid() AND uwa.warehouse_id = warehouse_id)
    )
  );

-- 5) Helper: ensure a central_stock row exists for given warehouse+item
-- The implementation adapts to whether the central_stock table has an ingredient_id column
DO $$
DECLARE
  has_ingredient BOOLEAN;
BEGIN
  SELECT EXISTS(
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'central_stock' AND column_name = 'ingredient_id'
  ) INTO has_ingredient;

  IF has_ingredient THEN
    EXECUTE $fn$
      CREATE OR REPLACE FUNCTION ensure_warehouse_stock_for_item(
        p_product_id UUID DEFAULT NULL,
        p_ingredient_id UUID DEFAULT NULL,
        p_warehouse_id UUID DEFAULT NULL
      )
      RETURNS UUID
      LANGUAGE plpgsql
      SECURITY DEFINER
      AS $body$
      DECLARE
        v_stock_id UUID;
        v_wh UUID := p_warehouse_id;
      BEGIN
        -- fallback to CENTRAL warehouse if not provided
        IF v_wh IS NULL THEN
          SELECT id INTO v_wh FROM stores WHERE warehouse_type = 'CENTRAL' LIMIT 1;
        END IF;

        SELECT id INTO v_stock_id FROM central_stock
        WHERE warehouse_id = v_wh
          AND ((p_product_id IS NOT NULL AND product_id = p_product_id) OR (p_ingredient_id IS NOT NULL AND ingredient_id = p_ingredient_id))
        LIMIT 1;

        IF NOT FOUND OR v_stock_id IS NULL THEN
          INSERT INTO central_stock (
            product_id, ingredient_id, quantity_in_stock, unit_id, warehouse_id
          ) VALUES (
            p_product_id, p_ingredient_id, 0, NULL, v_wh
          ) RETURNING id INTO v_stock_id;
        END IF;

        RETURN v_stock_id;
      END;
      $body$;
    $fn$;
  ELSE
    EXECUTE $fn$
      CREATE OR REPLACE FUNCTION ensure_warehouse_stock_for_item(
        p_product_id UUID DEFAULT NULL,
        p_ingredient_id UUID DEFAULT NULL,
        p_warehouse_id UUID DEFAULT NULL
      )
      RETURNS UUID
      LANGUAGE plpgsql
      SECURITY DEFINER
      AS $body$
      DECLARE
        v_stock_id UUID;
        v_wh UUID := p_warehouse_id;
      BEGIN
        -- fallback to CENTRAL warehouse if not provided
        IF v_wh IS NULL THEN
          SELECT id INTO v_wh FROM stores WHERE warehouse_type = 'CENTRAL' LIMIT 1;
        END IF;

        SELECT id INTO v_stock_id FROM central_stock
        WHERE warehouse_id = v_wh
          AND (p_product_id IS NOT NULL AND product_id = p_product_id)
        LIMIT 1;

        IF NOT FOUND OR v_stock_id IS NULL THEN
          INSERT INTO central_stock (
            product_id, quantity_in_stock, unit_id, warehouse_id
          ) VALUES (
            p_product_id, 0, NULL, v_wh
          ) RETURNING id INTO v_stock_id;
        END IF;

        RETURN v_stock_id;
      END;
      $body$;
    $fn$;
  END IF;
END;
$$;

-- 6) Update init_central_stock_for_custom_item to accept warehouse_id
-- Uses UPSERT pattern to prevent 409 conflicts on concurrent inserts
CREATE OR REPLACE FUNCTION init_central_stock_for_custom_item(
  p_item_name TEXT,
  p_item_name_th TEXT DEFAULT NULL,
  p_item_sku TEXT DEFAULT NULL,
  p_category TEXT DEFAULT NULL,
  p_barcode TEXT DEFAULT NULL,
  p_location_id UUID DEFAULT NULL,
  p_initial_quantity NUMERIC DEFAULT 0,
  p_unit_id UUID DEFAULT NULL,
  p_min_quantity NUMERIC DEFAULT 0,
  p_reorder_point NUMERIC DEFAULT 0,
  p_max_quantity NUMERIC DEFAULT 0,
  p_unit_cost NUMERIC DEFAULT NULL,
  p_supplier_id UUID DEFAULT NULL,
  p_warehouse_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_stock_id UUID;
  v_wh UUID := p_warehouse_id;
  v_location_text TEXT;
  v_normalized_sku TEXT;
BEGIN
  IF v_wh IS NULL THEN
    SELECT id INTO v_wh FROM stores WHERE warehouse_type = 'CENTRAL' LIMIT 1;
  END IF;

  -- Normalize SKU for comparison (trim and uppercase)
  v_normalized_sku := CASE WHEN p_item_sku IS NOT NULL THEN UPPER(TRIM(p_item_sku)) ELSE NULL END;

  -- Convert location id to text description for legacy 'location' column if exists
  IF p_location_id IS NOT NULL THEN
    SELECT name INTO v_location_text FROM storage_locations WHERE id = p_location_id AND warehouse_id = v_wh LIMIT 1;
  ELSE
    v_location_text := NULL;
  END IF;

  -- Try to find existing record by SKU first (if provided)
  IF v_normalized_sku IS NOT NULL THEN
    SELECT id INTO v_stock_id FROM central_stock 
    WHERE warehouse_id = v_wh 
      AND UPPER(TRIM(COALESCE(item_sku, ''))) = v_normalized_sku 
      AND item_sku IS NOT NULL
    LIMIT 1;
    
    IF v_stock_id IS NOT NULL THEN
      IF p_initial_quantity > 0 THEN
        PERFORM update_central_stock(v_stock_id, p_initial_quantity, 'initial_stock', NULL, NULL, 'Init merge for SKU ' || p_item_sku);
      END IF;
      RETURN v_stock_id;
    END IF;
  END IF;

  -- Try matching by name within the same warehouse (case-insensitive)
  SELECT id INTO v_stock_id FROM central_stock 
  WHERE warehouse_id = v_wh 
    AND LOWER(TRIM(item_name)) = LOWER(TRIM(p_item_name))
  LIMIT 1;
  
  IF v_stock_id IS NOT NULL THEN
    IF p_initial_quantity > 0 THEN
      PERFORM update_central_stock(v_stock_id, p_initial_quantity, 'initial_stock', NULL, NULL, 'Init merge for name ' || p_item_name);
    END IF;
    RETURN v_stock_id;
  END IF;

  -- No existing found - insert new record
  -- Use UPSERT pattern to handle concurrent inserts gracefully
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'central_stock' AND column_name = 'location_id') THEN
    INSERT INTO central_stock (
      product_id,
      item_name,
      item_name_th,
      item_sku,
      category,
      barcode,
      location_id,
      quantity_in_stock,
      unit_id,
      minimum_quantity,
      reorder_point,
      maximum_quantity,
      unit_cost,
      last_supplier_id,
      warehouse_id
    ) VALUES (
      NULL,
      p_item_name,
      p_item_name_th,
      CASE WHEN v_normalized_sku IS NOT NULL THEN v_normalized_sku ELSE NULL END,
      p_category,
      p_barcode,
      p_location_id,
      p_initial_quantity,
      p_unit_id,
      p_min_quantity,
      p_reorder_point,
      p_max_quantity,
      p_unit_cost,
      p_supplier_id,
      v_wh
    ) RETURNING id INTO v_stock_id;
  ELSE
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
      last_supplier_id,
      warehouse_id
    ) VALUES (
      NULL,
      p_item_name,
      p_item_name_th,
      CASE WHEN v_normalized_sku IS NOT NULL THEN v_normalized_sku ELSE NULL END,
      p_category,
      p_barcode,
      v_location_text,
      p_initial_quantity,
      p_unit_id,
      p_min_quantity,
      p_reorder_point,
      p_max_quantity,
      p_unit_cost,
      p_supplier_id,
      v_wh
    ) RETURNING id INTO v_stock_id;
  END IF;

  IF p_initial_quantity > 0 THEN
    INSERT INTO central_stock_movements (
      central_stock_id,
      quantity_change,
      quantity_after,
      movement_type,
      notes,
      warehouse_id
    ) VALUES (
      v_stock_id,
      p_initial_quantity,
      p_initial_quantity,
      'initial_stock',
      'Initial stock setup for custom item',
      v_wh
    );
  END IF;

  RETURN v_stock_id;
END;
$$;

-- 7) Replace update_central_stock to include warehouse on movements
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
  v_wh UUID;
BEGIN
  UPDATE central_stock
  SET 
    quantity_in_stock = quantity_in_stock + p_quantity_change,
    updated_at = now()
  WHERE id = p_central_stock_id
  RETURNING quantity_in_stock, warehouse_id INTO v_new_quantity, v_wh;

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
    performed_by,
    warehouse_id
  ) VALUES (
    p_central_stock_id,
    p_quantity_change,
    v_new_quantity,
    p_movement_type,
    p_store_id,
    p_stock_request_id,
    p_notes,
    auth.uid(),
    v_wh
  );

  v_result := json_build_object(
    'success', true,
    'new_quantity', v_new_quantity,
    'central_stock_id', p_central_stock_id
  );

  RETURN v_result;
END;
$$;

-- 8) Update rpc_post_grn to sync central_stock for posted lines
-- We'll CREATE OR REPLACE the function, preserving existing behavior and adding a small sync step

CREATE OR REPLACE FUNCTION rpc_post_grn(p_grn_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_grn purchase_grn;
  v_line purchase_grn_lines;
  v_cost purchase_grn_additional_costs;
  v_balance inventory_balance;
  v_cstock_id UUID;
  v_total_additional_cost NUMERIC(18,6) := 0;
  v_total_value_basis NUMERIC(18,6) := 0;
  v_total_qty_basis NUMERIC(18,6) := 0;
  v_line_net_amount NUMERIC(18,6);
  v_line_value_basis NUMERIC(18,6);
  v_line_qty_basis NUMERIC(18,6);
  v_allocated_cost NUMERIC(18,6);
  v_effective_total_cost NUMERIC(18,6);
  v_effective_unit_cost NUMERIC(18,6);
  v_cost_basis_qty NUMERIC(18,6);
  v_total_qty NUMERIC(18,6);
  v_old_qty NUMERIC(18,6);
  v_old_avg NUMERIC(18,6);
  v_new_avg NUMERIC(18,6);
  v_result JSONB;
  v_lines_posted INT := 0;
BEGIN
  -- original implementation preserved up to loop for posting lines
  SELECT * INTO v_grn FROM purchase_grn WHERE id = p_grn_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'GRN not found: %', p_grn_id;
  END IF;
  IF v_grn.status != 'DRAFT' THEN
    IF v_grn.status = 'POSTED' THEN
      RETURN jsonb_build_object('success', true,'message', 'GRN already posted','grn_id', p_grn_id,'grn_no', v_grn.grn_no,'posted_at', v_grn.posted_at);
    END IF;
    RAISE EXCEPTION 'Cannot post GRN in status: %', v_grn.status;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid()
    AND (role IN ('super_admin', 'admin', 'manager') OR store_id = v_grn.warehouse_id)
  ) THEN
    RAISE EXCEPTION 'Permission denied: user cannot post GRN for this warehouse';
  END IF;

  SELECT COALESCE(SUM(amount), 0) INTO v_total_additional_cost
  FROM purchase_grn_additional_costs
  WHERE grn_id = p_grn_id;

  FOR v_line IN SELECT * FROM purchase_grn_lines WHERE grn_id = p_grn_id ORDER BY line_no LOOP
    v_line_net_amount := (v_line.qty_received * v_line.unit_price) - v_line.line_discount_amount;
    v_total_value_basis := v_total_value_basis + v_line_net_amount;
    IF v_grn.free_qty_cost_policy = 'INCLUDE_IN_QTY' THEN
      v_total_qty_basis := v_total_qty_basis + v_line.qty_received + v_line.free_qty;
    ELSE
      v_total_qty_basis := v_total_qty_basis + v_line.qty_received;
    END IF;
  END LOOP;

  FOR v_line IN SELECT * FROM purchase_grn_lines WHERE grn_id = p_grn_id ORDER BY line_no LOOP
    v_line_net_amount := (v_line.qty_received * v_line.unit_price) - v_line.line_discount_amount;
    v_allocated_cost := 0;
    IF v_total_additional_cost > 0 THEN
      SELECT allocation_method INTO v_cost FROM purchase_grn_additional_costs WHERE grn_id = p_grn_id LIMIT 1;
      IF v_cost.allocation_method = 'BY_QTY' THEN
        IF v_grn.free_qty_cost_policy = 'INCLUDE_IN_QTY' THEN
          v_line_qty_basis := v_line.qty_received + v_line.free_qty;
        ELSE
          v_line_qty_basis := v_line.qty_received;
        END IF;
        IF v_total_qty_basis > 0 THEN
          v_allocated_cost := v_total_additional_cost * (v_line_qty_basis / v_total_qty_basis);
        END IF;
      ELSE
        IF v_total_value_basis > 0 THEN
          v_allocated_cost := v_total_additional_cost * (v_line_net_amount / v_total_value_basis);
        END IF;
      END IF;
    END IF;

    v_effective_total_cost := v_line_net_amount + v_allocated_cost;

    IF v_grn.free_qty_cost_policy = 'INCLUDE_IN_QTY' THEN
      v_cost_basis_qty := v_line.qty_received + v_line.free_qty;
    ELSE
      v_cost_basis_qty := v_line.qty_received;
    END IF;

    IF v_cost_basis_qty > 0 THEN
      v_effective_unit_cost := v_effective_total_cost / v_cost_basis_qty;
    ELSE
      v_effective_unit_cost := 0;
    END IF;

    v_total_qty := v_line.qty_received + v_line.free_qty;

    v_balance := get_or_create_inventory_balance(v_grn.warehouse_id, v_line.product_id, v_line.ingredient_id);

    SELECT * INTO v_balance FROM inventory_balance WHERE id = v_balance.id FOR UPDATE;

    v_old_qty := v_balance.qty_on_hand;
    v_old_avg := v_balance.avg_cost;

    IF (v_old_qty + v_cost_basis_qty) > 0 THEN
      v_new_avg := ((v_old_qty * v_old_avg) + v_effective_total_cost) / (v_old_qty + v_cost_basis_qty);
    ELSE
      v_new_avg := v_effective_unit_cost;
    END IF;

    UPDATE inventory_balance
    SET qty_on_hand = qty_on_hand + v_total_qty,
        avg_cost = v_new_avg,
        last_movement_at = now(),
        updated_at = now()
    WHERE id = v_balance.id;

    INSERT INTO stock_ledger (
      doc_type, doc_id, doc_no,
      warehouse_id, product_id, ingredient_id,
      qty_in, qty_out,
      unit_cost, total_cost,
      notes, created_by
    ) VALUES (
      'GRN', v_grn.id, v_grn.grn_no,
      v_grn.warehouse_id, v_line.product_id, v_line.ingredient_id,
      v_total_qty, 0,
      v_effective_unit_cost, v_effective_total_cost,
      'Posted from GRN line ' || v_line.line_no, auth.uid()
    );

    -- Sync warehouse stock (create entry if needed, then update quantity)
    v_cstock_id := ensure_warehouse_stock_for_item(v_line.product_id, v_line.ingredient_id, v_grn.warehouse_id);
    PERFORM update_central_stock(v_cstock_id, v_total_qty, 'purchase', NULL, NULL, 'Posted from GRN ' || v_grn.grn_no);

    v_lines_posted := v_lines_posted + 1;
  END LOOP;

  UPDATE purchase_grn
  SET status = 'POSTED',
      posted_at = now(),
      posted_by = auth.uid(),
      updated_at = now()
  WHERE id = p_grn_id;

  v_result := jsonb_build_object(
    'success', true,
    'message', 'GRN posted successfully',
    'grn_id', p_grn_id,
    'grn_no', v_grn.grn_no,
    'lines_posted', v_lines_posted,
    'total_additional_cost', v_total_additional_cost,
    'posted_at', now(),
    'posted_by', auth.uid()
  );

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMIT;
