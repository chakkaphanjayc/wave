-- =====================================================
-- Migration: Cleanup and Consolidate Stock System (0026-0031)
-- Version: 0032
-- Description: Clean up all tables/functions from migrations 0026-0031,
--              then rebuild the complete stock system with proper structure.
--              This is a comprehensive reset and rebuild.
-- =====================================================

BEGIN;

-- =====================================================
-- PHASE 1: DROP ALL DEPENDENT OBJECTS (Reverse order)
-- =====================================================

-- Drop all function overloads dynamically to avoid "not unique" errors
DO $$
DECLARE
  r RECORD;
BEGIN
  -- Drop all overloads of each function
  FOR r IN (SELECT p.proname, pg_catalog.pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_catalog.pg_proc p
    WHERE p.proname IN (
      'init_central_stock_for_custom_item',
      'create_measurement_unit',
      'transfer_to_store_from_central',
      'receive_stock',
      'update_central_stock',
      'init_central_stock_for_product',
      'create_stock_request',
      'update_product_stock',
      'is_product_available',
      'approve_stock_request',
      'reject_stock_request',
      'mark_stock_sent',
      'cancel_stock_request',
      'update_updated_at_column'
    )
    AND p.pronamespace = 'public'::regnamespace
  ) LOOP
    EXECUTE format('DROP FUNCTION IF EXISTS %I(%s) CASCADE', r.proname, r.args);
  END LOOP;
END $$;

-- Drop tables (in dependency order)
DROP TABLE IF EXISTS central_stock_movements CASCADE;
DROP TABLE IF EXISTS central_stock CASCADE;
DROP TABLE IF EXISTS stock_movements CASCADE;
DROP TABLE IF EXISTS product_stock CASCADE;
DROP TABLE IF EXISTS stock_requests CASCADE;
DROP TABLE IF EXISTS suppliers CASCADE;

-- =====================================================
-- PHASE 2: RECREATE STOCK REQUEST TABLE
-- =====================================================

CREATE TABLE stock_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Request details
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  product_id UUID REFERENCES master_products(id) ON DELETE SET NULL,
  
  -- Quantities
  requested_quantity NUMERIC NOT NULL CHECK (requested_quantity > 0),
  approved_quantity NUMERIC,
  received_quantity NUMERIC,
  
  -- Status tracking
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN (
    'pending',      -- Waiting for admin review
    'approved',     -- Approved by admin, waiting for delivery
    'rejected',     -- Rejected by admin
    'in_transit',   -- Sent by admin, on the way
    'delivered',    -- Received by shop
    'cancelled'     -- Cancelled by shop before approval
  )),
  
  -- Request metadata
  request_notes TEXT,
  requested_by UUID NOT NULL REFERENCES profiles(id),
  requested_at TIMESTAMPTZ DEFAULT now(),
  
  -- Admin action
  admin_notes TEXT,
  approved_by UUID REFERENCES profiles(id),
  approved_at TIMESTAMPTZ,
  rejected_by UUID REFERENCES profiles(id),
  rejected_at TIMESTAMPTZ,
  rejected_reason TEXT,
  
  -- Delivery tracking
  sent_at TIMESTAMPTZ,
  estimated_delivery TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  received_by UUID REFERENCES profiles(id),
  
  -- Reference
  purchase_order_number TEXT,
  tracking_number TEXT,
  supplier_name TEXT,
  
  -- Metadata
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  
  CONSTRAINT check_approved_quantity CHECK (
    approved_quantity IS NULL OR approved_quantity > 0
  )
);

-- =====================================================
-- PHASE 3: RECREATE PRODUCT STOCK TABLE
-- =====================================================

