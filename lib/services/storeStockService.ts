///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { getAdminClient } from "@/lib/supabase/admin";
import { requireStoreAccess, type UserSession } from "@/lib/auth/check-access";

export interface StoreStockStoreInfo {
  id: string;
  name: string;
  code: string | null;
}

export interface StoreProductStock {
  id: string;
  store_id: string;
  product_id: string;
  quantity_in_stock: number;
  min_stock_level: number;
  max_stock_level: number;
  is_low_stock: boolean;
  is_out_of_stock: boolean;
  unit_cost: number;
  notes: string | null;
  master_products: {
    id: string;
    name: string;
    name_th: string | null;
    sku: string | null;
  };
}

export interface StockMovement {
  id: string;
  movement_type: string;
  quantity_change: number;
  quantity_before: number;
  quantity_after: number;
  notes: string | null;
  created_at: string;
  product_stock_id: string;
}

export interface StockRequest {
  id: string;
  store_id: string;
  product_id: string;
  requested_quantity: number;
  approved_quantity: number | null;
  received_quantity: number | null;
  status: string;
  request_notes: string | null;
  admin_notes: string | null;
  requested_at: string;
  approved_at: string | null;
  sent_at: string | null;
  delivered_at: string | null;
  rejected_reason: string | null;
  tracking_number: string | null;
  master_products?: {
    id: string;
    name: string;
    name_th: string | null;
    sku: string | null;
  };
}

export interface CentralStockItem {
  id: string;
  item_name: string;
  item_sku: string;
  barcode: string | null;
  quantity_in_stock: number;
  unit_cost: number;
  category_id: string | null;
  location_id: string | null;
  product_id: string | null;
  master_products?: {
    id: string;
    name: string;
    name_th: string | null;
    sku: string | null;
  } | null;
  product_categories?: {
    name: string;
    name_th: string | null;
  } | null;
  storage_locations?: {
    name: string;
    name_th: string | null;
  } | null;
}

export interface StoreStockSnapshot {
  store: StoreStockStoreInfo;
  stocks: StoreProductStock[];
  requests: StockRequest[];
  centralStocks: CentralStockItem[];
  movements: StockMovement[];
}

export interface StoreStockService {
  getSnapshot(storeId: string): Promise<StoreStockSnapshot>;
  updateStock(params: {
    storeId: string;
    productStockId: string;
    quantityChange: number;
    movementType: string;
    notes?: string | null;
  }): Promise<void>;
  createRequest(params: {
    storeId: string;
    productId: string;
    requestedQuantity: number;
    requestNotes?: string | null;
  }): Promise<void>;
  receiveStock(params: { storeId: string; requestId: string; receivedQuantity: number }): Promise<void>;
  requireStoreAccess(storeId: string): Promise<UserSession>;
}

export class SupabaseStoreStockService implements StoreStockService {
  async requireStoreAccess(storeId: string): Promise<UserSession> {
    return requireStoreAccess(storeId);
  }

  async getSnapshot(storeId: string): Promise<StoreStockSnapshot> {
    await this.requireStoreAccess(storeId);

    const adminClient = getAdminClient();
    const { data: storeData, error: storeError } = await adminClient
      .from("stores")
      .select("id, name, code")
      .eq("id", storeId)
      .single();

    if (storeError || !storeData) throw storeError || new Error("Store not found");

    const [stockRes, requestRes, centralRes] = await Promise.all([
      adminClient
        .from("product_stock")
        .select("*, master_products:product_id (id, name, name_th, sku)")
        .eq("store_id", storeId)
        .order("is_out_of_stock", { ascending: false })
        .order("is_low_stock", { ascending: false }),
      adminClient
        .from("stock_requests")
        .select("*, master_products:product_id (id, name, name_th, sku)")
        .eq("store_id", storeId)
        .order("requested_at", { ascending: false }),
      adminClient
        .from("central_stock")
        .select("*, master_products (id, name, name_th, sku), product_categories (name, name_th), storage_locations (name, name_th)")
        .order("item_name"),
    ]);

    if (stockRes.error) throw stockRes.error;
    if (requestRes.error) throw requestRes.error;
    if (centralRes.error) throw centralRes.error;

    const stocks = (stockRes.data as StoreProductStock[]) || [];
    const stockIds = stocks.map((stock) => stock.id);

    let movements: StockMovement[] = [];
    if (stockIds.length > 0) {
      const { data: movementData, error: movementError } = await adminClient
        .from("stock_movements")
        .select("*")
        .in("product_stock_id", stockIds)
        .order("created_at", { ascending: false })
        .limit(50);

      if (movementError) throw movementError;
      movements = (movementData as StockMovement[]) || [];
    }

    return {
      store: storeData as StoreStockStoreInfo,
      stocks,
      requests: (requestRes.data as StockRequest[]) || [],
      centralStocks: (centralRes.data as CentralStockItem[]) || [],
      movements,
    };
  }

  async updateStock(params: {
    storeId: string;
    productStockId: string;
    quantityChange: number;
    movementType: string;
    notes?: string | null;
  }): Promise<void> {
    await this.requireStoreAccess(params.storeId);

    const adminClient = getAdminClient();
    const { data: stockData, error: stockError } = await adminClient
      .from("product_stock")
      .select("id, store_id")
      .eq("id", params.productStockId)
      .maybeSingle();

    if (stockError) throw stockError;
    if (!stockData || stockData.store_id !== params.storeId) {
      throw new Error("Stock not found");
    }

    const { error } = await adminClient.rpc("update_product_stock", {
      p_product_stock_id: params.productStockId,
      p_quantity_change: params.quantityChange,
      p_movement_type: params.movementType,
      p_notes: params.notes ?? null,
    });

    if (error) throw error;
  }

  async createRequest(params: {
    storeId: string;
    productId: string;
    requestedQuantity: number;
    requestNotes?: string | null;
  }): Promise<void> {
    await this.requireStoreAccess(params.storeId);

    const adminClient = getAdminClient();
    const { error } = await adminClient
      .from("stock_requests")
      .insert({
        store_id: params.storeId,
        product_id: params.productId,
        requested_quantity: params.requestedQuantity,
        request_notes: params.requestNotes ?? null,
        status: "pending",
        requested_at: new Date().toISOString(),
      });

    if (error) throw error;
  }

  async receiveStock(params: { storeId: string; requestId: string; receivedQuantity: number }): Promise<void> {
    await this.requireStoreAccess(params.storeId);

    const adminClient = getAdminClient();
    const { data: requestData, error: requestError } = await adminClient
      .from("stock_requests")
      .select("id, store_id")
      .eq("id", params.requestId)
      .maybeSingle();

    if (requestError) throw requestError;
    if (!requestData || requestData.store_id !== params.storeId) {
      throw new Error("Request not found");
    }

    const { error } = await adminClient.rpc("receive_stock", {
      p_request_id: params.requestId,
      p_received_quantity: params.receivedQuantity,
    });

    if (error) throw error;
  }
}

export const storeStockService: StoreStockService = new SupabaseStoreStockService();
