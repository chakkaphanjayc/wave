///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin, type UserSession } from "@/lib/auth/check-access";

export interface OrderStoreInfo {
  id: string;
  name: string;
  code: string;
}

export interface OrderSummary {
  id: string;
  order_number: string;
  status: string;
  channel: string;
  total_amount: number;
  note: string | null;
  customer_name: string | null;
  created_at: string;
  store_id: string;
  stores?: OrderStoreInfo[] | null;
}

export interface OrdersService {
  listOrders(params?: {
    status?: string | null;
    statuses?: string[] | null;
    storeId?: string | null;
    from?: string | null;
    to?: string | null;
    search?: string | null;
    limit?: number | null;
    offset?: number | null;
  }): Promise<OrderSummary[]>;
  getOrderById(orderId: string): Promise<OrderSummary | null>;
  listOrderItems(params: {
    storeId?: string | null;
    from?: string | null;
    to?: string | null;
    status?: string | null;
    statuses?: string[] | null;
  }): Promise<Array<{ product_name: string; quantity: number; total: number }>>;
  createOrder(payload: Partial<OrderSummary>): Promise<OrderSummary>;
  updateOrder(orderId: string, payload: Partial<OrderSummary>): Promise<OrderSummary>;
  deleteOrder(orderId: string): Promise<void>;
  requireAdmin(): Promise<UserSession>;
}

export class SupabaseOrdersService implements OrdersService {
  async requireAdmin(): Promise<UserSession> {
    return requireAdmin();
  }

  async listOrders(params?: {
    status?: string | null;
    statuses?: string[] | null;
    storeId?: string | null;
    from?: string | null;
    to?: string | null;
    search?: string | null;
    limit?: number | null;
    offset?: number | null;
  }): Promise<OrderSummary[]> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    let query = adminClient
      .from("orders")
      .select("id, order_number, status, channel, total_amount, note, customer_name, created_at, store_id, stores(id, name, code)")
      .order("created_at", { ascending: false });

    if (params?.status) {
      query = query.eq("status", params.status);
    }

    if (params?.statuses && params.statuses.length > 0) {
      query = query.in("status", params.statuses);
    }

    if (params?.storeId) {
      query = query.eq("store_id", params.storeId);
    }

    if (params?.from) {
      query = query.gte("created_at", params.from);
    }

    if (params?.to) {
      query = query.lte("created_at", params.to);
    }

    if (params?.search) {
      const term = `%${params.search}%`;
      query = query.or(`order_number.ilike.${term},customer_name.ilike.${term}`);
    }

    if (params?.limit !== null && params?.limit !== undefined) {
      query = query.limit(params.limit);
    }

    if (params?.offset !== null && params?.offset !== undefined) {
      query = query.range(params.offset, params.offset + (params.limit ?? 50) - 1);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data as OrderSummary[]) || [];
  }

  async listOrderItems(params: {
    storeId?: string | null;
    from?: string | null;
    to?: string | null;
    status?: string | null;
    statuses?: string[] | null;
  }): Promise<Array<{ product_name: string; quantity: number; total: number }>> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    let query = adminClient
      .from("order_items")
      .select("product_name, quantity, total, orders!inner(store_id, status, created_at)");

    if (params.storeId) {
      query = query.eq("orders.store_id", params.storeId);
    }

    if (params.status) {
      query = query.eq("orders.status", params.status);
    }

    if (params.statuses && params.statuses.length > 0) {
      query = query.in("orders.status", params.statuses);
    }

    if (params.from) {
      query = query.gte("orders.created_at", params.from);
    }

    if (params.to) {
      query = query.lte("orders.created_at", params.to);
    }

    const { data, error } = await query;
    if (error) throw error;
    const items = (data as Array<{ product_name: string; quantity: number; total: number }>) || [];
    return items;
  }

  async getOrderById(orderId: string): Promise<OrderSummary | null> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { data, error } = await adminClient
      .from("orders")
      .select("id, order_number, status, channel, total_amount, note, customer_name, created_at, store_id, stores(id, name, code)")
      .eq("id", orderId)
      .maybeSingle();

    if (error) throw error;
    return (data as OrderSummary) || null;
  }

  async createOrder(payload: Partial<OrderSummary>): Promise<OrderSummary> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { data, error } = await adminClient
      .from("orders")
      .insert(payload)
      .select("id, order_number, status, channel, total_amount, note, customer_name, created_at, store_id, stores(id, name, code)")
      .single();

    if (error) throw error;
    return data as OrderSummary;
  }

  async updateOrder(orderId: string, payload: Partial<OrderSummary>): Promise<OrderSummary> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { data, error } = await adminClient
      .from("orders")
      .update(payload)
      .eq("id", orderId)
      .select("id, order_number, status, channel, total_amount, note, customer_name, created_at, store_id, stores(id, name, code)")
      .single();

    if (error) throw error;
    return data as OrderSummary;
  }

  async deleteOrder(orderId: string): Promise<void> {
    await this.requireAdmin();

    const adminClient = getAdminClient();
    const { error } = await adminClient
      .from("orders")
      .delete()
      .eq("id", orderId);

    if (error) throw error;
  }
}

export const ordersService: OrdersService = new SupabaseOrdersService();
