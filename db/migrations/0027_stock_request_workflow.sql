-- =====================================================
-- Migration: Stock Request Workflow System
-- Version: 0027
-- Description: Implement shop->admin stock request workflow with approval and delivery tracking
-- =====================================================

-- =====================================================
-- STOCK REQUESTS TABLE
-- =====================================================

CREATE TABLE stock_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  
  -- Request details
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  product_id UUID REFERENCES master_products(id) ON DELETE SET NULL,
  ingredient_id UUID REFERENCES master_ingredients(id) ON DELETE SET NULL,
  
  -- Quantities
  requested_quantity INT NOT NULL CHECK (requested_quantity > 0),
  approved_quantity INT,
  received_quantity INT,
  
  -- Status tracking
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN (
    'pending',      -- Waiting for admin review
    'approved',     -- Approved by admin, waiting for delivery
    'rejected',     -- Rejected by admin
    'in_transit',   -- Sent by admin, on the way
    'delivered',    -- Received by shop
    'cancelled'     -- Cancelled by shop before approval
  )),
  
  -- Request metadata
  request_notes TEXT,
  requested_by UUID NOT NULL REFERENCES profiles(id),
  requested_at TIMESTAMPTZ DEFAULT now(),
  
  -- Admin action
  admin_notes TEXT,
  approved_by UUID REFERENCES profiles(id),
  approved_at TIMESTAMPTZ,
  rejected_by UUID REFERENCES profiles(id),
  rejected_at TIMESTAMPTZ,
  rejected_reason TEXT,
  
  -- Delivery tracking
  sent_at TIMESTAMPTZ,
  estimated_delivery TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  received_by UUID REFERENCES profiles(id),
  
  -- Reference
  purchase_order_number TEXT,
  tracking_number TEXT,
  supplier_name TEXT,
  
  -- Metadata
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  
  -- Constraints
  CONSTRAINT check_product_or_ingredient CHECK (
    (product_id IS NOT NULL AND ingredient_id IS NULL) OR
    (product_id IS NULL AND ingredient_id IS NOT NULL)
  ),
  CONSTRAINT check_approved_quantity CHECK (
    approved_quantity IS NULL OR approved_quantity > 0
  )
);

-- =====================================================
-- INDEXES
-- =====================================================

CREATE INDEX idx_stock_requests_store_id ON stock_requests(store_id);
CREATE INDEX idx_stock_requests_status ON stock_requests(status);
CREATE INDEX idx_stock_requests_requested_at ON stock_requests(requested_at DESC);
CREATE INDEX idx_stock_requests_pending ON stock_requests(status) WHERE status = 'pending';
CREATE INDEX idx_stock_requests_approved ON stock_requests(status, store_id) WHERE status IN ('approved', 'in_transit');

-- =====================================================
-- RLS POLICIES
-- =====================================================

ALTER TABLE stock_requests ENABLE ROW LEVEL SECURITY;

-- Shop staff can view their own store's requests
CREATE POLICY "Shop staff can view own store requests"
  ON stock_requests
  FOR SELECT
  USING (
    store_id IN (
      SELECT store_id FROM profiles WHERE id = auth.uid()
    )
  );

-- Shop managers can create requests for their store
CREATE POLICY "Shop managers can create requests"
  ON stock_requests
  FOR INSERT
  WITH CHECK (
    store_id IN (
      SELECT store_id FROM profiles WHERE id = auth.uid() AND role IN ('shop_manager', 'shop_owner')
    )
  );

-- Shop managers can update their pending/approved requests (cancel only)
CREATE POLICY "Shop managers can update own requests"
  ON stock_requests
  FOR UPDATE
  USING (
    store_id IN (
      SELECT store_id FROM profiles WHERE id = auth.uid() AND role IN ('shop_manager', 'shop_owner')
    )
    AND status IN ('pending', 'approved')
  );

-- Admins can view all requests
CREATE POLICY "Admins can view all requests"
  ON stock_requests
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Admins can update all requests
CREATE POLICY "Admins can update all requests"
  ON stock_requests
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- =====================================================
-- HELPER FUNCTIONS
-- =====================================================

