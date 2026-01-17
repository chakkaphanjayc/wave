-- Migration: Fix RLS policies for store_product_options
-- Date: 2026-01-08
-- Purpose: Allow store owners/managers to create and manage product options

-- Drop all existing policies to start fresh
DROP POLICY IF EXISTS "Admin can manage store options" ON store_product_options;
DROP POLICY IF EXISTS "Store staff can manage store product options" ON store_product_options;
DROP POLICY IF EXISTS "Super admins can manage all store product options" ON store_product_options;
DROP POLICY IF EXISTS "Anyone can read active store product options" ON store_product_options;

-- Create new policy matching the existing pattern from store_products
CREATE POLICY "Store staff can manage store product options"
  ON store_product_options FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM store_products sp
      WHERE sp.id = store_product_id
      AND sp.store_id = (SELECT store_id FROM profiles WHERE id = auth.uid())
    )
    AND (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'superadmin', 'staff')
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM store_products sp
      WHERE sp.id = store_product_id
      AND sp.store_id = (SELECT store_id FROM profiles WHERE id = auth.uid())
    )
    AND (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'superadmin', 'staff')
  );

-- Fix policies for store_product_option_values too

DROP POLICY IF EXISTS "Anyone can read store option values" ON store_product_option_values;
DROP POLICY IF EXISTS "Store staff can manage store product option values" ON store_product_option_values;
DROP POLICY IF EXISTS "Super admins can manage all store product option values" ON store_product_option_values;
DROP POLICY IF EXISTS "Anyone can read available store product option values" ON store_product_option_values;

CREATE POLICY "Store staff can manage store product option values"
  ON store_product_option_values FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM store_product_options spo
      JOIN store_products sp ON sp.id = spo.store_product_id
      WHERE spo.id = option_id
      AND sp.store_id = (SELECT store_id FROM profiles WHERE id = auth.uid())
    )
    AND (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'superadmin', 'staff')
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM store_product_options spo
      JOIN store_products sp ON sp.id = spo.store_product_id
      WHERE spo.id = option_id
      AND sp.store_id = (SELECT store_id FROM profiles WHERE id = auth.uid())
    )
    AND (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'superadmin', 'staff')
  );

-- Add helpful comment
COMMENT ON POLICY "Store staff can manage store product options" ON store_product_options 
IS 'Allows store staff (admin, superadmin, staff roles) to manage product options for their assigned store';

COMMENT ON POLICY "Store staff can manage store product option values" ON store_product_option_values 
IS 'Allows store staff to manage option values for products in their assigned store';
