///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { getAdminClient } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import { requireStoreAccess, type UserSession } from "@/lib/auth/check-access";

export interface StoreManageSnapshot {
  store: { id: string; name: string; code: string };
  categories: Record<string, unknown>[];
  products: Record<string, unknown>[];
  storeCategories: Record<string, unknown>[];
  storeProducts: Record<string, unknown>[];
  units: Record<string, unknown>[];
  inventoryItems: Record<string, unknown>[];
  centralStocks: Record<string, unknown>[];
  customProducts: Record<string, unknown>[];
  promotions: Record<string, unknown>[];
  promotionProducts: Record<string, unknown>[];
  recipes: Record<string, unknown>[];
}

export interface StoreManageService {
  getSnapshot(storeId: string): Promise<StoreManageSnapshot>;
  toggleCategory(storeId: string, categoryId: string, isActive: boolean): Promise<void>;
  toggleProductAvailability(storeId: string, productId: string, isAvailable: boolean): Promise<void>;
  updateProductPrice(storeId: string, productId: string, price: number | null): Promise<void>;
  saveInventoryItem(storeId: string, payload: Record<string, unknown>, itemId?: string | null): Promise<void>;
  saveCustomProduct(storeId: string, payload: Record<string, unknown>, itemId?: string | null): Promise<void>;
  toggleCustomProduct(storeId: string, itemId: string, isAvailable: boolean): Promise<void>;
  savePromotion(storeId: string, payload: Record<string, unknown>, promotionId?: string | null, selectedProducts?: Array<{ type: "master" | "custom"; id: string }>): Promise<void>;
  deletePromotion(storeId: string, promotionId: string): Promise<void>;
  togglePromotion(storeId: string, promotionId: string, isActive: boolean): Promise<void>;
  addRecipeIngredient(storeId: string, payload: Record<string, unknown>): Promise<void>;
  deleteRecipeIngredient(storeId: string, recipeId: string): Promise<void>;
  requireStoreAccess(storeId: string): Promise<UserSession>;
}

export class SupabaseStoreManageService implements StoreManageService {
  private async getClient() {
    try {
      return getAdminClient();
    } catch (error) {
      console.warn("Admin client unavailable, falling back to server client", error);
      return supabaseServer();
    }
  }

  async requireStoreAccess(storeId: string): Promise<UserSession> {
    return requireStoreAccess(storeId);
  }

  async getSnapshot(storeId: string): Promise<StoreManageSnapshot> {
    await this.requireStoreAccess(storeId);

    const adminClient = await this.getClient();
    const { data: storeData, error: storeError } = await adminClient
      .from("stores")
      .select("id, name, code")
      .eq("id", storeId)
      .single();

    if (storeError || !storeData) throw storeError || new Error("Store not found");

    const [catData, prodData, storeCatData, storeProdData, unitsData, centralData, customProdData, promoData, promoProductsData] = await Promise.all([
      adminClient.from("master_categories").select("*").order("sort_order"),
      adminClient.from("master_products").select("*").order("sort_order"),
      adminClient.from("store_categories").select("*").eq("store_id", storeId),
      adminClient.from("store_products").select("*").eq("store_id", storeId),
      adminClient.from("measurement_units").select("*").order("sort_order"),
      adminClient.from("central_stock").select(`*, product_categories (name, name_th), storage_locations (name, name_th)`).order("item_name"),
      adminClient.from("store_custom_products").select("*").eq("store_id", storeId).order("sort_order"),
      adminClient.from("store_promotions").select("*").eq("store_id", storeId).order("created_at", { ascending: false }),
      adminClient.from("promotion_products").select("*"),
    ]);

    if (catData.error) throw catData.error;
    if (prodData.error) throw prodData.error;
    if (storeCatData.error) throw storeCatData.error;
    if (storeProdData.error) throw storeProdData.error;
    if (unitsData.error) throw unitsData.error;
    if (centralData.error) throw centralData.error;
    if (customProdData.error) throw customProdData.error;
    if (promoData.error) throw promoData.error;
    if (promoProductsData.error) throw promoProductsData.error;

    let inventoryItems: Record<string, unknown>[] = [];
    try {
      const invData = await adminClient.from("inventory_items").select("*").eq("store_id", storeId).order("name");
      if (invData.error) {
        if ((invData.error as { code?: string }).code !== "PGRST205") {
          throw invData.error;
        }
      } else {
        inventoryItems = invData.data || [];
      }
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code !== "PGRST205") {
        throw error;
      }
    }

