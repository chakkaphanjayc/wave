-- =====================================================
-- Migration: Fix Central Stock RLS and Load Issues
-- Version: 0034
-- Description: Ensure central_stock RLS allows admin/super_admin reads,
--              and fix relation names to avoid ambiguity.
-- =====================================================

BEGIN;

-- =====================================================
-- Drop old RLS policies and recreate them
-- =====================================================

DROP POLICY IF EXISTS "Admins can manage central stock" ON central_stock;
DROP POLICY IF EXISTS "Admins can manage central movements" ON central_stock_movements;

-- New policy: allow admin AND super_admin to read central_stock
CREATE POLICY "Admins can read central stock" ON central_stock
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() 
      AND role IN ('admin', 'super_admin')
    )
  );

-- Policy for insert/update/delete
CREATE POLICY "Admins can write central stock" ON central_stock
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() 
      AND role IN ('admin', 'super_admin')
    )
  );

-- Similar for movements
CREATE POLICY "Admins can read central movements" ON central_stock_movements
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() 
      AND role IN ('admin', 'super_admin')
    )
  );

CREATE POLICY "Admins can write central movements" ON central_stock_movements
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() 
      AND role IN ('admin', 'super_admin')
    )
  );

-- =====================================================
-- Ensure suppliers RLS allows authenticated users to see list
-- =====================================================

DROP POLICY IF EXISTS "Authenticated can view suppliers" ON suppliers;

CREATE POLICY "All can read suppliers" ON suppliers
  FOR SELECT
  USING (true);

CREATE POLICY "Admins can manage suppliers" ON suppliers
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() 
      AND role IN ('admin', 'super_admin')
    )
  );

-- =====================================================
-- Ensure measurement_units is readable by all
-- =====================================================

DROP POLICY IF EXISTS "measurement_units_select" ON measurement_units;

CREATE POLICY "All can read measurement units" ON measurement_units
  FOR SELECT
  USING (true);

-- Allow admins to insert/update units
DROP POLICY IF EXISTS "measurement_units_insert" ON measurement_units;
DROP POLICY IF EXISTS "measurement_units_update" ON measurement_units;

CREATE POLICY "Admins can manage measurement units" ON measurement_units
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() 
      AND role IN ('admin', 'super_admin')
    )
  );

COMMIT;

-- =====================================================
-- COMMENTS
-- =====================================================

COMMENT ON POLICY "Admins can read central stock" ON central_stock IS 'Allow admin/super_admin to read central stock';
COMMENT ON POLICY "Admins can write central stock" ON central_stock IS 'Allow admin/super_admin to write central stock';
COMMENT ON POLICY "All can read suppliers" ON suppliers IS 'Allow authenticated users to view all suppliers';
COMMENT ON POLICY "All can read measurement units" ON measurement_units IS 'Allow all users to view measurement units';
