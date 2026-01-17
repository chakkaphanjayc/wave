///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin, type UserSession } from "@/lib/auth/check-access";

export interface AdminStockService {
  listSnapshot(params: { warehouseId?: string | null }): Promise<Record<string, unknown>>;
  listWarehouses(): Promise<Record<string, unknown>[]>;
  listMovements(stockId: string): Promise<Record<string, unknown>[]>;
  adjustStock(params: {
    stockId: string;
    quantityChange: number;
    movementType: string;
    notes?: string | null;
  }): Promise<void>;
  addCustomItem(params: { rpcPayload: Record<string, unknown>; categoryId?: string | null; locationId?: string | null }): Promise<void>;
  updateStock(stockId: string, payload: Record<string, unknown>): Promise<void>;
  deleteStock(stockId: string): Promise<void>;
  createUnit(payload: Record<string, unknown>): Promise<Record<string, unknown>>;
  createSupplier(payload: Record<string, unknown>): Promise<Record<string, unknown>>;
  createCategory(payload: { code: string; name: string; name_th?: string | null }): Promise<string>;
  createLocation(payload: { code: string; name: string; name_th?: string | null; zone?: string | null; warehouse_id?: string | null }): Promise<string>;
  requireAdmin(): Promise<UserSession>;
}

export class SupabaseAdminStockService implements AdminStockService {
  async requireAdmin(): Promise<UserSession> {
    return requireAdmin();
  }

  async listSnapshot(params: { warehouseId?: string | null }): Promise<Record<string, unknown>> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    let stockQuery = adminClient
      .from("central_stock")
      .select("*")
      .order("created_at", { ascending: false });

    if (params.warehouseId) {
      stockQuery = stockQuery.eq("warehouse_id", params.warehouseId);
    }

    const [stockRes, unitRes, supplierRes, categoryRes, locationRes] = await Promise.all([
      stockQuery,
      adminClient.from("measurement_units").select("id, name, name_th, abbreviation").order("sort_order"),
      adminClient.from("suppliers").select("id, name, name_th, contact_person, email, phone").eq("is_active", true).order("name"),
      adminClient.from("product_categories").select("id, code, name, name_th").eq("is_active", true).order("sort_order"),
      params.warehouseId
        ? adminClient
            .from("storage_locations")
            .select("id, code, name, name_th, zone, warehouse_id")
            .eq("is_active", true)
            .eq("warehouse_id", params.warehouseId)
            .order("sort_order")
        : adminClient
            .from("storage_locations")
            .select("id, code, name, name_th, zone, warehouse_id")
            .eq("is_active", true)
            .order("sort_order"),
    ]);

    if (stockRes.error) throw stockRes.error;
    if (unitRes.error) throw unitRes.error;
    if (supplierRes.error) throw supplierRes.error;
    if (categoryRes.error) throw categoryRes.error;
    if (locationRes.error) throw locationRes.error;

    const units = unitRes.data || [];
    const stocks = (stockRes.data || []).map((stock: Record<string, unknown>) => ({
      ...stock,
      measurement_units: units.find((unit: any) => unit.id === stock.unit_id) || null,
    }));

    return {
      stocks,
      units,
      suppliers: supplierRes.data || [],
      categories: categoryRes.data || [],
      locations: locationRes.data || [],
    };
  }

  async listWarehouses(): Promise<Record<string, unknown>[]> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { data, error } = await adminClient
      .from("stores")
      .select("id, name, warehouse_type")
      .order("name");

    if (error) throw error;
    return data || [];
  }

  async listMovements(stockId: string): Promise<Record<string, unknown>[]> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { data, error } = await adminClient
      .from("central_stock_movements")
      .select("*, stores:store_id (name, code)")
      .eq("central_stock_id", stockId)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) throw error;
    return data || [];
  }

  async adjustStock(params: { stockId: string; quantityChange: number; movementType: string; notes?: string | null }): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { error } = await adminClient.rpc("update_central_stock", {
      p_central_stock_id: params.stockId,
      p_quantity_change: params.quantityChange,
      p_movement_type: params.movementType,
      p_notes: params.notes ?? null,
    });

    if (error) throw error;
  }

  async addCustomItem(params: { rpcPayload: Record<string, unknown>; categoryId?: string | null; locationId?: string | null }): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { error } = await adminClient.rpc("init_central_stock_for_custom_item", params.rpcPayload);
    if (error) throw error;

    const categoryId = params.categoryId || null;
    const locationId = params.locationId || null;
    const itemName = params.rpcPayload.p_item_name as string | undefined;

    if (itemName && (categoryId || locationId)) {
      const { data: newStock } = await adminClient
        .from("central_stock")
        .select("id")
        .eq("item_name", itemName)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      if (newStock) {
        await adminClient
          .from("central_stock")
          .update({
            category_id: categoryId || null,
            location_id: locationId || null,
          })
          .eq("id", newStock.id);
      }
    }
  }

  async updateStock(stockId: string, payload: Record<string, unknown>): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { error } = await adminClient
      .from("central_stock")
      .update(payload)
      .eq("id", stockId);

    if (error) throw error;
  }

  async deleteStock(stockId: string): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { error } = await adminClient
      .from("central_stock")
      .delete()
      .eq("id", stockId);

    if (error) throw error;
  }

  async createUnit(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { data, error } = await adminClient
      .from("measurement_units")
      .insert([payload])
      .select()
      .single();

    if (error) throw error;
    return data as Record<string, unknown>;
  }

  async createSupplier(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { data, error } = await adminClient
      .from("suppliers")
      .insert(payload)
      .select()
      .single();

    if (error) throw error;
    return data as Record<string, unknown>;
  }

  async createCategory(payload: { code: string; name: string; name_th?: string | null }): Promise<string> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { data, error } = await adminClient.rpc("create_product_category", {
      p_code: payload.code,
      p_name: payload.name,
      p_name_th: payload.name_th ?? null,
    });

    if (error) throw error;
    return data as string;
  }

  async createLocation(payload: { code: string; name: string; name_th?: string | null; zone?: string | null; warehouse_id?: string | null }): Promise<string> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { data, error } = await adminClient.rpc("create_storage_location", {
      p_code: payload.code,
      p_name: payload.name,
      p_name_th: payload.name_th ?? null,
      p_zone: payload.zone ?? null,
      p_warehouse_id: payload.warehouse_id ?? null,
    });

    if (error) throw error;
    return data as string;
  }
}

export const adminStockService: AdminStockService = new SupabaseAdminStockService();