CREATE TABLE product_stock (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES master_products(id) ON DELETE CASCADE,
  
  -- Stock levels
  quantity_in_stock NUMERIC(10, 2) NOT NULL DEFAULT 0,
  unit_id UUID REFERENCES measurement_units(id),
  min_stock_level NUMERIC(10, 2) DEFAULT 10,
  max_stock_level NUMERIC(10, 2) DEFAULT 100,
  
  -- Status
  is_active BOOLEAN DEFAULT true,
  is_low_stock BOOLEAN GENERATED ALWAYS AS (quantity_in_stock <= min_stock_level) STORED,
  is_out_of_stock BOOLEAN GENERATED ALWAYS AS (quantity_in_stock <= 0) STORED,
  
  -- Cost tracking
  unit_cost NUMERIC(10, 2) DEFAULT 0,
  last_purchase_price NUMERIC(10, 2),
  average_cost NUMERIC(10, 2),
  
  -- Metadata
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  
  UNIQUE(store_id, product_id)
);

-- =====================================================
-- PHASE 4: RECREATE STOCK MOVEMENTS TABLE
-- =====================================================

CREATE TABLE stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  product_stock_id UUID NOT NULL REFERENCES product_stock(id) ON DELETE CASCADE,
  
  -- Movement details
  movement_type TEXT NOT NULL CHECK (movement_type IN (
    'purchase',      -- Stock in from supplier
    'sale',          -- Stock out from order
    'adjustment',    -- Manual adjustment
    'waste',         -- Damaged/expired
    'transfer_in',   -- From another store
    'transfer_out',  -- To another store
    'return'         -- Customer return
  )),
  
  quantity_change NUMERIC(10, 2) NOT NULL,
  quantity_before NUMERIC(10, 2) NOT NULL,
  quantity_after NUMERIC(10, 2) NOT NULL,
  
  -- Reference
  reference_type TEXT,
  reference_id UUID,
  
  -- Cost
  unit_cost NUMERIC(10, 2),
  total_cost NUMERIC(10, 2),
  
  -- Metadata
  notes TEXT,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- =====================================================
-- PHASE 5: RECREATE CENTRAL STOCK TABLES
-- =====================================================

CREATE TABLE central_stock (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Item reference (product or standalone)
  product_id UUID REFERENCES master_products(id) ON DELETE CASCADE,
  
  -- Standalone item fields
  item_name TEXT,
  item_name_th TEXT,
  item_sku TEXT,
  category TEXT,
  barcode TEXT,
  batch_number TEXT,
  expiry_date DATE,
  location TEXT,
  
  -- Stock information
  quantity_in_stock NUMERIC(10, 2) NOT NULL DEFAULT 0,
  unit_id UUID REFERENCES measurement_units(id),
  
  -- Threshold settings
  minimum_quantity NUMERIC(10, 2) DEFAULT 0,
  reorder_point NUMERIC(10, 2) DEFAULT 0,
  maximum_quantity NUMERIC(10, 2) DEFAULT 0,
  
  -- Status flags (computed)
  is_low_stock BOOLEAN GENERATED ALWAYS AS (quantity_in_stock <= reorder_point) STORED,
  is_out_of_stock BOOLEAN GENERATED ALWAYS AS (quantity_in_stock <= 0) STORED,
  is_overstocked BOOLEAN GENERATED ALWAYS AS (quantity_in_stock > maximum_quantity) STORED,
  
  -- Cost tracking
  unit_cost NUMERIC(10, 2),
  last_purchase_price NUMERIC(10, 2),
  last_purchase_date TIMESTAMPTZ,
  
  -- Supplier reference
  last_supplier_id UUID,
  supplier_sku TEXT,
  
  -- Metadata
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  
  -- Constraints
  CONSTRAINT central_stock_item_identifier CHECK (product_id IS NOT NULL OR item_name IS NOT NULL)
);

CREATE TABLE central_stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  central_stock_id UUID NOT NULL REFERENCES central_stock(id) ON DELETE CASCADE,
  
  -- Movement details
  quantity_change NUMERIC(10, 2) NOT NULL,
  quantity_after NUMERIC(10, 2) NOT NULL,
  
  movement_type TEXT NOT NULL CHECK (movement_type IN (
    'purchase',        -- Purchased from supplier
    'adjustment',      -- Manual adjustment
    'transfer_out',    -- Transferred to store
    'transfer_in',     -- Transferred from store
    'damage',          -- Damaged/expired
    'return',          -- Returned to supplier
    'sample',          -- Used as sample
    'initial_stock',   -- Initial setup
    'other'            -- Other
  )),
  
  -- References
  store_id UUID REFERENCES stores(id) ON DELETE SET NULL,
  stock_request_id UUID REFERENCES stock_requests(id) ON DELETE SET NULL,
  purchase_order_number TEXT,
  
  -- Details
  notes TEXT,
  performed_by UUID REFERENCES profiles(id),
  
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  name_th TEXT,
  contact_person TEXT,
  email TEXT,
  phone TEXT,
  address TEXT,
  tax_id TEXT,
  payment_terms TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add FK from central_stock to suppliers
