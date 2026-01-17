///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin, type UserSession } from "@/lib/auth/check-access";

export interface InventoryStock {
  id: string;
  product_id: string | null;
  item_name: string | null;
  item_name_th: string | null;
  item_sku: string | null;
  category_id: string | null;
  barcode: string | null;
  location_id: string | null;
  quantity_in_stock: number;
  unit_id: string | null;
  minimum_quantity: number;
  reorder_point: number;
  maximum_quantity: number;
  unit_cost: number | null;
  is_low_stock: boolean;
  is_out_of_stock: boolean;
  is_overstocked: boolean;
  created_at: string;
  warehouse_id?: string | null;
}

export interface StorageLocationDto {
  id: string;
  code: string;
  name: string;
  name_th: string | null;
  zone: string | null;
  warehouse_id: string | null;
  is_active: boolean | null;
  sort_order: number | null;
}

export interface InventoryService {
  listStocks(params?: {
    warehouseId?: string | null;
    search?: string | null;
    limit?: number | null;
    offset?: number | null;
  }): Promise<InventoryStock[]>;
  listLocations(params?: {
    warehouseId?: string | null;
    limit?: number | null;
    offset?: number | null;
  }): Promise<StorageLocationDto[]>;
  requireAdmin(): Promise<UserSession>;
}

export class SupabaseInventoryService implements InventoryService {
  async requireAdmin(): Promise<UserSession> {
    return requireAdmin();
  }

  async listStocks(params?: {
    warehouseId?: string | null;
    search?: string | null;
    limit?: number | null;
    offset?: number | null;
  }): Promise<InventoryStock[]> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    let query = adminClient
      .from("central_stock")
      .select(
        "id, product_id, item_name, item_name_th, item_sku, category_id, barcode, location_id, quantity_in_stock, unit_id, minimum_quantity, reorder_point, maximum_quantity, unit_cost, is_low_stock, is_out_of_stock, is_overstocked, created_at, warehouse_id"
      )
      .order("created_at", { ascending: false });

    if (params?.warehouseId) {
      query = query.eq("warehouse_id", params.warehouseId);
    }

    if (params?.search) {
      const term = `%${params.search}%`;
      query = query.or(`item_name.ilike.${term},item_name_th.ilike.${term},item_sku.ilike.${term},barcode.ilike.${term}`);
    }

    if (params?.limit !== null && params?.limit !== undefined) {
      query = query.limit(params.limit);
    }

    if (params?.offset !== null && params?.offset !== undefined) {
      query = query.range(params.offset, params.offset + (params.limit ?? 50) - 1);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }

  async listLocations(params?: {
    warehouseId?: string | null;
    limit?: number | null;
    offset?: number | null;
  }): Promise<StorageLocationDto[]> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    let query = adminClient
      .from("storage_locations")
      .select("id, code, name, name_th, zone, warehouse_id, is_active, sort_order")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });

    if (params?.warehouseId) {
      query = query.eq("warehouse_id", params.warehouseId);
    }

    if (params?.limit !== null && params?.limit !== undefined) {
      query = query.limit(params.limit);
    }

    if (params?.offset !== null && params?.offset !== undefined) {
      query = query.range(params.offset, params.offset + (params.limit ?? 50) - 1);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }
}

export const inventoryService: InventoryService = new SupabaseInventoryService();
