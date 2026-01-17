-- Temporary Migration: More permissive policies for debugging
-- Date: 2026-01-08
-- Purpose: Allow debugging of RLS issues - remove this once issue is identified

-- Drop all existing policies
DROP POLICY IF EXISTS "Admin can manage store options" ON store_product_options;
DROP POLICY IF EXISTS "Store staff can manage store product options" ON store_product_options;
DROP POLICY IF EXISTS "Super admins can manage all store product options" ON store_product_options;
DROP POLICY IF EXISTS "Anyone can read active store product options" ON store_product_options;

DROP POLICY IF EXISTS "Anyone can read store option values" ON store_product_option_values;
DROP POLICY IF EXISTS "Store staff can manage store product option values" ON store_product_option_values;
DROP POLICY IF EXISTS "Super admins can manage all store product option values" ON store_product_option_values;
DROP POLICY IF EXISTS "Anyone can read available store product option values" ON store_product_option_values;

-- TEMPORARY: Allow all authenticated users to manage options (for debugging)
CREATE POLICY "Authenticated users can manage store product options (TEMP)"
  ON store_product_options FOR ALL
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can manage store product option values (TEMP)"
  ON store_product_option_values FOR ALL
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- Add comment explaining this is temporary
COMMENT ON POLICY "Authenticated users can manage store product options (TEMP)" ON store_product_options 
IS 'TEMPORARY DEBUG POLICY - Replace with proper store-based RLS once issue is identified';

COMMENT ON POLICY "Authenticated users can manage store product option values (TEMP)" ON store_product_option_values 
IS 'TEMPORARY DEBUG POLICY - Replace with proper store-based RLS once issue is identified';