ALTER TABLE central_stock
  ADD CONSTRAINT central_stock_last_supplier_id_fkey
  FOREIGN KEY (last_supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL;

-- =====================================================
-- PHASE 6: CREATE INDEXES
-- =====================================================

-- Stock requests
CREATE INDEX idx_stock_requests_store_id ON stock_requests(store_id);
CREATE INDEX idx_stock_requests_status ON stock_requests(status);
CREATE INDEX idx_stock_requests_requested_at ON stock_requests(requested_at DESC);
CREATE INDEX idx_stock_requests_pending ON stock_requests(status) WHERE status = 'pending';
CREATE INDEX idx_stock_requests_approved ON stock_requests(status, store_id) WHERE status IN ('approved', 'in_transit');

-- Product stock
CREATE INDEX idx_product_stock_store_id ON product_stock(store_id);
CREATE INDEX idx_product_stock_product_id ON product_stock(product_id);
CREATE INDEX idx_product_stock_low_stock ON product_stock(is_low_stock) WHERE is_low_stock = true;
CREATE INDEX idx_product_stock_out_of_stock ON product_stock(is_out_of_stock) WHERE is_out_of_stock = true;

-- Stock movements
CREATE INDEX idx_stock_movements_store_id ON stock_movements(store_id);
CREATE INDEX idx_stock_movements_product_stock_id ON stock_movements(product_stock_id);
CREATE INDEX idx_stock_movements_created_at ON stock_movements(created_at DESC);
CREATE INDEX idx_stock_movements_type ON stock_movements(movement_type);

-- Central stock
CREATE INDEX idx_central_stock_product ON central_stock(product_id);
CREATE INDEX idx_central_stock_item_name ON central_stock(item_name);
CREATE INDEX idx_central_stock_item_sku ON central_stock(item_sku);
CREATE INDEX idx_central_stock_barcode ON central_stock(barcode);
CREATE INDEX idx_central_stock_category ON central_stock(category);
CREATE INDEX idx_central_stock_expiry_date ON central_stock(expiry_date);
CREATE INDEX idx_central_stock_supplier ON central_stock(last_supplier_id);
CREATE INDEX idx_central_stock_low_stock ON central_stock(is_low_stock) WHERE is_low_stock = true;
CREATE INDEX idx_central_stock_out_of_stock ON central_stock(is_out_of_stock) WHERE is_out_of_stock = true;

-- Central movements
CREATE INDEX idx_central_movements_stock_id ON central_stock_movements(central_stock_id);
CREATE INDEX idx_central_movements_created ON central_stock_movements(created_at DESC);
CREATE INDEX idx_central_movements_type ON central_stock_movements(movement_type);
CREATE INDEX idx_central_movements_store ON central_stock_movements(store_id);

-- Suppliers
CREATE INDEX idx_suppliers_name ON suppliers(name);
CREATE INDEX idx_suppliers_active ON suppliers(is_active);

-- =====================================================
-- PHASE 7: ENABLE RLS
-- =====================================================

ALTER TABLE stock_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_stock ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE central_stock ENABLE ROW LEVEL SECURITY;
ALTER TABLE central_stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- PHASE 8: RLS POLICIES FOR STOCK REQUESTS
-- =====================================================

-- Shop staff can view their own store's requests
CREATE POLICY "Shop staff can view own store requests" ON stock_requests
  FOR SELECT
  USING (
    store_id IN (SELECT store_id FROM profiles WHERE id = auth.uid())
    OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'super_admin'))
  );

-- Shop managers can create requests
CREATE POLICY "Shop managers can create requests" ON stock_requests
  FOR INSERT
  WITH CHECK (
    store_id IN (SELECT store_id FROM profiles WHERE id = auth.uid())
    AND EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('shop_manager', 'shop_owner'))
  );

