-- =====================================================
-- Migration: New Stock Management System
-- Version: 0026
-- Description: Remove old complex inventory system and create simplified stock management
-- =====================================================

-- =====================================================
-- DROP OLD INVENTORY SYSTEM TABLES
-- =====================================================

-- Drop dependent tables first
DROP TABLE IF EXISTS inventory_balance CASCADE;
DROP TABLE IF EXISTS inventory_transactions CASCADE;
DROP TABLE IF EXISTS product_recipes CASCADE;

-- Drop main inventory table
DROP TABLE IF EXISTS inventory_items CASCADE;

-- Drop unit system tables (keeping for potential future use)
-- DROP TABLE IF EXISTS unit_conversions CASCADE;
-- DROP TABLE IF EXISTS measurement_units CASCADE;
-- DROP TABLE IF EXISTS unit_types CASCADE;

-- =====================================================
-- NEW STOCK MANAGEMENT SYSTEM
-- =====================================================

-- Product stock tracking (simplified)
CREATE TABLE product_stock (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES master_products(id) ON DELETE CASCADE,
  
  -- Stock levels
  quantity_in_stock INT NOT NULL DEFAULT 0,
  min_stock_level INT DEFAULT 10,
  max_stock_level INT DEFAULT 100,
  
  -- Status
  is_active BOOLEAN DEFAULT true,
  is_low_stock BOOLEAN GENERATED ALWAYS AS (quantity_in_stock <= min_stock_level) STORED,
  is_out_of_stock BOOLEAN GENERATED ALWAYS AS (quantity_in_stock <= 0) STORED,
  
  -- Cost tracking
  unit_cost DECIMAL(10,2) DEFAULT 0,
  last_purchase_price DECIMAL(10,2),
  average_cost DECIMAL(10,2),
  
  -- Metadata
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  
  -- Unique constraint per store-product
  UNIQUE(store_id, product_id)
);

-- Stock movements/transactions log
CREATE TABLE stock_movements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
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
  
  quantity_change INT NOT NULL, -- positive for in, negative for out
  
  quantity_before INT NOT NULL,
  quantity_after INT NOT NULL,
  
  -- Reference
  reference_type TEXT, -- 'order', 'purchase_order', 'manual', etc.
  reference_id UUID,
  
  -- Cost
  unit_cost DECIMAL(10,2),
  total_cost DECIMAL(10,2),
  
  -- Metadata
  notes TEXT,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- =====================================================
-- INDEXES FOR PERFORMANCE
-- =====================================================

CREATE INDEX idx_product_stock_store_id ON product_stock(store_id);
CREATE INDEX idx_product_stock_product_id ON product_stock(product_id);
CREATE INDEX idx_product_stock_low_stock ON product_stock(is_low_stock) WHERE is_low_stock = true;
CREATE INDEX idx_product_stock_out_of_stock ON product_stock(is_out_of_stock) WHERE is_out_of_stock = true;

CREATE INDEX idx_stock_movements_store_id ON stock_movements(store_id);
CREATE INDEX idx_stock_movements_product_stock_id ON stock_movements(product_stock_id);
CREATE INDEX idx_stock_movements_created_at ON stock_movements(created_at DESC);
CREATE INDEX idx_stock_movements_type ON stock_movements(movement_type);

-- =====================================================
-- RLS POLICIES
-- =====================================================

-- Product Stock Policies
ALTER TABLE product_stock ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view product stock"
  ON product_stock FOR SELECT
  USING (true);

CREATE POLICY "Store staff can manage their store stock"
  ON product_stock FOR ALL
  USING (
    store_id = (SELECT store_id FROM profiles WHERE id = auth.uid())
  );

CREATE POLICY "Super admins can manage all stock"
  ON product_stock FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );

-- Stock Movements Policies
ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view stock movements"
  ON stock_movements FOR SELECT
  USING (true);

CREATE POLICY "Store staff can create stock movements for their store"
  ON stock_movements FOR INSERT
  WITH CHECK (
    store_id = (SELECT store_id FROM profiles WHERE id = auth.uid())
  );

CREATE POLICY "Super admins can manage all stock movements"
  ON stock_movements FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );

-- =====================================================
-- HELPER FUNCTIONS
-- =====================================================

-- Function to update stock quantity
CREATE OR REPLACE FUNCTION update_product_stock(
  p_product_stock_id UUID,
  p_quantity_change INT,
  p_movement_type TEXT,
  p_reference_type TEXT DEFAULT NULL,
  p_reference_id UUID DEFAULT NULL,
  p_unit_cost DECIMAL(10,2) DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
  v_store_id UUID;
  v_current_quantity INT;
  v_new_quantity INT;
  v_movement_id UUID;
  v_total_cost DECIMAL(10,2);
BEGIN
  -- Get current stock info
  SELECT store_id, quantity_in_stock
  INTO v_store_id, v_current_quantity
  FROM product_stock
  WHERE id = p_product_stock_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product stock not found';
  END IF;

  -- Calculate new quantity
  v_new_quantity := v_current_quantity + p_quantity_change;

  IF v_new_quantity < 0 THEN
    RAISE EXCEPTION 'Insufficient stock. Current: %, Change: %', v_current_quantity, p_quantity_change;
  END IF;

  -- Update stock quantity
  UPDATE product_stock
  SET 
    quantity_in_stock = v_new_quantity,
    updated_at = now(),
    last_purchase_price = CASE 
      WHEN p_movement_type = 'purchase' AND p_unit_cost IS NOT NULL THEN p_unit_cost 
      ELSE last_purchase_price 
    END
  WHERE id = p_product_stock_id;

  -- Calculate total cost
  IF p_unit_cost IS NOT NULL THEN
    v_total_cost := p_unit_cost * ABS(p_quantity_change);
  END IF;

  -- Create movement record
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

-- Function to check if product is available in stock
CREATE OR REPLACE FUNCTION is_product_available(
  p_store_id UUID,
  p_product_id UUID,
  p_required_quantity INT DEFAULT 1
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
DECLARE
  v_current_quantity INT;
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

-- =====================================================
-- COMMENTS
-- =====================================================

COMMENT ON TABLE product_stock IS 'Simplified product stock tracking per store';
COMMENT ON TABLE stock_movements IS 'Historical log of all stock changes';
COMMENT ON FUNCTION update_product_stock IS 'Updates stock quantity and creates movement record';
COMMENT ON FUNCTION is_product_available IS 'Checks if product has sufficient stock';

-- =====================================================
-- SEED DATA (Optional - for testing)
-- =====================================================

-- Note: Run this after migration if you want sample data
-- Example: Initialize stock for existing products in a store
-- INSERT INTO product_stock (store_id, product_id, quantity_in_stock, min_stock_level, unit_cost)
-- SELECT 
--   '{your-store-id}' as store_id,
--   id as product_id,
--   50 as quantity_in_stock,
--   10 as min_stock_level,
--   base_price * 0.6 as unit_cost
-- FROM master_products
-- WHERE is_active = true;
