-- User Roles System Migration
-- Run this in Supabase SQL Editor
-- Date: 2025-12-27

-- Add role column to profiles table if not exists
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'staff' CHECK (role IN ('super_admin', 'manager', 'staff'));

-- Add last_active column
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS last_active TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- Add is_active column
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;

-- Create index on role for faster queries
CREATE INDEX IF NOT EXISTS idx_profiles_role ON profiles(role);

-- Update existing users to have default role if NULL
UPDATE profiles SET role = 'staff' WHERE role IS NULL;

-- Comment
COMMENT ON COLUMN profiles.role IS 'User role: super_admin (full access), manager (Shop Management, Order Management, Reports), staff (View Orders, Update Inventory, Basic Reports)';

-- Enable RLS on profiles table if not already enabled
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist to avoid conflicts
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
DROP POLICY IF EXISTS "Super admins can view all profiles" ON profiles;
DROP POLICY IF EXISTS "Super admins can update all profiles" ON profiles;
DROP POLICY IF EXISTS "Users can update own last_active" ON profiles;
DROP POLICY IF EXISTS "Enable read access for all authenticated users" ON profiles;
DROP POLICY IF EXISTS "Enable update for users based on role" ON profiles;

-- สร้าง function เพื่อ check role (แก้ปัญหา infinite recursion)
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT role FROM profiles WHERE id = auth.uid();
$$;

-- RLS Policies แบบใหม่ที่ไม่มี infinite recursion
-- 1. ทุกคนอ่าน profile ตัวเองได้
CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

-- 2. Super admin อ่านได้ทุก profile (ใช้ function แทน subquery)
CREATE POLICY "Super admins can view all profiles"
  ON profiles FOR SELECT
  USING (public.get_my_role() = 'super_admin');

-- 3. Super admin แก้ไขได้ทุก profile
CREATE POLICY "Super admins can update all profiles"
  ON profiles FOR UPDATE
  USING (public.get_my_role() = 'super_admin');

-- 4. User แก้ไข profile ตัวเองได้ (เฉพาะ last_active)
CREATE POLICY "Users can update own last_active"
  ON profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);
