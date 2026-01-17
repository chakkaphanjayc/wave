-- Migration: Add Shop Customization Settings
-- Description: Allow each shop to customize kiosk and staff dashboard appearance

-- Create store_settings table
CREATE TABLE IF NOT EXISTS store_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  
  -- Kiosk Settings
  kiosk_theme_color VARCHAR(7) DEFAULT '#0077b6', -- Primary color
  kiosk_logo_url TEXT,
  kiosk_welcome_message TEXT,
  kiosk_welcome_message_th TEXT,
  kiosk_show_promotions BOOLEAN DEFAULT true,
  kiosk_show_categories BOOLEAN DEFAULT true,
  
  -- Staff Dashboard Settings
  staff_theme_color VARCHAR(7) DEFAULT '#4f46e5', -- Indigo
  staff_show_order_details BOOLEAN DEFAULT true,
  staff_auto_print BOOLEAN DEFAULT false,
  staff_sound_enabled BOOLEAN DEFAULT true,
  
  -- General
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  CONSTRAINT unique_store_settings UNIQUE(store_id)
);

-- Create index
CREATE INDEX idx_store_settings_store ON store_settings(store_id);

-- Add RLS policies
ALTER TABLE store_settings ENABLE ROW LEVEL SECURITY;

-- Anyone can read store settings
CREATE POLICY "Anyone can read store settings"
  ON store_settings FOR SELECT
  USING (true);

-- Only authenticated users can update
CREATE POLICY "Authenticated users can update store settings"
  ON store_settings FOR UPDATE
  USING (auth.role() = 'authenticated');

-- Only authenticated users can insert
CREATE POLICY "Authenticated users can insert store settings"
  ON store_settings FOR INSERT
  WITH CHECK (auth.role() = 'authenticated');

-- Add trigger for updated_at
CREATE OR REPLACE FUNCTION update_store_settings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_store_settings_updated_at
  BEFORE UPDATE ON store_settings
  FOR EACH ROW
  EXECUTE FUNCTION update_store_settings_updated_at();

-- Insert default settings for existing stores
INSERT INTO store_settings (store_id)
SELECT id FROM stores
ON CONFLICT (store_id) DO NOTHING;

COMMENT ON TABLE store_settings IS 'Customization settings for each store kiosk and staff dashboard';
