--/-----------------------------------------------------------------
--   Author : JayC
--   Date   : 2025-12-26
--   Create master_ingredients table for admin to define
--   base ingredients that stores can adopt into their inventory.
--   Stores can also create their own custom inventory items.
--/-----------------------------------------------------------------

-- =====================================================
-- master_ingredients Table
-- Central ingredient definitions that stores can reference
-- =====================================================

CREATE TABLE IF NOT EXISTS master_ingredients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  name_th TEXT,
  description TEXT,
  description_th TEXT,
  category TEXT, -- e.g., 'dairy', 'coffee', 'syrup', 'snack'
  base_unit_id UUID REFERENCES measurement_units(id), -- Default unit for this ingredient
  image_url TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_master_ingredients_category ON master_ingredients(category);
CREATE INDEX IF NOT EXISTS idx_master_ingredients_active ON master_ingredients(is_active);

-- Add column to inventory_items to track master ingredient reference
ALTER TABLE inventory_items ADD COLUMN IF NOT EXISTS master_ingredient_id UUID REFERENCES master_ingredients(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_inventory_items_master_ingredient ON inventory_items(master_ingredient_id);

-- Add RLS
ALTER TABLE master_ingredients ENABLE ROW LEVEL SECURITY;

-- Allow all authenticated users to read
CREATE POLICY "master_ingredients_select" ON master_ingredients
  FOR SELECT
  TO authenticated, anon
  USING (true);

-- Allow authenticated users to insert
CREATE POLICY "master_ingredients_insert" ON master_ingredients
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Allow authenticated users to update
CREATE POLICY "master_ingredients_update" ON master_ingredients
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Allow authenticated users to delete
CREATE POLICY "master_ingredients_delete" ON master_ingredients
  FOR DELETE
  TO authenticated
  USING (true);

-- Grant permissions
GRANT ALL ON master_ingredients TO authenticated;
GRANT SELECT ON master_ingredients TO anon;

-- =====================================================
-- Helper View: Available Master Ingredients for Store
-- Shows which master ingredients are not yet adopted by store
-- =====================================================

CREATE OR REPLACE VIEW v_available_master_ingredients AS
SELECT 
  mi.id,
  mi.name,
  mi.name_th,
  mi.description,
  mi.description_th,
  mi.category,
  mi.base_unit_id,
  mu.name AS base_unit_name,
  mu.name_th AS base_unit_name_th,
  mu.abbreviation,
  ut.name AS unit_type,
  mi.image_url,
  mi.is_active
FROM master_ingredients mi
LEFT JOIN measurement_units mu ON mi.base_unit_id = mu.id
LEFT JOIN unit_types ut ON mu.unit_type_id = ut.id
WHERE mi.is_active = TRUE;

-- Grant access to view
GRANT SELECT ON v_available_master_ingredients TO authenticated, anon;

COMMENT ON TABLE master_ingredients IS 'Central ingredient definitions managed by admin. Stores can adopt these into their inventory.';
COMMENT ON VIEW v_available_master_ingredients IS 'Shows all active master ingredients available for stores to adopt.';
