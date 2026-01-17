--/-----------------------------------------------------------------
--   Author : JayC
--   Date   : 2025-12-26
--   Fix RLS policies for store_promotions, inventory_items, and related tables
--/-----------------------------------------------------------------

-- =====================================================
-- Drop existing policies if any (to avoid conflicts)
-- =====================================================

DROP POLICY IF EXISTS "store_promotions_select" ON store_promotions;
DROP POLICY IF EXISTS "store_promotions_insert" ON store_promotions;
DROP POLICY IF EXISTS "store_promotions_update" ON store_promotions;
DROP POLICY IF EXISTS "store_promotions_delete" ON store_promotions;

DROP POLICY IF EXISTS "inventory_items_select" ON inventory_items;
DROP POLICY IF EXISTS "inventory_items_insert" ON inventory_items;
DROP POLICY IF EXISTS "inventory_items_update" ON inventory_items;
DROP POLICY IF EXISTS "inventory_items_delete" ON inventory_items;

DROP POLICY IF EXISTS "inventory_transactions_select" ON inventory_transactions;
DROP POLICY IF EXISTS "inventory_transactions_insert" ON inventory_transactions;

DROP POLICY IF EXISTS "product_recipes_select" ON product_recipes;
DROP POLICY IF EXISTS "product_recipes_insert" ON product_recipes;
DROP POLICY IF EXISTS "product_recipes_update" ON product_recipes;
DROP POLICY IF EXISTS "product_recipes_delete" ON product_recipes;

DROP POLICY IF EXISTS "measurement_units_select" ON measurement_units;
DROP POLICY IF EXISTS "measurement_units_insert" ON measurement_units;
DROP POLICY IF EXISTS "measurement_units_update" ON measurement_units;
DROP POLICY IF EXISTS "measurement_units_delete" ON measurement_units;

DROP POLICY IF EXISTS "unit_types_select" ON unit_types;
DROP POLICY IF EXISTS "unit_types_insert" ON unit_types;
DROP POLICY IF EXISTS "unit_types_update" ON unit_types;
DROP POLICY IF EXISTS "unit_types_delete" ON unit_types;

DROP POLICY IF EXISTS "unit_conversions_select" ON unit_conversions;
DROP POLICY IF EXISTS "unit_conversions_insert" ON unit_conversions;
DROP POLICY IF EXISTS "unit_conversions_update" ON unit_conversions;
DROP POLICY IF EXISTS "unit_conversions_delete" ON unit_conversions;

-- =====================================================
-- store_promotions RLS Policies
-- =====================================================

-- Enable RLS (if not already enabled)
ALTER TABLE store_promotions ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read all promotions
CREATE POLICY "store_promotions_select" ON store_promotions
  FOR SELECT
  TO authenticated
  USING (true);

-- Allow authenticated users to insert promotions
CREATE POLICY "store_promotions_insert" ON store_promotions
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Allow authenticated users to update promotions
CREATE POLICY "store_promotions_update" ON store_promotions
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Allow authenticated users to delete promotions
CREATE POLICY "store_promotions_delete" ON store_promotions
  FOR DELETE
  TO authenticated
  USING (true);

-- =====================================================
-- inventory_items RLS Policies
-- =====================================================

-- Enable RLS (if not already enabled)
ALTER TABLE inventory_items ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read all inventory items
CREATE POLICY "inventory_items_select" ON inventory_items
  FOR SELECT
  TO authenticated
  USING (true);

-- Allow authenticated users to insert inventory items
CREATE POLICY "inventory_items_insert" ON inventory_items
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Allow authenticated users to update inventory items
CREATE POLICY "inventory_items_update" ON inventory_items
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Allow authenticated users to delete inventory items
CREATE POLICY "inventory_items_delete" ON inventory_items
  FOR DELETE
  TO authenticated
  USING (true);

-- =====================================================
-- inventory_transactions RLS Policies
-- =====================================================

