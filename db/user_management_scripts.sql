-- ============================================
-- สคริปต์สำหรับจัดการ User และ Profile
-- Date: 2025-12-27
-- ============================================

-- ============================================
-- 0. แก้ไข Constraint (รันก่อนทุกอย่าง!)
-- ============================================
-- ลบ constraint เก่าที่อาจมีปัญหา
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_role_check;

-- สร้าง constraint ใหม่ที่ถูกต้อง
ALTER TABLE profiles ADD CONSTRAINT profiles_role_check 
  CHECK (role IN ('super_admin', 'manager', 'staff'));

-- เช็คว่า constraint ทำงานหรือไม่
SELECT conname, pg_get_constraintdef(oid) 
FROM pg_constraint 
WHERE conrelid = 'profiles'::regclass 
AND conname = 'profiles_role_check';


-- ============================================
-- 1. สร้าง Trigger สำหรับสร้าง Profile อัตโนมัติ
-- ============================================
-- Function ที่จะถูกเรียกเมื่อมี user ใหม่
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role, is_active)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'full_name',
    'staff', -- role เริ่มต้นเป็น staff
    TRUE
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop trigger เก่าถ้ามี
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- สร้าง Trigger ใหม่
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();


-- ============================================
-- 2. อัพเดต User ที่มีอยู่แล้วให้เป็น Super Admin
-- ============================================
-- แทนที่ 'your-email@example.com' ด้วยอีเมลจริงของคุณ
UPDATE profiles 
SET role = 'super_admin',
    is_active = TRUE
WHERE email = 'your-email@example.com';


-- ============================================
-- 3. สร้าง Profile สำหรับ User ที่มีอยู่แล้ว (ถ้ายังไม่มี Profile)
-- ============================================
-- สคริปต์นี้จะสร้าง profile ให้กับ user ทุกคนใน auth.users ที่ยังไม่มี profile
INSERT INTO public.profiles (id, email, full_name, role, is_active)
SELECT 
  au.id,
  au.email,
  au.raw_user_meta_data->>'full_name',
  'staff', -- role เริ่มต้น
  TRUE
FROM auth.users au
LEFT JOIN public.profiles p ON p.id = au.id
WHERE p.id IS NULL;


-- ============================================
-- 4. ตรวจสอบและแสดง Super Admin ทั้งหมด
-- ============================================
SELECT 
  id,
  email,
  full_name,
  role,
  is_active,
  created_at,
  last_active
FROM profiles
WHERE role = 'super_admin'
ORDER BY created_at DESC;


-- ============================================
-- 5. เพิ่ม Super Admin ด้วย Email (วิธีง่าย)
-- ============================================
-- แทนที่ email ด้วยอีเมลที่ต้องการเลื่อนเป็น super admin
-- UPDATE profiles 
-- SET role = 'super_admin'
-- WHERE email IN (
--   'admin@wave.com',
--   'boss@wave.com'
-- );


-- ============================================
-- 6. เพิ่ม Super Admin ด้วย User ID
-- ============================================
-- UPDATE profiles 
-- SET role = 'super_admin'
-- WHERE id = 'user-uuid-here';


-- ============================================
-- 7. เช็คว่ามี Profile หรือยัง
-- ============================================
SELECT 
  au.id,
  au.email,
  au.created_at as user_created,
  p.id as profile_id,
  p.role,
  CASE 
    WHEN p.id IS NULL THEN '❌ No Profile'
    ELSE '✅ Has Profile'
  END as status
FROM auth.users au
LEFT JOIN profiles p ON p.id = au.id
ORDER BY au.created_at DESC;


-- ============================================
-- 8. สร้าง Profile Manual (กรณีจำเป็น)
-- ============================================
-- INSERT INTO profiles (id, email, full_name, role, is_active)
-- VALUES (
--   'user-uuid-from-auth-users',
--   'user@example.com',
--   'Full Name',
--   'super_admin',
--   TRUE
-- );


-- ============================================
-- 9. ลบ User และ Profile (ระวัง!)
-- ============================================
-- DELETE FROM profiles WHERE email = 'user-to-delete@example.com';
-- -- จากนั้นไปลบใน Supabase Dashboard -> Authentication -> Users


-- ============================================
-- 10. Reset Role ทุกคนเป็น Staff (ระวัง!)
-- ============================================
-- UPDATE profiles SET role = 'staff' WHERE role != 'super_admin';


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

-- Drop policies เก่าทั้งหมด
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
DROP POLICY IF EXISTS "Super admins can view all profiles" ON profiles;
DROP POLICY IF EXISTS "Super admins can update all profiles" ON profiles;
DROP POLICY IF EXISTS "Users can update own last_active" ON profiles;

-- สร้าง policies ใหม่
CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Super admins can view all profiles"
  ON profiles FOR SELECT
  USING (public.get_my_role() = 'super_admin');

CREATE POLICY "Super admins can update all profiles"
  ON profiles FOR UPDATE
  USING (public.get_my_role() = 'super_admin');

CREATE POLICY "Users can update own last_active"
  ON profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);