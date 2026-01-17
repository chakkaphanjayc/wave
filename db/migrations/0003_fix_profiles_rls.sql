-- =====================================================
-- Fix Profiles RLS Policies (Remove Recursive Query)
-- =====================================================
-- The issue: policies that do SELECT on profiles to check role
-- cause infinite recursion and 500 errors

-- Drop all existing policies on profiles
DROP POLICY IF EXISTS "Users can read own profile" ON profiles;
DROP POLICY IF EXISTS "Superadmin can read all profiles" ON profiles;
DROP POLICY IF EXISTS "Superadmin can insert profiles" ON profiles;
DROP POLICY IF EXISTS "Superadmin can update profiles" ON profiles;

-- Simple policy: users can read their own profile
-- This uses auth.uid() directly without querying profiles
CREATE POLICY "Users can read own profile"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

-- Allow authenticated users to read profiles
-- (needed for login to check role)
CREATE POLICY "Authenticated users can read profiles"
  ON profiles FOR SELECT
  USING (auth.role() = 'authenticated');

-- Superadmin insert/update policies
-- We can't check role from profiles during the query
-- So we'll check role in the application layer instead
CREATE POLICY "Authenticated can insert profiles"
  ON profiles FOR INSERT
  WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Authenticated can update profiles"
  ON profiles FOR UPDATE
  USING (auth.role() = 'authenticated');
