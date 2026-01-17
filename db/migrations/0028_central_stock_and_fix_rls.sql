-- =====================================================
-- Migration: Central Stock System & Fix RLS Policies
-- Version: 0028
-- Description: Add central warehouse stock management and fix stock_requests RLS to support permission-based access
-- =====================================================

-- =====================================================
-- PART 1: FIX STOCK_REQUESTS RLS POLICIES
-- =====================================================

-- Drop old policies
DROP POLICY IF EXISTS "Shop staff can view own store requests" ON stock_requests;
DROP POLICY IF EXISTS "Shop managers can create requests" ON stock_requests;
DROP POLICY IF EXISTS "Shop managers can update own requests" ON stock_requests;

-- View: allow store staff with view_stock permission, or admins
CREATE POLICY "Users with view_stock can view own store requests"
  ON stock_requests
  FOR SELECT
  USING (
    (
      EXISTS (
        SELECT 1
        FROM profiles p
        WHERE p.id = auth.uid()
          AND p.store_id = stock_requests.store_id
          AND (p.permissions->'store_features'->>'view_stock')::boolean = true
      )
    )
    OR EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid() AND p.role IN ('admin', 'super_admin')
    )
  );

-- Insert: allow store staff with manage_stock for their store, or admins
CREATE POLICY "Users with manage_stock can create requests"
  ON stock_requests
  FOR INSERT
  WITH CHECK (
    (
      EXISTS (
        SELECT 1
        FROM profiles p
        WHERE p.id = auth.uid()
          AND p.store_id = stock_requests.store_id
          AND (p.permissions->'store_features'->>'manage_stock')::boolean = true
      )
    )
    OR EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid() AND p.role IN ('admin', 'super_admin')
    )
  );

-- Update: allow manage_stock on own store for pending/approved, or admins
CREATE POLICY "Users with manage_stock can update own requests"
  ON stock_requests
  FOR UPDATE
  USING (
    (
      EXISTS (
        SELECT 1
        FROM profiles p
        WHERE p.id = auth.uid()
          AND p.store_id = stock_requests.store_id
          AND (p.permissions->'store_features'->>'manage_stock')::boolean = true
      )
      AND status IN ('pending', 'approved')
    )
    OR EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid() AND p.role IN ('admin', 'super_admin')
    )
  );

-- =====================================================
-- PART 2: CENTRAL STOCK SYSTEM
-- =====================================================

-- Central Stock Table (Admin's main warehouse)
CREATE TABLE central_stock (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  
  -- Item reference (either product or ingredient)
  product_id UUID REFERENCES master_products(id) ON DELETE CASCADE,
  ingredient_id UUID REFERENCES master_ingredients(id) ON DELETE CASCADE,
  
  -- Stock information
  quantity_in_stock NUMERIC(10, 2) NOT NULL DEFAULT 0,
  unit_id UUID REFERENCES measurement_units(id),
  
  -- Threshold settings
  minimum_quantity NUMERIC(10, 2) DEFAULT 100,
  reorder_point NUMERIC(10, 2) DEFAULT 200,
  maximum_quantity NUMERIC(10, 2) DEFAULT 1000,
  
  -- Status flags
  is_low_stock BOOLEAN GENERATED ALWAYS AS (quantity_in_stock <= reorder_point) STORED,
  is_out_of_stock BOOLEAN GENERATED ALWAYS AS (quantity_in_stock <= 0) STORED,
  is_overstocked BOOLEAN GENERATED ALWAYS AS (quantity_in_stock > maximum_quantity) STORED,
  
  -- Cost tracking
  last_purchase_price NUMERIC(10, 2),
  last_purchase_date TIMESTAMPTZ,
  
  -- Supplier info
  primary_supplier TEXT,
  supplier_sku TEXT,
  
  -- Metadata
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  
  -- Constraints
  CONSTRAINT check_product_or_ingredient CHECK (
    (product_id IS NOT NULL AND ingredient_id IS NULL) OR
    (product_id IS NULL AND ingredient_id IS NOT NULL)
  ),
  CONSTRAINT check_quantity_positive CHECK (quantity_in_stock >= 0),
  
  -- Unique constraint
  UNIQUE (product_id),
  UNIQUE (ingredient_id)
);

-- Central Stock Movements (History)
CREATE TABLE central_stock_movements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  
  central_stock_id UUID NOT NULL REFERENCES central_stock(id) ON DELETE CASCADE,
  
  -- Movement details
  quantity_change NUMERIC(10, 2) NOT NULL,
  quantity_after NUMERIC(10, 2) NOT NULL,
  
  movement_type TEXT NOT NULL CHECK (movement_type IN (
    'purchase',        -- ซื้อสินค้าเข้า
    'adjustment',      -- ปรับสต็อก (นับใหม่)
    'transfer_out',    -- โอนออกไปร้าน
    'transfer_in',     -- โอนกลับจากร้าน
    'damage',          -- เสียหาย
    'expired',         -- หมดอายุ
    'return',          -- คืนให้ supplier
    'sample',          -- ตัวอย่าง
    'other'            -- อื่นๆ
  )),
  
  -- References
  store_id UUID REFERENCES stores(id) ON DELETE SET NULL,  -- ถ้าเป็น transfer
  stock_request_id UUID REFERENCES stock_requests(id) ON DELETE SET NULL,  -- เชื่อมกับ request
  purchase_order_number TEXT,
  
  -- Details
  notes TEXT,
  performed_by UUID REFERENCES profiles(id),
  
  created_at TIMESTAMPTZ DEFAULT now()
);

