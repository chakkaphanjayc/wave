///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin, type UserSession } from "@/lib/auth/check-access";
import type {
  GRNSummary,
  PurchaseGRN,
  PurchaseGRNLine,
  PurchaseGRNAdditionalCost,
  Supplier,
  InventoryValuation,
  LowStockAlert,
  CreateGRNRequest,
  CreateGRNLineRequest,
  CreateGRNAdditionalCostRequest,
  PostGRNResult,
  CancelGRNResult,
} from "@/types/inventory";

export interface InventoryDashboardData {
  valuations: InventoryValuation[];
  lowStock: LowStockAlert[];
}

export interface InventoryMasterData {
  suppliers: Supplier[];
  warehouses: Array<{ id: string; store_name: string; warehouse_type: string | null }>;
  products: Array<{ id: string; name: string; sku: string }>;
}

export interface AdminInventoryGrnService {
  getDashboard(): Promise<InventoryDashboardData>;
  listGrns(params?: { status?: string | null }): Promise<GRNSummary[]>;
  getMasterData(): Promise<InventoryMasterData>;
  getGrnDetail(grnId: string): Promise<{ grn: PurchaseGRN; lines: PurchaseGRNLine[]; costs: PurchaseGRNAdditionalCost[] }>;
  createGrn(payload: CreateGRNRequest): Promise<string>;
  updateGrn(grnId: string, payload: CreateGRNRequest): Promise<void>;
  postGrn(grnId: string): Promise<PostGRNResult>;
  cancelGrn(grnId: string, reason: string): Promise<CancelGRNResult>;
  requireAdmin(): Promise<UserSession>;
}

export class SupabaseAdminInventoryGrnService implements AdminInventoryGrnService {
  async requireAdmin(): Promise<UserSession> {
    return requireAdmin();
  }

  async getDashboard(): Promise<InventoryDashboardData> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const [valuationRes, lowStockRes] = await Promise.all([
      adminClient.from("v_inventory_valuation").select("*").limit(100),
      adminClient.from("v_low_stock_alert").select("*").limit(20),
    ]);

    if (valuationRes.error) throw valuationRes.error;
    if (lowStockRes.error) throw lowStockRes.error;

