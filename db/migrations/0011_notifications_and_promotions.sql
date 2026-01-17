--/-----------------------------------------------------------------
--   Author : JayC
--   Date   : 2025-12-26
--   Add store notifications and update promotions to support
--   product-specific discounts
--/-----------------------------------------------------------------

-- =====================================================
-- store_notifications Table
-- Notifications for stores (e.g., product updates)
-- =====================================================

CREATE TABLE IF NOT EXISTS store_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  notification_type TEXT NOT NULL, -- 'product_update', 'system', 'alert'
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN DEFAULT FALSE,
  related_product_id UUID REFERENCES master_products(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_store_notifications_store ON store_notifications(store_id);
CREATE INDEX IF NOT EXISTS idx_store_notifications_read ON store_notifications(is_read);

-- Add RLS
ALTER TABLE store_notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "store_notifications_select" ON store_notifications
  FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "store_notifications_insert" ON store_notifications
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "store_notifications_update" ON store_notifications
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "store_notifications_delete" ON store_notifications
  FOR DELETE TO authenticated USING (true);

GRANT ALL ON store_notifications TO authenticated;
GRANT SELECT ON store_notifications TO anon;

-- =====================================================
-- Update store_promotions to support product selection
-- =====================================================

-- Change applies_to from just "all" to support specific products
ALTER TABLE store_promotions ALTER COLUMN applies_to DROP NOT NULL;
ALTER TABLE store_promotions ALTER COLUMN applies_to DROP DEFAULT;

COMMENT ON COLUMN store_promotions.applies_to IS 'Legacy field - use promotion_products table instead. Values: all, category, product';

-- =====================================================
-- promotion_products Junction Table
-- Links promotions to specific products
-- =====================================================

CREATE TABLE IF NOT EXISTS promotion_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  promotion_id UUID NOT NULL REFERENCES store_promotions(id) ON DELETE CASCADE,
  store_product_id UUID REFERENCES store_products(id) ON DELETE CASCADE,
  custom_product_id UUID REFERENCES store_custom_products(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT check_promotion_product_reference 
    CHECK (
      (store_product_id IS NOT NULL AND custom_product_id IS NULL) OR
      (store_product_id IS NULL AND custom_product_id IS NOT NULL)
    ),
  UNIQUE(promotion_id, store_product_id),
  UNIQUE(promotion_id, custom_product_id)
);

CREATE INDEX IF NOT EXISTS idx_promotion_products_promotion ON promotion_products(promotion_id);
CREATE INDEX IF NOT EXISTS idx_promotion_products_store_product ON promotion_products(store_product_id);
CREATE INDEX IF NOT EXISTS idx_promotion_products_custom_product ON promotion_products(custom_product_id);

-- Add RLS
ALTER TABLE promotion_products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "promotion_products_select" ON promotion_products
  FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY "promotion_products_insert" ON promotion_products
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "promotion_products_update" ON promotion_products
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "promotion_products_delete" ON promotion_products
  FOR DELETE TO authenticated USING (true);

GRANT ALL ON promotion_products TO authenticated;
GRANT SELECT ON promotion_products TO anon;

COMMENT ON TABLE store_notifications IS 'Notifications sent to stores (e.g., product updates from admin)';
COMMENT ON TABLE promotion_products IS 'Junction table linking promotions to specific products (master or custom)';
