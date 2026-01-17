-- =====================================================
-- Migration: Purchase Receiving & Inventory Costing Foundation
-- Version: 0040
-- Author: JayC
-- Date: 2026-01-14
-- Description: Implement proper inventory ledger-based costing with moving average,
--              purchase receiving (GRN), and integrated transfer flows
-- =====================================================

-- =====================================================
-- PART 1: MASTER DATA EXTENSIONS
-- =====================================================

-- Suppliers table
CREATE TABLE IF NOT EXISTS suppliers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  name_th TEXT,
  tax_id TEXT,
  contact_person TEXT,
  email TEXT,
  phone TEXT,
  address TEXT,
  payment_terms TEXT DEFAULT 'NET30',  -- NET30, NET60, COD, etc.
  credit_limit NUMERIC(18,2),
  is_active BOOLEAN DEFAULT true,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Warehouse type addition (extend existing stores table concept)
-- Since stores already exist, we'll add a warehouse type marker
ALTER TABLE stores ADD COLUMN IF NOT EXISTS warehouse_type TEXT DEFAULT 'BRANCH' CHECK (warehouse_type IN ('CENTRAL', 'BRANCH'));
COMMENT ON COLUMN stores.warehouse_type IS 'CENTRAL for main warehouse, BRANCH for store locations';

-- Mark one as central if not already
UPDATE stores SET warehouse_type = 'CENTRAL' WHERE code = 'CW' OR name ILIKE '%central%' OR name ILIKE '%warehouse%';

-- User warehouse access mapping (for multi-warehouse permission)
CREATE TABLE IF NOT EXISTS user_warehouse_access (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  warehouse_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  access_role TEXT NOT NULL CHECK (access_role IN ('VIEWER', 'OPERATOR', 'MANAGER', 'ADMIN')),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, warehouse_id)
);

-- =====================================================
-- PART 2: INVENTORY LEDGER FOUNDATION (APPEND-ONLY)
-- =====================================================

-- Stock Ledger: immutable transaction log
CREATE TABLE stock_ledger (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  
  -- Document reference
  doc_type TEXT NOT NULL CHECK (doc_type IN (
    'OPENING',           -- Opening balance
    'GRN',               -- Goods Receipt Note (purchase in)
    'PURCHASE_RETURN',   -- Return to supplier
    'TRANSFER_OUT',      -- Transfer out to another warehouse
    'TRANSFER_IN',       -- Transfer in from another warehouse
    'SALE',              -- Sale/consumption
    'ADJUSTMENT',        -- Stock adjustment
    'DAMAGE',            -- Damaged goods
    'EXPIRED',           -- Expired goods
    'SAMPLE'             -- Sample/promotion
  )),
  doc_id UUID NOT NULL,              -- ID of source document (GRN, transfer, sale, etc.)
  doc_no TEXT,                       -- Human-readable document number
  
  -- Location & item
  warehouse_id UUID NOT NULL REFERENCES stores(id) ON DELETE RESTRICT,
  product_id UUID REFERENCES master_products(id) ON DELETE RESTRICT,
  ingredient_id UUID REFERENCES master_ingredients(id) ON DELETE RESTRICT,
  
  -- Transaction amounts
  qty_in NUMERIC(18,6) DEFAULT 0,
  qty_out NUMERIC(18,6) DEFAULT 0,
  unit_cost NUMERIC(18,6),          -- Cost per unit (nullable for non-costing movements)
  total_cost NUMERIC(18,6),         -- Total cost of movement
  
  -- Context
  notes TEXT,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  
  -- Constraints
  CONSTRAINT check_product_or_ingredient CHECK (
    (product_id IS NOT NULL AND ingredient_id IS NULL) OR
    (product_id IS NULL AND ingredient_id IS NOT NULL)
  ),
  CONSTRAINT check_qty_direction CHECK (
    (qty_in > 0 AND qty_out = 0) OR (qty_out > 0 AND qty_in = 0)
  )
);

CREATE INDEX idx_ledger_warehouse_product ON stock_ledger(warehouse_id, product_id) WHERE product_id IS NOT NULL;
CREATE INDEX idx_ledger_warehouse_ingredient ON stock_ledger(warehouse_id, ingredient_id) WHERE ingredient_id IS NOT NULL;
CREATE INDEX idx_ledger_doc ON stock_ledger(doc_type, doc_id);
CREATE INDEX idx_ledger_created ON stock_ledger(created_at DESC);

