-- =====================================================
-- Migration: Posting & Costing Functions (RPC)
-- Version: 0041
-- Author: JayC
-- Date: 2026-01-14
-- Description: SECURITY DEFINER functions for atomic posting with moving average costing
-- =====================================================

-- =====================================================
-- HELPER: Get or create inventory balance
-- =====================================================
CREATE OR REPLACE FUNCTION get_or_create_inventory_balance(
  p_warehouse_id UUID,
  p_product_id UUID,
  p_ingredient_id UUID
)
RETURNS inventory_balance AS $$
DECLARE
  v_balance inventory_balance;
BEGIN
  -- Try to get existing
  SELECT * INTO v_balance
  FROM inventory_balance
  WHERE warehouse_id = p_warehouse_id
    AND (
      (p_product_id IS NOT NULL AND product_id = p_product_id) OR
      (p_ingredient_id IS NOT NULL AND ingredient_id = p_ingredient_id)
    );
  
  -- Create if not exists
  IF NOT FOUND THEN
    INSERT INTO inventory_balance (warehouse_id, product_id, ingredient_id, qty_on_hand, avg_cost)
    VALUES (p_warehouse_id, p_product_id, p_ingredient_id, 0, 0)
    RETURNING * INTO v_balance;
  END IF;
  
  RETURN v_balance;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================