-- Function: Create stock request
CREATE OR REPLACE FUNCTION create_stock_request(
  p_store_id UUID,
  p_quantity INT,
  p_product_id UUID DEFAULT NULL,
  p_ingredient_id UUID DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_request_id UUID;
  v_user_id UUID;
BEGIN
  -- Get current user
  v_user_id := auth.uid();
  
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  
  -- Verify user has permission for this store
  IF NOT EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = v_user_id 
    AND store_id = p_store_id 
    AND role IN ('shop_manager', 'shop_owner')
  ) THEN
    RAISE EXCEPTION 'No permission to create request for this store';
  END IF;
  
  -- Validate inputs
  IF p_product_id IS NULL AND p_ingredient_id IS NULL THEN
    RAISE EXCEPTION 'Must specify either product_id or ingredient_id';
  END IF;
  
  IF p_quantity <= 0 THEN
    RAISE EXCEPTION 'Quantity must be positive';
  END IF;
  
  -- Create request
  INSERT INTO stock_requests (
    store_id,
    product_id,
    ingredient_id,
    requested_quantity,
    request_notes,
    requested_by,
    status
  ) VALUES (
    p_store_id,
    p_product_id,
    p_ingredient_id,
    p_quantity,
    p_notes,
    v_user_id,
    'pending'
  )
  RETURNING id INTO v_request_id;
  
  RETURN v_request_id;
END;
$$;

