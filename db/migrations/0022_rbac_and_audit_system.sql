-- RBAC and Audit System Migration
-- Run this in Supabase SQL Editor
-- Date: 2026-01-04

-- =====================================================
-- AUDIT LOGS TABLE
-- =====================================================

-- Drop existing table if it exists (clean slate)
DROP TABLE IF EXISTS audit_logs CASCADE;

-- Create audit_logs table
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  user_email TEXT,
  store_id UUID REFERENCES stores(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT,
  entity_id UUID,
  changes JSONB,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_store_id ON audit_logs(store_id);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);
CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id);

-- Add comments
COMMENT ON TABLE audit_logs IS 'Audit trail for all system actions';
COMMENT ON COLUMN audit_logs.action IS 'Action performed (e.g., user.create, order.update, inventory.stock_update)';
COMMENT ON COLUMN audit_logs.entity_type IS 'Type of entity affected (e.g., user, order, product)';
COMMENT ON COLUMN audit_logs.entity_id IS 'ID of the affected entity';
COMMENT ON COLUMN audit_logs.changes IS 'JSON object containing before/after values';

-- =====================================================
-- PERMISSIONS STRUCTURE DOCUMENTATION
-- =====================================================

-- The profiles.permissions JSONB field should follow this structure:
-- {
--   "admin_access": false,
--   "store_features": {
--     "view_orders": true,
--     "manage_orders": false,
--     "view_inventory": true,
--     "manage_inventory": false,
--     "view_menu": true,
--     "manage_menu": false,
--     "view_staff": true,
--     "manage_staff": false,
--     "view_reports": false
--   }
-- }

-- Update existing profiles to have default permissions structure
UPDATE profiles 
SET permissions = CASE 
  WHEN role = 'super_admin' THEN '{
    "admin_access": true,
    "store_features": {
      "view_orders": true,
      "manage_orders": true,
      "view_inventory": true,
      "manage_inventory": true,
      "view_menu": true,
      "manage_menu": true,
      "view_staff": true,
      "manage_staff": true,
      "view_reports": true
    }
  }'::jsonb
  WHEN role = 'manager' THEN '{
    "admin_access": false,
    "store_features": {
      "view_orders": true,
      "manage_orders": true,
      "view_inventory": true,
      "manage_inventory": true,
      "view_menu": true,
      "manage_menu": true,
      "view_staff": true,
      "manage_staff": true,
      "view_reports": true
    }
  }'::jsonb
  WHEN role = 'staff' THEN '{
    "admin_access": false,
    "store_features": {
      "view_orders": true,
      "manage_orders": false,
      "view_inventory": true,
      "manage_inventory": false,
      "view_menu": true,
      "manage_menu": false,
      "view_staff": true,
      "manage_staff": false,
      "view_reports": false
    }
  }'::jsonb
  ELSE '{}'::jsonb
END
WHERE permissions IS NULL OR permissions = '{}'::jsonb;

-- =====================================================
-- RLS POLICIES FOR AUDIT LOGS
-- =====================================================

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Super admins can view all audit logs" ON audit_logs;
DROP POLICY IF EXISTS "Managers can view store audit logs" ON audit_logs;
DROP POLICY IF EXISTS "Users can view own audit logs" ON audit_logs;

-- Super admins can view all audit logs
CREATE POLICY "Super admins can view all audit logs"
  ON audit_logs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role = 'super_admin'
    )
  );

-- Managers can view audit logs for their store
CREATE POLICY "Managers can view store audit logs"
  ON audit_logs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE profiles.id = auth.uid() 
      AND profiles.role = 'manager'
      AND profiles.store_id = audit_logs.store_id
      AND (profiles.permissions->>'admin_access')::boolean = true
    )
  );

-- Users can view their own actions
CREATE POLICY "Users can view own audit logs"
  ON audit_logs FOR SELECT
  USING (auth.uid() = user_id);

-- Only system can insert audit logs (via service role)
-- No INSERT policy needed as we'll use service role key

COMMENT ON TABLE audit_logs IS 'Audit trail - Super admins see all, managers see their store (if admin_access), users see their own';