-- FUNCTION: Post GRN (Goods Receipt Note)
-- =====================================================
CREATE OR REPLACE FUNCTION rpc_post_grn(p_grn_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_grn purchase_grn;
  v_line purchase_grn_lines;
  v_cost purchase_grn_additional_costs;
  v_balance inventory_balance;
  
  v_total_additional_cost NUMERIC(18,6) := 0;
  v_total_value_basis NUMERIC(18,6) := 0;
  v_total_qty_basis NUMERIC(18,6) := 0;
  v_line_net_amount NUMERIC(18,6);
  v_line_value_basis NUMERIC(18,6);
  v_line_qty_basis NUMERIC(18,6);
  v_allocated_cost NUMERIC(18,6);
  v_effective_total_cost NUMERIC(18,6);
  v_effective_unit_cost NUMERIC(18,6);
  v_cost_basis_qty NUMERIC(18,6);
  v_total_qty NUMERIC(18,6);
  
  v_old_qty NUMERIC(18,6);
  v_old_avg NUMERIC(18,6);
  v_new_avg NUMERIC(18,6);
  
  v_result JSONB;
  v_lines_posted INT := 0;
BEGIN
  -- 1) Validate GRN exists and is DRAFT
  SELECT * INTO v_grn FROM purchase_grn WHERE id = p_grn_id FOR UPDATE;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'GRN not found: %', p_grn_id;
  END IF;
  
  IF v_grn.status != 'DRAFT' THEN
    -- Idempotent: if already posted, return success
    IF v_grn.status = 'POSTED' THEN
      RETURN jsonb_build_object(
        'success', true,
        'message', 'GRN already posted',
        'grn_id', p_grn_id,
        'grn_no', v_grn.grn_no,
        'posted_at', v_grn.posted_at
      );
    END IF;
    
    RAISE EXCEPTION 'Cannot post GRN in status: %', v_grn.status;
  END IF;
  
  -- Check user permission (must be admin/manager or have access to warehouse)
  IF NOT EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid()
    AND (role IN ('super_admin', 'admin', 'manager') OR store_id = v_grn.warehouse_id)
  ) THEN
    RAISE EXCEPTION 'Permission denied: user cannot post GRN for this warehouse';
  END IF;
  
  -- 2) Calculate total additional costs
  SELECT COALESCE(SUM(amount), 0) INTO v_total_additional_cost
  FROM purchase_grn_additional_costs
  WHERE grn_id = p_grn_id;
  
  -- 3) Calculate allocation basis for each line
  FOR v_line IN 
    SELECT * FROM purchase_grn_lines WHERE grn_id = p_grn_id ORDER BY line_no
  LOOP
    v_line_net_amount := (v_line.qty_received * v_line.unit_price) - v_line.line_discount_amount;
    v_total_value_basis := v_total_value_basis + v_line_net_amount;
    
    -- For BY_QTY allocation, decide if free_qty is included based on policy
    IF v_grn.free_qty_cost_policy = 'INCLUDE_IN_QTY' THEN
      v_total_qty_basis := v_total_qty_basis + v_line.qty_received + v_line.free_qty;
    ELSE
      v_total_qty_basis := v_total_qty_basis + v_line.qty_received;
    END IF;
  END LOOP;
  
  -- 4) Process each line: allocate cost + update inventory
  FOR v_line IN 
    SELECT * FROM purchase_grn_lines WHERE grn_id = p_grn_id ORDER BY line_no
  LOOP
    -- Line net amount
    v_line_net_amount := (v_line.qty_received * v_line.unit_price) - v_line.line_discount_amount;
    
    -- Allocate additional cost proportionally
    v_allocated_cost := 0;
    
    IF v_total_additional_cost > 0 THEN
      -- Check allocation method from first cost record (assume all same method)
      SELECT allocation_method INTO v_cost FROM purchase_grn_additional_costs WHERE grn_id = p_grn_id LIMIT 1;
      
      IF v_cost.allocation_method = 'BY_QTY' THEN
        IF v_grn.free_qty_cost_policy = 'INCLUDE_IN_QTY' THEN
          v_line_qty_basis := v_line.qty_received + v_line.free_qty;
        ELSE
          v_line_qty_basis := v_line.qty_received;
        END IF;
        
        IF v_total_qty_basis > 0 THEN
          v_allocated_cost := v_total_additional_cost * (v_line_qty_basis / v_total_qty_basis);
        END IF;
      ELSE
        -- BY_VALUE
        IF v_total_value_basis > 0 THEN
          v_allocated_cost := v_total_additional_cost * (v_line_net_amount / v_total_value_basis);
        END IF;
      END IF;
    END IF;
    
    -- Effective total cost for this line
    v_effective_total_cost := v_line_net_amount + v_allocated_cost;
    
    -- Determine cost basis qty
    IF v_grn.free_qty_cost_policy = 'INCLUDE_IN_QTY' THEN
      v_cost_basis_qty := v_line.qty_received + v_line.free_qty;
    ELSE
      v_cost_basis_qty := v_line.qty_received;
    END IF;
    
    -- Effective unit cost
    IF v_cost_basis_qty > 0 THEN
      v_effective_unit_cost := v_effective_total_cost / v_cost_basis_qty;
    ELSE
      v_effective_unit_cost := 0;
    END IF;
    
    -- Total qty to add (always received + free)
    v_total_qty := v_line.qty_received + v_line.free_qty;
    
    -- Get or create inventory balance
    v_balance := get_or_create_inventory_balance(v_grn.warehouse_id, v_line.product_id, v_line.ingredient_id);
    
    -- Lock balance row
    SELECT * INTO v_balance
    FROM inventory_balance
    WHERE id = v_balance.id
    FOR UPDATE;
    
    v_old_qty := v_balance.qty_on_hand;
    v_old_avg := v_balance.avg_cost;
    
    -- Calculate new moving average
    IF (v_old_qty + v_cost_basis_qty) > 0 THEN
      v_new_avg := ((v_old_qty * v_old_avg) + v_effective_total_cost) / (v_old_qty + v_cost_basis_qty);
    ELSE
      v_new_avg := v_effective_unit_cost;
    END IF;
    
    -- Update inventory balance
    UPDATE inventory_balance
    SET qty_on_hand = qty_on_hand + v_total_qty,
        avg_cost = v_new_avg,
        last_movement_at = now(),
        updated_at = now()
    WHERE id = v_balance.id;
    
    -- Insert ledger entry
    INSERT INTO stock_ledger (
      doc_type, doc_id, doc_no,
      warehouse_id, product_id, ingredient_id,
      qty_in, qty_out,
      unit_cost, total_cost,
      notes, created_by
    ) VALUES (
      'GRN', v_grn.id, v_grn.grn_no,
      v_grn.warehouse_id, v_line.product_id, v_line.ingredient_id,
      v_total_qty, 0,
      v_effective_unit_cost, v_effective_total_cost,
      'Posted from GRN line ' || v_line.line_no, auth.uid()
    );
    
    v_lines_posted := v_lines_posted + 1;
  END LOOP;
  
  -- 5) Mark GRN as POSTED
  UPDATE purchase_grn
  SET status = 'POSTED',
      posted_at = now(),
      posted_by = auth.uid(),
      updated_at = now()
  WHERE id = p_grn_id;
  
  -- 6) Return success
  v_result := jsonb_build_object(
    'success', true,
    'message', 'GRN posted successfully',
    'grn_id', p_grn_id,
    'grn_no', v_grn.grn_no,
    'lines_posted', v_lines_posted,
    'total_additional_cost', v_total_additional_cost,
    'posted_at', now(),
    'posted_by', auth.uid()
  );
  
  RETURN v_result;
  