-- Shop managers can update their pending/approved requests
CREATE POLICY "Shop managers can update own requests" ON stock_requests
  FOR UPDATE
  USING (
    store_id IN (SELECT store_id FROM profiles WHERE id = auth.uid())
    AND EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('shop_manager', 'shop_owner'))
    AND status IN ('pending', 'approved')
  );

-- Admins can view and update all requests
CREATE POLICY "Admins can manage all requests" ON stock_requests
  FOR ALL
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'super_admin')));

-- =====================================================
-- PHASE 9: RLS POLICIES FOR PRODUCT STOCK
-- =====================================================

-- Anyone can view product stock
CREATE POLICY "Anyone can view product stock" ON product_stock
  FOR SELECT USING (true);

-- Store staff can manage their store's stock
CREATE POLICY "Store staff can manage their store stock" ON product_stock
  FOR ALL
  USING (store_id = (SELECT store_id FROM profiles WHERE id = auth.uid()));

-- Admins can manage all stock
CREATE POLICY "Admins can manage all stock" ON product_stock
  FOR ALL
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'super_admin')));

-- =====================================================
-- PHASE 10: RLS POLICIES FOR STOCK MOVEMENTS
-- =====================================================

-- Anyone can view stock movements
CREATE POLICY "Anyone can view stock movements" ON stock_movements
  FOR SELECT USING (true);

-- Store staff can create movements for their store
CREATE POLICY "Store staff can create movements" ON stock_movements
  FOR INSERT
  WITH CHECK (store_id = (SELECT store_id FROM profiles WHERE id = auth.uid()));

-- Admins can manage all movements
CREATE POLICY "Admins can manage all movements" ON stock_movements
  FOR ALL
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'super_admin')));

-- =====================================================
-- PHASE 11: RLS POLICIES FOR CENTRAL STOCK & MOVEMENTS
-- =====================================================

-- Admins only can manage central stock
CREATE POLICY "Admins can manage central stock" ON central_stock
  FOR ALL
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'super_admin')));

CREATE POLICY "Admins can manage central movements" ON central_stock_movements
  FOR ALL
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'super_admin')));

-- =====================================================
-- PHASE 12: RLS POLICIES FOR SUPPLIERS
-- =====================================================

-- Anyone authenticated can view suppliers
CREATE POLICY "Authenticated can view suppliers" ON suppliers
  FOR SELECT TO authenticated USING (true);

-- Admins can insert/update/delete suppliers
CREATE POLICY "Admins can insert suppliers" ON suppliers
  FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'super_admin')));

CREATE POLICY "Admins can update suppliers" ON suppliers
  FOR UPDATE
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'super_admin')));

-- =====================================================
-- PHASE 13: RECREATE FUNCTIONS
-- =====================================================