-- =====================================================
-- INDEXES
-- =====================================================

CREATE INDEX idx_central_stock_product ON central_stock(product_id);
CREATE INDEX idx_central_stock_ingredient ON central_stock(ingredient_id);
CREATE INDEX idx_central_stock_low_stock ON central_stock(is_low_stock) WHERE is_low_stock = true;
CREATE INDEX idx_central_stock_out_of_stock ON central_stock(is_out_of_stock) WHERE is_out_of_stock = true;

CREATE INDEX idx_central_movements_stock_id ON central_stock_movements(central_stock_id);
CREATE INDEX idx_central_movements_created ON central_stock_movements(created_at DESC);
CREATE INDEX idx_central_movements_type ON central_stock_movements(movement_type);
CREATE INDEX idx_central_movements_store ON central_stock_movements(store_id);

-- =====================================================
-- RLS POLICIES
-- =====================================================

ALTER TABLE central_stock ENABLE ROW LEVEL SECURITY;
ALTER TABLE central_stock_movements ENABLE ROW LEVEL SECURITY;

-- Only admins can manage central stock
CREATE POLICY "Admins can view central stock"
  ON central_stock
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Admins can insert central stock"
  ON central_stock
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Admins can update central stock"
  ON central_stock
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Admins can delete central stock"
  ON central_stock
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Central movements policies
CREATE POLICY "Admins can view central movements"
  ON central_stock_movements
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "Admins can insert central movements"
  ON central_stock_movements
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- =====================================================
-- FUNCTIONS
-- =====================================================

-- Function: Update central stock quantity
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
  -- Update stock quantity
  UPDATE central_stock
  SET 
    quantity_in_stock = quantity_in_stock + p_quantity_change,
    updated_at = now()
  WHERE id = p_central_stock_id
  RETURNING quantity_in_stock INTO v_new_quantity;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Central stock not found';
  END IF;

  -- Record movement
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