EXCEPTION
  WHEN OTHERS THEN
    RAISE EXCEPTION 'Error posting GRN: %', SQLERRM;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================
-- FUNCTION: Cancel GRN
-- =====================================================
CREATE OR REPLACE FUNCTION rpc_cancel_grn(
  p_grn_id UUID,
  p_reason TEXT
)
RETURNS JSONB AS $$
DECLARE
  v_grn purchase_grn;
  v_ledger stock_ledger;
  v_balance inventory_balance;
  v_lines_reversed INT := 0;
BEGIN
  -- 1) Validate GRN
  SELECT * INTO v_grn FROM purchase_grn WHERE id = p_grn_id FOR UPDATE;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'GRN not found: %', p_grn_id;
  END IF;
  
  IF v_grn.status != 'POSTED' THEN
    RAISE EXCEPTION 'Can only cancel POSTED GRN. Current status: %', v_grn.status;
  END IF;
  
  -- Check permission
  IF NOT EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid()
    AND role IN ('super_admin', 'admin')
  ) THEN
    RAISE EXCEPTION 'Permission denied: only admins can cancel posted GRN';
  END IF;
  
  -- 2) Create reversal ledger entries
  FOR v_ledger IN
    SELECT * FROM stock_ledger
    WHERE doc_type = 'GRN' AND doc_id = p_grn_id
    ORDER BY created_at
  LOOP
    -- Get inventory balance
    SELECT * INTO v_balance
    FROM inventory_balance
    WHERE warehouse_id = v_ledger.warehouse_id
      AND (
        (v_ledger.product_id IS NOT NULL AND product_id = v_ledger.product_id) OR
        (v_ledger.ingredient_id IS NOT NULL AND ingredient_id = v_ledger.ingredient_id)
      )
    FOR UPDATE;
    
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Inventory balance not found for reversal';
    END IF;
    
    -- Check if we have enough qty
    IF v_balance.qty_on_hand < v_ledger.qty_in THEN
      RAISE EXCEPTION 'Insufficient inventory to cancel GRN. Need %, have %', v_ledger.qty_in, v_balance.qty_on_hand;
    END IF;
    
    -- Insert reversal entry (qty_out = original qty_in)
    INSERT INTO stock_ledger (
      doc_type, doc_id, doc_no,
      warehouse_id, product_id, ingredient_id,
      qty_in, qty_out,
      unit_cost, total_cost,
      notes, created_by
    ) VALUES (
      'PURCHASE_RETURN', p_grn_id, v_grn.grn_no || '-CANCEL',
      v_ledger.warehouse_id, v_ledger.product_id, v_ledger.ingredient_id,
      0, v_ledger.qty_in,
      v_ledger.unit_cost, v_ledger.total_cost,
      'GRN cancellation: ' || COALESCE(p_reason, 'No reason provided'), auth.uid()
    );
    
    -- Update inventory balance (reduce qty, keep avg_cost same for simplicity)
    UPDATE inventory_balance
    SET qty_on_hand = qty_on_hand - v_ledger.qty_in,
        last_movement_at = now(),
        updated_at = now()
    WHERE id = v_balance.id;
    
    v_lines_reversed := v_lines_reversed + 1;
  END LOOP;
  
  -- 3) Mark GRN as CANCELLED
  UPDATE purchase_grn
  SET status = 'CANCELLED',
      cancelled_at = now(),
      cancelled_by = auth.uid(),
      cancel_reason = p_reason,
      updated_at = now()
  WHERE id = p_grn_id;
  
  -- 4) Return result
  RETURN jsonb_build_object(
    'success', true,
    'message', 'GRN cancelled successfully',
    'grn_id', p_grn_id,
    'grn_no', v_grn.grn_no,
    'lines_reversed', v_lines_reversed,
    'cancelled_at', now(),
    'cancelled_by', auth.uid(),
    'reason', p_reason
  );
  
