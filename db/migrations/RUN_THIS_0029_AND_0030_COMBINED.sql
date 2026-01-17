-- =====================================================
-- Combined Migration: 0029 + 0030
-- Run this in Supabase SQL Editor
-- =====================================================

-- ===== MIGRATION 0029: Remove Master Ingredients =====
BEGIN;

-- Drop ingredient_id from central_stock
ALTER TABLE central_stock DROP COLUMN IF EXISTS ingredient_id CASCADE;

-- Drop ingredient_id from stock_requests
ALTER TABLE stock_requests DROP COLUMN IF EXISTS ingredient_id CASCADE;

-- Skipping NOT NULL enforcement on product_id to avoid failures
-- when existing rows have NULLs; 0030 explicitly allows NULLs again.

-- Drop old ingredient-related functions
DROP FUNCTION IF EXISTS init_central_stock_for_ingredient(UUID, NUMERIC, UUID, NUMERIC, NUMERIC, NUMERIC);
DROP FUNCTION IF EXISTS create_stock_request(UUID, TEXT, UUID, UUID, NUMERIC);
DROP FUNCTION IF EXISTS create_stock_request(UUID, TEXT, UUID, INTEGER, NUMERIC);
DROP FUNCTION IF EXISTS create_stock_request(UUID, TEXT, INTEGER, UUID, NUMERIC);
DROP FUNCTION IF EXISTS create_stock_request(UUID, TEXT, INTEGER, INTEGER, NUMERIC);
DROP FUNCTION IF EXISTS transfer_to_store_from_central(UUID, UUID, UUID, NUMERIC, TEXT);
DROP FUNCTION IF EXISTS transfer_to_store_from_central(UUID, UUID, INTEGER, NUMERIC, TEXT);
DROP FUNCTION IF EXISTS transfer_to_store_from_central(UUID, INTEGER, UUID, NUMERIC, TEXT);
DROP FUNCTION IF EXISTS transfer_to_store_from_central(UUID, INTEGER, INTEGER, NUMERIC, TEXT);
DROP FUNCTION IF EXISTS receive_stock(UUID, UUID, UUID);
DROP FUNCTION IF EXISTS receive_stock(UUID, UUID, INTEGER);
DROP FUNCTION IF EXISTS receive_stock(UUID, INTEGER, UUID);
DROP FUNCTION IF EXISTS receive_stock(UUID, INTEGER, INTEGER);

-- Recreate create_stock_request for product-only
CREATE OR REPLACE FUNCTION create_stock_request(
  p_store_id UUID,
  p_request_type TEXT,
  p_product_id UUID,
  p_quantity NUMERIC
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_request_id UUID;
BEGIN
  INSERT INTO stock_requests (
    store_id,
    request_type,
    product_id,
    quantity,
    status
  ) VALUES (
    p_store_id,
    p_request_type,
    p_product_id,
    p_quantity,
    'pending'
  )
  RETURNING id INTO v_request_id;

  RETURN v_request_id;
END;
$$;

-- Recreate transfer_to_store_from_central for product-only
CREATE OR REPLACE FUNCTION transfer_to_store_from_central(
  p_central_stock_id UUID,
  p_store_id UUID,
  p_quantity NUMERIC,
  p_notes TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_product_id UUID;
  v_unit_id UUID;
  v_current_stock NUMERIC;
BEGIN
  SELECT product_id, unit_id, quantity_in_stock
  INTO v_product_id, v_unit_id, v_current_stock
  FROM central_stock
  WHERE id = p_central_stock_id;

  IF v_current_stock < p_quantity THEN
    RAISE EXCEPTION 'Insufficient stock in central warehouse';
  END IF;

  PERFORM update_central_stock(
    p_central_stock_id,
    -p_quantity,
    'transfer_out',
    'Transferred to store: ' || COALESCE(p_notes, '')
  );

  INSERT INTO product_stock (store_id, product_id, quantity, unit_id)
  VALUES (p_store_id, v_product_id, p_quantity, v_unit_id)
  ON CONFLICT (store_id, product_id) 
  DO UPDATE SET 
    quantity = product_stock.quantity + p_quantity,
    updated_at = NOW();

  RETURN TRUE;
END;
$$;

-- Recreate receive_stock for product-only
CREATE OR REPLACE FUNCTION receive_stock(
  p_request_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_request stock_requests;
  v_central_stock_id UUID;
BEGIN
  SELECT * INTO v_request
  FROM stock_requests
  WHERE id = p_request_id AND status = 'approved';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Stock request not found or not approved';
  END IF;

  SELECT id INTO v_central_stock_id
  FROM central_stock
  WHERE product_id = v_request.product_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product not found in central stock';
  END IF;

  PERFORM transfer_to_store_from_central(
    v_central_stock_id,
    v_request.store_id,
    v_request.quantity,
    'Stock request #' || v_request.id::TEXT
  );

  UPDATE stock_requests
  SET 
    status = 'received',
    received_at = NOW(),
    updated_at = NOW()
  WHERE id = p_request_id;

  RETURN TRUE;
END;
$$;

COMMIT;

-- ===== MIGRATION 0030: Central Stock Standalone =====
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

-- Check constraint: must have product_id OR item_name
ALTER TABLE central_stock DROP CONSTRAINT IF EXISTS central_stock_item_identifier;
ALTER TABLE central_stock ADD CONSTRAINT central_stock_item_identifier 
  CHECK (product_id IS NOT NULL OR item_name IS NOT NULL);

-- Create suppliers table
CREATE TABLE IF NOT EXISTS suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  name_th TEXT,
  contact_person TEXT,
  email TEXT,
  phone TEXT,
  address TEXT,
  tax_id TEXT,
  payment_terms TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add foreign key
ALTER TABLE central_stock DROP CONSTRAINT IF EXISTS central_stock_last_supplier_id_fkey;
ALTER TABLE central_stock ADD CONSTRAINT central_stock_last_supplier_id_fkey 
  FOREIGN KEY (last_supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_central_stock_item_name ON central_stock(item_name);
CREATE INDEX IF NOT EXISTS idx_central_stock_item_sku ON central_stock(item_sku);
CREATE INDEX IF NOT EXISTS idx_central_stock_barcode ON central_stock(barcode);
CREATE INDEX IF NOT EXISTS idx_central_stock_category ON central_stock(category);
CREATE INDEX IF NOT EXISTS idx_central_stock_expiry_date ON central_stock(expiry_date);
CREATE INDEX IF NOT EXISTS idx_central_stock_supplier ON central_stock(last_supplier_id);
CREATE INDEX IF NOT EXISTS idx_suppliers_name ON suppliers(name);

-- Update trigger for suppliers
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_suppliers_updated_at ON suppliers;
CREATE TRIGGER update_suppliers_updated_at
  BEFORE UPDATE ON suppliers
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- RLS for suppliers
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow read suppliers for authenticated users" ON suppliers;
CREATE POLICY "Allow read suppliers for authenticated users" ON suppliers
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow insert suppliers for admins" ON suppliers;
CREATE POLICY "Allow insert suppliers for admins" ON suppliers
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND (profiles.permissions->>'admin')::boolean = true
    )
  );

DROP POLICY IF EXISTS "Allow update suppliers for admins" ON suppliers;
CREATE POLICY "Allow update suppliers for admins" ON suppliers
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND (profiles.permissions->>'admin')::boolean = true
    )
  );