-- Function: Initialize central stock for product
CREATE OR REPLACE FUNCTION init_central_stock_for_product(
  p_product_id UUID,
  p_initial_quantity NUMERIC DEFAULT 0,
  p_unit_id UUID DEFAULT NULL,
  p_min_quantity NUMERIC DEFAULT 100,
  p_reorder_point NUMERIC DEFAULT 200,
  p_max_quantity NUMERIC DEFAULT 1000
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_stock_id UUID;
BEGIN
  -- Insert or update central stock
  INSERT INTO central_stock (
    product_id,
    quantity_in_stock,
    unit_id,
    minimum_quantity,
    reorder_point,
    maximum_quantity
  ) VALUES (
    p_product_id,
    p_initial_quantity,
    p_unit_id,
    p_min_quantity,
    p_reorder_point,
    p_max_quantity
  )
  ON CONFLICT (product_id) 
  DO UPDATE SET
    unit_id = EXCLUDED.unit_id,
    minimum_quantity = EXCLUDED.minimum_quantity,
    reorder_point = EXCLUDED.reorder_point,
    maximum_quantity = EXCLUDED.maximum_quantity,
    updated_at = now()
  RETURNING id INTO v_stock_id;

  -- Record initial movement if quantity > 0
  IF p_initial_quantity > 0 THEN
    INSERT INTO central_stock_movements (
      central_stock_id,
      quantity_change,
      quantity_after,
      movement_type,
      notes,
      performed_by
    ) VALUES (
      v_stock_id,
      p_initial_quantity,
      p_initial_quantity,
      'purchase',
      'Initial stock setup',
      auth.uid()
    );
  END IF;

  RETURN v_stock_id;
END;
$$;

-- Function: Initialize central stock for ingredient
CREATE OR REPLACE FUNCTION init_central_stock_for_ingredient(
  p_ingredient_id UUID,
  p_initial_quantity NUMERIC DEFAULT 0,
  p_unit_id UUID DEFAULT NULL,
  p_min_quantity NUMERIC DEFAULT 100,
  p_reorder_point NUMERIC DEFAULT 200,
  p_max_quantity NUMERIC DEFAULT 1000
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_stock_id UUID;
BEGIN
  INSERT INTO central_stock (
    ingredient_id,
    quantity_in_stock,
    unit_id,
    minimum_quantity,
    reorder_point,
    maximum_quantity
  ) VALUES (
    p_ingredient_id,
    p_initial_quantity,
    p_unit_id,
    p_min_quantity,
    p_reorder_point,
    p_max_quantity
  )
  ON CONFLICT (ingredient_id) 
  DO UPDATE SET
    unit_id = EXCLUDED.unit_id,
    minimum_quantity = EXCLUDED.minimum_quantity,
    reorder_point = EXCLUDED.reorder_point,
    maximum_quantity = EXCLUDED.maximum_quantity,
    updated_at = now()
  RETURNING id INTO v_stock_id;

  IF p_initial_quantity > 0 THEN
    INSERT INTO central_stock_movements (
      central_stock_id,
      quantity_change,
      quantity_after,
      movement_type,
      notes,
      performed_by
    ) VALUES (
      v_stock_id,
      p_initial_quantity,
      p_initial_quantity,
      'purchase',
      'Initial stock setup',
      auth.uid()
    );
  END IF;

  RETURN v_stock_id;
END;
$$;

-- Function: Transfer stock to store (เมื่อ admin approve request)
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
  -- Get request details
  SELECT * INTO v_request
  FROM stock_requests
  WHERE id = p_stock_request_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Stock request not found';
  END IF;

  -- Find central stock
  IF v_request.product_id IS NOT NULL THEN
    SELECT id, quantity_in_stock INTO v_central_stock_id, v_available_quantity
    FROM central_stock
    WHERE product_id = v_request.product_id;
  ELSE
    SELECT id, quantity_in_stock INTO v_central_stock_id, v_available_quantity
    FROM central_stock
    WHERE ingredient_id = v_request.ingredient_id;
  END IF;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Item not found in central stock';
  END IF;

  IF v_available_quantity < p_quantity THEN
    RAISE EXCEPTION 'Insufficient stock in central warehouse. Available: %, Requested: %', v_available_quantity, p_quantity;
  END IF;

  -- Deduct from central stock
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

-- =====================================================
-- TRIGGERS
-- =====================================================

-- Helper: update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_central_stock_timestamp
  BEFORE UPDATE ON central_stock
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- COMMENTS
-- =====================================================

COMMENT ON TABLE central_stock IS 'Admin central warehouse stock management';
COMMENT ON TABLE central_stock_movements IS 'History of all central stock movements';
COMMENT ON FUNCTION update_central_stock IS 'Update central stock quantity and record movement';
COMMENT ON FUNCTION init_central_stock_for_product IS 'Initialize central stock for a product';
COMMENT ON FUNCTION init_central_stock_for_ingredient IS 'Initialize central stock for an ingredient';
COMMENT ON FUNCTION transfer_to_store_from_central IS 'Transfer stock from central to store when fulfilling request';
