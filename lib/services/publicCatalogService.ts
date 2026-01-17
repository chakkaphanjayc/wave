///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { getAdminClient } from "@/lib/supabase/admin";

export interface PublicCategory {
  id: string;
  name: string;
  name_th: string | null;
  sort_order: number | null;
}

export interface PublicProduct {
  id: string;
  name: string;
  name_th: string | null;
  description: string | null;
  image_url: string | null;
  base_price: number;
  master_category_id: string;
  sort_order: number | null;
}

export interface PublicCatalogService {
  listCategories(): Promise<PublicCategory[]>;
  listProducts(): Promise<PublicProduct[]>;
}

export class SupabasePublicCatalogService implements PublicCatalogService {
  async listCategories(): Promise<PublicCategory[]> {
    const adminClient = getAdminClient();
    const { data, error } = await adminClient
      .from("master_categories")
      .select("id, name, name_th, sort_order")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });

    if (error) throw error;
    return (data as PublicCategory[]) || [];
  }

  async listProducts(): Promise<PublicProduct[]> {
    const adminClient = getAdminClient();
    const { data, error } = await adminClient
      .from("master_products")
      .select("id, name, name_th, description, image_url, base_price, master_category_id, sort_order")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });

    if (error) throw error;
    return (data as PublicProduct[]) || [];
  }
}

export const publicCatalogService: PublicCatalogService = new SupabasePublicCatalogService();