-- Inventory Balance: fast snapshot (updated by triggers/functions)
CREATE TABLE inventory_balance (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  
  warehouse_id UUID NOT NULL REFERENCES stores(id) ON DELETE RESTRICT,
  product_id UUID REFERENCES master_products(id) ON DELETE RESTRICT,
  ingredient_id UUID REFERENCES master_ingredients(id) ON DELETE RESTRICT,
  
  qty_on_hand NUMERIC(18,6) NOT NULL DEFAULT 0,
  avg_cost NUMERIC(18,6) NOT NULL DEFAULT 0,  -- Moving average cost
  
  last_movement_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  
  CONSTRAINT check_product_or_ingredient_balance CHECK (
    (product_id IS NOT NULL AND ingredient_id IS NULL) OR
    (product_id IS NULL AND ingredient_id IS NOT NULL)
  ),
  UNIQUE(warehouse_id, product_id),
  UNIQUE(warehouse_id, ingredient_id)
);

CREATE INDEX idx_balance_warehouse_product ON inventory_balance(warehouse_id, product_id) WHERE product_id IS NOT NULL;
CREATE INDEX idx_balance_warehouse_ingredient ON inventory_balance(warehouse_id, ingredient_id) WHERE ingredient_id IS NOT NULL;
CREATE INDEX idx_balance_low_stock ON inventory_balance(qty_on_hand) WHERE qty_on_hand < 10;

-- =====================================================
-- PART 3: PURCHASE RECEIVING (GRN)
-- =====================================================

-- Purchase GRN Header
CREATE TABLE purchase_grn (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  grn_no TEXT NOT NULL UNIQUE,      -- e.g. GRN-2026-0001
  
  supplier_id UUID REFERENCES suppliers(id) ON DELETE RESTRICT,
  warehouse_id UUID NOT NULL REFERENCES stores(id) ON DELETE RESTRICT,
  
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'POSTED', 'CANCELLED')),
  
  -- Dates
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now(),
  created_by UUID REFERENCES profiles(id),
  posted_at TIMESTAMPTZ,
  posted_by UUID REFERENCES profiles(id),
  cancelled_at TIMESTAMPTZ,
  cancelled_by UUID REFERENCES profiles(id),
  cancel_reason TEXT,
  
  -- Pricing config
  price_includes_vat BOOLEAN DEFAULT false,
  vat_rate NUMERIC(5,4) DEFAULT 0.07,  -- 7% VAT
  
  -- Free qty cost policy
  free_qty_cost_policy TEXT DEFAULT 'INCLUDE_IN_QTY' CHECK (free_qty_cost_policy IN (
    'INCLUDE_IN_QTY',        -- Free qty increases cost basis (unit cost = total / (received + free))
    'EXCLUDE_FROM_COST_BASIS' -- Free qty does NOT reduce unit cost (unit cost = total / received)
  )),
  
  -- Totals (computed)
  subtotal NUMERIC(18,2) DEFAULT 0,
  discount_total NUMERIC(18,2) DEFAULT 0,
  vat_total NUMERIC(18,2) DEFAULT 0,
  additional_cost_total NUMERIC(18,2) DEFAULT 0,
  grand_total NUMERIC(18,2) DEFAULT 0,
  
  -- Reference
  supplier_invoice_no TEXT,
  purchase_order_no TEXT,
  notes TEXT,
  
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Purchase GRN Lines
CREATE TABLE purchase_grn_lines (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  grn_id UUID NOT NULL REFERENCES purchase_grn(id) ON DELETE CASCADE,
  line_no INT NOT NULL,
  
  product_id UUID REFERENCES master_products(id) ON DELETE RESTRICT,
  ingredient_id UUID REFERENCES master_ingredients(id) ON DELETE RESTRICT,
  
  qty_received NUMERIC(18,6) NOT NULL CHECK (qty_received > 0),
  free_qty NUMERIC(18,6) DEFAULT 0 CHECK (free_qty >= 0),
  unit_price NUMERIC(18,6) NOT NULL CHECK (unit_price >= 0),
  line_discount_amount NUMERIC(18,6) DEFAULT 0 CHECK (line_discount_amount >= 0),
  
  -- Optional: batch/expiry tracking
  batch_no TEXT,
  expiry_date DATE,
  
  notes TEXT,
  
  CONSTRAINT check_product_or_ingredient_line CHECK (
    (product_id IS NOT NULL AND ingredient_id IS NULL) OR
    (product_id IS NULL AND ingredient_id IS NOT NULL)
  ),
  UNIQUE(grn_id, line_no)
);