-- Enable RLS (if not already enabled)
ALTER TABLE inventory_transactions ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read all transactions
CREATE POLICY "inventory_transactions_select" ON inventory_transactions
  FOR SELECT
  TO authenticated
  USING (true);

-- Allow authenticated users to insert transactions
CREATE POLICY "inventory_transactions_insert" ON inventory_transactions
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- =====================================================
-- product_recipes RLS Policies
-- =====================================================

-- Enable RLS (if not already enabled)
ALTER TABLE product_recipes ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read all recipes
CREATE POLICY "product_recipes_select" ON product_recipes
  FOR SELECT
  TO authenticated
  USING (true);

-- Allow authenticated users to insert recipes
CREATE POLICY "product_recipes_insert" ON product_recipes
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Allow authenticated users to update recipes
CREATE POLICY "product_recipes_update" ON product_recipes
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Allow authenticated users to delete recipes
CREATE POLICY "product_recipes_delete" ON product_recipes
  FOR DELETE
  TO authenticated
  USING (true);

-- =====================================================
-- measurement_units RLS Policies (Admin managed)
-- =====================================================

-- Enable RLS (if not already enabled)
ALTER TABLE measurement_units ENABLE ROW LEVEL SECURITY;

-- Allow all users (including anon) to read units
CREATE POLICY "measurement_units_select" ON measurement_units
  FOR SELECT
  TO authenticated, anon
  USING (true);

-- Allow authenticated users to insert units
CREATE POLICY "measurement_units_insert" ON measurement_units
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Allow authenticated users to update units
CREATE POLICY "measurement_units_update" ON measurement_units
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Allow authenticated users to delete units
CREATE POLICY "measurement_units_delete" ON measurement_units
  FOR DELETE
  TO authenticated
  USING (true);

-- =====================================================
-- unit_types RLS Policies (Admin managed)
-- =====================================================

-- Enable RLS (if not already enabled)
ALTER TABLE unit_types ENABLE ROW LEVEL SECURITY;

-- Allow all users to read unit types
CREATE POLICY "unit_types_select" ON unit_types
  FOR SELECT
  TO authenticated, anon
  USING (true);

-- Allow authenticated users to insert unit types
CREATE POLICY "unit_types_insert" ON unit_types
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Allow authenticated users to update unit types
CREATE POLICY "unit_types_update" ON unit_types
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Allow authenticated users to delete unit types
CREATE POLICY "unit_types_delete" ON unit_types
  FOR DELETE
  TO authenticated
  USING (true);

-- =====================================================
-- unit_conversions RLS Policies (Admin managed)
-- =====================================================

-- Enable RLS (if not already enabled)
ALTER TABLE unit_conversions ENABLE ROW LEVEL SECURITY;

-- Allow all users to read conversions
CREATE POLICY "unit_conversions_select" ON unit_conversions
  FOR SELECT
  TO authenticated, anon
  USING (true);

-- Allow authenticated users to insert conversions
CREATE POLICY "unit_conversions_insert" ON unit_conversions
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Allow authenticated users to update conversions
CREATE POLICY "unit_conversions_update" ON unit_conversions
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Allow authenticated users to delete conversions
CREATE POLICY "unit_conversions_delete" ON unit_conversions
  FOR DELETE
  TO authenticated
  USING (true);

-- =====================================================
-- Grant permissions to authenticated role
-- =====================================================

GRANT ALL ON store_promotions TO authenticated;
GRANT ALL ON inventory_items TO authenticated;
GRANT ALL ON inventory_transactions TO authenticated;
GRANT ALL ON product_recipes TO authenticated;
GRANT ALL ON measurement_units TO authenticated;
GRANT ALL ON unit_types TO authenticated;
GRANT ALL ON unit_conversions TO authenticated;

-- Grant SELECT to anon for read-only tables
GRANT SELECT ON measurement_units TO anon;
GRANT SELECT ON unit_types TO anon;
GRANT SELECT ON unit_conversions TO anon;