    return {
      valuations: (valuationRes.data || []) as InventoryValuation[],
      lowStock: (lowStockRes.data || []) as LowStockAlert[],
    };
  }

  async listGrns(params?: { status?: string | null }): Promise<GRNSummary[]> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    let query = adminClient
      .from("v_grn_summary")
      .select("*")
      .order("created_at", { ascending: false });

    if (params?.status) {
      query = query.eq("status", params.status);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data as GRNSummary[]) || [];
  }

  async getMasterData(): Promise<InventoryMasterData> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const [supplierRes, warehouseRes, productRes] = await Promise.all([
      adminClient
        .from("suppliers")
        .select("*")
        .eq("is_active", true)
        .order("name"),
      adminClient
        .from("stores")
        .select("id, store_name, warehouse_type")
        .order("store_name"),
      adminClient
        .from("master_products")
        .select("id, name, sku")
        .eq("is_active", true)
        .order("name"),
    ]);

    if (supplierRes.error) throw supplierRes.error;
    if (warehouseRes.error) throw warehouseRes.error;
    if (productRes.error) throw productRes.error;

    return {
      suppliers: (supplierRes.data || []) as Supplier[],
      warehouses: (warehouseRes.data || []) as Array<{ id: string; store_name: string; warehouse_type: string | null }>,
      products: (productRes.data || []) as Array<{ id: string; name: string; sku: string }>,
    };
  }

  async getGrnDetail(grnId: string): Promise<{ grn: PurchaseGRN; lines: PurchaseGRNLine[]; costs: PurchaseGRNAdditionalCost[] }> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const [grnRes, linesRes, costsRes] = await Promise.all([
      adminClient.from("purchase_grn").select("*").eq("id", grnId).single(),
      adminClient.from("purchase_grn_lines").select("*").eq("grn_id", grnId).order("line_no"),
      adminClient.from("purchase_grn_additional_costs").select("*").eq("grn_id", grnId).order("id"),
    ]);

    if (grnRes.error) throw grnRes.error;
    if (linesRes.error) throw linesRes.error;
    if (costsRes.error) throw costsRes.error;

    return {
      grn: grnRes.data as PurchaseGRN,
      lines: (linesRes.data || []) as PurchaseGRNLine[],
      costs: (costsRes.data || []) as PurchaseGRNAdditionalCost[],
    };
  }

  async createGrn(payload: CreateGRNRequest): Promise<string> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { data: grnData, error: grnError } = await adminClient
      .from("purchase_grn")
      .insert([
        {
          supplier_id: payload.supplier_id,
          warehouse_id: payload.warehouse_id,
          received_at: payload.received_at,
          price_includes_vat: payload.price_includes_vat,
          vat_rate: payload.vat_rate ?? 0.07,
          free_qty_cost_policy: payload.free_qty_cost_policy,
          supplier_invoice_no: payload.supplier_invoice_no ?? null,
          purchase_order_no: payload.purchase_order_no ?? null,
          notes: payload.notes ?? null,
          status: "DRAFT",
        },
      ])
      .select("*")
      .single();

    if (grnError) throw grnError;
    const grnId = grnData.id as string;

    const lines = payload.lines || [];
    if (lines.length > 0) {
      const linesToInsert = lines.map((line, index) =>
        this.mapLinePayload(grnId, line, index + 1)
      );
      const { error: linesError } = await adminClient.from("purchase_grn_lines").insert(linesToInsert);
      if (linesError) throw linesError;
    }

    const costs = payload.additional_costs || [];
    if (costs.length > 0) {
      const costsToInsert = costs.map((cost) => this.mapCostPayload(grnId, cost));
      const { error: costsError } = await adminClient
        .from("purchase_grn_additional_costs")
        .insert(costsToInsert);
      if (costsError) throw costsError;
    }

    return grnId;
  }

  async updateGrn(grnId: string, payload: CreateGRNRequest): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { data: existing, error: existingError } = await adminClient
      .from("purchase_grn")
      .select("id, status")
      .eq("id", grnId)
      .single();

    if (existingError) throw existingError;

    const { error } = await adminClient
      .from("purchase_grn")
      .update({
        supplier_id: payload.supplier_id,
        warehouse_id: payload.warehouse_id,
        received_at: payload.received_at,
        price_includes_vat: payload.price_includes_vat,
        vat_rate: payload.vat_rate ?? 0.07,
        free_qty_cost_policy: payload.free_qty_cost_policy,
        supplier_invoice_no: payload.supplier_invoice_no ?? null,
        purchase_order_no: payload.purchase_order_no ?? null,
        notes: payload.notes ?? null,
      })
      .eq("id", grnId);

    if (error) throw error;

    if (existing?.status === "DRAFT") {
      await adminClient.from("purchase_grn_lines").delete().eq("grn_id", grnId);
      await adminClient.from("purchase_grn_additional_costs").delete().eq("grn_id", grnId);

      const lines = payload.lines || [];
      if (lines.length > 0) {
        const linesToInsert = lines.map((line, index) =>
          this.mapLinePayload(grnId, line, index + 1)
        );
        const { error: linesError } = await adminClient.from("purchase_grn_lines").insert(linesToInsert);
        if (linesError) throw linesError;
      }

      const costs = payload.additional_costs || [];
      if (costs.length > 0) {
        const costsToInsert = costs.map((cost) => this.mapCostPayload(grnId, cost));
        const { error: costsError } = await adminClient
          .from("purchase_grn_additional_costs")
          .insert(costsToInsert);
        if (costsError) throw costsError;
      }
    }
  }

  async postGrn(grnId: string): Promise<PostGRNResult> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { data, error } = await adminClient.rpc("rpc_post_grn", {
      p_grn_id: grnId,
    });

    if (error) throw error;
    return data as PostGRNResult;
  }

  async cancelGrn(grnId: string, reason: string): Promise<CancelGRNResult> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { data, error } = await adminClient.rpc("rpc_cancel_grn", {
      p_grn_id: grnId,
      p_reason: reason,
    });

    if (error) throw error;
    return data as CancelGRNResult;
  }

  private mapLinePayload(grnId: string, line: CreateGRNLineRequest, lineNo: number) {
    return {
      grn_id: grnId,
      line_no: lineNo,
      product_id: line.product_id ?? null,
      ingredient_id: line.ingredient_id ?? null,
      qty_received: line.qty_received,
      free_qty: line.free_qty,
      unit_price: line.unit_price,
      line_discount_amount: line.line_discount_amount,
      batch_no: line.batch_no ?? null,
      expiry_date: line.expiry_date ?? null,
      notes: line.notes ?? null,
    };
  }

  private mapCostPayload(grnId: string, cost: CreateGRNAdditionalCostRequest) {
    return {
      grn_id: grnId,
      cost_type: cost.cost_type,
      description: cost.description ?? null,
      allocation_method: cost.allocation_method,
      amount: cost.amount,
    };
  }
}

export const adminInventoryGrnService: AdminInventoryGrnService = new SupabaseAdminInventoryGrnService();