CREATE INDEX idx_grn_lines_grn ON purchase_grn_lines(grn_id);
CREATE INDEX idx_grn_lines_product ON purchase_grn_lines(product_id) WHERE product_id IS NOT NULL;
CREATE INDEX idx_grn_lines_ingredient ON purchase_grn_lines(ingredient_id) WHERE ingredient_id IS NOT NULL;

-- Purchase GRN Additional Costs (landed cost)
CREATE TABLE purchase_grn_additional_costs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  grn_id UUID NOT NULL REFERENCES purchase_grn(id) ON DELETE CASCADE,
  
  cost_type TEXT NOT NULL CHECK (cost_type IN (
    'SHIPPING',
    'HANDLING',
    'IMPORT_DUTY',
    'INSURANCE',
    'OTHER'
  )),
  description TEXT,
  amount NUMERIC(18,6) NOT NULL CHECK (amount >= 0),
  
  -- Allocation method
  allocation_method TEXT DEFAULT 'BY_VALUE' CHECK (allocation_method IN (
    'BY_VALUE',  -- Proportional to line value
    'BY_QTY'     -- Proportional to quantity
  ))
);

CREATE INDEX idx_grn_costs_grn ON purchase_grn_additional_costs(grn_id);

-- =====================================================
-- PART 4: TRANSFER DOCUMENT EXTENSIONS
-- =====================================================

-- Stock Transfer (enhanced from existing stock_requests)
CREATE TABLE IF NOT EXISTS stock_transfers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  transfer_no TEXT NOT NULL UNIQUE,
  
  from_warehouse_id UUID NOT NULL REFERENCES stores(id) ON DELETE RESTRICT,
  to_warehouse_id UUID NOT NULL REFERENCES stores(id) ON DELETE RESTRICT,
  
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SHIPPED', 'RECEIVED', 'CANCELLED')),
  
  -- Link to original request if applicable
  stock_request_id UUID REFERENCES stock_requests(id),
  
  -- Dates
  created_at TIMESTAMPTZ DEFAULT now(),
  created_by UUID REFERENCES profiles(id),
  shipped_at TIMESTAMPTZ,
  shipped_by UUID REFERENCES profiles(id),
  received_at TIMESTAMPTZ,
  received_by UUID REFERENCES profiles(id),
  cancelled_at TIMESTAMPTZ,
  cancel_reason TEXT,
  
  notes TEXT,
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS stock_transfer_lines (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  transfer_id UUID NOT NULL REFERENCES stock_transfers(id) ON DELETE CASCADE,
  line_no INT NOT NULL,
  
  product_id UUID REFERENCES master_products(id) ON DELETE RESTRICT,
  ingredient_id UUID REFERENCES master_ingredients(id) ON DELETE RESTRICT,
  
  qty NUMERIC(18,6) NOT NULL CHECK (qty > 0),
  unit_cost NUMERIC(18,6),  -- Captured at ship time from source warehouse avg_cost
  
  notes TEXT,
  
  CONSTRAINT check_product_or_ingredient_transfer CHECK (
    (product_id IS NOT NULL AND ingredient_id IS NULL) OR
    (product_id IS NULL AND ingredient_id IS NOT NULL)
  ),
  UNIQUE(transfer_id, line_no)
);

CREATE INDEX idx_transfer_lines_transfer ON stock_transfer_lines(transfer_id);

-- =====================================================
-- PART 5: SALES POSTING FOUNDATION (for COGS/P&L)
-- =====================================================

-- Sales Orders (minimal for P&L foundation)
CREATE TABLE IF NOT EXISTS sales_orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_no TEXT NOT NULL UNIQUE,
  
  warehouse_id UUID NOT NULL REFERENCES stores(id) ON DELETE RESTRICT,  -- Branch that made sale
  
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'POSTED', 'CANCELLED')),
  
  sold_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  channel TEXT DEFAULT 'POS',  -- POS, ONLINE, DELIVERY
  
  customer_name TEXT,
  
  subtotal NUMERIC(18,2) DEFAULT 0,
  discount_total NUMERIC(18,2) DEFAULT 0,
  vat_total NUMERIC(18,2) DEFAULT 0,
  grand_total NUMERIC(18,2) DEFAULT 0,
  
  created_at TIMESTAMPTZ DEFAULT now(),
  created_by UUID REFERENCES profiles(id),
  posted_at TIMESTAMPTZ,
  posted_by UUID REFERENCES profiles(id),
  
  notes TEXT,
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sales_order_lines (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id UUID NOT NULL REFERENCES sales_orders(id) ON DELETE CASCADE,
  line_no INT NOT NULL,
  
  product_id UUID REFERENCES master_products(id) ON DELETE RESTRICT,
  
  qty NUMERIC(18,6) NOT NULL CHECK (qty > 0),
  unit_price NUMERIC(18,6) NOT NULL CHECK (unit_price >= 0),
  discount_amount NUMERIC(18,6) DEFAULT 0,
  
  -- COGS tracking: captured from current avg_cost when posting
  unit_cost_at_sale NUMERIC(18,6),
  total_cost NUMERIC(18,6),  -- qty * unit_cost_at_sale
  
  notes TEXT,
  
  UNIQUE(order_id, line_no)
);