-- Function: Approve stock request
CREATE OR REPLACE FUNCTION approve_stock_request(
  p_request_id UUID,
  p_approved_quantity INT,
  p_admin_notes TEXT DEFAULT NULL,
  p_estimated_delivery TIMESTAMPTZ DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID;
BEGIN
  -- Get current user
  v_user_id := auth.uid();
  
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  
  -- Verify user is admin
  IF NOT EXISTS (
    SELECT 1 FROM profiles WHERE id = v_user_id AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Only admins can approve requests';
  END IF;
  
  -- Validate quantity
  IF p_approved_quantity <= 0 THEN
    RAISE EXCEPTION 'Approved quantity must be positive';
  END IF;
  
  -- Update request
  UPDATE stock_requests
  SET
    status = 'approved',
    approved_quantity = p_approved_quantity,
    admin_notes = p_admin_notes,
    approved_by = v_user_id,
    approved_at = now(),
    estimated_delivery = p_estimated_delivery,
    updated_at = now()
  WHERE id = p_request_id AND status = 'pending';
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Request not found or not in pending status';
  END IF;
  
  RETURN TRUE;
END;
$$;

-- Function: Reject stock request
CREATE OR REPLACE FUNCTION reject_stock_request(
  p_request_id UUID,
  p_reason TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID;
BEGIN
  v_user_id := auth.uid();
  
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM profiles WHERE id = v_user_id AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Only admins can reject requests';
  END IF;
  
  UPDATE stock_requests
  SET
    status = 'rejected',
    rejected_reason = p_reason,
    rejected_by = v_user_id,
    rejected_at = now(),
    updated_at = now()
  WHERE id = p_request_id AND status = 'pending';
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Request not found or not in pending status';
  END IF;
  
  RETURN TRUE;
END;
$$;

-- Function: Mark stock as sent
CREATE OR REPLACE FUNCTION mark_stock_sent(
  p_request_id UUID,
  p_tracking_number TEXT DEFAULT NULL,
  p_purchase_order TEXT DEFAULT NULL,
  p_supplier_name TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID;
BEGIN
  v_user_id := auth.uid();
  
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM profiles WHERE id = v_user_id AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Only admins can mark stock as sent';
  END IF;
  
  UPDATE stock_requests
  SET
    status = 'in_transit',
    sent_at = now(),
    tracking_number = p_tracking_number,
    purchase_order_number = p_purchase_order,
    supplier_name = p_supplier_name,
    updated_at = now()
  WHERE id = p_request_id AND status = 'approved';
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Request not found or not in approved status';
  END IF;
  
  RETURN TRUE;
END;
$$;

-- Function: Receive stock (shop confirms delivery)
CREATE OR REPLACE FUNCTION receive_stock(
  p_request_id UUID,
  p_received_quantity INT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID;
  v_store_id UUID;
  v_product_id UUID;
  v_ingredient_id UUID;
  v_product_stock_id UUID;
  v_approved_quantity INT;
BEGIN
  v_user_id := auth.uid();
  
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  
  -- Get request details
  SELECT store_id, product_id, ingredient_id, approved_quantity
  INTO v_store_id, v_product_id, v_ingredient_id, v_approved_quantity
  FROM stock_requests
  WHERE id = p_request_id AND status IN ('approved', 'in_transit');
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Request not found or not ready for delivery';
  END IF;
  
  -- Verify user has permission for this store
  IF NOT EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = v_user_id 
    AND store_id = v_store_id
  ) THEN
    RAISE EXCEPTION 'No permission to receive stock for this store';
  END IF;
  
  -- Validate received quantity matches approved
  IF p_received_quantity != v_approved_quantity THEN
    RAISE EXCEPTION 'Received quantity (%) does not match approved quantity (%)', 
      p_received_quantity, v_approved_quantity;
  END IF;
  
  -- If product request, add to product_stock
  IF v_product_id IS NOT NULL THEN
    -- Find or create product_stock record
    SELECT id INTO v_product_stock_id
    FROM product_stock
    WHERE store_id = v_store_id AND product_id = v_product_id;
    
    IF v_product_stock_id IS NULL THEN
      INSERT INTO product_stock (store_id, product_id, quantity_in_stock)
      VALUES (v_store_id, v_product_id, 0)
      RETURNING id INTO v_product_stock_id;
    END IF;
    
    -- Update stock using RPC
    PERFORM update_product_stock(
      v_product_stock_id,
      p_received_quantity,
      'purchase',
      'Stock request #' || p_request_id || ' received'
    );
  END IF;
  
  -- Update request status
  UPDATE stock_requests
  SET
    status = 'delivered',
    received_quantity = p_received_quantity,
    delivered_at = now(),
    received_by = v_user_id,
    updated_at = now()
  WHERE id = p_request_id;
  
  RETURN TRUE;
END;
$$;

-- Function: Cancel stock request (shop only, before approval)
CREATE OR REPLACE FUNCTION cancel_stock_request(
  p_request_id UUID,
  p_reason TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID;
  v_store_id UUID;
BEGIN
  v_user_id := auth.uid();
  
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  
  -- Get store_id from request
  SELECT store_id INTO v_store_id
  FROM stock_requests
  WHERE id = p_request_id AND status = 'pending';
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Request not found or cannot be cancelled';
  END IF;
  
  -- Verify user has permission
  IF NOT EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = v_user_id 
    AND store_id = v_store_id 
    AND role IN ('shop_manager', 'shop_owner')
  ) THEN
    RAISE EXCEPTION 'No permission to cancel this request';
  END IF;
  
  UPDATE stock_requests
  SET
    status = 'cancelled',
    admin_notes = COALESCE(admin_notes, '') || ' | Cancelled: ' || COALESCE(p_reason, 'No reason provided'),
    updated_at = now()
  WHERE id = p_request_id;
  
  RETURN TRUE;
END;
$$;

-- =====================================================
-- TRIGGERS
-- =====================================================

-- Update timestamp trigger
CREATE OR REPLACE FUNCTION update_stock_requests_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_stock_requests_timestamp
BEFORE UPDATE ON stock_requests
FOR EACH ROW
EXECUTE FUNCTION update_stock_requests_timestamp();

-- =====================================================
-- COMMENTS
-- =====================================================

COMMENT ON TABLE stock_requests IS 'Stock request workflow: Shop requests -> Admin approves -> Shop receives';
COMMENT ON COLUMN stock_requests.status IS 'pending -> approved -> in_transit -> delivered | rejected | cancelled';
COMMENT ON FUNCTION create_stock_request IS 'Shop creates new stock request';
COMMENT ON FUNCTION approve_stock_request IS 'Admin approves request with quantity';
COMMENT ON FUNCTION reject_stock_request IS 'Admin rejects request';
COMMENT ON FUNCTION mark_stock_sent IS 'Admin marks approved stock as sent';
COMMENT ON FUNCTION receive_stock IS 'Shop receives and confirms delivery, adds to stock';