    let recipes: Record<string, unknown>[] = [];
    try {
      const recipesData = await adminClient.from("product_recipes").select("*");
      if (recipesData.error) {
        if ((recipesData.error as { code?: string }).code !== "PGRST205") {
          throw recipesData.error;
        }
      } else {
        recipes = recipesData.data || [];
      }
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code !== "PGRST205") {
        throw error;
      }
    }

    return {
      store: storeData as { id: string; name: string; code: string },
      categories: catData.data || [],
      products: prodData.data || [],
      storeCategories: storeCatData.data || [],
      storeProducts: storeProdData.data || [],
      units: unitsData.data || [],
      inventoryItems,
      centralStocks: centralData.data || [],
      customProducts: customProdData.data || [],
      promotions: promoData.data || [],
      promotionProducts: promoProductsData.data || [],
      recipes,
    };
  }

  async toggleCategory(storeId: string, categoryId: string, isActive: boolean): Promise<void> {
    await this.requireStoreAccess(storeId);
    const adminClient = await this.getClient();

    const { data: existing, error: existingError } = await adminClient
      .from("store_categories")
      .select("id")
      .eq("store_id", storeId)
      .eq("master_category_id", categoryId)
      .maybeSingle();

    if (existingError) throw existingError;

    if (existing) {
      const { error } = await adminClient
        .from("store_categories")
        .update({ is_active: isActive })
        .eq("id", existing.id);
      if (error) throw error;
    } else {
      const { error } = await adminClient
        .from("store_categories")
        .insert({
          store_id: storeId,
          master_category_id: categoryId,
          is_active: isActive,
          is_visible: true,
        });
      if (error) throw error;
    }
  }

  async toggleProductAvailability(storeId: string, productId: string, isAvailable: boolean): Promise<void> {
    await this.requireStoreAccess(storeId);
    const adminClient = await this.getClient();

    const { data: existing, error: existingError } = await adminClient
      .from("store_products")
      .select("id")
      .eq("store_id", storeId)
      .eq("master_product_id", productId)
      .maybeSingle();

    if (existingError) throw existingError;

    if (existing) {
      const { error } = await adminClient
        .from("store_products")
        .update({ is_available: isAvailable })
        .eq("id", existing.id);
      if (error) throw error;
    } else {
      const { error } = await adminClient
        .from("store_products")
        .insert({
          store_id: storeId,
          master_product_id: productId,
          is_available: isAvailable,
          is_visible: true,
        });
      if (error) throw error;
    }
  }

  async updateProductPrice(storeId: string, productId: string, price: number | null): Promise<void> {
    await this.requireStoreAccess(storeId);
    const adminClient = await this.getClient();

    const { data: existing, error: existingError } = await adminClient
      .from("store_products")
      .select("id")
      .eq("store_id", storeId)
      .eq("master_product_id", productId)
      .maybeSingle();

    if (existingError) throw existingError;

    if (existing) {
      const { error } = await adminClient
        .from("store_products")
        .update({ custom_price: price, price })
        .eq("id", existing.id);
      if (error) throw error;
    } else {
      const { error } = await adminClient
        .from("store_products")
        .insert({
          store_id: storeId,
          master_product_id: productId,
          custom_price: price,
          price,
          is_available: false,
          is_visible: true,
        });
      if (error) throw error;
    }
  }

  async saveInventoryItem(storeId: string, payload: Record<string, unknown>, itemId?: string | null): Promise<void> {
    await this.requireStoreAccess(storeId);
    const adminClient = await this.getClient();

    if (itemId) {
      const { error } = await adminClient
        .from("inventory_items")
        .update(payload)
        .eq("id", itemId);
      if (error) throw error;
      return;
    }

    const { error } = await adminClient
      .from("inventory_items")
      .insert(payload);
    if (error) throw error;
  }

  async saveCustomProduct(storeId: string, payload: Record<string, unknown>, itemId?: string | null): Promise<void> {
    await this.requireStoreAccess(storeId);
    const adminClient = await this.getClient();

    if (itemId) {
      const { error } = await adminClient
        .from("store_custom_products")
        .update(payload)
        .eq("id", itemId);
      if (error) throw error;
      return;
    }

    const { data: existing } = await adminClient
      .from("store_custom_products")
      .select("sort_order")
      .eq("store_id", storeId);

    const maxSort = Math.max(...(existing || []).map((item: { sort_order?: number | null }) => item.sort_order || 0), 0);

    const { error } = await adminClient
      .from("store_custom_products")
      .insert({
        ...payload,
        sort_order: maxSort + 1,
      });
    if (error) throw error;
  }

  async toggleCustomProduct(storeId: string, itemId: string, isAvailable: boolean): Promise<void> {
    await this.requireStoreAccess(storeId);
    const adminClient = await this.getClient();
    const { error } = await adminClient
      .from("store_custom_products")
      .update({ is_available: isAvailable })
      .eq("id", itemId);
    if (error) throw error;
  }

  async savePromotion(storeId: string, payload: Record<string, unknown>, promotionId?: string | null, selectedProducts?: Array<{ type: "master" | "custom"; id: string }>): Promise<void> {
    await this.requireStoreAccess(storeId);
    const adminClient = await this.getClient();

    let promoId = promotionId;

    if (promoId) {
      const { error } = await adminClient
        .from("store_promotions")
        .update(payload)
        .eq("id", promoId);
      if (error) throw error;

      await adminClient.from("promotion_products").delete().eq("promotion_id", promoId);
    } else {
      const { data, error } = await adminClient
        .from("store_promotions")
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      promoId = data.id;
    }

    if (selectedProducts && selectedProducts.length > 0) {
      const productLinks = selectedProducts.map((product) => ({
        promotion_id: promoId,
        store_product_id: product.type === "master" ? product.id : null,
        custom_product_id: product.type === "custom" ? product.id : null,
      }));

      const { error } = await adminClient
        .from("promotion_products")
        .insert(productLinks);
      if (error) throw error;
    }
  }

  async deletePromotion(storeId: string, promotionId: string): Promise<void> {
    await this.requireStoreAccess(storeId);
    const adminClient = await this.getClient();
    const { error } = await adminClient
      .from("store_promotions")
      .delete()
      .eq("id", promotionId);
    if (error) throw error;
  }

  async togglePromotion(storeId: string, promotionId: string, isActive: boolean): Promise<void> {
    await this.requireStoreAccess(storeId);
    const adminClient = await this.getClient();
    const { error } = await adminClient
      .from("store_promotions")
      .update({ is_active: isActive })
      .eq("id", promotionId);
    if (error) throw error;
  }

  async addRecipeIngredient(storeId: string, payload: Record<string, unknown>): Promise<void> {
    await this.requireStoreAccess(storeId);
    const adminClient = await this.getClient();
    const { error } = await adminClient
      .from("product_recipes")
      .insert(payload);
    if (error) throw error;
  }

  async deleteRecipeIngredient(storeId: string, recipeId: string): Promise<void> {
    await this.requireStoreAccess(storeId);
    const adminClient = await this.getClient();
    const { error } = await adminClient
      .from("product_recipes")
      .delete()
      .eq("id", recipeId);
    if (error) throw error;
  }
}

export const storeManageService: StoreManageService = new SupabaseStoreManageService();