-- Helper: update timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for central_stock
DROP TRIGGER IF EXISTS update_central_stock_timestamp ON central_stock;
CREATE TRIGGER update_central_stock_timestamp
  BEFORE UPDATE ON central_stock
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Trigger for suppliers
DROP TRIGGER IF EXISTS update_suppliers_updated_at ON suppliers;
CREATE TRIGGER update_suppliers_updated_at
  BEFORE UPDATE ON suppliers
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Trigger for product_stock
DROP TRIGGER IF EXISTS update_product_stock_timestamp ON product_stock;
CREATE TRIGGER update_product_stock_timestamp
  BEFORE UPDATE ON product_stock
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Trigger for stock_requests
DROP TRIGGER IF EXISTS update_stock_requests_timestamp ON stock_requests;
CREATE TRIGGER update_stock_requests_timestamp
  BEFORE UPDATE ON stock_requests
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Function: update_product_stock
CREATE OR REPLACE FUNCTION update_product_stock(
  p_product_stock_id UUID,
  p_quantity_change NUMERIC,
  p_movement_type TEXT,
  p_reference_type TEXT DEFAULT NULL,
  p_reference_id UUID DEFAULT NULL,
  p_unit_cost NUMERIC DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_store_id UUID;
  v_current_quantity NUMERIC;
  v_new_quantity NUMERIC;
  v_movement_id UUID;
  v_total_cost NUMERIC;
BEGIN
  SELECT store_id, quantity_in_stock
  INTO v_store_id, v_current_quantity
  FROM product_stock
  WHERE id = p_product_stock_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product stock not found';
  END IF;

  v_new_quantity := v_current_quantity + p_quantity_change;

  IF v_new_quantity < 0 THEN
    RAISE EXCEPTION 'Insufficient stock. Current: %, Change: %', v_current_quantity, p_quantity_change;
  END IF;

  UPDATE product_stock
  SET 
    quantity_in_stock = v_new_quantity,
    updated_at = now(),
    last_purchase_price = CASE 
      WHEN p_movement_type = 'purchase' AND p_unit_cost IS NOT NULL THEN p_unit_cost 
      ELSE last_purchase_price 
    END
  WHERE id = p_product_stock_id;

  IF p_unit_cost IS NOT NULL THEN
    v_total_cost := p_unit_cost * ABS(p_quantity_change);
  END IF;

  INSERT INTO stock_movements (
    store_id,
    product_stock_id,
    movement_type,
    quantity_change,
    quantity_before,
    quantity_after,
    reference_type,
    reference_id,
    unit_cost,
    total_cost,
    notes,
    created_by
  )
  VALUES (
    v_store_id,
    p_product_stock_id,
    p_movement_type,
    p_quantity_change,
    v_current_quantity,
    v_new_quantity,
    p_reference_type,
    p_reference_id,
    p_unit_cost,
    v_total_cost,
    p_notes,
    auth.uid()
  )
  RETURNING id INTO v_movement_id;

  RETURN jsonb_build_object(
    'success', true,
    'movement_id', v_movement_id,
    'quantity_before', v_current_quantity,
    'quantity_after', v_new_quantity
  );
END;
$$;

-- Function: is_product_available
CREATE OR REPLACE FUNCTION is_product_available(
  p_store_id UUID,
  p_product_id UUID,
  p_required_quantity NUMERIC DEFAULT 1
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
DECLARE
  v_current_quantity NUMERIC;
BEGIN
  SELECT quantity_in_stock
  INTO v_current_quantity
  FROM product_stock
  WHERE store_id = p_store_id AND product_id = p_product_id;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  RETURN v_current_quantity >= p_required_quantity;
END;
$$;

-- Function: update_central_stock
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

-- Function: init_central_stock_for_custom_item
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

-- Function: create_measurement_unit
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
  IF EXISTS (
    SELECT 1 FROM measurement_units 
    WHERE LOWER(name) = LOWER(p_name) 
       OR (p_abbreviation IS NOT NULL AND LOWER(abbreviation) = LOWER(p_abbreviation))
  ) THEN
    RAISE EXCEPTION 'Unit with this name or abbreviation already exists';
  END IF;

  SELECT COALESCE(MAX(sort_order), 0) + 1 INTO v_sort_order
  FROM measurement_units;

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

COMMIT;

-- =====================================================
-- COMMENTS
-- =====================================================

COMMENT ON TABLE stock_requests IS 'Stock request workflow: Shop requests -> Admin approves -> Shop receives';
COMMENT ON TABLE product_stock IS 'Simplified product stock tracking per store';
COMMENT ON TABLE stock_movements IS 'Historical log of all stock changes';
COMMENT ON TABLE central_stock IS 'Admin central warehouse stock (products + custom items)';
COMMENT ON TABLE central_stock_movements IS 'History of central stock movements';
COMMENT ON TABLE suppliers IS 'Supplier/vendor management for central warehouse';
COMMENT ON FUNCTION update_product_stock IS 'Update product stock and record movement';
COMMENT ON FUNCTION is_product_available IS 'Check if product has sufficient stock';
COMMENT ON FUNCTION update_central_stock IS 'Update central stock quantity and record movement';
COMMENT ON FUNCTION init_central_stock_for_custom_item IS 'Initialize central stock for custom item (no product reference)';
COMMENT ON FUNCTION create_measurement_unit IS 'Create new measurement unit with duplicate check';
