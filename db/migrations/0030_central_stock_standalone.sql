-- =====================================================
-- Migration: Central Stock Standalone System
-- Version: 0030
-- Description: Make central_stock independent with direct item entry (no product dependency)
-- =====================================================

BEGIN;

-- Add standalone fields to central_stock
ALTER TABLE central_stock DROP CONSTRAINT IF EXISTS central_stock_product_required;
ALTER TABLE central_stock ALTER COLUMN product_id DROP NOT NULL;
ALTER TABLE central_stock ADD COLUMN IF NOT EXISTS item_name TEXT;
ALTER TABLE central_stock ADD COLUMN IF NOT EXISTS item_name_th TEXT;
ALTER TABLE central_stock ADD COLUMN IF NOT EXISTS item_sku TEXT;
ALTER TABLE central_stock ADD COLUMN IF NOT EXISTS category TEXT;
ALTER TABLE central_stock ADD COLUMN IF NOT EXISTS barcode TEXT;
ALTER TABLE central_stock ADD COLUMN IF NOT EXISTS batch_number TEXT;
ALTER TABLE central_stock ADD COLUMN IF NOT EXISTS expiry_date DATE;
ALTER TABLE central_stock ADD COLUMN IF NOT EXISTS location TEXT;
ALTER TABLE central_stock ADD COLUMN IF NOT EXISTS unit_cost NUMERIC(10, 2);
ALTER TABLE central_stock ADD COLUMN IF NOT EXISTS last_supplier_id UUID;

-- Constraint: must have either product_id OR item_name
ALTER TABLE central_stock ADD CONSTRAINT check_product_or_custom_name CHECK (
  product_id IS NOT NULL OR (item_name IS NOT NULL AND item_name <> '')
);

-- Create suppliers table
CREATE TABLE IF NOT EXISTS suppliers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  name_th TEXT,
  contact_person TEXT,
  email TEXT,
  phone TEXT,
  address TEXT,
  tax_id TEXT,
  payment_terms TEXT,
  notes TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_suppliers_active ON suppliers(is_active);
CREATE INDEX IF NOT EXISTS idx_suppliers_name ON suppliers(name);

-- Add foreign key to central_stock
ALTER TABLE central_stock ADD CONSTRAINT fk_central_stock_supplier 
  FOREIGN KEY (last_supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL;

-- Update indexes
CREATE INDEX IF NOT EXISTS idx_central_stock_item_name ON central_stock(item_name);
CREATE INDEX IF NOT EXISTS idx_central_stock_sku ON central_stock(item_sku);
CREATE INDEX IF NOT EXISTS idx_central_stock_barcode ON central_stock(barcode);
CREATE INDEX IF NOT EXISTS idx_central_stock_category ON central_stock(category);
CREATE INDEX IF NOT EXISTS idx_central_stock_expiry ON central_stock(expiry_date);

-- RLS for suppliers
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view suppliers"
  ON suppliers FOR SELECT
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

CREATE POLICY "Admins can insert suppliers"
  ON suppliers FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

CREATE POLICY "Admins can update suppliers"
  ON suppliers FOR UPDATE
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

-- Function: Initialize central stock for custom item (no product reference)
CREATE OR REPLACE FUNCTION init_central_stock_for_custom_item(
  p_item_name TEXT,
  p_item_name_th TEXT DEFAULT NULL,
  p_item_sku TEXT DEFAULT NULL,
  p_category TEXT DEFAULT NULL,
  p_initial_quantity NUMERIC DEFAULT 0,
  p_unit_id UUID DEFAULT NULL,
  p_min_quantity NUMERIC DEFAULT 100,
  p_reorder_point NUMERIC DEFAULT 200,
  p_max_quantity NUMERIC DEFAULT 1000,
  p_unit_cost NUMERIC DEFAULT NULL,
  p_supplier_id UUID DEFAULT NULL,
  p_barcode TEXT DEFAULT NULL,
  p_location TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_stock_id UUID;
BEGIN
  IF p_item_name IS NULL OR p_item_name = '' THEN
    RAISE EXCEPTION 'Item name is required';
  END IF;

  INSERT INTO central_stock (
    item_name,
    item_name_th,
    item_sku,
    category,
    barcode,
    location,
    quantity_in_stock,
    unit_id,
    minimum_quantity,
    reorder_point,
    maximum_quantity,
    unit_cost,
    last_supplier_id
  ) VALUES (
    p_item_name,
    p_item_name_th,
    p_item_sku,
    p_category,
    p_barcode,
    p_location,
    p_initial_quantity,
    p_unit_id,
    p_min_quantity,
    p_reorder_point,
    p_max_quantity,
    p_unit_cost,
    p_supplier_id
  )
  RETURNING id INTO v_stock_id;

  -- Record initial movement if quantity > 0
  IF p_initial_quantity > 0 THEN
    INSERT INTO central_stock_movements (
      central_stock_id,
      quantity_change,
      quantity_after,
      movement_type,
      notes,
      performed_by
    ) VALUES (
      v_stock_id,
      p_initial_quantity,
      p_initial_quantity,
      'purchase',
      'Initial stock setup',
      auth.uid()
    );
  END IF;

  RETURN v_stock_id;
END;
$$;

-- Function: Create or update measurement unit
CREATE OR REPLACE FUNCTION create_measurement_unit(
  p_name TEXT,
  p_name_th TEXT DEFAULT NULL,
  p_abbreviation TEXT DEFAULT NULL,
  p_unit_type TEXT DEFAULT 'quantity',
  p_sort_order INT DEFAULT 999
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_unit_id UUID;
BEGIN
  IF p_name IS NULL OR p_name = '' THEN
    RAISE EXCEPTION 'Unit name is required';
  END IF;

  -- Check if exists
  SELECT id INTO v_unit_id
  FROM measurement_units
  WHERE LOWER(name) = LOWER(p_name)
     OR (p_abbreviation IS NOT NULL AND LOWER(abbreviation) = LOWER(p_abbreviation));

  IF v_unit_id IS NOT NULL THEN
    -- Update existing
    UPDATE measurement_units
    SET 
      name_th = COALESCE(p_name_th, name_th),
      abbreviation = COALESCE(p_abbreviation, abbreviation),
      unit_type = COALESCE(p_unit_type, unit_type),
      updated_at = now()
    WHERE id = v_unit_id;
  ELSE
    -- Insert new
    INSERT INTO measurement_units (
      name,
      name_th,
      abbreviation,
      unit_type,
      sort_order,
      is_active
    ) VALUES (
      p_name,
      p_name_th,
      p_abbreviation,
      p_unit_type,
      p_sort_order,
      true
    )
    RETURNING id INTO v_unit_id;
  END IF;

  RETURN v_unit_id;
END;
$$;

-- Update trigger
CREATE OR REPLACE FUNCTION update_suppliers_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_suppliers_timestamp
BEFORE UPDATE ON suppliers
FOR EACH ROW
EXECUTE FUNCTION update_suppliers_timestamp();

-- Comments
COMMENT ON TABLE suppliers IS 'Supplier/vendor management for central warehouse';
COMMENT ON FUNCTION init_central_stock_for_custom_item IS 'Initialize central stock for custom item (no product reference needed)';
COMMENT ON FUNCTION create_measurement_unit IS 'Create or update measurement unit with duplicate check';

COMMIT;