-- Function: init_central_stock_for_custom_item
CREATE OR REPLACE FUNCTION init_central_stock_for_custom_item(
  p_item_name TEXT,
  p_item_name_th TEXT DEFAULT NULL,
  p_item_sku TEXT DEFAULT NULL,
  p_category TEXT DEFAULT NULL,
  p_barcode TEXT DEFAULT NULL,
  p_location TEXT DEFAULT NULL,
  p_initial_quantity NUMERIC DEFAULT 0,
  p_unit_id UUID DEFAULT NULL,
  p_min_quantity NUMERIC DEFAULT 0,
  p_reorder_point NUMERIC DEFAULT 0,
  p_max_quantity NUMERIC DEFAULT 0,
  p_unit_cost NUMERIC DEFAULT NULL,
  p_supplier_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_stock_id UUID;
BEGIN
  INSERT INTO central_stock (
    product_id,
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
    NULL,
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

  IF p_initial_quantity > 0 THEN
    INSERT INTO central_stock_movements (
      central_stock_id,
      quantity_change,
      quantity_after,
      movement_type,
      notes
    ) VALUES (
      v_stock_id,
      p_initial_quantity,
      p_initial_quantity,
      'initial_stock',
      'Initial stock setup for custom item'
    );
  END IF;

  RETURN v_stock_id;
END;
$$;

-- Function: create_measurement_unit
CREATE OR REPLACE FUNCTION create_measurement_unit(
  p_name TEXT,
  p_name_th TEXT DEFAULT NULL,
  p_abbreviation TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_unit_id UUID;
  v_sort_order INT;
BEGIN
  -- Check for duplicates
  IF EXISTS (
    SELECT 1 FROM measurement_units 
    WHERE LOWER(name) = LOWER(p_name) 
    OR (p_abbreviation IS NOT NULL AND LOWER(abbreviation) = LOWER(p_abbreviation))
  ) THEN
    RAISE EXCEPTION 'Unit with this name or abbreviation already exists';
  END IF;

  -- Get next sort order
  SELECT COALESCE(MAX(sort_order), 0) + 1 INTO v_sort_order
  FROM measurement_units;

  INSERT INTO measurement_units (
    name,
    name_th,
    abbreviation,
    sort_order
  ) VALUES (
    p_name,
    p_name_th,
    p_abbreviation,
    v_sort_order
  )
  RETURNING id INTO v_unit_id;

  RETURN v_unit_id;
END;
$$;

COMMIT;

-- =====================================================
-- Migration Complete!
-- =====================================================
