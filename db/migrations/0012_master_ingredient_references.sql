-- Migration 0012: Update master_product_ingredients to use master_ingredient_id and unit_id
-- Date: 2025-12-26

-- Add new columns to master_product_ingredients
ALTER TABLE master_product_ingredients
ADD COLUMN master_ingredient_id UUID REFERENCES master_ingredients(id) ON DELETE SET NULL,
ADD COLUMN unit_id UUID REFERENCES measurement_units(id);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_master_product_ingredients_master_ingredient 
ON master_product_ingredients(master_ingredient_id);

-- Update existing RLS policies to allow access to new columns (policies should already exist from migration 0008)

COMMENT ON COLUMN master_product_ingredients.master_ingredient_id IS 'Reference to master ingredient (optional, for ingredients defined in master catalog)';
COMMENT ON COLUMN master_product_ingredients.unit_id IS 'Measurement unit for the ingredient quantity';

-- Note: Keep ingredient_name and unit_type for backward compatibility and for custom ingredients not in master catalog
-- In the future, we can migrate all existing ingredients to use master_ingredient_id + unit_id
