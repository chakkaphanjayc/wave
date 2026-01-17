-- =====================================================
-- Migration: Fix Central Stock access + Suppliers + RPCs
-- Version: 0031
-- Description: Ensure suppliers + FK exist, broaden RLS to admin/super_admin,
--              and (re)create RPCs required by admin central stock UI.
--              This script is idempotent and safe to re-run.
-- =====================================================

BEGIN;

-- Drop all overloaded function versions to avoid "not unique" errors
DROP FUNCTION IF EXISTS create_stock_request(UUID, TEXT, UUID, NUMERIC) CASCADE;
DROP FUNCTION IF EXISTS create_stock_request(UUID, TEXT, UUID, INTEGER, NUMERIC) CASCADE;
DROP FUNCTION IF EXISTS create_stock_request(UUID, TEXT, INTEGER, UUID, NUMERIC) CASCADE;
DROP FUNCTION IF EXISTS create_stock_request(UUID, TEXT, INTEGER, INTEGER, NUMERIC) CASCADE;
DROP FUNCTION IF EXISTS transfer_to_store_from_central(UUID, UUID, UUID, NUMERIC, TEXT) CASCADE;
DROP FUNCTION IF EXISTS transfer_to_store_from_central(UUID, UUID, INTEGER, NUMERIC, TEXT) CASCADE;
DROP FUNCTION IF EXISTS transfer_to_store_from_central(UUID, INTEGER, UUID, NUMERIC, TEXT) CASCADE;
DROP FUNCTION IF EXISTS transfer_to_store_from_central(UUID, INTEGER, INTEGER, NUMERIC, TEXT) CASCADE;
DROP FUNCTION IF EXISTS receive_stock(UUID, UUID, UUID) CASCADE;
DROP FUNCTION IF EXISTS receive_stock(UUID, UUID, INTEGER) CASCADE;
DROP FUNCTION IF EXISTS receive_stock(UUID, INTEGER, UUID) CASCADE;
DROP FUNCTION IF EXISTS receive_stock(UUID, INTEGER, INTEGER) CASCADE;

-- 1) Suppliers table (if missing)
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

-- 2) Central stock -> suppliers FK
ALTER TABLE central_stock DROP CONSTRAINT IF EXISTS central_stock_last_supplier_id_fkey;
ALTER TABLE central_stock
  ADD CONSTRAINT central_stock_last_supplier_id_fkey
  FOREIGN KEY (last_supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL;

-- 3) Update trigger for suppliers.updated_at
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

-- 4) RLS for suppliers (read for all authenticated; write for admin/super_admin)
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
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid()
        AND (p.role IN ('admin','super_admin')
             OR (p.permissions->>'admin')::boolean = true)
    )
  );

DROP POLICY IF EXISTS "Allow update suppliers for admins" ON suppliers;
CREATE POLICY "Allow update suppliers for admins" ON suppliers
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid()
        AND (p.role IN ('admin','super_admin')
             OR (p.permissions->>'admin')::boolean = true)
    )
  );

-- 5) Broaden central_stock and movements RLS to include super_admin
DROP POLICY IF EXISTS "Admins can view central stock" ON central_stock;
CREATE POLICY "Admins can view central stock" ON central_stock
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
    )
  );

DROP POLICY IF EXISTS "Admins can insert central stock" ON central_stock;
CREATE POLICY "Admins can insert central stock" ON central_stock
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
    )
  );

DROP POLICY IF EXISTS "Admins can update central stock" ON central_stock;
CREATE POLICY "Admins can update central stock" ON central_stock
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
    )
  );

DROP POLICY IF EXISTS "Admins can delete central stock" ON central_stock;
CREATE POLICY "Admins can delete central stock" ON central_stock
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
    )
  );

-- Movements
DROP POLICY IF EXISTS "Admins can view central movements" ON central_stock_movements;
CREATE POLICY "Admins can view central movements" ON central_stock_movements
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
    )
  );

DROP POLICY IF EXISTS "Admins can insert central movements" ON central_stock_movements;
CREATE POLICY "Admins can insert central movements" ON central_stock_movements
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
    )
  );

-- 6) RPC: init_central_stock_for_custom_item (recreate to ensure availability)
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

-- 7) RPC: create_measurement_unit (recreate)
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
  -- Check duplicates by name or abbreviation (case-insensitive)
  IF EXISTS (
    SELECT 1 FROM measurement_units 
    WHERE LOWER(name) = LOWER(p_name) 
       OR (p_abbreviation IS NOT NULL AND LOWER(abbreviation) = LOWER(p_abbreviation))
  ) THEN
    RAISE EXCEPTION 'Unit with this name or abbreviation already exists';
  END IF;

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