CREATE INDEX idx_sales_lines_order ON sales_order_lines(order_id);
CREATE INDEX idx_sales_lines_product ON sales_order_lines(product_id);

-- =====================================================
-- PART 6: RLS POLICIES
-- =====================================================

ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_warehouse_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_balance ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_grn ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_grn_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_grn_additional_costs ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_transfer_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_order_lines ENABLE ROW LEVEL SECURITY;

-- Suppliers: admins and managers can manage
DROP POLICY IF EXISTS "Admins can view suppliers" ON suppliers;
CREATE POLICY "Admins can view suppliers" ON suppliers FOR SELECT USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'admin', 'manager'))
);

DROP POLICY IF EXISTS "Admins can manage suppliers" ON suppliers;
CREATE POLICY "Admins can manage suppliers" ON suppliers FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('super_admin', 'admin'))
);

-- Stock Ledger: read-only for users, insert via functions only
DROP POLICY IF EXISTS "Users can read ledger" ON stock_ledger;
CREATE POLICY "Users can read ledger" ON stock_ledger FOR SELECT USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid())
);

-- Inventory Balance: read for users, managed via functions
DROP POLICY IF EXISTS "Users can read inventory balance" ON inventory_balance;
CREATE POLICY "Users can read inventory balance" ON inventory_balance FOR SELECT USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid())
);

-- GRN: users can view/edit DRAFT for their warehouses, admins/managers can post
DROP POLICY IF EXISTS "Users can view GRN" ON purchase_grn;
CREATE POLICY "Users can view GRN" ON purchase_grn FOR SELECT USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid())
);

DROP POLICY IF EXISTS "Users can create GRN" ON purchase_grn;
CREATE POLICY "Users can create GRN" ON purchase_grn FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() 
    AND (role IN ('super_admin', 'admin', 'manager') OR store_id = warehouse_id)
  )
);

DROP POLICY IF EXISTS "Users can update DRAFT GRN" ON purchase_grn;
CREATE POLICY "Users can update DRAFT GRN" ON purchase_grn FOR UPDATE USING (
  status = 'DRAFT' AND 
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND (role IN ('super_admin', 'admin', 'manager') OR store_id = warehouse_id))
);

-- GRN Lines: cascade from GRN
DROP POLICY IF EXISTS "Users can manage GRN lines" ON purchase_grn_lines;
CREATE POLICY "Users can manage GRN lines" ON purchase_grn_lines FOR ALL USING (
  EXISTS (
    SELECT 1 FROM purchase_grn g
    WHERE g.id = grn_id AND g.status = 'DRAFT'
    AND EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND (p.role IN ('super_admin', 'admin', 'manager') OR p.store_id = g.warehouse_id))
  )
);

-- GRN Additional Costs: cascade from GRN
DROP POLICY IF EXISTS "Users can manage GRN costs" ON purchase_grn_additional_costs;
CREATE POLICY "Users can manage GRN costs" ON purchase_grn_additional_costs FOR ALL USING (
  EXISTS (
    SELECT 1 FROM purchase_grn g
    WHERE g.id = grn_id AND g.status = 'DRAFT'
    AND EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND (p.role IN ('super_admin', 'admin', 'manager') OR p.store_id = g.warehouse_id))
  )
);

-- Transfers: users can view, create for their warehouses
DROP POLICY IF EXISTS "Users can view transfers" ON stock_transfers;
CREATE POLICY "Users can view transfers" ON stock_transfers FOR SELECT USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid())
);

DROP POLICY IF EXISTS "Users can create transfers" ON stock_transfers;
CREATE POLICY "Users can create transfers" ON stock_transfers FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() 
    AND (role IN ('super_admin', 'admin', 'manager') OR store_id IN (from_warehouse_id, to_warehouse_id))
  )
);

DROP POLICY IF EXISTS "Users can update DRAFT transfers" ON stock_transfers;
CREATE POLICY "Users can update DRAFT transfers" ON stock_transfers FOR UPDATE USING (
  status = 'DRAFT' AND 
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND (role IN ('super_admin', 'admin', 'manager')))
);

