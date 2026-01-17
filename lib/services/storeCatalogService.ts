///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { getAdminClient } from "@/lib/supabase/admin";

export interface StoreCatalogStoreInfo {
  id: string;
  name: string;
  code: string | null;
  is_active: boolean | null;
}

export interface StoreCatalogCategory {
  id: string;
  name: string;
  name_th: string | null;
  image_url: string | null;
  sort_order: number | null;
}

export interface StoreCatalogProduct {
  id: string;
  name: string;
  name_th: string | null;
  description: string | null;
  image_url: string | null;
  base_price: number;
  master_category_id: string;
  sort_order: number | null;
}

export interface StoreCatalogStoreProduct {
  id: string;
  master_product_id: string;
  price: number | null;
  custom_price: number | null;
  is_available: boolean;
}

export interface StoreCatalogPromotion {
  id: string;
  name: string;
  name_th: string | null;
  promotion_type: string;
  discount_value: number;
  start_date: string;
  end_date: string;
  is_active: boolean;
  applies_to: string | null;
}

export interface StoreCatalogPromotionProduct {
  promotion_id: string;
  store_product_id: string | null;
}

export interface StoreCatalogSnapshot {
  store: StoreCatalogStoreInfo;
  categories: StoreCatalogCategory[];
  products: StoreCatalogProduct[];
  storeProducts: StoreCatalogStoreProduct[];
  promotions: StoreCatalogPromotion[];
  promotionProducts: StoreCatalogPromotionProduct[];
}

export interface StoreCatalogService {
  getStoreCatalogSnapshot(storeId: string): Promise<StoreCatalogSnapshot | null>;
}

export class SupabaseStoreCatalogService implements StoreCatalogService {
  async getStoreCatalogSnapshot(storeId: string): Promise<StoreCatalogSnapshot | null> {
    const adminClient = getAdminClient();

    const { data: storeData, error: storeError } = await adminClient
      .from("stores")
      .select("id, name, code, is_active")
      .eq("id", storeId)
      .single();

    if (storeError) throw storeError;
    if (!storeData) return null;

    const [categories, products, storeProducts, promotions, promotionProducts] = await Promise.all([
      adminClient
        .from("master_categories")
        .select("id, name, name_th, image_url, sort_order")
        .eq("is_active", true)
        .order("sort_order"),
      adminClient
        .from("master_products")
        .select("id, name, name_th, description, image_url, base_price, master_category_id, sort_order")
        .eq("is_active", true)
        .order("sort_order"),
      adminClient
        .from("store_products")
        .select("id, master_product_id, price, custom_price, is_available")
        .eq("store_id", storeId),
      adminClient
        .from("store_promotions")
        .select("id, name, name_th, promotion_type, discount_value, start_date, end_date, is_active, applies_to")
        .eq("store_id", storeId)
        .eq("is_active", true),
      adminClient
        .from("promotion_products")
        .select("promotion_id, store_product_id"),
    ]);

    if (categories.error) throw categories.error;
    if (products.error) throw products.error;
    if (storeProducts.error) throw storeProducts.error;
    if (promotions.error) throw promotions.error;
    if (promotionProducts.error) throw promotionProducts.error;

    return {
      store: storeData as StoreCatalogStoreInfo,
      categories: (categories.data as StoreCatalogCategory[]) || [],
      products: (products.data as StoreCatalogProduct[]) || [],
      storeProducts: (storeProducts.data as StoreCatalogStoreProduct[]) || [],
      promotions: (promotions.data as StoreCatalogPromotion[]) || [],
      promotionProducts: (promotionProducts.data as StoreCatalogPromotionProduct[]) || [],
    };
  }
}

export const storeCatalogService: StoreCatalogService = new SupabaseStoreCatalogService();
