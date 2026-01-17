-- =====================================================
-- Migration: Reporting Views for Inventory & P&L
-- Version: 0042
-- Author: JayC
-- Date: 2026-01-14
-- Description: Valuation, COGS, and P&L reporting views
-- =====================================================

-- =====================================================
-- VIEW: Inventory Valuation
-- =====================================================
CREATE OR REPLACE VIEW v_inventory_valuation AS
SELECT
  ib.warehouse_id,
  s.name AS warehouse_name,
  ib.product_id,
  ib.ingredient_id,
  COALESCE(p.name, mi.name) AS item_name,
  COALESCE(p.name_th, mi.name_th) AS item_name_th,
  COALESCE(p.sku, mi.id::text) AS item_code,
  ib.qty_on_hand,
  ib.avg_cost,
  (ib.qty_on_hand * ib.avg_cost) AS total_value,
  ib.last_movement_at,
  ib.updated_at
FROM inventory_balance ib
JOIN stores s ON s.id = ib.warehouse_id
LEFT JOIN master_products p ON p.id = ib.product_id
LEFT JOIN master_ingredients mi ON mi.id = ib.ingredient_id
WHERE ib.qty_on_hand > 0
ORDER BY s.name, COALESCE(p.name, mi.name);

COMMENT ON VIEW v_inventory_valuation IS 'Current inventory valuation by warehouse with item details';

-- =====================================================
-- VIEW: COGS by Period
-- =====================================================
CREATE OR REPLACE VIEW v_cogs_by_period AS
SELECT
  DATE_TRUNC('month', sl.created_at) AS period,
  sl.warehouse_id,
  s.name AS warehouse_name,
  sl.product_id,
  p.name AS product_name,
  p.name_th AS product_name_th,
  p.sku,
  SUM(sl.qty_out) AS qty_sold,
  SUM(sl.total_cost) AS total_cogs,
  AVG(sl.unit_cost) AS avg_unit_cost
FROM stock_ledger sl
JOIN stores s ON s.id = sl.warehouse_id
LEFT JOIN master_products p ON p.id = sl.product_id
WHERE sl.doc_type = 'SALE'
  AND sl.qty_out > 0
GROUP BY
  DATE_TRUNC('month', sl.created_at),
  sl.warehouse_id,
  s.name,
  sl.product_id,
  p.name,
  p.name_th,
  p.sku
ORDER BY period DESC, warehouse_name, product_name;

COMMENT ON VIEW v_cogs_by_period IS 'Cost of Goods Sold by month, warehouse, and product';

-- =====================================================
-- VIEW: Gross Profit by Period
-- =====================================================
CREATE OR REPLACE VIEW v_gross_profit_by_period AS
WITH sales_revenue AS (
  SELECT
    DATE_TRUNC('month', so.posted_at) AS period,
    so.warehouse_id,
    s.name AS warehouse_name,
    SUM(sol.qty * sol.unit_price) AS total_revenue,
    SUM(sol.qty * sol.unit_cost_at_sale) AS total_cogs
  FROM sales_orders so
  JOIN sales_order_lines sol ON sol.order_id = so.id
  JOIN stores s ON s.id = so.warehouse_id
  WHERE so.status = 'POSTED'
  GROUP BY
    DATE_TRUNC('month', so.posted_at),
    so.warehouse_id,
    s.name
)
SELECT
  period,
  warehouse_id,
  warehouse_name,
  total_revenue,
  total_cogs,
  (total_revenue - total_cogs) AS gross_profit,
  CASE
    WHEN total_revenue > 0 THEN
      ROUND(((total_revenue - total_cogs) / total_revenue * 100)::numeric, 2)
    ELSE 0
  END AS gross_margin_pct
FROM sales_revenue
ORDER BY period DESC, warehouse_name;

COMMENT ON VIEW v_gross_profit_by_period IS 'Gross profit and margin % by month and warehouse';

-- =====================================================
-- VIEW: Stock Ledger with Details
-- =====================================================
CREATE OR REPLACE VIEW v_stock_ledger_detail AS
SELECT
  sl.id,
  sl.doc_type,
  sl.doc_no,
  sl.created_at AS transaction_date,
  sl.warehouse_id,
  s.name AS warehouse_name,
  sl.product_id,
  sl.ingredient_id,
  COALESCE(p.name, mi.name) AS item_name,
  COALESCE(p.sku, mi.id::text) AS item_code,
  sl.qty_in,
  sl.qty_out,
  sl.unit_cost,
  sl.total_cost,
  sl.notes,
  u.email AS created_by_email
FROM stock_ledger sl
JOIN stores s ON s.id = sl.warehouse_id
LEFT JOIN master_products p ON p.id = sl.product_id
LEFT JOIN master_ingredients mi ON mi.id = sl.ingredient_id
LEFT JOIN profiles u ON u.id = sl.created_by
ORDER BY sl.created_at DESC, sl.id;

