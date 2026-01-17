--/-----------------------------------------------------------------
--   Author : JayC
--   Date   : 2025-12-26
--   Create table for store-specific custom products (not from master)
--   Stores can create their own unique menu items
--/-----------------------------------------------------------------

-- =====================================================
-- store_custom_products Table
-- Custom products created by individual stores
-- =====================================================

CREATE TABLE IF NOT EXISTS store_custom_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  name_th TEXT,
  description TEXT,
  description_th TEXT,
  image_url TEXT,
  price DECIMAL(10, 2) NOT NULL DEFAULT 0,
  category TEXT, -- Store can define their own categories
  is_available BOOLEAN DEFAULT TRUE,
  is_visible BOOLEAN DEFAULT TRUE,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(store_id, name)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_store_custom_products_store ON store_custom_products(store_id);
CREATE INDEX IF NOT EXISTS idx_store_custom_products_category ON store_custom_products(category);
CREATE INDEX IF NOT EXISTS idx_store_custom_products_available ON store_custom_products(is_available);

-- Add RLS
ALTER TABLE store_custom_products ENABLE ROW LEVEL SECURITY;

-- Allow all authenticated users to read
CREATE POLICY "store_custom_products_select" ON store_custom_products
  FOR SELECT
  TO authenticated, anon
  USING (true);

-- Allow authenticated users to insert
CREATE POLICY "store_custom_products_insert" ON store_custom_products
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Allow authenticated users to update
CREATE POLICY "store_custom_products_update" ON store_custom_products
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Allow authenticated users to delete
CREATE POLICY "store_custom_products_delete" ON store_custom_products
  FOR DELETE
  TO authenticated
  USING (true);

-- Grant permissions
GRANT ALL ON store_custom_products TO authenticated;
GRANT SELECT ON store_custom_products TO anon;

-- =====================================================
-- Update product_recipes to support custom products
-- Add column to link to either store_product or custom_product
-- =====================================================

-- Add column for custom products (can be null if using store_product)
ALTER TABLE product_recipes ADD COLUMN IF NOT EXISTS custom_product_id UUID REFERENCES store_custom_products(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_product_recipes_custom_product ON product_recipes(custom_product_id);

-- Add check constraint: must have either store_product_id OR custom_product_id
ALTER TABLE product_recipes ADD CONSTRAINT check_product_reference 
  CHECK (
    (store_product_id IS NOT NULL AND custom_product_id IS NULL) OR
    (store_product_id IS NULL AND custom_product_id IS NOT NULL)
  );

COMMENT ON TABLE store_custom_products IS 'Store-specific custom products that are not from master catalog. Stores can create unique menu items.';
COMMENT ON COLUMN product_recipes.custom_product_id IS 'Links recipe to a custom product (if not using master product)';
