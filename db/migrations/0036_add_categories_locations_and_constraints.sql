-- Migration: Add Categories & Locations + Unique Constraints
-- Description: Create lookup tables for categories and locations,
--              add unique constraints on SKU/Barcode, and setup system defaults
-- Date: 2026-01-12

BEGIN;

-- =====================================================
-- 1. CREATE CATEGORIES TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS product_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL UNIQUE,
  name_th TEXT UNIQUE,
  description TEXT,
  color TEXT,
  icon TEXT,
  sort_order INT DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  
  CONSTRAINT code_not_empty CHECK (code != ''),
  CONSTRAINT name_not_empty CHECK (name != '')
);

CREATE INDEX idx_product_categories_is_active ON product_categories(is_active);
CREATE INDEX idx_product_categories_sort_order ON product_categories(sort_order);

-- =====================================================
-- 2. CREATE STORAGE LOCATIONS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS storage_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL UNIQUE,
  name_th TEXT UNIQUE,
  zone TEXT,
  shelf TEXT,
  row_num INT,
  column_num INT,
  capacity NUMERIC,
  description TEXT,
  sort_order INT DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  
  CONSTRAINT code_not_empty CHECK (code != ''),
  CONSTRAINT name_not_empty CHECK (name != '')
);

CREATE INDEX idx_storage_locations_is_active ON storage_locations(is_active);
CREATE INDEX idx_storage_locations_sort_order ON storage_locations(sort_order);
CREATE INDEX idx_storage_locations_zone ON storage_locations(zone);

-- =====================================================
-- 3. ADD COLUMNS TO central_stock (if not exist)
-- =====================================================

DO $$
BEGIN
  -- Add category_id if not exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'central_stock' AND column_name = 'category_id'
  ) THEN
    ALTER TABLE central_stock ADD COLUMN category_id UUID REFERENCES product_categories(id) ON DELETE SET NULL;
  END IF;

  -- Add location_id if not exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'central_stock' AND column_name = 'location_id'
  ) THEN
    ALTER TABLE central_stock ADD COLUMN location_id UUID REFERENCES storage_locations(id) ON DELETE SET NULL;
  END IF;

END $$;

-- =====================================================
-- 4. CREATE RLS POLICIES FOR NEW TABLES
-- =====================================================

ALTER TABLE product_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE storage_locations ENABLE ROW LEVEL SECURITY;

-- Categories: Read for authenticated users, write for admin/super_admin
CREATE POLICY "categories_read" ON product_categories
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "categories_write" ON product_categories
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() AND role IN ('admin', 'super_admin')
    )
  );

-- Locations: Read for authenticated users, write for admin/super_admin
CREATE POLICY "locations_read" ON storage_locations
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "locations_write" ON storage_locations
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() AND role IN ('admin', 'super_admin')
    )
  );

-- =====================================================
-- 5. CREATE FUNCTIONS FOR MANAGING CATEGORIES & LOCATIONS
-- =====================================================