EXCEPTION
  WHEN OTHERS THEN
    RAISE EXCEPTION 'Error cancelling GRN: %', SQLERRM;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================
-- FUNCTION: Ship Transfer
-- =====================================================
CREATE OR REPLACE FUNCTION rpc_ship_transfer(p_transfer_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_transfer stock_transfers;
  v_line stock_transfer_lines;
  v_balance inventory_balance;
  v_from_avg_cost NUMERIC(18,6);
  v_lines_shipped INT := 0;
BEGIN
  -- 1) Validate transfer
  SELECT * INTO v_transfer FROM stock_transfers WHERE id = p_transfer_id FOR UPDATE;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transfer not found: %', p_transfer_id;
  END IF;
  
  IF v_transfer.status != 'DRAFT' THEN
    IF v_transfer.status = 'SHIPPED' THEN
      RETURN jsonb_build_object(
        'success', true,
        'message', 'Transfer already shipped',
        'transfer_id', p_transfer_id
      );
    END IF;
    RAISE EXCEPTION 'Cannot ship transfer in status: %', v_transfer.status;
  END IF;
  
  -- Check permission
  IF NOT EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid()
    AND (role IN ('super_admin', 'admin', 'manager') OR store_id = v_transfer.from_warehouse_id)
  ) THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;
  
  -- 2) Process each line: capture cost + reduce source inventory
  FOR v_line IN
    SELECT * FROM stock_transfer_lines WHERE transfer_id = p_transfer_id ORDER BY line_no
  LOOP
    -- Get source warehouse avg cost
    SELECT * INTO v_balance
    FROM inventory_balance
    WHERE warehouse_id = v_transfer.from_warehouse_id
      AND (
        (v_line.product_id IS NOT NULL AND product_id = v_line.product_id) OR
        (v_line.ingredient_id IS NOT NULL AND ingredient_id = v_line.ingredient_id)
      )
    FOR UPDATE;
    
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Source inventory not found for transfer line %', v_line.line_no;
    END IF;
    
    -- Check sufficient qty
    IF v_balance.qty_on_hand < v_line.qty THEN
      RAISE EXCEPTION 'Insufficient qty at source. Need %, have %', v_line.qty, v_balance.qty_on_hand;
    END IF;
    
    v_from_avg_cost := v_balance.avg_cost;
    
    -- Update line with captured cost
    UPDATE stock_transfer_lines
    SET unit_cost = v_from_avg_cost
    WHERE id = v_line.id;
    
    -- Reduce source inventory
    UPDATE inventory_balance
    SET qty_on_hand = qty_on_hand - v_line.qty,
        last_movement_at = now(),
        updated_at = now()
    WHERE id = v_balance.id;
    
    -- Insert TRANSFER_OUT ledger
    INSERT INTO stock_ledger (
      doc_type, doc_id, doc_no,
      warehouse_id, product_id, ingredient_id,
      qty_in, qty_out,
      unit_cost, total_cost,
      notes, created_by
    ) VALUES (
      'TRANSFER_OUT', v_transfer.id, v_transfer.transfer_no,
      v_transfer.from_warehouse_id, v_line.product_id, v_line.ingredient_id,
      0, v_line.qty,
      v_from_avg_cost, v_line.qty * v_from_avg_cost,
      'Transfer out to ' || (SELECT name FROM stores WHERE id = v_transfer.to_warehouse_id),
      auth.uid()
    );
    
    v_lines_shipped := v_lines_shipped + 1;
  END LOOP;
  
  -- 3) Mark transfer as SHIPPED
  UPDATE stock_transfers
  SET status = 'SHIPPED',
      shipped_at = now(),
      shipped_by = auth.uid(),
      updated_at = now()
  WHERE id = p_transfer_id;
  
  RETURN jsonb_build_object(
    'success', true,
    'message', 'Transfer shipped successfully',
    'transfer_id', p_transfer_id,
    'transfer_no', v_transfer.transfer_no,
    'lines_shipped', v_lines_shipped,
    'shipped_at', now()
  );
  
