-- =====================================================
-- Inventory System Schema
-- Version: 1.0
-- Description: Comprehensive inventory management with unit conversions
-- =====================================================

-- =====================================================
-- MEASUREMENT UNITS (Admin-managed)
-- =====================================================

-- Base unit types (e.g., weight, volume, count)
CREATE TABLE unit_types (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL UNIQUE, -- e.g., 'weight', 'volume', 'count'
  name_th TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Measurement units (e.g., kg, g, L, mL, unit, piece)
CREATE TABLE measurement_units (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  unit_type_id UUID REFERENCES unit_types(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE, -- e.g., 'kg', 'g', 'L', 'mL', 'unit'
  name TEXT NOT NULL, -- e.g., 'Kilogram', 'Gram'
  name_th TEXT,
  abbreviation TEXT NOT NULL, -- e.g., 'kg', 'g', 'L'
  is_base_unit BOOLEAN DEFAULT false, -- base unit for conversions
  is_active BOOLEAN DEFAULT true,
  sort_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Unit conversions (e.g., 1 kg = 1000 g)
CREATE TABLE unit_conversions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  from_unit_id UUID NOT NULL REFERENCES measurement_units(id) ON DELETE CASCADE,
  to_unit_id UUID NOT NULL REFERENCES measurement_units(id) ON DELETE CASCADE,
  conversion_factor DECIMAL(15,6) NOT NULL, -- multiply from_unit by this to get to_unit
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(from_unit_id, to_unit_id)
);

-- =====================================================
-- INVENTORY ITEMS (Store-level)
-- =====================================================

-- Inventory items (raw materials, ingredients, sellable items)
CREATE TABLE inventory_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  sku TEXT, -- store-specific SKU
  name TEXT NOT NULL,
  name_th TEXT,
  description TEXT,
  image_url TEXT,
  
  -- Unit configuration
  base_unit_id UUID REFERENCES measurement_units(id), -- storage unit
  display_unit_id UUID REFERENCES measurement_units(id), -- display/selling unit
  
  -- Stock tracking
  current_quantity DECIMAL(15,4) DEFAULT 0, -- in base_unit
  min_stock_level DECIMAL(15,4) DEFAULT 0, -- alert threshold
  max_stock_level DECIMAL(15,4), -- optional max
  
  -- Cost tracking
  unit_cost DECIMAL(10,2) DEFAULT 0, -- cost per base_unit
  
  -- Flags
  is_ingredient BOOLEAN DEFAULT true, -- can be used as ingredient
  is_sellable BOOLEAN DEFAULT false, -- can be sold directly
  is_active BOOLEAN DEFAULT true,
  
  -- Category for organization
  category TEXT, -- e.g., 'coffee', 'dairy', 'packaging'
  
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  
  UNIQUE(store_id, sku)
);

-- Inventory transactions (stock movements)
CREATE TABLE inventory_transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  inventory_item_id UUID NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
  
  transaction_type TEXT NOT NULL CHECK (transaction_type IN (
    'purchase', -- stock in from supplier
    'sale', -- sold directly
    'usage', -- used in product recipe
    'adjustment', -- manual adjustment
    'waste', -- spoilage/waste
    'transfer_in', -- transfer from another store
    'transfer_out', -- transfer to another store
    'return' -- returned item
  )),
  
  quantity DECIMAL(15,4) NOT NULL, -- positive for in, negative for out
  unit_id UUID REFERENCES measurement_units(id),
  
  -- Reference to source
  reference_type TEXT, -- 'order', 'purchase_order', 'manual', etc.
  reference_id UUID,
  
  -- Cost tracking
  unit_cost DECIMAL(10,2),
  total_cost DECIMAL(10,2),
  
  note TEXT,
  actor_id UUID REFERENCES profiles(id),
  
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Running balance for inventory (denormalized for performance)
CREATE TABLE inventory_balance (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  inventory_item_id UUID NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  opening_balance DECIMAL(15,4) DEFAULT 0,
  quantity_in DECIMAL(15,4) DEFAULT 0,
  quantity_out DECIMAL(15,4) DEFAULT 0,
  closing_balance DECIMAL(15,4) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(store_id, inventory_item_id, date)
);

-- =====================================================
-- PRODUCT RECIPES (Ingredients per product)
-- =====================================================

-- Recipe links product to inventory items
CREATE TABLE product_recipes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  master_product_id UUID REFERENCES master_products(id) ON DELETE CASCADE,
  store_product_id UUID REFERENCES store_products(id) ON DELETE CASCADE,
  
  -- Either master or store product
  inventory_item_id UUID NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
  
  quantity DECIMAL(15,4) NOT NULL, -- amount needed
  unit_id UUID REFERENCES measurement_units(id), -- unit of measurement
  
  is_optional BOOLEAN DEFAULT false,
  note TEXT,
  
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  
  -- Either master_product_id OR store_product_id should be set
  CONSTRAINT product_recipe_product_check CHECK (
    (master_product_id IS NOT NULL AND store_product_id IS NULL) OR
    (master_product_id IS NULL AND store_product_id IS NOT NULL)
  )
);