CREATE OR REPLACE FUNCTION create_product_category(
  p_code TEXT,
  p_name TEXT,
  p_name_th TEXT DEFAULT NULL,
  p_description TEXT DEFAULT NULL,
  p_color TEXT DEFAULT NULL,
  p_icon TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_category_id UUID;
  v_sort_order INT;
BEGIN
  -- Validate inputs
  IF p_code IS NULL OR TRIM(p_code) = '' THEN
    RAISE EXCEPTION 'Category code cannot be empty';
  END IF;
  IF p_name IS NULL OR TRIM(p_name) = '' THEN
    RAISE EXCEPTION 'Category name cannot be empty';
  END IF;

  -- Check uniqueness
  IF EXISTS (SELECT 1 FROM product_categories WHERE LOWER(code) = LOWER(TRIM(p_code))) THEN
    RAISE EXCEPTION 'Category code "%" already exists', p_code;
  END IF;
  IF EXISTS (SELECT 1 FROM product_categories WHERE LOWER(name) = LOWER(TRIM(p_name))) THEN
    RAISE EXCEPTION 'Category name "%" already exists', p_name;
  END IF;

  -- Get next sort_order
  SELECT COALESCE(MAX(sort_order), 0) + 1 INTO v_sort_order FROM product_categories;

  -- Insert
  INSERT INTO product_categories (code, name, name_th, description, color, icon, sort_order)
  VALUES (UPPER(TRIM(p_code)), TRIM(p_name), p_name_th, p_description, p_color, p_icon, v_sort_order)
  RETURNING id INTO v_category_id;

  RETURN v_category_id;
END;
$$;

CREATE OR REPLACE FUNCTION create_storage_location(
  p_code TEXT,
  p_name TEXT,
  p_name_th TEXT DEFAULT NULL,
  p_zone TEXT DEFAULT NULL,
  p_shelf TEXT DEFAULT NULL,
  p_row_num INT DEFAULT NULL,
  p_column_num INT DEFAULT NULL,
  p_capacity NUMERIC DEFAULT NULL,
  p_warehouse_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_location_id UUID;
  v_sort_order INT;
  v_wh UUID := p_warehouse_id;
BEGIN
  -- Determine warehouse scope (default to CENTRAL if not provided)
  IF v_wh IS NULL THEN
    SELECT id INTO v_wh FROM stores WHERE warehouse_type = 'CENTRAL' LIMIT 1;
  END IF;

  -- Validate inputs
  IF p_code IS NULL OR TRIM(p_code) = '' THEN
    RAISE EXCEPTION 'Location code cannot be empty';
  END IF;
  IF p_name IS NULL OR TRIM(p_name) = '' THEN
    RAISE EXCEPTION 'Location name cannot be empty';
  END IF;

  -- Check uniqueness scoped to warehouse
  IF EXISTS (SELECT 1 FROM storage_locations WHERE LOWER(code) = LOWER(TRIM(p_code)) AND warehouse_id = v_wh) THEN
    RAISE EXCEPTION 'Location code "%" already exists in this warehouse', p_code;
  END IF;
  IF EXISTS (SELECT 1 FROM storage_locations WHERE LOWER(name) = LOWER(TRIM(p_name)) AND warehouse_id = v_wh) THEN
    RAISE EXCEPTION 'Location name "%" already exists in this warehouse', p_name;
  END IF;

  -- Get next sort_order (scoped)
  SELECT COALESCE(MAX(sort_order), 0) + 1 INTO v_sort_order FROM storage_locations WHERE warehouse_id = v_wh;

  -- Insert
  INSERT INTO storage_locations (code, name, name_th, zone, shelf, row_num, column_num, capacity, sort_order, warehouse_id)
  VALUES (UPPER(TRIM(p_code)), TRIM(p_name), p_name_th, p_zone, p_shelf, p_row_num, p_column_num, p_capacity, v_sort_order, v_wh)
  RETURNING id INTO v_location_id;

  RETURN v_location_id;
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION create_product_category(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION create_storage_location(TEXT, TEXT, TEXT, TEXT, TEXT, INT, INT, NUMERIC) TO authenticated;

-- =====================================================
-- 6. INSERT SYSTEM DEFAULTS
-- =====================================================

INSERT INTO product_categories (code, name, name_th, sort_order)
VALUES 
  ('UNCATEGORIZED', 'Uncategorized', 'ไม่มีหมวดหมู่', 0),
  ('ELECTRONICS', 'Electronics', 'อิเล็กทรอนิกส์', 1),
  ('TOOLS', 'Tools', 'เครื่องมือ', 2),
  ('SUPPLIES', 'Supplies', 'อุปกรณ์', 3),
  ('FOOD', 'Food', 'อาหาร', 4),
  ('BEVERAGE', 'Beverage', 'เครื่องดื่ม', 5)
ON CONFLICT (code) DO NOTHING;

INSERT INTO storage_locations (code, name, name_th, zone, sort_order)
VALUES 
  ('LOC-A1', 'Zone A - Shelf 1', 'เขต A - ชั้นที่ 1', 'A', 0),
  ('LOC-A2', 'Zone A - Shelf 2', 'เขต A - ชั้นที่ 2', 'A', 1),
  ('LOC-B1', 'Zone B - Shelf 1', 'เขต B - ชั้นที่ 1', 'B', 2),
  ('LOC-B2', 'Zone B - Shelf 2', 'เขต B - ชั้นที่ 2', 'B', 3),
  ('STORAGE', 'Storage Room', 'ห้องเก็บของ', 'Storage', 4)
ON CONFLICT (code) DO NOTHING;

-- =====================================================
-- 7. UPDATE TIMESTAMPS
-- =====================================================

CREATE OR REPLACE TRIGGER update_product_categories_timestamp
  BEFORE UPDATE ON product_categories
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE OR REPLACE TRIGGER update_storage_locations_timestamp
  BEFORE UPDATE ON storage_locations
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

COMMIT;

COMMENT ON TABLE product_categories IS 'Product categories for central warehouse stock';
COMMENT ON TABLE storage_locations IS 'Physical storage locations in warehouse';
