-- =====================================================
-- Fix Orders RLS Policy for Public Access
-- =====================================================
-- This allows the kiosk and staff dashboard to update orders
-- without requiring authentication

-- Drop existing policies
DROP POLICY IF EXISTS "Staff can read store orders" ON orders;
DROP POLICY IF EXISTS "Staff can update store orders" ON orders;

-- Allow anyone to read orders by store_id (for kiosk/staff dashboard)
CREATE POLICY "Anyone can read orders by store"
  ON orders FOR SELECT
  USING (true);

-- Allow anyone to update orders (for staff dashboard without auth)
CREATE POLICY "Anyone can update orders"
  ON orders FOR UPDATE
  USING (true)
  WITH CHECK (true);

-- Also allow reading order items
DROP POLICY IF EXISTS "Staff can read order items" ON order_items;
CREATE POLICY "Anyone can read order items"
  ON order_items FOR SELECT
  USING (true);

-- Allow order sequences to be accessed
ALTER TABLE order_sequences ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can use order sequences" ON order_sequences;
CREATE POLICY "Anyone can use order sequences"
  ON order_sequences FOR ALL
  USING (true)
  WITH CHECK (true);
