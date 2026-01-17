-- =====================================================
-- Fix Stores RLS (Remove Recursive Query)
-- =====================================================
-- This removes recursive queries that cause 500 errors

-- Drop existing policies
DROP POLICY IF EXISTS "Anyone can read active stores" ON stores;
DROP POLICY IF EXISTS "Superadmin can read all stores" ON stores;
DROP POLICY IF EXISTS "Superadmin can insert stores" ON stores;
DROP POLICY IF EXISTS "Superadmin can update stores" ON stores;
DROP POLICY IF EXISTS "Superadmin can delete stores" ON stores;

-- Allow anyone to read active stores (for kiosk/customer)
CREATE POLICY "Public can read active stores"
  ON stores FOR SELECT
  USING (is_active = true);

-- Allow authenticated users to read all stores
-- (needed for admin panel and staff to see their store)
CREATE POLICY "Authenticated can read all stores"
  ON stores FOR SELECT
  USING (auth.role() = 'authenticated');

-- Allow authenticated users to manage stores
-- (we'll check role in application layer)
CREATE POLICY "Authenticated can insert stores"
  ON stores FOR INSERT
  WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Authenticated can update stores"
  ON stores FOR UPDATE
  USING (auth.role() = 'authenticated');

CREATE POLICY "Authenticated can delete stores"
  ON stores FOR DELETE
  USING (auth.role() = 'authenticated');
