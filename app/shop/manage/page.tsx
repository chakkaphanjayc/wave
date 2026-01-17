"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2025-12-26
///-----------------------------------------------------------------
import { useState, useEffect, useCallback, useMemo, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import Link from "next/link";
import Image from "next/image";
import { getEffectivePermissions, type PermissionsStructure } from "@/lib/auth/permissions";
import { IconLock, IconEye, IconEdit, IconHome, IconArrowRight, IconShoppingBag } from "@tabler/icons-react";
import { UserProfileNav } from "@/app/components/UserProfileNav";
import { StoreProductOptionsModal } from "@/app/shop/components/StoreProductOptionsModal";
import { ShopOrdersManager } from "@/app/shop/components/OrdersManager";
import { ShopSummaryDashboard } from "@/app/shop/components/SummaryDashboard";

const DEFAULT_PRODUCT_IMAGE = "https://placehold.co/200x200/e2e8f0/64748b?text=No+Image";
const DEFAULT_CATEGORY_IMAGE = "https://placehold.co/100x100/e2e8f0/64748b?text=Category";

interface Store {
  id: string;
  name: string;
  code: string;
}

interface Category {
  id: string;
  name: string;
  name_th: string | null;
  image_url: string | null;
  is_active: boolean;
}

interface Product {
  id: string;
  name: string;
  name_th: string | null;
  description: string | null;
  image_url: string | null;
  base_price: number;
  master_category_id: string;
  is_active: boolean;
}

interface StoreCategory {
  id: string;
  store_id: string;
  master_category_id: string;
  is_active: boolean;
}

interface StoreProduct {
  id: string;
  store_id: string;
  master_product_id: string;
  price: number | null;
  custom_price: number | null;
  is_available: boolean;
  stock_quantity: number | null;
}

interface MeasurementUnit {
  id: string;
  code: string;
  name: string;
  name_th: string | null;
  abbreviation: string;
}

interface InventoryItem {
  id: string;
  store_id: string;
  name: string;
  name_th: string | null;
  current_quantity: number;
  min_stock_level: number;
  unit_cost: number;
  base_unit_id: string;
  is_ingredient: boolean;
  is_sellable: boolean;
  category: string | null;
}

interface CentralStock {
  id: string;
  item_name: string;
  item_sku: string;
  barcode: string | null;
  quantity_in_stock: number;
  unit_cost: number;
  category_id: string | null;
  location_id: string | null;
  product_categories?: { name: string; name_th: string | null; } | null;
  storage_locations?: { name: string; name_th: string | null; } | null;
}

interface Promotion {
  id: string;
  store_id: string;
  name: string;
  name_th: string | null;
  promotion_type: string;
  discount_value: number;
  start_date: string;
  end_date: string;
  is_active: boolean;
  applies_to: string | null;
}

interface PromotionProduct {
  id: string;
  promotion_id: string;
  store_product_id: string | null;
  custom_product_id: string | null;
}

interface ProductRecipe {
  id: string;
  store_product_id: string;
  inventory_item_id: string;
  quantity_used: number;
  unit_id: string;
  notes: string | null;
  inventory_item?: InventoryItem;
  unit?: MeasurementUnit;
}

interface StoreCustomProduct {
  id: string;
  store_id: string;
  name: string;
  name_th: string | null;
  description: string | null;
  image_url: string | null;
  price: number;
  category: string | null;
  is_available: boolean;
  is_visible: boolean;
  sort_order: number;
}

type TabType = "categories" | "products" | "pricing" | "promotions" | "custom-menu" | "orders" | "summary";

function ShopMenuManagementContent() {
  const searchParams = useSearchParams();
  const storeId = searchParams?.get("storeId") || searchParams?.get("id") || null;

  const [store, setStore] = useState<Store | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [storeCategories, setStoreCategories] = useState<StoreCategory[]>([]);
  const [storeProducts, setStoreProducts] = useState<StoreProduct[]>([]);
  const [units, setUnits] = useState<MeasurementUnit[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [centralStocks, setCentralStocks] = useState<CentralStock[]>([]);
  const [customProducts, setCustomProducts] = useState<StoreCustomProduct[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [promotionProducts, setPromotionProducts] = useState<PromotionProduct[]>([]);
  const [recipes, setRecipes] = useState<ProductRecipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabType>("summary");
  const [filterCategory, setFilterCategory] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [userPermissions, setUserPermissions] = useState<PermissionsStructure | null>(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null);
  const [profile, setProfile] = useState<{ role: string; full_name?: string | null; permissions?: PermissionsStructure | null; store_id?: string | null } | null>(null);
  const router = useRouter();

  void inventoryItems;

  // Modal states
  const [showInventoryModal, setShowInventoryModal] = useState(false);
  const [showPromotionModal, setShowPromotionModal] = useState(false);
  const [showRecipeModal, setShowRecipeModal] = useState(false);
  const [showCustomProductModal, setShowCustomProductModal] = useState(false);
  const [showProductDetailModal, setShowProductDetailModal] = useState(false);
  const [showProductOptionsModal, setShowProductOptionsModal] = useState(false);
  const [selectedProductDetail, setSelectedProductDetail] = useState<{ type: "master" | "custom"; id: string } | null>(null);
  const [managingOptionsFor, setManagingOptionsFor] = useState<{ storeProductId: string; productName: string } | null>(null);
  const [editingInventoryItem, setEditingInventoryItem] = useState<InventoryItem | null>(null);
  const [editingPromotion, setEditingPromotion] = useState<Promotion | null>(null);
  const [editingCustomProduct, setEditingCustomProduct] = useState<StoreCustomProduct | null>(null);
  const [selectedProductForRecipe, setSelectedProductForRecipe] = useState<string | null>(null);

  // Form states
  const [inventoryForm, setInventoryForm] = useState({
    name: "",
    name_th: "",
    current_quantity: "0",
    min_stock_level: "0",
    unit_cost: "0",
    base_unit_id: "",
    is_ingredient: true,
    is_sellable: false,
    category: "",
  });

  const [promotionForm, setPromotionForm] = useState({
    name: "",
    name_th: "",
    promotion_type: "percentage",
    discount_value: "0",
    start_date: "",
    end_date: "",
    is_active: true,
    applies_to: "all" as "all" | "selected",
    selected_products: [] as { type: "master" | "custom"; id: string }[],
  });

  const [recipeForm, setRecipeForm] = useState({
    inventory_item_id: "",
    quantity_used: "0",
    unit_id: "",
    notes: "",
  });

  const [customProductForm, setCustomProductForm] = useState({
    name: "",
    name_th: "",
    description: "",
    image_url: "",
    price: "0",
    category: "",
  });

  // Permissions helpers
  const canViewMenu = useMemo(() => isSuperAdmin || (userPermissions?.store_features?.view_menu ?? true), [isSuperAdmin, userPermissions]);
  const canManageMenu = useMemo(() => isSuperAdmin || (userPermissions?.store_features?.manage_menu ?? false), [isSuperAdmin, userPermissions]);
  const canManageInventory = useMemo(() => isSuperAdmin || (userPermissions?.store_features?.manage_stock ?? false), [isSuperAdmin, userPermissions]);

  const availableTabs = useMemo(() => {
    const tabs: { id: TabType; label: string; icon: string }[] = [];
    // Summary and Orders first
    tabs.push({ id: "summary", label: "Dashboard", icon: "📊" });
    tabs.push({ id: "orders", label: "Orders", icon: "📋" });
    
    if (canViewMenu) {
      tabs.push({ id: "categories", label: "Categories", icon: "📁" });
      tabs.push({ id: "products", label: "Products", icon: "🍽️" });
      tabs.push({ id: "pricing", label: "Pricing", icon: "💰" });
      tabs.push({ id: "promotions", label: "Promotions", icon: "🎁" });
      tabs.push({ id: "custom-menu", label: "Custom Menu", icon: "⭐" });
    }
    return tabs;
  }, [canViewMenu]);

  // Ensure active account is valid for the current user
  useEffect(() => {
    if (availableTabs.length > 0 && !availableTabs.find(t => t.id === activeTab)) {
      setActiveTab(availableTabs[0].id);
    }
  }, [availableTabs, activeTab]);

  const fetchData = useCallback(async (id: string) => {
    const response = await fetch(`/api/store/manage?storeId=${id}`);
    const payload = await response.json();

    if (!response.ok) {
      toast.error(payload.error || "Store not found");
      setLoading(false);
      return;
    }

    setStore(payload.store || null);

    if (payload.user) {
      setUser({ id: payload.user.id, email: payload.user.email || undefined });
    }

    if (payload.profile) {
      setProfile(payload.profile);
      setIsSuperAdmin(payload.profile.role === "super_admin");

      const perms = getEffectivePermissions(payload.profile.role, payload.profile.permissions as PermissionsStructure);
      setUserPermissions(perms);

      if (payload.profile.role !== "super_admin" && payload.profile.store_id !== id) {
        toast.error("You are not assigned to this store");
        router.replace("/admin/login");
        return;
      }

      if (payload.profile.role !== "super_admin" && !perms.store_features?.view_orders && !perms.store_features?.view_stock && !perms.store_features?.view_menu) {
        toast.error("You don't have permission to view store features");
        router.replace("/admin/login");
        return;
      }
    }

    setCategories(payload.categories || []);
    setProducts(payload.products || []);
    setStoreCategories(payload.storeCategories || []);
    setStoreProducts(payload.storeProducts || []);
    setUnits(payload.units || []);
    setInventoryItems(payload.inventoryItems || []);
    setCentralStocks(payload.centralStocks || []);
    setCustomProducts(payload.customProducts || []);
    setPromotions(payload.promotions || []);
    setPromotionProducts(payload.promotionProducts || []);
    setRecipes(payload.recipes || []);

    setLoading(false);
  }, [router]);

  useEffect(() => {
    const loadData = async () => {
      if (!storeId) {
        setLoading(false);
        return;
      }
      await fetchData(storeId);
    };
    loadData();
  }, [storeId, fetchData]);

  const getCategoryStatus = (categoryId: string): boolean => {
    const storeCategory = storeCategories.find((sc) => sc.master_category_id === categoryId);
    if (!storeCategory) {
      const masterCat = categories.find((c) => c.id === categoryId);
      return masterCat?.is_active ?? true;
    }
    return storeCategory.is_active;
  };

  const getProductStatus = (productId: string): { available: boolean; price: number | null; stock: number | null } => {
    const storeProduct = storeProducts.find((sp) => sp.master_product_id === productId);
    return {
      available: storeProduct?.is_available ?? false,
      price: storeProduct?.custom_price ?? storeProduct?.price ?? null,
      stock: storeProduct?.stock_quantity ?? null,
    };
  };

  const toggleCategoryStatus = async (categoryId: string) => {
    if (!store) return;
    setSaving(true);
    const existing = storeCategories.find((sc) => sc.master_category_id === categoryId);
    const currentStatus = getCategoryStatus(categoryId);
    const newStatus = !currentStatus;

    try {
      void existing;
      const response = await fetch("/api/store/manage/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "toggleCategory",
          storeId: store.id,
          categoryId,
          isActive: newStatus,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed");

      await fetchData(store.id);
      toast.success(`Category ${newStatus ? "enabled" : "disabled"}`);
    } catch (err) {
      console.error("Toggle category error:", err);
      toast.error("Failed to update category");
    }
    setSaving(false);
  };

  const toggleProductAvailability = async (productId: string) => {
    if (!store) return;
    setSaving(true);
    const existing = storeProducts.find((sp) => sp.master_product_id === productId);
    const status = getProductStatus(productId);
    const newAvailability = !status.available;

    try {
      void existing;
      const response = await fetch("/api/store/manage/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "toggleProductAvailability",
          storeId: store.id,
          productId,
          isAvailable: newAvailability,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed");

      await fetchData(store.id);
      toast.success(`Product ${newAvailability ? "available" : "unavailable"}`);
    } catch (err) {
      console.error("Toggle product error:", err);
      toast.error("Failed to update product");
    }
    setSaving(false);
  };

  const updateProductPrice = async (productId: string, priceStr: string) => {
    if (!store) return;
    const price = priceStr ? parseFloat(priceStr) : null;
    const existing = storeProducts.find((sp) => sp.master_product_id === productId);

    try {
      void existing;
      const response = await fetch("/api/store/manage/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "updateProductPrice",
          storeId: store.id,
          productId,
          price,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to update price");
      await fetchData(store.id);
    } catch {
      toast.error("Failed to update price");
    }
  };

  // Inventory handlers
  const handleSaveInventoryItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store || !inventoryForm.name.trim()) {
      toast.error("Name is required");
      return;
    }

    setSaving(true);

    try {
      const itemData = {
        store_id: store.id,
        name: inventoryForm.name,
        name_th: inventoryForm.name_th || null,
        current_quantity: parseFloat(inventoryForm.current_quantity) || 0,
        min_stock_level: parseFloat(inventoryForm.min_stock_level) || 0,
        unit_cost: parseFloat(inventoryForm.unit_cost) || 0,
        base_unit_id: inventoryForm.base_unit_id,
        is_ingredient: inventoryForm.is_ingredient,
        is_sellable: inventoryForm.is_sellable,
        category: inventoryForm.category || null,
      };

      const response = await fetch("/api/store/manage/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "saveInventoryItem",
          storeId: store.id,
          itemId: editingInventoryItem?.id ?? null,
          itemData,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to save inventory");
      toast.success(editingInventoryItem ? "Inventory item updated!" : "Inventory item created!");

      setShowInventoryModal(false);
      setEditingInventoryItem(null);
      setInventoryForm({
        name: "",
        name_th: "",
        current_quantity: "0",
        min_stock_level: "0",
        unit_cost: "0",
        base_unit_id: "",
        is_ingredient: true,
        is_sellable: false,
        category: "",
      });
      await fetchData(store.id);
    } catch (err) {
      console.error(err);
      toast.error("Failed: " + (err instanceof Error ? err.message : "Unknown error"));
    }
    setSaving(false);
  };

  // const handleDeleteInventoryItem = async (id: string) => {
  //   if (!confirm("Delete this inventory item?")) return;
  //   const supabase = supabaseClient();
  //   try {
  //     const { error } = await supabase.from("inventory_items").delete().eq("id", id);
  //     if (error) throw error;
  //     toast.success("Inventory item deleted!");
  //     if (store) await fetchData(store.id);
  //   } catch {
  //     toast.error("Failed to delete");
  //   }
  // };

  // Custom Product handlers
  const handleSaveCustomProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store || !customProductForm.name.trim()) {
      toast.error("Product name is required");
      return;
    }

    setSaving(true);

    try {
      const productData = {
        store_id: store.id,
        name: customProductForm.name,
        name_th: customProductForm.name_th || null,
        description: customProductForm.description || null,
        image_url: customProductForm.image_url || null,
        price: parseFloat(customProductForm.price) || 0,
        category: customProductForm.category || null,
        is_available: true,
        is_visible: true,
      };

      const response = await fetch("/api/store/manage/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "saveCustomProduct",
          storeId: store.id,
          itemId: editingCustomProduct?.id ?? null,
          productData,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to save custom product");
      toast.success(editingCustomProduct ? "Custom product updated!" : "Custom product created!");

      setShowCustomProductModal(false);
      setEditingCustomProduct(null);
      setCustomProductForm({
        name: "",
        name_th: "",
        description: "",
        image_url: "",
        price: "0",
        category: "",
      });
      await fetchData(store.id);
    } catch (err) {
      console.error(err);
      toast.error("Failed: " + (err instanceof Error ? err.message : "Unknown error"));
    }
    setSaving(false);
  };

  const handleToggleCustomProduct = async (product: StoreCustomProduct) => {
    if (!store) return;
    try {
      const response = await fetch("/api/store/manage/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "toggleCustomProduct",
          storeId: store.id,
          itemId: product.id,
          isAvailable: !product.is_available,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed");
      toast.success(product.is_available ? "Product disabled" : "Product enabled");
      await fetchData(store.id);
    } catch {
      toast.error("Failed to update");
    }
  };

  // const handleDeleteCustomProduct = async (id: string) => {
  //   if (!confirm("Delete this custom product?")) return;
  //   if (!store) return;
  //   const supabase = supabaseClient();
  //   try {
  //     const { error } = await supabase.from("store_custom_products").delete().eq("id", id);
  //     if (error) throw error;
  //     toast.success("Custom product deleted!");
  //     await fetchData(store.id);
  //   } catch {
  //     toast.error("Failed to delete");
  //   }
  // };

  // Promotion handlers
  const handleSavePromotion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store || !promotionForm.name.trim()) {
      toast.error("Name is required");
      return;
    }

    if (promotionForm.applies_to === "selected" && promotionForm.selected_products.length === 0) {
      toast.error("Please select at least one product for this promotion");
      return;
    }

    setSaving(true);

    try {
      const promoData = {
        store_id: store.id,
        name: promotionForm.name,
        name_th: promotionForm.name_th || null,
        promotion_type: promotionForm.promotion_type,
        discount_value: parseFloat(promotionForm.discount_value) || 0,
        start_date: promotionForm.start_date,
        end_date: promotionForm.end_date,
        is_active: promotionForm.is_active,
        applies_to: promotionForm.applies_to,
      };

      const response = await fetch("/api/store/manage/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "savePromotion",
          storeId: store.id,
          promoData,
          promotionId: editingPromotion?.id ?? null,
          selectedProducts:
            promotionForm.applies_to === "selected" ? promotionForm.selected_products : [],
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to save promotion");
      toast.success(editingPromotion ? "Promotion updated!" : "Promotion created!");

      setShowPromotionModal(false);
      setEditingPromotion(null);
      setPromotionForm({
        name: "",
        name_th: "",
        promotion_type: "percentage",
        discount_value: "0",
        start_date: "",
        end_date: "",
        is_active: true,
        applies_to: "all",
        selected_products: [],
      });
      await fetchData(store.id);
    } catch (err) {
      console.error(err);
      toast.error("Failed: " + (err instanceof Error ? err.message : "Unknown error"));
    }
    setSaving(false);
  };

  const handleDeletePromotion = async (id: string) => {
    if (!confirm("Delete this promotion?")) return;
    try {
      const response = await fetch("/api/store/manage/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "deletePromotion",
          storeId: store?.id,
          promotionId: id,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to delete");
      toast.success("Promotion deleted!");
      if (store) await fetchData(store.id);
    } catch {
      toast.error("Failed to delete");
    }
  };

  const togglePromotionActive = async (promo: Promotion) => {
    if (!store) return;
    try {
      const response = await fetch("/api/store/manage/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "togglePromotion",
          storeId: store.id,
          promotionId: promo.id,
          isActive: !promo.is_active,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to update");
      toast.success(`Promotion ${promo.is_active ? "deactivated" : "activated"}`);
      await fetchData(store.id);
    } catch {
      toast.error("Failed to update");
    }
  };

  // Recipe Functions
  // const getProductRecipes = (storeProductId: string): ProductRecipe[] => {
  //   return recipes.filter((r) => r.store_product_id === storeProductId);
  // };

  const getStoreProductByMasterId = (masterProductId: string): StoreProduct | undefined => {
    return storeProducts.find((sp) => sp.master_product_id === masterProductId);
  };

  const handleAddRecipeIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store || !selectedProductForRecipe) return;

    const storeProduct = getStoreProductByMasterId(selectedProductForRecipe);
    if (!storeProduct) {
      toast.error("Please enable this product first in the Products tab");
      return;
    }

    setSaving(true);

    try {
      const recipeData = {
        store_product_id: storeProduct.id,
        inventory_item_id: recipeForm.inventory_item_id,
        quantity_used: parseFloat(recipeForm.quantity_used),
        unit_id: recipeForm.unit_id,
        notes: recipeForm.notes || null,
      };

      const response = await fetch("/api/store/manage/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "addRecipeIngredient",
          storeId: store.id,
          recipeData,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to add ingredient");

      toast.success("Ingredient added to recipe!");
      setRecipeForm({
        inventory_item_id: "",
        quantity_used: "0",
        unit_id: "",
        notes: "",
      });
      setShowRecipeModal(false);
      await fetchData(store.id);
    } catch (err) {
      console.error(err);
      toast.error("Failed: " + (err instanceof Error ? err.message : "Unknown error"));
    }
    setSaving(false);
  };

  const handleDeleteRecipeIngredient = async (recipeId: string) => {
    if (!confirm("Remove this ingredient from recipe?")) return;
    try {
      const response = await fetch("/api/store/manage/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "deleteRecipeIngredient",
          storeId: store?.id,
          recipeId,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to remove");
      toast.success("Ingredient removed!");
      if (store) await fetchData(store.id);
    } catch {
      toast.error("Failed to remove");
    }
  };

  // const handleDeleteRecipeIngredient = async (recipeId: string) => {
  //   if (!confirm("Remove this ingredient from the recipe?")) return;
  //   const supabase = supabaseClient();
  //   try {
  //     const { error } = await supabase.from("product_recipes").delete().eq("id", recipeId);
  //     if (error) throw error;
  //     toast.success("Ingredient removed!");
  //     if (store) await fetchData(store.id);
  //   } catch {
  //     toast.error("Failed to remove");
  //   }
  // };

  // const getIngredientById = (id: string): InventoryItem | undefined => {
  //   return inventoryItems.find((item) => item.id === id);
  // };

  // const getUnitById = (id: string): MeasurementUnit | undefined => {
  //   return units.find((u) => u.id === id);
  // };

  const ingredientItems = centralStocks;

  const filteredProducts = filterCategory
    ? products.filter((p) => p.master_category_id === filterCategory)
    : products;

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-100 p-6">
        <div className="max-w-6xl mx-auto">
          <div className="animate-pulse">
            <div className="h-8 bg-gray-200 rounded w-48 mb-6"></div>
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-20 bg-gray-200 rounded"></div>
              ))}
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (!store) {
    return (
      <main className="min-h-screen bg-gray-100 flex items-center justify-center p-6">
        <div className="text-center bg-white rounded-2xl p-8 max-w-md shadow-lg">
          <div className="text-6xl mb-4">❌</div>
          <h1 className="text-xl font-bold text-gray-900 mb-2">Store Not Found</h1>
          <p className="text-gray-600 mb-4">Please provide a valid store ID</p>
          <Link href="/admin/shops" className="text-indigo-600 underline">
            Go to Shop Management
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-sand-light relative overflow-hidden">
      {/* Dynamic Background Elements */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-1/4 -left-1/4 w-1/2 h-1/2 bg-ocean-primary/5 rounded-full blur-3xl animate-float" />
      </div>

      <div className="layout-container py-8 relative z-10">
        {/* Header - Material Design 3 Style */}
        <header className="mb-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 bg-white p-6 rounded-[28px] shadow-sm ring-1 ring-slate-200 relative z-30">
          <div className="flex items-center gap-4">
            <div className="flex gap-2">
              <Link
                href="/admin/shops"
                className="p-3 text-slate-500 hover:text-ocean-primary hover:bg-ocean-foam/50 rounded-full transition-all border border-slate-200"
                title="Back to Shops"
              >
                <IconArrowRight size={22} className="rotate-180" />
              </Link>
              <Link
                href="/"
                className="p-3 text-slate-500 hover:text-ocean-primary hover:bg-ocean-foam/50 rounded-full transition-all border border-slate-200"
                title="Go to Home"
              >
                <IconHome size={22} />
              </Link>
            </div>
            <div className="h-12 w-px bg-slate-200 mx-1"></div>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{store.name}</h1>
                <span className="px-3 py-1 bg-ocean-foam text-ocean-primary rounded-full text-[10px] font-bold uppercase tracking-widest border border-ocean-primary/20">
                  {store.code}
                </span>
              </div>
              <p className="text-slate-500 text-sm font-medium">Manage operations, menu & staffing</p>
            </div>
          </div>

          <div className="flex items-center gap-4 w-full md:w-auto">
            <div className="flex flex-wrap gap-2 flex-1 md:flex-none">
              <Link
                href={`/staff?store=${store.id}`}
                target="_blank"
                className="btn-secondary py-2 px-6 text-sm font-bold shadow-sm"
              >
                Staff Panel
              </Link>
              <Link
                href={`/shop/stock?id=${store.id}`}
                className="btn-secondary py-2 px-6 text-sm font-bold shadow-sm"
              >
                Stock Management
              </Link>
              <Link
                href={`/kiosk?id=${store.id}`}
                target="_blank"
                className="btn-primary py-2 px-6 text-sm font-bold shadow-md"
              >
                Kiosk
              </Link>
            </div>

            <div className="h-8 w-px bg-slate-200 mx-1 hidden md:block"></div>

            <UserProfileNav user={user} profile={profile} />
          </div>
        </header>

        {/* Main Content with Sidebar */}
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Sidebar Navigation */}
          <aside className="lg:w-64 flex-shrink-0">
            <nav className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200 p-2 sticky top-24">
              <div className="space-y-1">
                {availableTabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 ${
                      activeTab === tab.id
                        ? "bg-ocean-primary text-white shadow-md"
                        : "text-slate-600 hover:bg-slate-50 hover:text-ocean-primary"
                    }`}
                  >
                    <span className="text-xl">{tab.icon}</span>
                    <span className="hidden sm:inline">{tab.label}</span>
                  </button>
                ))}
              </div>
            </nav>
          </aside>

          {/* Main Content Area */}
          <div className="flex-1 min-w-0">

        {/* View Only Warning */}
        {!isSuperAdmin && !canManageMenu && (activeTab === "categories" || activeTab === "products" || activeTab === "pricing" || activeTab === "custom-menu") && (
          <div className="mb-6 bg-amber-50 border border-amber-200 p-4 rounded-xl flex items-center gap-3 text-amber-800">
            <IconEye size={20} className="flex-shrink-0" />
            <p className="text-sm font-medium">View Only Mode: You don&apos;t have permission to modify the menu.</p>
          </div>
        )}

        {/* Categories Tab */}
        {activeTab === "categories" && (
          <div className="bg-white rounded-[32px] shadow-sm ring-1 ring-slate-200 overflow-hidden">
            <div className="p-6 border-b border-slate-200">
              <h2 className="text-xl font-bold text-slate-900">Category Visibility</h2>
              <p className="text-sm text-slate-600 font-medium mt-1">Toggle which categories are visible in this store</p>
            </div>
            <div className="p-2">
              {categories.map((cat) => {
                const isActive = getCategoryStatus(cat.id);
                return (
                  <div key={cat.id} className="p-4 flex items-center justify-between hover:bg-slate-50 rounded-[20px] transition-all group">
                    <div className="flex items-center gap-5">
                      <div className="w-16 h-16 bg-slate-100 rounded-[18px] overflow-hidden flex items-center justify-center shadow-inner group-hover:rotate-2 transition-transform duration-300">
                        {cat.image_url ? (
                          <Image src={cat.image_url || DEFAULT_CATEGORY_IMAGE} alt={cat.name} width={48} height={48} className="object-cover" />
                        ) : (
                          <div className="p-2 bg-ocean-foam text-ocean-primary rounded-lg">
                            <IconShoppingBag size={20} />
                          </div>
                        )}
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-slate-900 leading-tight">{cat.name_th || cat.name}</h3>
                        <p className="text-sm text-slate-600 mt-1">{cat.name}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => toggleCategoryStatus(cat.id)}
                      disabled={saving || !canManageMenu}
                      className={`px-5 py-2 rounded-full font-semibold text-xs uppercase tracking-wider transition-all duration-200 ${isActive
                        ? "bg-green-600 text-white hover:bg-green-700 shadow-sm"
                        : "bg-gray-600 text-white hover:bg-gray-700 shadow-sm"
                        } ${!canManageMenu ? "opacity-50 cursor-not-allowed" : ""}`}
                    >
                      {isActive ? "Visible" : "Hidden"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Products Tab */}
        {activeTab === "products" && (
          <div className="bg-white rounded-[32px] shadow-sm ring-1 ring-slate-200 overflow-hidden">
            <div className="p-6 border-b border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Product Availability</h2>
                <p className="text-sm text-slate-600 font-medium">Enable/disable products for this store</p>
              </div>
              <select
                value={filterCategory || ""}
                onChange={(e) => setFilterCategory(e.target.value || null)}
                className="input-field max-w-[240px] appearance-auto"
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name_th || cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="p-2">
              {filteredProducts.map((prod) => {
                const status = getProductStatus(prod.id);
                const category = categories.find((c) => c.id === prod.master_category_id);
                const storeProduct = storeProducts.find((sp) => sp.master_product_id === prod.id);

                return (
                  <div key={prod.id} className="p-4 flex items-center justify-between hover:bg-slate-50 rounded-[20px] transition-all group">
                    <div
                      className="flex items-center gap-5 flex-1 cursor-pointer"
                      onClick={() => {
                        setSelectedProductDetail({ type: "master", id: prod.id });
                        setShowProductDetailModal(true);
                      }}
                    >
                      <div className="w-16 h-16 bg-slate-100 rounded-[18px] overflow-hidden flex items-center justify-center shadow-inner group-hover:rotate-2 transition-transform duration-300">
                        {prod.image_url ? (
                          <Image src={prod.image_url || DEFAULT_PRODUCT_IMAGE} alt={prod.name} width={64} height={64} className="object-cover" />
                        ) : (
                          <div className="p-3 bg-ocean-foam/50 text-ocean-primary">
                            <IconShoppingBag size={28} />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3">
                          <h3 className="text-lg font-bold text-slate-900 leading-tight">{prod.name_th || prod.name}</h3>
                          <span className="text-xs px-2.5 py-0.5 bg-slate-100 text-slate-500 rounded-full font-bold uppercase tracking-[0.05em]">
                            {category?.name_th || category?.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 mt-1.5">
                          <p className="text-base font-extrabold text-ocean-primary">
                            ฿{status.price ?? prod.base_price}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (storeProduct) {
                            setManagingOptionsFor({
                              storeProductId: storeProduct.master_product_id,
                              productName: prod.name_th || prod.name,
                            });
                            setShowProductOptionsModal(true);
                          }
                        }}
                        disabled={!canManageMenu || !storeProduct}
                        title="Product Options"
                        className="px-4 py-2 rounded-full font-semibold text-xs uppercase tracking-wider transition-all duration-200 bg-blue-600 text-white hover:bg-blue-700 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        ⚙️ Options
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleProductAvailability(prod.id);
                        }}
                        disabled={saving || !canManageMenu}
                        className={`px-5 py-2 rounded-full font-semibold text-xs uppercase tracking-wider transition-all duration-200 ${status.available
                          ? "bg-green-600 text-white hover:bg-green-700 shadow-sm"
                          : "bg-gray-600 text-white hover:bg-gray-700 shadow-sm"
                          } ${!canManageMenu ? "opacity-50 cursor-not-allowed" : ""}`}
                      >
                        {status.available ? "Ready" : "Off"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Inventory Tab - Moved to /shop/stock - Commented out */}
        {/* {activeTab === "inventory" && (
          <div className="bg-white rounded-[32px] shadow-sm ring-1 ring-slate-200 overflow-hidden">
            <div className="p-6 border-b border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Inventory Management</h2>
                <p className="text-sm text-slate-600 font-medium">Manage raw materials and stock items</p>
              </div>
              <div className="flex gap-2 w-full sm:w-auto">
                <button
                  onClick={() => {
                    setEditingInventoryItem(null);
                    setInventoryForm({
                      name: "",
                      name_th: "",
                      current_quantity: "0",
                      min_stock_level: "0",
                      unit_cost: "0",
                      base_unit_id: units[0]?.id || "",
                      is_ingredient: true,
                      is_sellable: false,
                      category: "",
                    });
                    setShowInventoryModal(true);
                  }}
                  disabled={!canManageInventory}
                  className="btn-primary py-2 px-6 flex items-center gap-2 whitespace-nowrap"
                >
                  + Create Custom Item {!canManageInventory && <IconLock size={14} />}
                </button>
              </div>
            </div>

            <div className="overflow-x-auto p-4">
              <table className="w-full border-separate border-spacing-y-2">
                <thead>
                  <tr className="text-slate-400 text-[10px] font-black uppercase tracking-[0.2em]">
                    <th className="px-4 py-3 text-left">Item</th>
                    <th className="px-4 py-3 text-left">StockStatus</th>
                    <th className="px-4 py-3 text-left">Cost/Unit</th>
                    <th className="px-4 py-3 text-left">Type</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {inventoryItems.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-12 text-center text-slate-400 font-bold">
                        No inventory items yet.
                      </td>
                    </tr>
                  ) : (
                    inventoryItems.map((item) => {
                      const unit = units.find((u) => u.id === item.base_unit_id);
                      const isLowStock = item.current_quantity <= item.min_stock_level;
                      return (
                        <tr key={item.id} className={`group hover:bg-slate-50/80 transition-colors rounded-[20px] shadow-sm ring-1 ring-slate-100 ${isLowStock ? "bg-rose-50/30 ring-rose-100" : "bg-white"}`}>
                          <td className="px-4 py-4 rounded-l-[20px]">
                            <div className="font-bold text-slate-900">{item.name_th || item.name}</div>
                            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">{item.category || "Uncategorized"}</div>
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex items-center gap-2">
                              <span className={`text-sm font-black ${isLowStock ? "text-rose-600" : "text-slate-900"}`}>
                                {item.current_quantity} {unit?.abbreviation}
                              </span>
                              {isLowStock && (
                                <span className="px-2 py-0.5 bg-rose-100 text-rose-600 text-[9px] font-black rounded-full uppercase">Low</span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400 font-medium">Min: {item.min_stock_level} {unit?.abbreviation}</div>
                          </td>
                          <td className="px-4 py-4 text-sm font-bold text-ocean-primary">
                            ฿{item.unit_cost}
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex gap-1 flex-wrap">
                              {item.is_ingredient && (
                                <span className="px-2 py-0.5 bg-blue-50 text-blue-600 text-[9px] font-black rounded-full uppercase border border-blue-100">
                                  Ingredient
                                </span>
                              )}
                              {item.is_sellable && (
                                <span className="px-2 py-0.5 bg-emerald-50 text-emerald-600 text-[9px] font-black rounded-full uppercase border border-emerald-100">
                                  Sellable
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-4 text-right rounded-r-[20px]">
                            <div className="flex justify-end gap-2">
                              <button
                                onClick={() => {
                                  setEditingInventoryItem(item);
                                  setInventoryForm({
                                    name: item.name,
                                    name_th: item.name_th || "",
                                    current_quantity: item.current_quantity.toString(),
                                    min_stock_level: item.min_stock_level.toString(),
                                    unit_cost: item.unit_cost.toString(),
                                    base_unit_id: item.base_unit_id,
                                    is_ingredient: item.is_ingredient,
                                    is_sellable: item.is_sellable,
                                    category: item.category || "",
                                  });
                                  setShowInventoryModal(true);
                                }}
                                disabled={!canManageInventory}
                                className="p-2 text-slate-400 hover:text-ocean-primary hover:bg-ocean-foam rounded-full transition-all"
                              >
                                <IconEdit size={18} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )} */}

        {/* Pricing & Promotions Tab */}
        {activeTab === "pricing" && (
          <div className="space-y-8">
            {/* Custom Pricing Section */}
            <div className="bg-white rounded-[32px] shadow-sm ring-1 ring-slate-200 overflow-hidden">
              <div className="p-6 border-b border-slate-200">
                <h2 className="text-xl font-bold text-slate-900">Custom Pricing</h2>
                <p className="text-sm text-slate-600 font-medium">Set custom prices for products in this store</p>
              </div>
              <div className="p-4 overflow-x-auto">
                <table className="w-full border-separate border-spacing-y-2">
                  <thead>
                    <tr className="text-slate-400 text-[10px] font-black uppercase tracking-[0.2em]">
                      <th className="px-6 py-3 text-left">Product</th>
                      <th className="px-6 py-3 text-left">Base Price</th>
                      <th className="px-6 py-3 text-left">Menu Price</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((prod) => {
                      const status = getProductStatus(prod.id);
                      return (
                        <tr key={prod.id} className="bg-white hover:bg-slate-50 shadow-sm ring-1 ring-slate-100 rounded-[20px] transition-all">
                          <td className="px-6 py-4 rounded-l-[20px]">
                            <div className="font-bold text-slate-900">{prod.name_th || prod.name}</div>
                          </td>
                          <td className="px-6 py-4">
                            <span className="text-slate-400 font-bold">฿{prod.base_price}</span>
                          </td>
                          <td className="px-6 py-4 rounded-r-[20px]">
                            <div className="flex items-center gap-3">
                              <span className="text-ocean-primary font-black">฿</span>
                              <input
                                type="number"
                                placeholder="Same as base"
                                defaultValue={status.price ?? ""}
                                onBlur={(e) => updateProductPrice(prod.id, e.target.value)}
                                disabled={!canManageMenu}
                                className="w-32 px-4 py-2 bg-slate-50 border border-slate-200 rounded-[14px] font-bold text-slate-900 focus:ring-4 focus:ring-ocean-primary/10 focus:border-ocean-primary outline-none transition-all"
                              />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Promotions Section */}
            <div className="bg-white rounded-[32px] shadow-sm ring-1 ring-slate-200 overflow-hidden">
              <div className="p-6 border-b border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Promotions & Discounts</h2>
                  <p className="text-sm text-slate-600 font-medium">Manage time-based promotions and specific product discounts</p>
                </div>
                <button
                  onClick={() => {
                    setEditingPromotion(null);
                    const now = new Date();
                    const tomorrow = new Date(now);
                    tomorrow.setDate(tomorrow.getDate() + 1);
                    setPromotionForm({
                      name: "",
                      name_th: "",
                      promotion_type: "percentage",
                      discount_value: "0",
                      start_date: now.toISOString().split("T")[0],
                      end_date: tomorrow.toISOString().split("T")[0],
                      is_active: true,
                      applies_to: "all",
                      selected_products: [],
                    });
                    setShowPromotionModal(true);
                  }}
                  disabled={!canManageMenu}
                  className="btn-primary py-2 px-6 flex items-center gap-2 whitespace-nowrap"
                >
                  + Add Promotion {!canManageMenu && <IconLock size={14} />}
                </button>
              </div>
              <div className="p-4 space-y-3">
                {promotions.length === 0 ? (
                  <div className="p-12 text-center text-slate-400 font-bold">
                    No promotions yet.
                  </div>
                ) : (
                  promotions.map((promo) => (
                    <div key={promo.id} className="bg-white p-6 rounded-[24px] shadow-sm ring-1 ring-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 hover:shadow-md transition-all">
                      <div className="flex-1">
                        <div className="flex items-center gap-3">
                          <h3 className="text-lg font-bold text-slate-900">{promo.name_th || promo.name}</h3>
                          <span
                            className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-[0.1em] ${promo.is_active ? "bg-emerald-600 text-white" : "bg-slate-400 text-white"
                              }`}
                          >
                            {promo.is_active ? "Active" : "Inactive"}
                          </span>
                        </div>
                        <div className="flex items-center gap-4 mt-2 text-xs font-bold text-slate-500">
                          <span className="px-2 py-0.5 bg-ocean-foam text-ocean-primary rounded-md uppercase">{promo.promotion_type}</span>
                          <span className="text-emerald text-sm">
                            {promo.promotion_type === "percentage" ? `${promo.discount_value}%` : `฿${promo.discount_value}`} OFF
                          </span>
                          <span className="flex items-center gap-1.5 opacity-60">
                            {new Date(promo.start_date).toLocaleDateString()} — {new Date(promo.end_date).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
                        <button
                          onClick={() => {
                            setEditingPromotion(promo);

                            // Load existing product selections
                            const existingProducts = promotionProducts
                              .filter((pp) => pp.promotion_id === promo.id)
                              .map((pp) => ({
                                type: (pp.store_product_id ? "master" : "custom") as "master" | "custom",
                                id: pp.store_product_id || pp.custom_product_id || "",
                              }))
                              .filter((p) => p.id);

                            setPromotionForm({
                              name: promo.name,
                              name_th: promo.name_th || "",
                              promotion_type: promo.promotion_type,
                              discount_value: promo.discount_value.toString(),
                              start_date: promo.start_date.split("T")[0],
                              end_date: promo.end_date.split("T")[0],
                              is_active: promo.is_active,
                              applies_to: (promo.applies_to as "all" | "selected") || "all",
                              selected_products: existingProducts,
                            });
                            setShowPromotionModal(true);
                          }}
                          disabled={!canManageMenu}
                          className="flex-1 md:flex-none py-2 px-5 text-sm font-bold bg-slate-50 text-slate-500 hover:bg-ocean-foam hover:text-ocean-primary rounded-[18px] transition-all border border-slate-100 disabled:opacity-50"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => togglePromotionActive(promo)}
                          disabled={!canManageMenu}
                          className={`flex-1 md:flex-none py-2 px-5 text-sm font-bold rounded-[18px] transition-all border disabled:opacity-50 hover:scale-105 active:scale-95 ${promo.is_active
                            ? "bg-amber-100 border-amber-200 text-amber-700 hover:bg-amber-200"
                            : "bg-emerald-100 border-emerald-200 text-emerald-700 hover:bg-emerald-200"
                            }`}
                        >
                          {promo.is_active ? "Deactivate" : "Activate"}
                        </button>
                        <button
                          onClick={() => handleDeletePromotion(promo.id)}
                          disabled={!canManageMenu}
                          className="p-2 text-rose-300 hover:text-rose-600 hover:bg-rose-50 rounded-full transition-all"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path></svg>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* Custom Menu Tab - Store's own custom products */}
        {activeTab === "custom-menu" && (
          <div className="bg-white rounded-[32px] shadow-sm ring-1 ring-slate-200 overflow-hidden">
            <div className="p-6 border-b border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">🎨 Custom Menu Items</h2>
                <p className="text-sm text-slate-600 font-medium">
                  Create unique menu items specific to this store (not from master catalog)
                </p>
              </div>
              <button
                onClick={() => {
                  setEditingCustomProduct(null);
                  setCustomProductForm({
                    name: "",
                    name_th: "",
                    description: "",
                    image_url: "",
                    price: "0",
                    category: "",
                  });
                  setShowCustomProductModal(true);
                }}
                disabled={!canManageMenu}
                className="btn-primary py-2 px-6 flex items-center gap-2"
              >
                + Create Custom Product {!canManageMenu && <IconLock size={14} />}
              </button>
            </div>

            <div className="p-2">
              {customProducts.length === 0 ? (
                <div className="p-12 text-center text-slate-400 font-medium">
                  No custom products yet. Create store-specific menu items here.
                </div>
              ) : (
                customProducts.map((product) => (
                  <div key={product.id} className="p-4 flex items-center justify-between hover:bg-slate-50/80 rounded-[24px] transition-all group">
                    <div className="flex items-center gap-5">
                      <div className="w-20 h-20 bg-slate-100 rounded-[20px] overflow-hidden flex items-center justify-center shadow-inner group-hover:scale-105 transition-transform duration-300">
                        {product.image_url ? (
                          <Image
                            src={product.image_url || DEFAULT_PRODUCT_IMAGE}
                            alt={product.name}
                            width={80}
                            height={80}
                            className="object-cover"
                          />
                        ) : (
                          <span className="text-3xl">🎨</span>
                        )}
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-slate-900 leading-tight">{product.name_th || product.name}</h3>
                        {product.description && (
                          <p className="text-sm text-slate-500 font-medium mt-1 line-clamp-1">{product.description}</p>
                        )}
                        <div className="flex items-center gap-3 mt-2">
                          <span className="text-base font-extrabold text-ocean-primary">฿{product.price}</span>
                          {product.category && (
                            <span className="text-[10px] px-2.5 py-1 bg-ocean-foam text-ocean-primary rounded-full font-bold uppercase tracking-wider">
                              {product.category}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest ${product.is_available
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-400 text-white"
                          }`}
                      >
                        {product.is_available ? "Active" : "Disabled"}
                      </span>
                      <button
                        onClick={() => {
                          setEditingCustomProduct(product);
                          setCustomProductForm({
                            name: product.name,
                            name_th: product.name_th || "",
                            description: product.description || "",
                            image_url: product.image_url || "",
                            price: product.price.toString(),
                            category: product.category || "",
                          });
                          setShowCustomProductModal(true);
                        }}
                        disabled={!canManageMenu}
                        className="p-2.5 text-slate-400 hover:text-ocean-primary hover:bg-ocean-foam/50 rounded-full transition-all border border-transparent hover:border-slate-200 disabled:opacity-50"
                        title="Edit Product"
                      >
                        <IconEdit size={20} />
                      </button>
                      <button
                        onClick={() => handleToggleCustomProduct(product)}
                        disabled={!canManageMenu}
                        className={`p-2.5 rounded-full transition-all border border-transparent disabled:opacity-50 ${product.is_available
                          ? "text-amber hover:bg-amber/10 hover:border-amber/20"
                          : "text-emerald hover:bg-emerald/10 hover:border-emerald/20"
                          }`}
                        title={product.is_available ? "Disable Product" : "Enable Product"}
                      >
                        {product.is_available ? <IconLock size={20} /> : <IconEye size={20} />}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Recipe Modal */}
        {showRecipeModal && selectedProductForRecipe && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="glass-card bg-white rounded-2xl max-w-lg w-full p-6">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Add Ingredient to Recipe</h2>
                  <p className="text-sm text-slate-600 mt-1">
                    For: {products.find((p) => p.id === selectedProductForRecipe)?.name_th ||
                      products.find((p) => p.id === selectedProductForRecipe)?.name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowRecipeModal(false);
                    setSelectedProductForRecipe(null);
                  }}
                  className="text-slate-400 hover:text-slate-600"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleAddRecipeIngredient} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-900 mb-2">Ingredient from Central Warehouse *</label>
                  <select
                    value={recipeForm.inventory_item_id}
                    onChange={(e) => {
                      setRecipeForm({
                        ...recipeForm,
                        inventory_item_id: e.target.value,
                      });
                    }}
                    className="w-full px-4 py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none"
                    required
                  >
                    <option value="">Select from Central Warehouse...</option>
                    {ingredientItems.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.item_name} (SKU: {item.item_sku}) - {item.quantity_in_stock} in stock
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-900 mb-2">Quantity *</label>
                    <input
                      type="number"
                      value={recipeForm.quantity_used}
                      onChange={(e) => setRecipeForm({ ...recipeForm, quantity_used: e.target.value })}
                      className="w-full px-4 py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none"
                      placeholder="e.g., 40"
                      required
                      min="0.001"
                      step="0.001"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-900 mb-2">Unit *</label>
                    <select
                      value={recipeForm.unit_id}
                      onChange={(e) => setRecipeForm({ ...recipeForm, unit_id: e.target.value })}
                      className="w-full px-4 py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none"
                      required
                    >
                      <option value="">Select unit...</option>
                      {units.map((unit) => (
                        <option key={unit.id} value={unit.id}>
                          {unit.name} ({unit.abbreviation})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-900 mb-2">Notes (optional)</label>
                  <input
                    type="text"
                    value={recipeForm.notes}
                    onChange={(e) => setRecipeForm({ ...recipeForm, notes: e.target.value })}
                    className="w-full px-4 py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none"
                    placeholder="e.g., per shot, for large size"
                  />
                </div>

                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowRecipeModal(false);
                      setSelectedProductForRecipe(null);
                    }}
                    className="flex-1 px-6 py-3 bg-slate-100 text-slate-700 font-semibold rounded-xl hover:bg-slate-200 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || !canManageMenu}
                    className="flex-1 px-6 py-3 bg-ocean-primary text-white font-semibold rounded-xl hover:bg-ocean-primary/90 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                  >
                    {saving ? "Adding..." : "Add Ingredient"} {!canManageMenu && <IconLock size={16} />}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Inventory Modal */}
        {/* Inventory Modal - M3 Style */}
        {showInventoryModal && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-300" onClick={() => {
              setShowInventoryModal(false);
              setEditingInventoryItem(null);
            }} />
            <div className="bg-white rounded-[32px] p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto relative shadow-[var(--m3-elevation-5)] ring-1 ring-slate-200 animate-in zoom-in-95 duration-300">
              <h2 className="text-2xl font-black text-slate-900 mb-8 flex items-center gap-3">
                {editingInventoryItem ? (
                  <div className="p-3 bg-ocean-foam text-ocean-primary rounded-2xl"><IconEdit size={24} /></div>
                ) : (
                  <div className="p-3 bg-ocean-foam text-ocean-primary rounded-2xl"><IconShoppingBag size={24} /></div>
                )}
                <span>{editingInventoryItem ? "Edit Inventory Item" : "Add Inventory Item"}</span>
              </h2>

              <form onSubmit={handleSaveInventoryItem} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-500 uppercase tracking-[0.15em] px-1">Item Name (EN) *</label>
                    <input
                      type="text"
                      value={inventoryForm.name}
                      onChange={(e) => setInventoryForm({ ...inventoryForm, name: e.target.value })}
                      className="input-field"
                      placeholder="e.g., Coffee Beans"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-500 uppercase tracking-[0.15em] px-1">ชื่อสินค้า (TH)</label>
                    <input
                      type="text"
                      value={inventoryForm.name_th}
                      onChange={(e) => setInventoryForm({ ...inventoryForm, name_th: e.target.value })}
                      className="input-field"
                      placeholder="เช่น เมล็ดกาแฟ"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-500 uppercase tracking-[0.15em] px-1">Category</label>
                  <input
                    type="text"
                    value={inventoryForm.category}
                    onChange={(e) => setInventoryForm({ ...inventoryForm, category: e.target.value })}
                    className="input-field"
                    placeholder="e.g., coffee, dairy, packaging"
                  />
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-500 uppercase tracking-[0.15em] px-1">Current Quantity *</label>
                    <input
                      type="number"
                      value={inventoryForm.current_quantity}
                      onChange={(e) => setInventoryForm({ ...inventoryForm, current_quantity: e.target.value })}
                      className="input-field bg-slate-50"
                      required
                      min="0"
                      step="0.01"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-500 uppercase tracking-[0.15em] px-1">Min Stock Level *</label>
                    <input
                      type="number"
                      value={inventoryForm.min_stock_level}
                      onChange={(e) => setInventoryForm({ ...inventoryForm, min_stock_level: e.target.value })}
                      className="input-field bg-slate-50"
                      required
                      min="0"
                      step="0.01"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-500 uppercase tracking-[0.15em] px-1">Unit Cost (฿) *</label>
                    <input
                      type="number"
                      value={inventoryForm.unit_cost}
                      onChange={(e) => setInventoryForm({ ...inventoryForm, unit_cost: e.target.value })}
                      className="input-field bg-ocean-foam/30"
                      required
                      min="0"
                      step="0.01"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-500 uppercase tracking-[0.15em] px-1">Unit *</label>
                    <select
                      value={inventoryForm.base_unit_id}
                      onChange={(e) => setInventoryForm({ ...inventoryForm, base_unit_id: e.target.value })}
                      className="input-field appearance-none"
                      required
                    >
                      <option value="">Select Unit</option>
                      {units.map((unit) => (
                        <option key={unit.id} value={unit.id}>
                          {unit.name_th || unit.name} ({unit.abbreviation})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex gap-6 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <label className="flex items-center gap-3 cursor-pointer group">
                    <div className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${inventoryForm.is_ingredient ? "bg-ocean-primary border-ocean-primary shadow-lg shadow-ocean-primary/20" : "bg-white border-slate-300"}`}>
                      {inventoryForm.is_ingredient && <div className="w-2 h-2 bg-white rounded-full" />}
                    </div>
                    <input
                      type="checkbox"
                      checked={inventoryForm.is_ingredient}
                      onChange={(e) =>
                        setInventoryForm({ ...inventoryForm, is_ingredient: e.target.checked })
                      }
                      className="hidden"
                    />
                    <span className="text-sm font-bold text-slate-700">Ingredient</span>
                  </label>
                  <label className="flex items-center gap-3 cursor-pointer group">
                    <div className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${inventoryForm.is_sellable ? "bg-emerald border-emerald shadow-lg shadow-emerald/20" : "bg-white border-slate-300"}`}>
                      {inventoryForm.is_sellable && <div className="w-2 h-2 bg-white rounded-full" />}
                    </div>
                    <input
                      type="checkbox"
                      checked={inventoryForm.is_sellable}
                      onChange={(e) =>
                        setInventoryForm({ ...inventoryForm, is_sellable: e.target.checked })
                      }
                      className="hidden"
                    />
                    <span className="text-sm font-bold text-slate-700">Sellable</span>
                  </label>
                </div>

                <div className="flex gap-4 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowInventoryModal(false);
                      setEditingInventoryItem(null);
                    }}
                    className="flex-1 btn-ghost border border-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || !canManageInventory}
                    className="flex-1 btn-primary"
                  >
                    {saving
                      ? "Saving..."
                      : editingInventoryItem
                        ? "Save Changes"
                        : "Add Item"} {!canManageInventory && <IconLock size={18} className="ml-2" />}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Promotion Modal */}
        {showPromotionModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="glass-card bg-white rounded-2xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-slate-900">
                  {editingPromotion ? "Edit Promotion" : "New Promotion"}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setShowPromotionModal(false);
                    setEditingPromotion(null);
                  }}
                  className="text-slate-400 hover:text-slate-600"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSavePromotion} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-900 mb-2">Promotion Name (EN) *</label>
                  <input
                    type="text"
                    value={promotionForm.name}
                    onChange={(e) => setPromotionForm({ ...promotionForm, name: e.target.value })}
                    className="w-full px-4 py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none"
                    placeholder="e.g., Happy Hour"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-900 mb-2">Name (TH)</label>
                  <input
                    type="text"
                    value={promotionForm.name_th}
                    onChange={(e) => setPromotionForm({ ...promotionForm, name_th: e.target.value })}
                    className="w-full px-4 py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none"
                    placeholder="ชื่อโปรโมชั่น"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-900 mb-2">Type *</label>
                    <select
                      value={promotionForm.promotion_type}
                      onChange={(e) =>
                        setPromotionForm({ ...promotionForm, promotion_type: e.target.value })
                      }
                      className="w-full px-4 py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none"
                      required
                    >
                      <option value="percentage">Percentage</option>
                      <option value="fixed_amount">Fixed Amount</option>
                      <option value="buy_x_get_y">Buy X Get Y</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-900 mb-2">
                      Discount {promotionForm.promotion_type === "percentage" ? "(%)" : "(฿)"} *
                    </label>
                    <input
                      type="number"
                      value={promotionForm.discount_value}
                      onChange={(e) =>
                        setPromotionForm({ ...promotionForm, discount_value: e.target.value })
                      }
                      className="w-full px-4 py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none"
                      required
                      min="0"
                      step="0.01"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-900 mb-2">Start Date *</label>
                    <input
                      type="date"
                      value={promotionForm.start_date}
                      onChange={(e) =>
                        setPromotionForm({ ...promotionForm, start_date: e.target.value })
                      }
                      className="w-full px-4 py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-900 mb-2">End Date *</label>
                    <input
                      type="date"
                      value={promotionForm.end_date}
                      onChange={(e) =>
                        setPromotionForm({ ...promotionForm, end_date: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                      required
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={promotionForm.is_active}
                    onChange={(e) =>
                      setPromotionForm({ ...promotionForm, is_active: e.target.checked })
                    }
                    className="text-indigo-600"
                  />
                  <span className="text-sm text-gray-700">Active immediately</span>
                </label>

                {/* Applies To Section */}
                <div className="border-t pt-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Applies To *</label>
                  <div className="flex gap-4 mb-3">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="applies_to"
                        value="all"
                        checked={promotionForm.applies_to === "all"}
                        onChange={(e) =>
                          setPromotionForm({ ...promotionForm, applies_to: e.target.value as "all" | "selected", selected_products: [] })
                        }
                        className="text-indigo-600"
                      />
                      <span className="text-sm text-gray-700">All Products</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="applies_to"
                        value="selected"
                        checked={promotionForm.applies_to === "selected"}
                        onChange={(e) =>
                          setPromotionForm({ ...promotionForm, applies_to: e.target.value as "all" | "selected" })
                        }
                        className="text-indigo-600"
                      />
                      <span className="text-sm text-gray-700">Selected Products</span>
                    </label>
                  </div>

                  {promotionForm.applies_to === "selected" && (
                    <div className="border rounded-lg p-3 bg-gray-50 max-h-60 overflow-y-auto">
                      <p className="text-xs text-gray-600 mb-2">Select products to apply this promotion:</p>

                      {/* Master Products */}
                      {storeProducts.length > 0 && (
                        <div className="mb-3">
                          <p className="text-xs font-semibold text-gray-700 mb-1">Menu Products</p>
                          {storeProducts.map((sp) => {
                            const product = products.find((p) => p.id === sp.master_product_id);
                            if (!product) return null;

                            const isSelected = promotionForm.selected_products.some(
                              (p) => p.type === "master" && p.id === sp.id
                            );

                            return (
                              <label key={sp.id} className="flex items-center gap-2 py-1 cursor-pointer hover:bg-gray-100 px-2 rounded">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setPromotionForm({
                                        ...promotionForm,
                                        selected_products: [...promotionForm.selected_products, { type: "master", id: sp.id }],
                                      });
                                    } else {
                                      setPromotionForm({
                                        ...promotionForm,
                                        selected_products: promotionForm.selected_products.filter(
                                          (p) => !(p.type === "master" && p.id === sp.id)
                                        ),
                                      });
                                    }
                                  }}
                                  className="text-indigo-600"
                                />
                                <span className="text-sm text-gray-900">
                                  {product.name_th || product.name}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      )}

                      {/* Custom Products */}
                      {customProducts.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-gray-700 mb-1">Custom Products</p>
                          {customProducts.map((cp) => {
                            const isSelected = promotionForm.selected_products.some(
                              (p) => p.type === "custom" && p.id === cp.id
                            );

                            return (
                              <label key={cp.id} className="flex items-center gap-2 py-1 cursor-pointer hover:bg-gray-100 px-2 rounded">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setPromotionForm({
                                        ...promotionForm,
                                        selected_products: [...promotionForm.selected_products, { type: "custom", id: cp.id }],
                                      });
                                    } else {
                                      setPromotionForm({
                                        ...promotionForm,
                                        selected_products: promotionForm.selected_products.filter(
                                          (p) => !(p.type === "custom" && p.id === cp.id)
                                        ),
                                      });
                                    }
                                  }}
                                  className="text-indigo-600"
                                />
                                <span className="text-sm text-gray-900">
                                  {cp.name_th || cp.name} <span className="text-xs text-indigo-600">(Custom)</span>
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      )}

                      {storeProducts.length === 0 && customProducts.length === 0 && (
                        <p className="text-xs text-gray-500 text-center py-4">No products available</p>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowPromotionModal(false);
                      setEditingPromotion(null);
                    }}
                    className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || !canManageMenu}
                    className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {saving ? "Saving..." : editingPromotion ? "Save Changes" : "Create Promotion"} {!canManageMenu && <IconLock size={18} />}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Custom Product Modal */}
        {showCustomProductModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <form onSubmit={handleSaveCustomProduct} className="glass-card bg-white rounded-2xl max-w-3xl w-full p-6 max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    {editingCustomProduct ? "Edit Product" : "New Product"}
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Store-specific menu item
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowCustomProductModal(false);
                    setEditingCustomProduct(null);
                  }}
                  className="text-slate-400 hover:text-slate-600"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-900 mb-2">
                      Name (EN) *
                    </label>
                    <input
                      type="text"
                      value={customProductForm.name}
                      onChange={(e) =>
                        setCustomProductForm({ ...customProductForm, name: e.target.value })
                      }
                      className="w-full px-4 py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none"
                      placeholder="Enter product name"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-900 mb-2">
                      Name (TH)
                    </label>
                    <input
                      type="text"
                      value={customProductForm.name_th}
                      onChange={(e) =>
                        setCustomProductForm({ ...customProductForm, name_th: e.target.value })
                      }
                      className="w-full px-4 py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none"
                      placeholder="เช่น ลาเต้พิเศษ"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-900 mb-2">
                    Description
                  </label>
                  <textarea
                    value={customProductForm.description}
                    onChange={(e) =>
                      setCustomProductForm({ ...customProductForm, description: e.target.value })
                    }
                    className="w-full px-4 py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none"
                    rows={3}
                    placeholder="Product description"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-900 mb-2">
                      Price (฿) *
                    </label>
                    <input
                      type="number"
                      value={customProductForm.price}
                      onChange={(e) =>
                        setCustomProductForm({ ...customProductForm, price: e.target.value })
                      }
                      className="w-full px-4 py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none"
                      placeholder="0.00"
                      required
                      min="0"
                      step="0.01"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-900 mb-2">
                      Category
                    </label>
                    <input
                      type="text"
                      value={customProductForm.category}
                      onChange={(e) =>
                        setCustomProductForm({ ...customProductForm, category: e.target.value })
                      }
                      className="w-full px-4 py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none"
                      placeholder="e.g., Signature, Special"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-900 mb-2">
                    Image URL
                  </label>
                  <input
                    type="url"
                    value={customProductForm.image_url}
                    onChange={(e) =>
                      setCustomProductForm({ ...customProductForm, image_url: e.target.value })
                    }
                    className="w-full px-4 py-3 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none"
                    placeholder="https://..."
                  />
                </div>

                {/* Recipe/Ingredients Section */}
                {editingCustomProduct && (
                  <div className="mt-6 pt-6 border-t border-slate-200">
                    <h3 className="text-lg font-bold text-slate-900 mb-4">Product Recipe</h3>
                    <p className="text-sm text-slate-600 mb-4">Add ingredients used to make this product</p>
                    
                    {/* Current Recipe */}
                    {recipes.filter(r => customProducts.find(cp => cp.id === editingCustomProduct?.id && r.store_product_id === cp.id)).length > 0 && (
                      <div className="mb-4 space-y-2">
                        {recipes
                          .filter(r => {
                            const customProd = customProducts.find(cp => cp.id === editingCustomProduct?.id);
                            return customProd && r.store_product_id === customProd.id;
                          })
                          .map((recipe) => {
                            const ingredient = centralStocks.find(i => i.id === recipe.inventory_item_id);
                            const unit = units.find(u => u.id === recipe.unit_id);
                            return (
                              <div key={recipe.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                                <div className="flex-1">
                                  <p className="text-sm font-semibold text-slate-900">
                                    {ingredient?.item_name || 'Unknown'}
                                  </p>
                                  <p className="text-xs text-slate-600">
                                    {recipe.quantity_used} {unit?.abbreviation || 'unit'}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (confirm('Remove this ingredient?')) {
                                      await handleDeleteRecipeIngredient(recipe.id);
                                    }
                                  }}
                                  className="text-red-600 hover:text-red-800 text-sm font-semibold"
                                >
                                  Remove
                                </button>
                              </div>
                            );
                          })
                        }
                      </div>
                    )}

                    {/* Add New Ingredient */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <select
                        value={recipeForm.inventory_item_id}
                        onChange={(e) => setRecipeForm({ ...recipeForm, inventory_item_id: e.target.value })}
                        className="px-3 py-2 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none text-sm"
                      >
                        <option value="">Select from Central Warehouse...</option>
                        {centralStocks.map(item => (
                          <option key={item.id} value={item.id}>{item.item_name} (SKU: {item.item_sku})</option>
                        ))}
                      </select>
                      <input
                        type="number"
                        value={recipeForm.quantity_used}
                        onChange={(e) => setRecipeForm({ ...recipeForm, quantity_used: e.target.value })}
                        placeholder="Quantity"
                        step="0.01"
                        className="px-3 py-2 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none text-sm"
                      />
                      <select
                        value={recipeForm.unit_id}
                        onChange={(e) => setRecipeForm({ ...recipeForm, unit_id: e.target.value })}
                        className="px-3 py-2 bg-white border-2 border-slate-300 rounded-lg focus:border-ocean-primary focus:outline-none text-sm"
                      >
                        <option value="">Unit...</option>
                        {units.map(unit => (
                          <option key={unit.id} value={unit.id}>{unit.name}</option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!recipeForm.inventory_item_id || !recipeForm.quantity_used || !recipeForm.unit_id) {
                          toast.error('Please fill all ingredient fields');
                          return;
                        }
                        const customProd = customProducts.find(cp => cp.id === editingCustomProduct?.id);
                        if (!customProd || !store) return;

                        const response = await fetch("/api/store/manage/actions", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            type: "addRecipeIngredient",
                            storeId: store.id,
                            recipeData: {
                              store_product_id: customProd.id,
                              inventory_item_id: recipeForm.inventory_item_id,
                              quantity_used: parseFloat(recipeForm.quantity_used),
                              unit_id: recipeForm.unit_id,
                              notes: null,
                            },
                          }),
                        });
                        const payload = await response.json();

                        if (!response.ok) {
                          toast.error(payload.error || "Failed to add ingredient");
                          return;
                        }

                        toast.success('Ingredient added!');
                        setRecipeForm({ inventory_item_id: '', quantity_used: '0', unit_id: '', notes: '' });
                        await fetchData(store.id);
                      }}
                      className="mt-3 w-full px-4 py-2 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 text-sm"
                    >
                      + Add Ingredient
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowCustomProductModal(false);
                    setEditingCustomProduct(null);
                  }}
                  className="flex-1 px-6 py-3 bg-slate-100 text-slate-700 font-semibold rounded-xl hover:bg-slate-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !canManageMenu}
                  className="flex-1 px-6 py-3 bg-ocean-primary text-white font-semibold rounded-xl hover:bg-ocean-primary/90 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                >
                  {saving ? "Saving..." : editingCustomProduct ? "Save Changes" : "Create Product"} {!canManageMenu && <IconLock size={18} />}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Product Detail Modal */}
        {showProductDetailModal && selectedProductDetail && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-6 z-50">
            <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              {(() => {
                if (selectedProductDetail.type === "master") {
                  const storeProduct = storeProducts.find((sp) => sp.master_product_id === selectedProductDetail.id);
                  const product = products.find((p) => p.id === selectedProductDetail.id);
                  const category = product ? categories.find((c) => c.id === product.master_category_id) : null;

                  if (!product) return null;

                  return (
                    <>
                      <div className="p-6 border-b">
                        <div className="flex items-start justify-between">
                          <div>
                            <h2 className="text-xl font-bold text-gray-900">{product.name_th || product.name}</h2>
                            {category && (
                              <p className="text-sm text-gray-500 mt-1">{category.name_th || category.name}</p>
                            )}
                          </div>
                          <button
                            onClick={() => {
                              setShowProductDetailModal(false);
                              setSelectedProductDetail(null);
                            }}
                            className="text-gray-400 hover:text-gray-600"
                          >
                            ✕
                          </button>
                        </div>
                      </div>

                      <div className="p-6 space-y-4">
                        {/* Image */}
                        <div className="flex justify-center">
                          <div className="w-48 h-48 bg-gray-100 rounded-lg overflow-hidden flex items-center justify-center">
                            {product.image_url ? (
                              <Image
                                src={product.image_url}
                                alt={product.name}
                                width={192}
                                height={192}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="text-6xl">🍽️</span>
                            )}
                          </div>
                        </div>

                        {/* Description */}
                        {product.description && (
                          <div>
                            <h3 className="text-sm font-semibold text-gray-700 mb-1">Description</h3>
                            <p className="text-sm text-gray-600">{product.description}</p>
                          </div>
                        )}

                        {/* Pricing */}
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <h3 className="text-sm font-semibold text-gray-700 mb-1">Base Price</h3>
                            <p className="text-lg font-bold text-gray-900">฿{product.base_price.toFixed(2)}</p>
                          </div>
                          {storeProduct && (
                            <div>
                              <h3 className="text-sm font-semibold text-gray-700 mb-1">
                                {storeProduct.custom_price ? "Custom Price" : "Store Price"}
                              </h3>
                              <p className="text-lg font-bold text-indigo-600">
                                ฿{(storeProduct.custom_price || storeProduct.price || product.base_price).toFixed(2)}
                              </p>
                            </div>
                          )}
                        </div>

                        {/* Availability Status */}
                        <div>
                          <h3 className="text-sm font-semibold text-gray-700 mb-2">Availability Status</h3>
                          <div className="flex items-center gap-2">
                            {storeProduct ? (
                              storeProduct.is_available ? (
                                <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-sm font-medium">
                                  ✅ Available in Store
                                </span>
                              ) : (
                                <span className="px-3 py-1 bg-red-100 text-red-700 rounded-full text-sm font-medium">
                                  ❌ Not Available
                                </span>
                              )
                            ) : (
                              <span className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm font-medium">
                                Not in Store
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Active Promotions */}
                        {(() => {
                          const activePromotions = promotions.filter((promo) => {
                            if (!promo.is_active) return false;

                            const now = new Date();
                            const start = new Date(promo.start_date);
                            const end = new Date(promo.end_date);

                            if (now < start || now > end) return false;

                            if (promo.applies_to === "all") return true;

                            if (storeProduct) {
                              return promotionProducts.some(
                                (pp) => pp.promotion_id === promo.id && pp.store_product_id === storeProduct.id
                              );
                            }

                            return false;
                          });

                          if (activePromotions.length > 0) {
                            return (
                              <div>
                                <h3 className="text-sm font-semibold text-gray-700 mb-2">Active Promotions</h3>
                                <div className="space-y-2">
                                  {activePromotions.map((promo) => (
                                    <div key={promo.id} className="border rounded-lg p-3 bg-green-50 border-green-200">
                                      <div className="flex items-start justify-between">
                                        <div>
                                          <p className="font-semibold text-gray-900">{promo.name_th || promo.name}</p>
                                          <p className="text-sm text-gray-600">
                                            {promo.promotion_type === "percentage"
                                              ? `${promo.discount_value}% off`
                                              : `฿${promo.discount_value} off`}
                                          </p>
                                        </div>
                                        <span className="text-xs px-2 py-1 bg-green-100 text-green-700 rounded">
                                          Active
                                        </span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          }
                          return null;
                        })()}
                      </div>

                      <div className="p-6 border-t">
                        <button
                          onClick={() => {
                            setShowProductDetailModal(false);
                            setSelectedProductDetail(null);
                          }}
                          className="w-full px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                        >
                          Close
                        </button>
                      </div>
                    </>
                  );
                } else {
                  // Custom product
                  const customProduct = customProducts.find((cp) => cp.id === selectedProductDetail.id);
                  if (!customProduct) return null;

                  return (
                    <>
                      <div className="p-6 border-b">
                        <div className="flex items-start justify-between">
                          <div>
                            <h2 className="text-xl font-bold text-gray-900">{customProduct.name_th || customProduct.name}</h2>
                            <span className="text-xs px-2 py-1 bg-indigo-100 text-indigo-700 rounded mt-1 inline-block">
                              Custom Product
                            </span>
                          </div>
                          <button
                            onClick={() => {
                              setShowProductDetailModal(false);
                              setSelectedProductDetail(null);
                            }}
                            className="text-gray-400 hover:text-gray-600"
                          >
                            ✕
                          </button>
                        </div>
                      </div>

                      <div className="p-6 space-y-4">
                        {/* Image */}
                        <div className="flex justify-center">
                          <div className="w-48 h-48 bg-gray-100 rounded-lg overflow-hidden flex items-center justify-center">
                            {customProduct.image_url ? (
                              <Image
                                src={customProduct.image_url}
                                alt={customProduct.name}
                                width={192}
                                height={192}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="text-6xl">⭐</span>
                            )}
                          </div>
                        </div>

                        {/* Description */}
                        {customProduct.description && (
                          <div>
                            <h3 className="text-sm font-semibold text-gray-700 mb-1">Description</h3>
                            <p className="text-sm text-gray-600">{customProduct.description}</p>
                          </div>
                        )}

                        {/* Category */}
                        {customProduct.category && (
                          <div>
                            <h3 className="text-sm font-semibold text-gray-700 mb-1">Category</h3>
                            <p className="text-sm text-gray-600">{customProduct.category}</p>
                          </div>
                        )}

                        {/* Pricing */}
                        <div>
                          <h3 className="text-sm font-semibold text-gray-700 mb-1">Price</h3>
                          <p className="text-lg font-bold text-indigo-600">฿{customProduct.price.toFixed(2)}</p>
                        </div>

                        {/* Active Promotions */}
                        {(() => {
                          const activePromotions = promotions.filter((promo) => {
                            if (!promo.is_active) return false;

                            const now = new Date();
                            const start = new Date(promo.start_date);
                            const end = new Date(promo.end_date);

                            if (now < start || now > end) return false;

                            if (promo.applies_to === "all") return true;

                            return promotionProducts.some(
                              (pp) => pp.promotion_id === promo.id && pp.custom_product_id === customProduct.id
                            );
                          });

                          if (activePromotions.length > 0) {
                            return (
                              <div>
                                <h3 className="text-sm font-semibold text-gray-700 mb-2">Active Promotions</h3>
                                <div className="space-y-2">
                                  {activePromotions.map((promo) => (
                                    <div key={promo.id} className="border rounded-lg p-3 bg-green-50 border-green-200">
                                      <div className="flex items-start justify-between">
                                        <div>
                                          <p className="font-semibold text-gray-900">{promo.name_th || promo.name}</p>
                                          <p className="text-sm text-gray-600">
                                            {promo.promotion_type === "percentage"
                                              ? `${promo.discount_value}% off`
                                              : `฿${promo.discount_value} off`}
                                            {promo.applies_to === "selected" && " (Applied on top of custom price)"}
                                          </p>
                                        </div>
                                        <span className="text-xs px-2 py-1 bg-green-100 text-green-700 rounded">
                                          Active
                                        </span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          }
                          return null;
                        })()}
                      </div>

                      <div className="p-6 border-t">
                        <button
                          onClick={() => {
                            setShowProductDetailModal(false);
                            setSelectedProductDetail(null);
                          }}
                          className="w-full px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                        >
                          Close
                        </button>
                      </div>
                    </>
                  );
                }
              })()}
            </div>
          </div>
        )}

        {/* Orders Tab */}
        {activeTab === "orders" && store && (
          <div className="bg-white rounded-2xl p-6 shadow-sm ring-1 ring-slate-200">
            <ShopOrdersManager storeId={store.id} />
          </div>
        )}

        {/* Summary Tab */}
        {activeTab === "summary" && store && (
          <div className="bg-white rounded-2xl p-6 shadow-sm ring-1 ring-slate-200">
            <ShopSummaryDashboard storeId={store.id} />
          </div>
        )}
        
          </div>
        </div>

        {/* Product Options Modal */}
        {managingOptionsFor && (
          <StoreProductOptionsModal
            masterProductId={managingOptionsFor.storeProductId}
            storeId={store?.id || ""}
            productName={managingOptionsFor.productName}
            isOpen={showProductOptionsModal}
            onClose={() => {
              setShowProductOptionsModal(false);
              setManagingOptionsFor(null);
            }}
            onSave={() => {
              setShowProductOptionsModal(false);
              setManagingOptionsFor(null);
              if (store?.id) {
                fetchData(store.id);
              }
            }}
          />
        )}
      </div>
    </main>
  );
}

export default function ShopMenuManagementPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    }>
      <ShopMenuManagementContent />
    </Suspense>
  );
}