EXCEPTION
  WHEN OTHERS THEN
    RAISE EXCEPTION 'Error shipping transfer: %', SQLERRM;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================
-- FUNCTION: Receive Transfer
-- =====================================================
CREATE OR REPLACE FUNCTION rpc_receive_transfer(p_transfer_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_transfer stock_transfers;
  v_line stock_transfer_lines;
  v_balance inventory_balance;
  v_old_qty NUMERIC(18,6);
  v_old_avg NUMERIC(18,6);
  v_new_avg NUMERIC(18,6);
  v_lines_received INT := 0;
BEGIN
  -- 1) Validate transfer
  SELECT * INTO v_transfer FROM stock_transfers WHERE id = p_transfer_id FOR UPDATE;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transfer not found: %', p_transfer_id;
  END IF;
  
  IF v_transfer.status != 'SHIPPED' THEN
    IF v_transfer.status = 'RECEIVED' THEN
      RETURN jsonb_build_object(
        'success', true,
        'message', 'Transfer already received',
        'transfer_id', p_transfer_id
      );
    END IF;
    RAISE EXCEPTION 'Cannot receive transfer in status: %', v_transfer.status;
  END IF;
  
  -- Check permission
  IF NOT EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid()
    AND (role IN ('super_admin', 'admin', 'manager') OR store_id = v_transfer.to_warehouse_id)
  ) THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;
  
  -- 2) Process each line: increase destination inventory with moving average
  FOR v_line IN
    SELECT * FROM stock_transfer_lines WHERE transfer_id = p_transfer_id ORDER BY line_no
  LOOP
    -- Get or create destination balance
    v_balance := get_or_create_inventory_balance(
      v_transfer.to_warehouse_id,
      v_line.product_id,
      v_line.ingredient_id
    );
    
    -- Lock balance
    SELECT * INTO v_balance
    FROM inventory_balance
    WHERE id = v_balance.id
    FOR UPDATE;
    
    v_old_qty := v_balance.qty_on_hand;
    v_old_avg := v_balance.avg_cost;
    
    -- Calculate new moving average
    IF (v_old_qty + v_line.qty) > 0 THEN
      v_new_avg := ((v_old_qty * v_old_avg) + (v_line.qty * v_line.unit_cost)) / (v_old_qty + v_line.qty);
    ELSE
      v_new_avg := v_line.unit_cost;
    END IF;
    
    -- Update destination inventory
    UPDATE inventory_balance
    SET qty_on_hand = qty_on_hand + v_line.qty,
        avg_cost = v_new_avg,
        last_movement_at = now(),
        updated_at = now()
    WHERE id = v_balance.id;
    
    -- Insert TRANSFER_IN ledger
    INSERT INTO stock_ledger (
      doc_type, doc_id, doc_no,
      warehouse_id, product_id, ingredient_id,
      qty_in, qty_out,
      unit_cost, total_cost,
      notes, created_by
    ) VALUES (
      'TRANSFER_IN', v_transfer.id, v_transfer.transfer_no,
      v_transfer.to_warehouse_id, v_line.product_id, v_line.ingredient_id,
      v_line.qty, 0,
      v_line.unit_cost, v_line.qty * v_line.unit_cost,
      'Transfer in from ' || (SELECT name FROM stores WHERE id = v_transfer.from_warehouse_id),
      auth.uid()
    );
    
    v_lines_received := v_lines_received + 1;
  END LOOP;
  
  -- 3) Mark transfer as RECEIVED
  UPDATE stock_transfers
  SET status = 'RECEIVED',
      received_at = now(),
      received_by = auth.uid(),
      updated_at = now()
  WHERE id = p_transfer_id;
  
  RETURN jsonb_build_object(
    'success', true,
    'message', 'Transfer received successfully',
    'transfer_id', p_transfer_id,
    'transfer_no', v_transfer.transfer_no,
    'lines_received', v_lines_received,
    'received_at', now()
  );
  
EXCEPTION
  WHEN OTHERS THEN
    RAISE EXCEPTION 'Error receiving transfer: %', SQLERRM;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================
-- FUNCTION: Post Sale (for COGS tracking)
-- =====================================================
CREATE OR REPLACE FUNCTION rpc_post_sale(p_order_id UUID)
RETURNS JSONB AS $$
DECLARE
  v_order sales_orders;
  v_line sales_order_lines;
  v_balance inventory_balance;
  v_current_avg_cost NUMERIC(18,6);
  v_lines_posted INT := 0;