-- Transfer lines: cascade from transfer
DROP POLICY IF EXISTS "Users can manage transfer lines" ON stock_transfer_lines;
CREATE POLICY "Users can manage transfer lines" ON stock_transfer_lines FOR ALL USING (
  EXISTS (
    SELECT 1 FROM stock_transfers t
    WHERE t.id = transfer_id AND t.status = 'DRAFT'
    AND EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND (p.role IN ('super_admin', 'admin', 'manager')))
  )
);

-- Sales: users can view/create for their stores
DROP POLICY IF EXISTS "Users can view sales" ON sales_orders;
CREATE POLICY "Users can view sales" ON sales_orders FOR SELECT USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid())
);

DROP POLICY IF EXISTS "Users can create sales" ON sales_orders;
CREATE POLICY "Users can create sales" ON sales_orders FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() 
    AND (role IN ('super_admin', 'admin', 'manager', 'cashier') OR store_id = warehouse_id)
  )
);

DROP POLICY IF EXISTS "Users can manage sales lines" ON sales_order_lines;
CREATE POLICY "Users can manage sales lines" ON sales_order_lines FOR ALL USING (
  EXISTS (
    SELECT 1 FROM sales_orders s
    WHERE s.id = order_id AND s.status = 'DRAFT'
    AND EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid())
  )
);

-- =====================================================
-- PART 7: HELPER FUNCTIONS
-- =====================================================

-- Generate sequence numbers
CREATE OR REPLACE FUNCTION generate_grn_no()
RETURNS TEXT AS $$
DECLARE
  next_seq INT;
  result TEXT;
BEGIN
  SELECT COALESCE(MAX(CAST(SUBSTRING(grn_no FROM '\d+$') AS INT)), 0) + 1
  INTO next_seq
  FROM purchase_grn
  WHERE grn_no LIKE 'GRN-' || TO_CHAR(CURRENT_DATE, 'YYYY') || '-%';
  
  result := 'GRN-' || TO_CHAR(CURRENT_DATE, 'YYYY') || '-' || LPAD(next_seq::TEXT, 4, '0');
  RETURN result;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION generate_transfer_no()
RETURNS TEXT AS $$
DECLARE
  next_seq INT;
  result TEXT;
BEGIN
  SELECT COALESCE(MAX(CAST(SUBSTRING(transfer_no FROM '\d+$') AS INT)), 0) + 1
  INTO next_seq
  FROM stock_transfers
  WHERE transfer_no LIKE 'TRF-' || TO_CHAR(CURRENT_DATE, 'YYYY') || '-%';
  
  result := 'TRF-' || TO_CHAR(CURRENT_DATE, 'YYYY') || '-' || LPAD(next_seq::TEXT, 4, '0');
  RETURN result;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION generate_sale_no()
RETURNS TEXT AS $$
DECLARE
  next_seq INT;
  result TEXT;
BEGIN
  SELECT COALESCE(MAX(CAST(SUBSTRING(order_no FROM '\d+$') AS INT)), 0) + 1
  INTO next_seq
  FROM sales_orders
  WHERE order_no LIKE 'SO-' || TO_CHAR(CURRENT_DATE, 'YYYY') || '-%';
  
  result := 'SO-' || TO_CHAR(CURRENT_DATE, 'YYYY') || '-' || LPAD(next_seq::TEXT, 4, '0');
  RETURN result;
END;
$$ LANGUAGE plpgsql;

-- Timestamp trigger
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_suppliers_updated_at ON suppliers;
CREATE TRIGGER update_suppliers_updated_at BEFORE UPDATE ON suppliers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_grn_updated_at ON purchase_grn;
CREATE TRIGGER update_grn_updated_at BEFORE UPDATE ON purchase_grn
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_transfers_updated_at ON stock_transfers;
CREATE TRIGGER update_transfers_updated_at BEFORE UPDATE ON stock_transfers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_sales_updated_at ON sales_orders;
CREATE TRIGGER update_sales_updated_at BEFORE UPDATE ON sales_orders
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

COMMENT ON TABLE stock_ledger IS 'Immutable append-only inventory transaction log - never update/delete, only insert via posting functions';
COMMENT ON TABLE inventory_balance IS 'Fast snapshot of current inventory position and moving average cost per warehouse+product';
COMMENT ON TABLE purchase_grn IS 'Goods Receipt Note - purchase receiving documents with landed cost allocation';
COMMENT ON TABLE stock_transfers IS 'Inter-warehouse transfer documents with cost tracking';
COMMENT ON TABLE sales_orders IS 'Sales/consumption documents for COGS and P&L tracking';
