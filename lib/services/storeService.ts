///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { getAdminClient } from "@/lib/supabase/admin";
import { requireStoreAccess, type UserSession } from "@/lib/auth/check-access";

export interface StoreInfo {
  id: string;
  name: string;
  code: string | null;
  warehouse_type: string | null;
}

export interface StoreService {
  getStoreById(storeId: string): Promise<StoreInfo | null>;
  requireStoreAccess(storeId: string): Promise<UserSession>;
}

export class SupabaseStoreService implements StoreService {
  async requireStoreAccess(storeId: string): Promise<UserSession> {
    return requireStoreAccess(storeId);
  }

  async getStoreById(storeId: string): Promise<StoreInfo | null> {
    await this.requireStoreAccess(storeId);

    const adminClient = getAdminClient();
    const { data, error } = await adminClient
      .from("stores")
      .select("id, name, code, warehouse_type")
      .eq("id", storeId)
      .maybeSingle();

    if (error) throw error;
    return (data as StoreInfo) || null;
  }
}

export const storeService: StoreService = new SupabaseStoreService();