-- =====================================================
-- PROMOTIONS (Enhanced)
-- =====================================================

-- Drop old promotion table and recreate with better structure
DROP TABLE IF EXISTS store_promotions CASCADE;

CREATE TABLE store_promotions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  
  code TEXT, -- promo code if applicable
  name TEXT NOT NULL,
  name_th TEXT,
  description TEXT,
  
  promotion_type TEXT NOT NULL CHECK (promotion_type IN (
    'percentage', -- discount by percentage
    'fixed_amount', -- discount by fixed amount
    'buy_x_get_y', -- buy X get Y free
    'bundle', -- bundle pricing
    'price_override' -- special price
  )),
  
  discount_value DECIMAL(10,2), -- percentage or amount
  max_discount DECIMAL(10,2), -- cap for percentage discounts
  
  -- Applicability
  applies_to TEXT NOT NULL DEFAULT 'all' CHECK (applies_to IN ('all', 'category', 'product')),
  category_ids UUID[], -- specific categories
  product_ids UUID[], -- specific products
  
  -- Conditions
  min_purchase_amount DECIMAL(10,2),
  min_quantity INT,
  max_uses INT, -- total uses
  max_uses_per_customer INT,
  current_uses INT DEFAULT 0,
  
  -- Schedule
  start_date TIMESTAMPTZ NOT NULL,
  end_date TIMESTAMPTZ NOT NULL,
  
  -- Time-based (optional)
  available_days INT[], -- 0=Sun, 1=Mon, ... 6=Sat
  available_from TIME, -- e.g., happy hour start
  available_until TIME,
  
  is_active BOOLEAN DEFAULT true,
  is_stackable BOOLEAN DEFAULT false, -- can combine with other promos
  priority INT DEFAULT 0, -- higher = applied first
  
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- =====================================================
-- INDEXES
-- =====================================================

CREATE INDEX idx_measurement_units_type ON measurement_units(unit_type_id);
CREATE INDEX idx_unit_conversions_from ON unit_conversions(from_unit_id);
CREATE INDEX idx_unit_conversions_to ON unit_conversions(to_unit_id);

CREATE INDEX idx_inventory_items_store ON inventory_items(store_id);
CREATE INDEX idx_inventory_items_sku ON inventory_items(store_id, sku);
CREATE INDEX idx_inventory_items_category ON inventory_items(store_id, category);

CREATE INDEX idx_inventory_transactions_store ON inventory_transactions(store_id);
CREATE INDEX idx_inventory_transactions_item ON inventory_transactions(inventory_item_id);
CREATE INDEX idx_inventory_transactions_date ON inventory_transactions(created_at);

CREATE INDEX idx_inventory_balance_store ON inventory_balance(store_id);
CREATE INDEX idx_inventory_balance_item ON inventory_balance(inventory_item_id);
CREATE INDEX idx_inventory_balance_date ON inventory_balance(store_id, date);

CREATE INDEX idx_product_recipes_store ON product_recipes(store_id);
CREATE INDEX idx_product_recipes_product ON product_recipes(master_product_id);
CREATE INDEX idx_product_recipes_inventory ON product_recipes(inventory_item_id);

CREATE INDEX idx_store_promotions_store ON store_promotions(store_id);
CREATE INDEX idx_store_promotions_dates ON store_promotions(start_date, end_date);
CREATE INDEX idx_store_promotions_active ON store_promotions(store_id, is_active);

-- =====================================================
-- ROW LEVEL SECURITY
-- =====================================================

ALTER TABLE unit_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE measurement_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE unit_conversions ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_balance ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_promotions ENABLE ROW LEVEL SECURITY;

-- Unit tables: Anyone can read, only superadmin can write
CREATE POLICY "Anyone can read unit types"
  ON unit_types FOR SELECT USING (true);