BEGIN
  -- 1) Validate order
  SELECT * INTO v_order FROM sales_orders WHERE id = p_order_id FOR UPDATE;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sales order not found: %', p_order_id;
  END IF;
  
  IF v_order.status != 'DRAFT' THEN
    IF v_order.status = 'POSTED' THEN
      RETURN jsonb_build_object(
        'success', true,
        'message', 'Sale already posted',
        'order_id', p_order_id
      );
    END IF;
    RAISE EXCEPTION 'Cannot post sale in status: %', v_order.status;
  END IF;
  
  -- Check permission
  IF NOT EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid()
    AND (role IN ('super_admin', 'admin', 'manager', 'cashier') OR store_id = v_order.warehouse_id)
  ) THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;
  
  -- 2) Process each line: capture COGS + reduce inventory
  FOR v_line IN
    SELECT * FROM sales_order_lines WHERE order_id = p_order_id ORDER BY line_no
  LOOP
    -- Get current avg cost from inventory balance
    SELECT * INTO v_balance
    FROM inventory_balance
    WHERE warehouse_id = v_order.warehouse_id
      AND product_id = v_line.product_id
    FOR UPDATE;
    
    IF NOT FOUND THEN
      -- If no balance exists, assume zero cost (should not happen in production)
      v_current_avg_cost := 0;
      RAISE WARNING 'No inventory balance found for product % at warehouse %', v_line.product_id, v_order.warehouse_id;
    ELSE
      v_current_avg_cost := v_balance.avg_cost;
      
      -- Check sufficient qty
      IF v_balance.qty_on_hand < v_line.qty THEN
        RAISE EXCEPTION 'Insufficient inventory for sale. Product requires %, have %', v_line.qty, v_balance.qty_on_hand;
      END IF;
      
      -- Reduce inventory
      UPDATE inventory_balance
      SET qty_on_hand = qty_on_hand - v_line.qty,
          last_movement_at = now(),
          updated_at = now()
      WHERE id = v_balance.id;
    END IF;
    
    -- Update line with COGS
    UPDATE sales_order_lines
    SET unit_cost_at_sale = v_current_avg_cost,
        total_cost = v_line.qty * v_current_avg_cost
    WHERE id = v_line.id;
    
    -- Insert SALE ledger
    INSERT INTO stock_ledger (
      doc_type, doc_id, doc_no,
      warehouse_id, product_id, ingredient_id,
      qty_in, qty_out,
      unit_cost, total_cost,
      notes, created_by
    ) VALUES (
      'SALE', v_order.id, v_order.order_no,
      v_order.warehouse_id, v_line.product_id, NULL,
      0, v_line.qty,
      v_current_avg_cost, v_line.qty * v_current_avg_cost,
      'Sale via ' || v_order.channel, auth.uid()
    );
    
    v_lines_posted := v_lines_posted + 1;
  END LOOP;
  
  -- 3) Mark order as POSTED
  UPDATE sales_orders
  SET status = 'POSTED',
      posted_at = now(),
      posted_by = auth.uid(),
      updated_at = now()
  WHERE id = p_order_id;
  
  RETURN jsonb_build_object(
    'success', true,
    'message', 'Sale posted successfully',
    'order_id', p_order_id,
    'order_no', v_order.order_no,
    'lines_posted', v_lines_posted,
    'posted_at', now()
  );
  
EXCEPTION
  WHEN OTHERS THEN
    RAISE EXCEPTION 'Error posting sale: %', SQLERRM;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================
-- COMMENTS
-- =====================================================
COMMENT ON FUNCTION rpc_post_grn IS 'Post GRN with landed cost allocation and moving average update';
COMMENT ON FUNCTION rpc_cancel_grn IS 'Cancel posted GRN with reversal entries';
COMMENT ON FUNCTION rpc_ship_transfer IS 'Ship transfer from source warehouse';
COMMENT ON FUNCTION rpc_receive_transfer IS 'Receive transfer at destination warehouse with moving average';
COMMENT ON FUNCTION rpc_post_sale IS 'Post sale with COGS capture and inventory reduction';
