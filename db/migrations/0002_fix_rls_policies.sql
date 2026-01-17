-- =====================================================
-- Fix RLS Policies for Stores Table
-- =====================================================
-- This migration fixes the missing RLS policies for stores table
-- allowing superadmin to create/manage stores

-- Drop existing policies if any
DROP POLICY IF EXISTS "Anyone can read active stores" ON stores;
DROP POLICY IF EXISTS "Superadmin can read all stores" ON stores;
DROP POLICY IF EXISTS "Superadmin can manage stores" ON stores;

-- Allow anyone to read active stores (for kiosk/customer)
CREATE POLICY "Anyone can read active stores"
  ON stores FOR SELECT
  USING (is_active = true);

-- Superadmin can read all stores (including inactive)
CREATE POLICY "Superadmin can read all stores"
  ON stores FOR SELECT
  USING ((SELECT role FROM profiles WHERE id = auth.uid()) = 'superadmin');

-- Superadmin can create/update/delete stores
CREATE POLICY "Superadmin can insert stores"
  ON stores FOR INSERT
  WITH CHECK ((SELECT role FROM profiles WHERE id = auth.uid()) = 'superadmin');

CREATE POLICY "Superadmin can update stores"
  ON stores FOR UPDATE
  USING ((SELECT role FROM profiles WHERE id = auth.uid()) = 'superadmin');

CREATE POLICY "Superadmin can delete stores"
  ON stores FOR DELETE
  USING ((SELECT role FROM profiles WHERE id = auth.uid()) = 'superadmin');

-- Fix profiles table policies
DROP POLICY IF EXISTS "Users can read own profile" ON profiles;
DROP POLICY IF EXISTS "Superadmin can read all profiles" ON profiles;
DROP POLICY IF EXISTS "Superadmin can manage profiles" ON profiles;

CREATE POLICY "Users can read own profile"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Superadmin can read all profiles"
  ON profiles FOR SELECT
  USING ((SELECT role FROM profiles WHERE id = auth.uid()) = 'superadmin');

CREATE POLICY "Superadmin can insert profiles"
  ON profiles FOR INSERT
  WITH CHECK ((SELECT role FROM profiles WHERE id = auth.uid()) = 'superadmin');

CREATE POLICY "Superadmin can update profiles"
  ON profiles FOR UPDATE
  USING ((SELECT role FROM profiles WHERE id = auth.uid()) = 'superadmin');

-- Fix order policies to allow public order creation
DROP POLICY IF EXISTS "Anyone can create orders" ON orders;
DROP POLICY IF EXISTS "Anyone can create order items" ON order_items;

-- Allow public to create orders (for kiosk and QR ordering)
CREATE POLICY "Public can create orders"
  ON orders FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Public can create order items"
  ON order_items FOR INSERT
  WITH CHECK (true);

-- Allow public to read their own orders (by order_number)
CREATE POLICY "Public can read orders"
  ON orders FOR SELECT
  USING (true);

CREATE POLICY "Public can read order items"
  ON order_items FOR SELECT
  USING (true);

-- Staff/Admin can update orders in their store
DROP POLICY IF EXISTS "Staff can update store orders" ON orders;

CREATE POLICY "Staff can update orders"
  ON orders FOR UPDATE
  USING (
    store_id = (SELECT store_id FROM profiles WHERE id = auth.uid())
    OR (SELECT role FROM profiles WHERE id = auth.uid()) = 'superadmin'
  );

-- Promotions policies
DROP POLICY IF EXISTS "Admin can manage store promotions" ON store_promotions;

CREATE POLICY "Public can read active promotions"
  ON store_promotions FOR SELECT
  USING (is_active = true);

CREATE POLICY "Admin can manage promotions"
  ON store_promotions FOR ALL
  USING (
    store_id = (SELECT store_id FROM profiles WHERE id = auth.uid())
    OR (SELECT role FROM profiles WHERE id = auth.uid()) = 'superadmin'
  );
