--/-----------------------------------------------------------------
--   Author : JayC
--   Date   : 2025-12-26
--   Create master_product_ingredients table for admin to define
--   what ingredients each product needs. Shop will check if they
--   have enough inventory before making product available.
--/-----------------------------------------------------------------

-- =====================================================
-- master_product_ingredients Table
-- Maps master products to inventory item types they need
-- =====================================================

CREATE TABLE IF NOT EXISTS master_product_ingredients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  master_product_id UUID NOT NULL REFERENCES master_products(id) ON DELETE CASCADE,
  ingredient_name TEXT NOT NULL, -- Generic name like "Coffee Beans", "Milk", "Sugar"
  ingredient_name_th TEXT,
  quantity_needed DECIMAL(10, 3) NOT NULL DEFAULT 1, -- How much is needed per serving
  unit_type TEXT NOT NULL, -- 'weight', 'volume', 'count' for matching with inventory
  notes TEXT, -- e.g., "for 1 cup", "per serving"
  is_optional BOOLEAN DEFAULT FALSE, -- If true, product can be made without this ingredient
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_master_product_ingredients_product ON master_product_ingredients(master_product_id);
CREATE INDEX IF NOT EXISTS idx_master_product_ingredients_name ON master_product_ingredients(ingredient_name);

-- Add RLS
ALTER TABLE master_product_ingredients ENABLE ROW LEVEL SECURITY;

-- Allow all authenticated users to read
CREATE POLICY "master_product_ingredients_select" ON master_product_ingredients
  FOR SELECT
  TO authenticated, anon
  USING (true);

-- Allow authenticated users to insert
CREATE POLICY "master_product_ingredients_insert" ON master_product_ingredients
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Allow authenticated users to update
CREATE POLICY "master_product_ingredients_update" ON master_product_ingredients
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Allow authenticated users to delete
CREATE POLICY "master_product_ingredients_delete" ON master_product_ingredients
  FOR DELETE
  TO authenticated
  USING (true);

-- Grant permissions
GRANT ALL ON master_product_ingredients TO authenticated;
GRANT SELECT ON master_product_ingredients TO anon;

-- =====================================================
-- Helper Function: Check if store has ingredients for product
-- Returns TRUE if store has all non-optional ingredients
-- =====================================================

CREATE OR REPLACE FUNCTION fn_check_product_ingredients_available(
  p_master_product_id UUID,
  p_store_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
DECLARE
  v_missing_count INTEGER;
BEGIN
  -- Check if there are any required ingredients that don't have 
  -- matching inventory items with sufficient quantity
  SELECT COUNT(*)
  INTO v_missing_count
  FROM master_product_ingredients mpi
  WHERE mpi.master_product_id = p_master_product_id
    AND mpi.is_optional = FALSE
    AND NOT EXISTS (
      SELECT 1
      FROM inventory_items ii
      INNER JOIN measurement_units mu ON ii.base_unit_id = mu.id
      INNER JOIN unit_types ut ON mu.unit_type_id = ut.id
      WHERE ii.store_id = p_store_id
        AND ii.is_ingredient = TRUE
        AND (
          -- Match by ingredient name (case insensitive)
          LOWER(ii.name) LIKE '%' || LOWER(mpi.ingredient_name) || '%'
          OR LOWER(ii.name_th) LIKE '%' || LOWER(COALESCE(mpi.ingredient_name_th, mpi.ingredient_name)) || '%'
        )
        AND ut.name = mpi.unit_type -- Match unit type (weight/volume/count) using unit_types.name
        AND ii.current_quantity >= mpi.quantity_needed -- Has enough stock
    );
  
  -- If no missing ingredients, return TRUE
  RETURN (v_missing_count = 0);
END;
$$;

-- =====================================================
-- Helper View: Product Ingredient Status per Store
-- Shows which products are available based on ingredients
-- =====================================================

CREATE OR REPLACE VIEW v_store_product_ingredient_status AS
SELECT 
  sp.id AS store_product_id,
  sp.store_id,
  sp.master_product_id,
  mp.name AS product_name,
  mp.name_th AS product_name_th,
  CASE 
    WHEN EXISTS (
      SELECT 1 
      FROM master_product_ingredients 
      WHERE master_product_id = sp.master_product_id
    ) THEN fn_check_product_ingredients_available(sp.master_product_id, sp.store_id)
    ELSE TRUE -- If no ingredients defined, assume available
  END AS has_ingredients,
  (
    SELECT COUNT(*)
    FROM master_product_ingredients
    WHERE master_product_id = sp.master_product_id
      AND is_optional = FALSE
  ) AS required_ingredients_count,
  (
    SELECT COUNT(*)
    FROM master_product_ingredients mpi
    WHERE mpi.master_product_id = sp.master_product_id
      AND mpi.is_optional = FALSE
      AND EXISTS (
        SELECT 1
        FROM inventory_items ii
        INNER JOIN measurement_units mu ON ii.base_unit_id = mu.id
        INNER JOIN unit_types ut ON mu.unit_type_id = ut.id
        WHERE ii.store_id = sp.store_id
          AND ii.is_ingredient = TRUE
          AND (
            LOWER(ii.name) LIKE '%' || LOWER(mpi.ingredient_name) || '%'
            OR LOWER(ii.name_th) LIKE '%' || LOWER(COALESCE(mpi.ingredient_name_th, mpi.ingredient_name)) || '%'
          )
          AND ut.name = mpi.unit_type
          AND ii.current_quantity >= mpi.quantity_needed
      )
  ) AS available_ingredients_count
FROM store_products sp
INNER JOIN master_products mp ON sp.master_product_id = mp.id;

-- Grant access to view
GRANT SELECT ON v_store_product_ingredient_status TO authenticated, anon;

COMMENT ON TABLE master_product_ingredients IS 'Defines what ingredients each master product needs. Stores check their inventory against this.';
COMMENT ON FUNCTION fn_check_product_ingredients_available IS 'Returns TRUE if a store has all required ingredients for a product in sufficient quantity.';
COMMENT ON VIEW v_store_product_ingredient_status IS 'Shows ingredient availability status for each store product.';
