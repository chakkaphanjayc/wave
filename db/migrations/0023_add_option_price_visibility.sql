-- Migration: Add base_price and is_visible columns to store_product_options
-- Date: 2026-01-08
-- Purpose: Support base pricing for options and visibility toggle

-- Add base_price column to store_product_options
ALTER TABLE store_product_options 
ADD COLUMN IF NOT EXISTS base_price DECIMAL(10,2) DEFAULT 0;

-- Add is_visible column to store_product_options (separate from is_active)
-- is_active = can be used in system, is_visible = shown to customers
ALTER TABLE store_product_options 
ADD COLUMN IF NOT EXISTS is_visible BOOLEAN DEFAULT true;

-- Add is_visible column to store_product_option_values (separate from is_available)
-- is_available = in stock/can be ordered, is_visible = shown to customers
ALTER TABLE store_product_option_values 
ADD COLUMN IF NOT EXISTS is_visible BOOLEAN DEFAULT true;

-- Add disabled_when_ingredients_out column for auto-disabling feature
ALTER TABLE store_product_option_values 
ADD COLUMN IF NOT EXISTS disabled_when_ingredients_out JSONB DEFAULT '[]'::jsonb;

-- Update existing records to have default values
UPDATE store_product_options SET base_price = 0 WHERE base_price IS NULL;
UPDATE store_product_options SET is_visible = true WHERE is_visible IS NULL;
UPDATE store_product_option_values SET is_visible = true WHERE is_visible IS NULL;
UPDATE store_product_option_values SET disabled_when_ingredients_out = '[]'::jsonb WHERE disabled_when_ingredients_out IS NULL;

-- Add comments for documentation
COMMENT ON COLUMN store_product_options.base_price IS 'Base price added when this option is selected (before value deltas)';
COMMENT ON COLUMN store_product_options.is_visible IS 'Whether this option is visible to customers in the UI';
COMMENT ON COLUMN store_product_option_values.is_visible IS 'Whether this value is visible to customers in the UI';
COMMENT ON COLUMN store_product_option_values.disabled_when_ingredients_out IS 'Array of inventory_item IDs - when any are out of stock, this value is disabled';
