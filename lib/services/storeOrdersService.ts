///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { supabaseServer } from "@/lib/supabase/server";
import { requireStoreAccess, type UserSession } from "@/lib/auth/check-access";

export interface StoreOrderSummary {
  id: string;
  order_number: string;
  status: string;
  channel: string;
  total_amount: number;
  created_at: string;
  ready_at?: string | null;
  completed_at?: string | null;
  updated_at?: string | null;
  store_id: string;
}

export interface StoreOrderItem {
  id: string;
  order_id: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  total: number;
  selected_options?: Record<string, unknown> | null;
}

export interface StoreOrdersService {
  listStoreOrders(params: {
    storeId: string;
    statuses?: string[] | null;
    from?: string | null;
    to?: string | null;
    limit?: number | null;
    offset?: number | null;
  }): Promise<StoreOrderSummary[]>;
  listOrderItems(params: {
    storeId: string;
    orderIds: string[];
  }): Promise<StoreOrderItem[]>;
  updateOrderStatus(params: {
    storeId: string;
    orderId: string;
    status: string;
    readyAt?: string | null;
    completedAt?: string | null;
  }): Promise<StoreOrderSummary | null>;
  requireStoreAccess(storeId: string): Promise<UserSession>;
}

export class SupabaseStoreOrdersService implements StoreOrdersService {
  async requireStoreAccess(storeId: string): Promise<UserSession> {
    return requireStoreAccess(storeId);
  }

  async listStoreOrders(params: {
    storeId: string;
    statuses?: string[] | null;
    from?: string | null;
    to?: string | null;
    limit?: number | null;
    offset?: number | null;
  }): Promise<StoreOrderSummary[]> {
    await this.requireStoreAccess(params.storeId);
    const supabase = await supabaseServer();

    let query = supabase
      .from("orders")
      .select("id, order_number, status, channel, total_amount, created_at, ready_at, completed_at, updated_at, store_id")
      .eq("store_id", params.storeId)
      .order("created_at", { ascending: false });

    if (params.statuses && params.statuses.length > 0) {
      query = query.in("status", params.statuses);
    }

    if (params.from) {
      query = query.gte("created_at", params.from);
    }

    if (params.to) {
      query = query.lte("created_at", params.to);
    }

    if (params.limit !== null && params.limit !== undefined) {
      query = query.limit(params.limit);
    }

    if (params.offset !== null && params.offset !== undefined) {
      query = query.range(params.offset, params.offset + (params.limit ?? 50) - 1);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data as StoreOrderSummary[]) || [];
  }

  async listOrderItems(params: { storeId: string; orderIds: string[] }): Promise<StoreOrderItem[]> {
    await this.requireStoreAccess(params.storeId);
    const supabase = await supabaseServer();

    const { data, error } = await supabase
      .from("order_items")
      .select("id, order_id, product_name, quantity, unit_price, total, selected_options, orders!inner(store_id)")
      .in("order_id", params.orderIds)
      .eq("orders.store_id", params.storeId);

    if (error) throw error;

    return (data as Array<StoreOrderItem & { orders?: { store_id: string }[] }>)
      .map((item) => {
        const { orders, ...rest } = item;
        void orders;
        return rest;
      });
  }

  async updateOrderStatus(params: {
    storeId: string;
    orderId: string;
    status: string;
    readyAt?: string | null;
    completedAt?: string | null;
  }): Promise<StoreOrderSummary | null> {
    await this.requireStoreAccess(params.storeId);
    const supabase = await supabaseServer();

    const now = new Date().toISOString();
    const updatePayload: Record<string, unknown> = {
      status: params.status,
      updated_at: now,
    };

    if (params.readyAt !== undefined) updatePayload.ready_at = params.readyAt;
    if (params.completedAt !== undefined) updatePayload.completed_at = params.completedAt;

    const { data, error } = await supabase
      .from("orders")
      .update(updatePayload)
      .eq("id", params.orderId)
      .eq("store_id", params.storeId)
      .select("id, order_number, status, channel, total_amount, created_at, ready_at, completed_at, updated_at, store_id")
      .maybeSingle();

    if (error) throw error;
    return (data as StoreOrderSummary) || null;
  }
}

export const storeOrdersService: StoreOrdersService = new SupabaseStoreOrdersService();