COMMENT ON VIEW v_stock_ledger_detail IS 'Stock ledger with readable item and user details';

-- =====================================================
-- VIEW: Low Stock Alert
-- =====================================================
CREATE OR REPLACE VIEW v_low_stock_alert AS
SELECT
  ib.warehouse_id,
  s.name AS warehouse_name,
  ib.product_id,
  p.name AS product_name,
  p.sku,
  ib.qty_on_hand,
  cs.minimum_quantity,
  cs.reorder_point,
  (cs.reorder_point - ib.qty_on_hand) AS qty_below_reorder,
  ib.avg_cost,
  (ib.qty_on_hand * ib.avg_cost) AS stock_value
FROM inventory_balance ib
JOIN stores s ON s.id = ib.warehouse_id
JOIN master_products p ON p.id = ib.product_id
LEFT JOIN central_stock cs ON cs.product_id = p.id
WHERE ib.qty_on_hand <= COALESCE(cs.reorder_point, 0)
  OR ib.qty_on_hand <= COALESCE(cs.minimum_quantity, 0)
ORDER BY (cs.reorder_point - ib.qty_on_hand) DESC, warehouse_name;

COMMENT ON VIEW v_low_stock_alert IS 'Products below reorder point or minimum quantity';

-- =====================================================
-- VIEW: Transfer In-Transit
-- =====================================================
CREATE OR REPLACE VIEW v_transfers_in_transit AS
SELECT
  st.id,
  st.transfer_no,
  st.from_warehouse_id,
  sf.name AS from_warehouse_name,
  st.to_warehouse_id,
  st_to.name AS to_warehouse_name,
  st.status,
  st.shipped_at,
  st.shipped_by,
  us.email AS shipped_by_email,
  COUNT(stl.id) AS line_count,
  SUM(stl.qty * stl.unit_cost) AS total_value,
  st.notes
FROM stock_transfers st
JOIN stores sf ON sf.id = st.from_warehouse_id
JOIN stores st_to ON st_to.id = st.to_warehouse_id
LEFT JOIN stock_transfer_lines stl ON stl.transfer_id = st.id
LEFT JOIN profiles us ON us.id = st.shipped_by
WHERE st.status = 'SHIPPED'
GROUP BY
  st.id,
  st.transfer_no,
  st.from_warehouse_id,
  sf.name,
  st.to_warehouse_id,
  st_to.name,
  st.status,
  st.shipped_at,
  st.shipped_by,
  us.email,
  st.notes
ORDER BY st.shipped_at DESC;

COMMENT ON VIEW v_transfers_in_transit IS 'Transfers that have been shipped but not yet received';

-- =====================================================
-- VIEW: GRN Summary
-- =====================================================
CREATE OR REPLACE VIEW v_grn_summary AS
SELECT
  grn.id,
  grn.grn_no,
  grn.status,
  grn.received_at,
  grn.posted_at,
  sup.name AS supplier_name,
  grn.warehouse_id,
  s.name AS warehouse_name,
  grn.subtotal,
  grn.discount_total,
  grn.vat_total,
  grn.additional_cost_total,
  grn.grand_total,
  COUNT(gl.id) AS line_count,
  grn.created_by,
  u.email AS created_by_email
FROM purchase_grn grn
JOIN suppliers sup ON sup.id = grn.supplier_id
JOIN stores s ON s.id = grn.warehouse_id
LEFT JOIN purchase_grn_lines gl ON gl.grn_id = grn.id
LEFT JOIN profiles u ON u.id = grn.created_by
GROUP BY
  grn.id,
  grn.grn_no,
  grn.status,
  grn.received_at,
  grn.posted_at,
  sup.name,
  grn.warehouse_id,
  s.name,
  grn.subtotal,
  grn.discount_total,
  grn.vat_total,
  grn.additional_cost_total,
  grn.grand_total,
  grn.created_by,
  u.email
ORDER BY grn.created_at DESC;

COMMENT ON VIEW v_grn_summary IS 'GRN list with supplier and warehouse details';

-- =====================================================
-- VIEW: Inventory Movement Summary (by type)
-- =====================================================
CREATE OR REPLACE VIEW v_inventory_movement_summary AS
SELECT
  DATE_TRUNC('day', sl.created_at) AS movement_date,
  sl.warehouse_id,
  s.name AS warehouse_name,
  sl.doc_type,
  COUNT(DISTINCT sl.doc_id) AS document_count,
  SUM(sl.qty_in) AS total_qty_in,
  SUM(sl.qty_out) AS total_qty_out,
  SUM(CASE WHEN sl.qty_in > 0 THEN sl.total_cost ELSE 0 END) AS total_value_in,
  SUM(CASE WHEN sl.qty_out > 0 THEN sl.total_cost ELSE 0 END) AS total_value_out