CREATE POLICY "Superadmin can manage unit types"
  ON unit_types FOR ALL
  USING ((SELECT role FROM profiles WHERE id = auth.uid()) = 'superadmin');

CREATE POLICY "Anyone can read measurement units"
  ON measurement_units FOR SELECT USING (true);

CREATE POLICY "Superadmin can manage measurement units"
  ON measurement_units FOR ALL
  USING ((SELECT role FROM profiles WHERE id = auth.uid()) = 'superadmin');

CREATE POLICY "Anyone can read unit conversions"
  ON unit_conversions FOR SELECT USING (true);

CREATE POLICY "Superadmin can manage unit conversions"
  ON unit_conversions FOR ALL
  USING ((SELECT role FROM profiles WHERE id = auth.uid()) = 'superadmin');

-- Inventory: Store staff can manage their store's inventory
CREATE POLICY "Staff can read store inventory"
  ON inventory_items FOR SELECT
  USING (store_id = (SELECT store_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Admin can manage store inventory"
  ON inventory_items FOR ALL
  USING (
    store_id = (SELECT store_id FROM profiles WHERE id = auth.uid())
    AND (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
  );

CREATE POLICY "Staff can read inventory transactions"
  ON inventory_transactions FOR SELECT
  USING (store_id = (SELECT store_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Staff can create inventory transactions"
  ON inventory_transactions FOR INSERT
  WITH CHECK (store_id = (SELECT store_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Staff can read inventory balance"
  ON inventory_balance FOR SELECT
  USING (store_id = (SELECT store_id FROM profiles WHERE id = auth.uid()));

-- Product recipes: Store staff can manage
CREATE POLICY "Staff can read product recipes"
  ON product_recipes FOR SELECT
  USING (store_id = (SELECT store_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Admin can manage product recipes"
  ON product_recipes FOR ALL
  USING (
    store_id = (SELECT store_id FROM profiles WHERE id = auth.uid())
    AND (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
  );

-- Promotions: Store staff can manage
CREATE POLICY "Anyone can read active promotions"
  ON store_promotions FOR SELECT
  USING (is_active = true);

CREATE POLICY "Admin can manage store promotions"
  ON store_promotions FOR ALL
  USING (
    store_id = (SELECT store_id FROM profiles WHERE id = auth.uid())
    AND (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
  );

-- =====================================================
-- FUNCTIONS
-- =====================================================

-- Function: Convert quantity between units
CREATE OR REPLACE FUNCTION fn_convert_unit(
  p_quantity DECIMAL,
  p_from_unit_id UUID,
  p_to_unit_id UUID
) RETURNS DECIMAL AS $$
DECLARE
  v_factor DECIMAL;
BEGIN
  IF p_from_unit_id = p_to_unit_id THEN
    RETURN p_quantity;
  END IF;
  
  SELECT conversion_factor INTO v_factor
  FROM unit_conversions
  WHERE from_unit_id = p_from_unit_id AND to_unit_id = p_to_unit_id;
  
  IF v_factor IS NULL THEN
    -- Try reverse
    SELECT 1.0 / conversion_factor INTO v_factor
    FROM unit_conversions
    WHERE from_unit_id = p_to_unit_id AND to_unit_id = p_from_unit_id;
  END IF;
  
  IF v_factor IS NULL THEN
    RAISE EXCEPTION 'No conversion found between units';
  END IF;
  
  RETURN p_quantity * v_factor;
END;
$$ LANGUAGE plpgsql;

-- Function: Deduct inventory for order
CREATE OR REPLACE FUNCTION fn_deduct_inventory_for_order(
  p_store_id UUID,
  p_order_id UUID,
  p_product_id UUID, -- master_product_id or store_product_id
  p_quantity INT
) RETURNS BOOLEAN AS $$
DECLARE
  v_recipe RECORD;
  v_deduct_qty DECIMAL;
BEGIN
  -- Find all recipe ingredients for this product
  FOR v_recipe IN
    SELECT pr.*, ii.base_unit_id
    FROM product_recipes pr
    JOIN inventory_items ii ON ii.id = pr.inventory_item_id
    WHERE pr.store_id = p_store_id
      AND (pr.master_product_id = p_product_id OR pr.store_product_id = p_product_id)
  LOOP
    -- Calculate total quantity to deduct
    v_deduct_qty := fn_convert_unit(
      v_recipe.quantity * p_quantity,
      v_recipe.unit_id,
      v_recipe.base_unit_id
    );
    
    -- Update inventory
    UPDATE inventory_items
    SET current_quantity = current_quantity - v_deduct_qty,
        updated_at = now()
    WHERE id = v_recipe.inventory_item_id;
    
    -- Log transaction
    INSERT INTO inventory_transactions (
      store_id, inventory_item_id, transaction_type,
      quantity, unit_id, reference_type, reference_id
    ) VALUES (
      p_store_id, v_recipe.inventory_item_id, 'usage',
      -v_deduct_qty, v_recipe.base_unit_id, 'order', p_order_id
    );
  END LOOP;
  
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- SEED DATA: Default Units
-- =====================================================

-- Insert unit types
INSERT INTO unit_types (id, name, name_th) VALUES
  (uuid_generate_v4(), 'weight', 'น้ำหนัก'),
  (uuid_generate_v4(), 'volume', 'ปริมาตร'),
  (uuid_generate_v4(), 'count', 'จำนวน');

-- Insert measurement units
INSERT INTO measurement_units (id, unit_type_id, code, name, name_th, abbreviation, is_base_unit, sort_order)
SELECT 
  uuid_generate_v4(),
  ut.id,
  u.code,
  u.name,
  u.name_th,
  u.abbreviation,
  u.is_base,
  u.sort_order
FROM unit_types ut
CROSS JOIN (VALUES
  -- Weight units
  ('weight', 'kg', 'Kilogram', 'กิโลกรัม', 'kg', true, 1),
  ('weight', 'g', 'Gram', 'กรัม', 'g', false, 2),
  ('weight', 'mg', 'Milligram', 'มิลลิกรัม', 'mg', false, 3),
  -- Volume units
  ('volume', 'L', 'Liter', 'ลิตร', 'L', true, 1),
  ('volume', 'mL', 'Milliliter', 'มิลลิลิตร', 'mL', false, 2),
  ('volume', 'oz', 'Ounce', 'ออนซ์', 'oz', false, 3),
  -- Count units
  ('count', 'unit', 'Unit', 'หน่วย', 'unit', true, 1),
  ('count', 'piece', 'Piece', 'ชิ้น', 'pcs', false, 2),
  ('count', 'pack', 'Pack', 'แพ็ค', 'pack', false, 3),
  ('count', 'box', 'Box', 'กล่อง', 'box', false, 4),
  ('count', 'dozen', 'Dozen', 'โหล', 'dz', false, 5)
) AS u(type_name, code, name, name_th, abbreviation, is_base, sort_order)
WHERE ut.name = u.type_name;

-- Insert unit conversions
-- Weight conversions
INSERT INTO unit_conversions (from_unit_id, to_unit_id, conversion_factor)
SELECT 
  (SELECT id FROM measurement_units WHERE code = 'kg'),
  (SELECT id FROM measurement_units WHERE code = 'g'),
  1000;

INSERT INTO unit_conversions (from_unit_id, to_unit_id, conversion_factor)
SELECT 
  (SELECT id FROM measurement_units WHERE code = 'g'),
  (SELECT id FROM measurement_units WHERE code = 'mg'),
  1000;

INSERT INTO unit_conversions (from_unit_id, to_unit_id, conversion_factor)
SELECT 
  (SELECT id FROM measurement_units WHERE code = 'kg'),
  (SELECT id FROM measurement_units WHERE code = 'mg'),
  1000000;

-- Volume conversions
INSERT INTO unit_conversions (from_unit_id, to_unit_id, conversion_factor)
SELECT 
  (SELECT id FROM measurement_units WHERE code = 'L'),
  (SELECT id FROM measurement_units WHERE code = 'mL'),
  1000;

INSERT INTO unit_conversions (from_unit_id, to_unit_id, conversion_factor)
SELECT 
  (SELECT id FROM measurement_units WHERE code = 'L'),
  (SELECT id FROM measurement_units WHERE code = 'oz'),
  33.814;

-- Count conversions
INSERT INTO unit_conversions (from_unit_id, to_unit_id, conversion_factor)
SELECT 
  (SELECT id FROM measurement_units WHERE code = 'dozen'),
  (SELECT id FROM measurement_units WHERE code = 'unit'),
  12;

INSERT INTO unit_conversions (from_unit_id, to_unit_id, conversion_factor)
SELECT 
  (SELECT id FROM measurement_units WHERE code = 'dozen'),
  (SELECT id FROM measurement_units WHERE code = 'piece'),
  12;
