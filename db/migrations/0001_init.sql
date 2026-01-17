-- =====================================================
-- ShopApp Database Schema for Supabase (2-Layer Architecture)
-- Version: 2.0 (Master + Store Override)
-- =====================================================
-- 
-- ARCHITECTURE:
-- Layer 1 (Master): Global catalog shared across all stores
-- Layer 2 (Store): Store-specific overrides and customizations
--
-- Inheritance Rules:
-- - Stores inherit from master catalog by default
-- - Stores can override: price, availability, images, descriptions
-- - Stores can add: promotions, store-specific products, custom options
-- =====================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =====================================================
-- LAYER 0: SYSTEM & STORES
-- =====================================================

CREATE TABLE stores (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  code TEXT UNIQUE NOT NULL, -- e.g., "SHOP01"
  address TEXT,
  phone TEXT,
  timezone TEXT DEFAULT 'Asia/Bangkok',
  currency TEXT DEFAULT 'THB',
  is_active BOOLEAN DEFAULT true,
  settings JSONB DEFAULT '{}', -- store-specific settings
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT,
  role TEXT NOT NULL DEFAULT 'staff' CHECK (role IN ('superadmin', 'admin', 'staff')),
  store_id UUID REFERENCES stores(id),
  permissions JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- =====================================================
-- LAYER 1: MASTER CATALOG (Global/Shared)
-- =====================================================

CREATE TABLE master_categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  name_th TEXT,
  description TEXT,
  image_url TEXT,
  sort_order INT DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE master_products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  master_category_id UUID REFERENCES master_categories(id),
  sku TEXT UNIQUE, -- global SKU
  name TEXT NOT NULL,
  name_th TEXT,
  description TEXT,
  description_th TEXT,
  image_url TEXT,
  base_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  cost DECIMAL(10,2), -- for margin calculation
  unit TEXT DEFAULT 'unit',
  tags TEXT[], -- searchable tags
  is_active BOOLEAN DEFAULT true,
  sort_order INT DEFAULT 0,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE master_product_options (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  master_product_id UUID REFERENCES master_products(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  name_th TEXT,
  is_required BOOLEAN DEFAULT false,
  allow_multiple BOOLEAN DEFAULT false,
  min_selections INT DEFAULT 0,
  max_selections INT,
  sort_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE master_product_option_values (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  option_id UUID REFERENCES master_product_options(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  label_th TEXT,
  price_delta DECIMAL(10,2) DEFAULT 0,
  sort_order INT DEFAULT 0,
  is_default BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- =====================================================
-- LAYER 2: STORE CATALOG (Overrides & Store-Specific)
-- =====================================================

-- Store Category Overrides (inherit from master or custom)
CREATE TABLE store_categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  master_category_id UUID REFERENCES master_categories(id), -- NULL = store-specific
  name TEXT, -- override master name
  name_th TEXT,
  description TEXT,
  image_url TEXT,
  sort_order INT DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  is_visible BOOLEAN DEFAULT true, -- hide/show in store
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(store_id, master_category_id)
);

-- Store Product Overrides (inherit from master or custom)
CREATE TABLE store_products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  master_product_id UUID REFERENCES master_products(id), -- NULL = store-specific product
  store_category_id UUID REFERENCES store_categories(id),
  
  -- Override fields (NULL = inherit from master)
  sku TEXT, -- store-specific SKU
  name TEXT,
  name_th TEXT,
  description TEXT,
  description_th TEXT,
  image_url TEXT,
  price DECIMAL(10,2), -- override price
  compare_at_price DECIMAL(10,2), -- for promotions
  cost DECIMAL(10,2),
  
  -- Store-specific fields
  stock_quantity INT DEFAULT 0,
  low_stock_threshold INT DEFAULT 5,
  is_available BOOLEAN DEFAULT true, -- out of stock, temporarily unavailable
  is_visible BOOLEAN DEFAULT true, -- hide from menu
  is_featured BOOLEAN DEFAULT false,
  
  -- Time-based availability
  available_from TIME,
  available_until TIME,
  available_days INT[], -- 0=Sun, 1=Mon, ... 6=Sat
  
  sort_order INT DEFAULT 0,
  metadata JSONB DEFAULT '{}',
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  
  UNIQUE(store_id, master_product_id)
);

-- Store Product Option Overrides
CREATE TABLE store_product_options (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  store_product_id UUID NOT NULL REFERENCES store_products(id) ON DELETE CASCADE,
  master_option_id UUID REFERENCES master_product_options(id), -- NULL = custom
  name TEXT,
  name_th TEXT,
  is_required BOOLEAN DEFAULT false,
  allow_multiple BOOLEAN DEFAULT false,
  min_selections INT DEFAULT 0,
  max_selections INT,
  sort_order INT DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE store_product_option_values (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  option_id UUID REFERENCES store_product_options(id) ON DELETE CASCADE,
  master_value_id UUID REFERENCES master_product_option_values(id), -- NULL = custom
  label TEXT,
  label_th TEXT,
  price_delta DECIMAL(10,2) DEFAULT 0,
  is_available BOOLEAN DEFAULT true,
  sort_order INT DEFAULT 0,
  is_default BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Store Promotions (Layer 2 only)
CREATE TABLE store_promotions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  promotion_type TEXT CHECK (promotion_type IN ('percentage', 'fixed_amount', 'buy_x_get_y', 'bundle')),
  discount_value DECIMAL(10,2),
  
  -- Applicability
  applies_to TEXT CHECK (applies_to IN ('all', 'category', 'product')),
  category_ids UUID[],
  product_ids UUID[],
  
  -- Conditions
  min_purchase_amount DECIMAL(10,2),
  min_quantity INT,
  max_uses_per_customer INT,
  
  -- Schedule
  start_date TIMESTAMPTZ,
  end_date TIMESTAMPTZ,
  
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- =====================================================
-- ORDERS (Store-specific)
-- =====================================================

CREATE TYPE order_status AS ENUM ('pending', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled');
CREATE TYPE order_channel AS ENUM ('kiosk', 'qr', 'web', 'pos');

CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  store_id UUID NOT NULL REFERENCES stores(id),
  order_number TEXT NOT NULL,
  status order_status DEFAULT 'pending',
  channel order_channel DEFAULT 'kiosk',
  
  subtotal DECIMAL(10,2) DEFAULT 0,
  discount_amount DECIMAL(10,2) DEFAULT 0,
  tax_amount DECIMAL(10,2) DEFAULT 0,
  total_amount DECIMAL(10,2) DEFAULT 0,
  
  promotion_ids UUID[],
  customer_name TEXT,
  customer_phone TEXT,
  note TEXT,
  
  idempotency_key TEXT UNIQUE,
  metadata JSONB DEFAULT '{}',
  
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(store_id, order_number)
);

CREATE TABLE order_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  store_product_id UUID REFERENCES store_products(id),
  
  -- Snapshot data
  product_name TEXT NOT NULL,
  product_sku TEXT,
  quantity INT NOT NULL DEFAULT 1,
  unit_price DECIMAL(10,2) NOT NULL,
  subtotal DECIMAL(10,2) NOT NULL,
  discount_amount DECIMAL(10,2) DEFAULT 0,
  total DECIMAL(10,2) NOT NULL,
  
  selected_options JSONB, -- snapshot of selected options
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE order_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  from_status order_status,
  to_status order_status NOT NULL,
  actor_id UUID REFERENCES profiles(id),
  note TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE order_sequences (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  store_id UUID NOT NULL REFERENCES stores(id),
  date DATE NOT NULL,
  last_seq INT DEFAULT 0,
  UNIQUE(store_id, date)
);

-- =====================================================
-- AUDIT & REPORTING
-- =====================================================

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  store_id UUID REFERENCES stores(id),
  actor_id UUID REFERENCES profiles(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  old_data JSONB,
  new_data JSONB,
  request_id TEXT,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- =====================================================
-- INDEXES
-- =====================================================

-- Master catalog
CREATE INDEX idx_master_products_category ON master_products(master_category_id);
CREATE INDEX idx_master_products_active ON master_products(is_active);
CREATE INDEX idx_master_products_tags ON master_products USING gin(tags);

-- Store catalog
CREATE INDEX idx_store_products_store ON store_products(store_id);
CREATE INDEX idx_store_products_master ON store_products(master_product_id);
CREATE INDEX idx_store_products_category ON store_products(store_category_id);
CREATE INDEX idx_store_products_available ON store_products(store_id, is_available, is_visible);
CREATE INDEX idx_store_categories_store ON store_categories(store_id);

-- Orders
CREATE INDEX idx_orders_store ON orders(store_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_created ON orders(created_at DESC);
CREATE INDEX idx_orders_channel ON orders(channel);
CREATE INDEX idx_order_items_order ON order_items(order_id);

-- Audit
CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_logs_store ON audit_logs(store_id, created_at DESC);

-- =====================================================
-- FUNCTIONS
-- =====================================================

-- Function: Get effective product data (with inheritance)
CREATE OR REPLACE FUNCTION fn_get_effective_product(p_store_product_id UUID)
RETURNS TABLE (
  id UUID,
  name TEXT,
  description TEXT,
  price DECIMAL,
  image_url TEXT,
  is_available BOOLEAN
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    sp.id,
    COALESCE(sp.name, mp.name) as name,
    COALESCE(sp.description, mp.description) as description,
    COALESCE(sp.price, mp.base_price) as price,
    COALESCE(sp.image_url, mp.image_url) as image_url,
    sp.is_available
  FROM store_products sp
  LEFT JOIN master_products mp ON sp.master_product_id = mp.id
  WHERE sp.id = p_store_product_id;
END;
$$ LANGUAGE plpgsql;

-- Function: Generate next order number
CREATE OR REPLACE FUNCTION fn_next_order_number(p_store_id UUID)
RETURNS TEXT AS $$
DECLARE
  v_store_code TEXT;
  v_date TEXT;
  v_seq INT;
BEGIN
  SELECT code INTO v_store_code FROM stores WHERE id = p_store_id;
  IF v_store_code IS NULL THEN
    RAISE EXCEPTION 'Store not found';
  END IF;

  v_date := to_char(CURRENT_DATE, 'YYYYMMDD');

  INSERT INTO order_sequences (store_id, date, last_seq)
  VALUES (p_store_id, CURRENT_DATE, 1)
  ON CONFLICT (store_id, date)
  DO UPDATE SET last_seq = order_sequences.last_seq + 1
  RETURNING last_seq INTO v_seq;

  RETURN v_store_code || '-' || v_date || '-' || LPAD(v_seq::TEXT, 4, '0');
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- ROW LEVEL SECURITY (RLS)
-- =====================================================

ALTER TABLE stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE master_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE master_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE master_product_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE master_product_option_values ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_product_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_product_option_values ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_promotions ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles: All users can read their own profile
CREATE POLICY "Users can read own profile"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

-- Master Catalog: Everyone can read (public menu)
CREATE POLICY "Anyone can read master categories"
  ON master_categories FOR SELECT
  USING (is_active = true);

CREATE POLICY "Anyone can read master products"
  ON master_products FOR SELECT
  USING (is_active = true);

CREATE POLICY "Anyone can read master options"
  ON master_product_options FOR SELECT
  USING (true);

CREATE POLICY "Anyone can read master option values"
  ON master_product_option_values FOR SELECT
  USING (true);

-- Master Catalog: Only superadmin can write
CREATE POLICY "Superadmin can manage master categories"
  ON master_categories FOR ALL
  USING ((SELECT role FROM profiles WHERE id = auth.uid()) = 'superadmin');

CREATE POLICY "Superadmin can manage master products"
  ON master_products FOR ALL
  USING ((SELECT role FROM profiles WHERE id = auth.uid()) = 'superadmin');

CREATE POLICY "Superadmin can manage master options"
  ON master_product_options FOR ALL
  USING ((SELECT role FROM profiles WHERE id = auth.uid()) = 'superadmin');

CREATE POLICY "Superadmin can manage master option values"
  ON master_product_option_values FOR ALL
  USING ((SELECT role FROM profiles WHERE id = auth.uid()) = 'superadmin');

-- Store Catalog: Anyone can read visible items
CREATE POLICY "Anyone can read store categories"
  ON store_categories FOR SELECT
  USING (is_active = true AND is_visible = true);

CREATE POLICY "Anyone can read store products"
  ON store_products FOR SELECT
  USING (is_available = true AND is_visible = true AND deleted_at IS NULL);

CREATE POLICY "Anyone can read store options"
  ON store_product_options FOR SELECT
  USING (is_active = true);

CREATE POLICY "Anyone can read store option values"
  ON store_product_option_values FOR SELECT
  USING (is_available = true);

-- Store Catalog: Admin can manage their store
CREATE POLICY "Admin can manage store categories"
  ON store_categories FOR ALL
  USING (
    store_id = (SELECT store_id FROM profiles WHERE id = auth.uid())
    AND (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
  );

CREATE POLICY "Admin can manage store products"
  ON store_products FOR ALL
  USING (
    store_id = (SELECT store_id FROM profiles WHERE id = auth.uid())
    AND (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
  );

CREATE POLICY "Admin can manage store options"
  ON store_product_options FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM store_products sp
      WHERE sp.id = store_product_id
      AND sp.store_id = (SELECT store_id FROM profiles WHERE id = auth.uid())
    )
    AND (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
  );

-- Orders: Anyone can create orders (kiosk, QR)
CREATE POLICY "Anyone can create orders"
  ON orders FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Anyone can create order items"
  ON order_items FOR INSERT
  WITH CHECK (true);

-- Orders: Staff can read/update orders in their store
CREATE POLICY "Staff can read store orders"
  ON orders FOR SELECT
  USING (
    store_id = (SELECT store_id FROM profiles WHERE id = auth.uid())
  );

CREATE POLICY "Staff can update store orders"
  ON orders FOR UPDATE
  USING (
    store_id = (SELECT store_id FROM profiles WHERE id = auth.uid())
  );

CREATE POLICY "Staff can read order items"
  ON order_items FOR SELECT
  USING (
    order_id IN (
      SELECT id FROM orders
      WHERE store_id = (SELECT store_id FROM profiles WHERE id = auth.uid())
    )
  );

-- Order Events: Staff can add events
CREATE POLICY "Staff can create order events"
  ON order_events FOR INSERT
  WITH CHECK (
    order_id IN (
      SELECT id FROM orders
      WHERE store_id = (SELECT store_id FROM profiles WHERE id = auth.uid())
    )
  );

CREATE POLICY "Staff can read order events"
  ON order_events FOR SELECT
  USING (
    order_id IN (
      SELECT id FROM orders
      WHERE store_id = (SELECT store_id FROM profiles WHERE id = auth.uid())
    )
  );

-- Audit: Admin can read audit logs
CREATE POLICY "Admin can read audit logs"
  ON audit_logs FOR SELECT
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'superadmin')
  );

-- =====================================================
-- REALTIME PUBLICATIONS
-- =====================================================

-- Enable realtime for order updates
ALTER PUBLICATION supabase_realtime ADD TABLE orders;
ALTER PUBLICATION supabase_realtime ADD TABLE order_events;

-- =====================================================
-- SAMPLE DATA
-- =====================================================

-- Insert default store
INSERT INTO stores (id, name, code, address) VALUES
  ('00000000-0000-0000-0000-000000000001', 'Main Store', 'MAIN', '123 Main St, Bangkok');

-- Sample master categories
INSERT INTO master_categories (id, name, name_th, sort_order) VALUES
  (uuid_generate_v4(), 'Coffee', 'กาแฟ', 1),
  (uuid_generate_v4(), 'Tea', 'ชา', 2),
  (uuid_generate_v4(), 'Snacks', 'ของว่าง', 3);