FROM stock_ledger sl
JOIN stores s ON s.id = sl.warehouse_id
GROUP BY
  DATE_TRUNC('day', sl.created_at),
  sl.warehouse_id,
  s.name,
  sl.doc_type
ORDER BY movement_date DESC, warehouse_name, doc_type;

COMMENT ON VIEW v_inventory_movement_summary IS 'Daily inventory movement summary by document type';

-- =====================================================
-- FUNCTION: P&L Report (callable)
-- =====================================================
CREATE OR REPLACE FUNCTION rpt_pnl(
  p_from_date DATE,
  p_to_date DATE,
  p_warehouse_id UUID DEFAULT NULL
)
RETURNS TABLE (
  warehouse_id UUID,
  warehouse_name TEXT,
  total_revenue NUMERIC(18,2),
  total_cogs NUMERIC(18,2),
  gross_profit NUMERIC(18,2),
  gross_margin_pct NUMERIC(5,2)
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    so.warehouse_id,
    s.name AS warehouse_name,
    SUM(sol.qty * sol.unit_price)::numeric(18,2) AS total_revenue,
    SUM(sol.total_cost)::numeric(18,2) AS total_cogs,
    (SUM(sol.qty * sol.unit_price) - SUM(sol.total_cost))::numeric(18,2) AS gross_profit,
    CASE
      WHEN SUM(sol.qty * sol.unit_price) > 0 THEN
        ROUND(((SUM(sol.qty * sol.unit_price) - SUM(sol.total_cost)) / SUM(sol.qty * sol.unit_price) * 100)::numeric, 2)
      ELSE 0
    END AS gross_margin_pct
  FROM sales_orders so
  JOIN sales_order_lines sol ON sol.order_id = so.id
  JOIN stores s ON s.id = so.warehouse_id
  WHERE so.status = 'POSTED'
    AND so.posted_at >= p_from_date
    AND so.posted_at < p_to_date + INTERVAL '1 day'
    AND (p_warehouse_id IS NULL OR so.warehouse_id = p_warehouse_id)
  GROUP BY so.warehouse_id, s.name
  ORDER BY s.name;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

COMMENT ON FUNCTION rpt_pnl IS 'P&L report by warehouse for a date range';

-- =====================================================
-- FUNCTION: Inventory Valuation Report (callable)
-- =====================================================
CREATE OR REPLACE FUNCTION rpt_inventory_valuation(
  p_warehouse_id UUID DEFAULT NULL
)
RETURNS TABLE (
  warehouse_id UUID,
  warehouse_name TEXT,
  item_type TEXT,
  item_id UUID,
  item_code TEXT,
  item_name TEXT,
  qty_on_hand NUMERIC(18,6),
  avg_cost NUMERIC(18,6),
  total_value NUMERIC(18,2)
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    ib.warehouse_id,
    s.name AS warehouse_name,
    CASE
      WHEN ib.product_id IS NOT NULL THEN 'PRODUCT'
      ELSE 'INGREDIENT'
    END AS item_type,
    COALESCE(ib.product_id, ib.ingredient_id) AS item_id,
    COALESCE(p.sku, mi.id::text) AS item_code,
    COALESCE(p.name, mi.name) AS item_name,
    ib.qty_on_hand,
    ib.avg_cost,
    (ib.qty_on_hand * ib.avg_cost)::numeric(18,2) AS total_value
  FROM inventory_balance ib
  JOIN stores s ON s.id = ib.warehouse_id
  LEFT JOIN master_products p ON p.id = ib.product_id
  LEFT JOIN master_ingredients mi ON mi.id = ib.ingredient_id
  WHERE (p_warehouse_id IS NULL OR ib.warehouse_id = p_warehouse_id)
    AND ib.qty_on_hand > 0
  ORDER BY s.name, COALESCE(p.name, mi.name);
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

COMMENT ON FUNCTION rpt_inventory_valuation IS 'Current inventory valuation report';

-- =====================================================
-- GRANT permissions to views
-- =====================================================
GRANT SELECT ON v_inventory_valuation TO authenticated;
GRANT SELECT ON v_cogs_by_period TO authenticated;
GRANT SELECT ON v_gross_profit_by_period TO authenticated;
GRANT SELECT ON v_stock_ledger_detail TO authenticated;
GRANT SELECT ON v_low_stock_alert TO authenticated;
GRANT SELECT ON v_transfers_in_transit TO authenticated;
GRANT SELECT ON v_grn_summary TO authenticated;
GRANT SELECT ON v_inventory_movement_summary TO authenticated;
