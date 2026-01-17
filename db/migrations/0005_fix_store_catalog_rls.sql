-- Migration: Fix store categories and products RLS + add missing columns
-- Date: 2025-01-26

-- First, add missing columns that the app expects
ALTER TABLE store_products ADD COLUMN IF NOT EXISTS custom_price DECIMAL(10,2);
ALTER TABLE store_products ADD COLUMN IF NOT EXISTS stock_count INT;

-- Drop existing restrictive policies
DROP POLICY IF EXISTS "Anyone can read store categories" ON store_categories;
DROP POLICY IF EXISTS "Admin can manage store categories" ON store_categories;
DROP POLICY IF EXISTS "Anyone can read store products" ON store_products;
DROP POLICY IF EXISTS "Admin can manage store products" ON store_products;

-- Create more permissive policies for store_categories
CREATE POLICY "Authenticated users can read all store categories"
  ON store_categories FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert store categories"
  ON store_categories FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update store categories"
  ON store_categories FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete store categories"
  ON store_categories FOR DELETE
  TO authenticated
  USING (true);

-- Create more permissive policies for store_products
CREATE POLICY "Authenticated users can read all store products"
  ON store_products FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert store products"
  ON store_products FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update store products"
  ON store_products FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete store products"
  ON store_products FOR DELETE
  TO authenticated
  USING (true);

-- Also allow anon users to read for kiosk/public ordering
CREATE POLICY "Anon can read active store categories"
  ON store_categories FOR SELECT
  TO anon
  USING (is_active = true);

CREATE POLICY "Anon can read available store products"
  ON store_products FOR SELECT
  TO anon
  USING (is_available = true);

-- Fix master_categories and master_products policies for management
DROP POLICY IF EXISTS "Anyone can read master categories" ON master_categories;
DROP POLICY IF EXISTS "Superadmin can manage master categories" ON master_categories;
DROP POLICY IF EXISTS "Anyone can read master products" ON master_products;
DROP POLICY IF EXISTS "Superadmin can manage master products" ON master_products;

CREATE POLICY "Anyone can read master categories"
  ON master_categories FOR SELECT
  USING (true);

CREATE POLICY "Authenticated can manage master categories"
  ON master_categories FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anyone can read master products"
  ON master_products FOR SELECT
  USING (true);

CREATE POLICY "Authenticated can manage master products"
  ON master_products FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);
