///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { getAdminClient } from "@/lib/supabase/admin";

export interface PublicStoreInfo {
  id: string;
  name: string;
  code: string | null;
}

export interface PublicStoreService {
  getStoreById(storeId: string): Promise<PublicStoreInfo | null>;
}

export class SupabasePublicStoreService implements PublicStoreService {
  async getStoreById(storeId: string): Promise<PublicStoreInfo | null> {
    const adminClient = getAdminClient();
    const { data, error } = await adminClient
      .from("stores")
      .select("id, name, code")
      .eq("id", storeId)
      .eq("is_active", true)
      .maybeSingle();

    if (error) throw error;
    return (data as PublicStoreInfo) || null;
  }
}

export const publicStoreService: PublicStoreService = new SupabasePublicStoreService();
