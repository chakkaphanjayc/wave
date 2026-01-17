"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-07
///-----------------------------------------------------------------
import { useState, useEffect, useMemo, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { v4 as uuidv4 } from "uuid";
import Image from "next/image";
import { IconShoppingCart, IconTrash } from "@tabler/icons-react";
import { QRCodeSVG } from "qrcode.react";

interface Category {
  id: string;
  name: string;
  name_th: string | null;
  image_url: string | null;
}

interface Product {
  id: string;
  name: string;
  name_th: string | null;
  description: string | null;
  image_url: string | null;
  base_price: number;
  master_category_id: string;
}

interface StoreProduct {
  id: string;
  master_product_id: string;
  price: number | null;
  custom_price: number | null;
  is_available: boolean;
}

interface Promotion {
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

interface PromotionProduct {
  promotion_id: string;
  store_product_id: string | null;
}

interface CartItem {
  id: string;
  productId: string;
  productName: string;
  basePrice: number;
  quantity: number;
  totalPrice: number;
}

type ViewMode = "menu" | "checkout";

function KioskContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const urlStoreId = searchParams?.get("id") || null;

  // Hydration-safe storeId resolution
  const [storeId, setStoreId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // All state declarations
  const [showSetup, setShowSetup] = useState(true);
  const [setupInput, setSetupInput] = useState("");
  const [store, setStore] = useState<{ id: string; name: string; code: string } | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [storeProducts, setStoreProducts] = useState<StoreProduct[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [promotionProducts, setPromotionProducts] = useState<PromotionProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("menu");
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartLoaded, setCartLoaded] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [origin, setOrigin] = useState<string>("");
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    Promise.resolve().then(() => {
      setIsClient(true);
      if (typeof window !== 'undefined') {
        setOrigin(window.location.origin);
      }
    });
  }, []);

  // Load cart from localStorage on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const existing = localStorage.getItem('cart');
      if (existing) {
        const parsed = JSON.parse(existing);
        if (Array.isArray(parsed)) {
          setCart(parsed);
        }
      }
    } catch (e) {
      console.warn('Failed to parse cart from localStorage');
    } finally {
      setCartLoaded(true);
    }
  }, []);

  // Persist cart to localStorage when it changes (after initial load)
  useEffect(() => {
    if (!cartLoaded || typeof window === 'undefined') return;
    try {
      localStorage.setItem('cart', JSON.stringify(cart));
    } catch (e) {
      console.warn('Failed to persist cart to localStorage');
    }
  }, [cart, cartLoaded]);

  // Resolve storeId after mount to keep SSR/CSR HTML in sync
  useEffect(() => {
    const fromUrl = urlStoreId || null;
    const fromStorage = typeof window !== "undefined" ? localStorage.getItem("kiosk_store_id") : null;
    const resolved = fromUrl || fromStorage;

    if (fromUrl && typeof window !== "undefined") {
      localStorage.setItem("kiosk_store_id", fromUrl);
    }

    Promise.resolve().then(() => {
      setStoreId(resolved);
      setShowSetup(!resolved);
      setLoading(!resolved);
      setHydrated(true);
    });
  }, [urlStoreId]);

  // Fetch store data when storeId is available
  useEffect(() => {
    if (!storeId) return;

    const fetchStore = async () => {
      setLoading(true);
      const response = await fetch(`/api/store/catalog?storeId=${storeId}`);
      const payload = await response.json();

      if (!response.ok || !payload.store) {
        setError(payload.error || "ไม่พบร้านค้าในระบบ กรุณาลงทะเบียนกับผู้ดูแลระบบก่อนใช้งาน");
        setLoading(false);
        return;
      }

      if (!payload.store.is_active) {
        setError("ร้านค้านี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ");
        setLoading(false);
        return;
      }

      setStore(payload.store);
      setCategories(payload.categories || []);
      setProducts(payload.products || []);
      setStoreProducts(payload.storeProducts || []);
      setPromotions(payload.promotions || []);
      setPromotionProducts(payload.promotionProducts || []);
      setLoading(false);
    };

    fetchStore();
  }, [storeId]);

  const filteredProducts = useMemo(() => {
    if (!activeCategory) return products;
    return products.filter((p) => p.master_category_id === activeCategory);
  }, [products, activeCategory]);

  const cartTotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.totalPrice * item.quantity, 0);
  }, [cart]);

  const cartCount = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.quantity, 0);
  }, [cart]);

  // Get actual product price with custom price and promotions
  const getProductPrice = (product: Product): number => {
    const storeProduct = storeProducts.find(sp => sp.master_product_id === product.id);
    const basePrice = storeProduct?.custom_price || storeProduct?.price || product.base_price;

    const now = new Date();
    const activePromotions = promotions.filter(promo => {
      if (!promo.is_active) return false;
      const start = new Date(promo.start_date);
      const end = new Date(promo.end_date);
      if (now < start || now > end) return false;

      if (promo.applies_to === "all") return true;

      if (storeProduct) {
        return promotionProducts.some(
          pp => pp.promotion_id === promo.id && pp.store_product_id === storeProduct.id
        );
      }
      return false;
    });

    if (activePromotions.length > 0) {
      let bestPrice = basePrice;
      activePromotions.forEach(promo => {
        let discountedPrice = basePrice;
        if (promo.promotion_type === "percentage") {
          discountedPrice = basePrice * (1 - promo.discount_value / 100);
        } else {
          discountedPrice = basePrice - promo.discount_value;
        }
        if (discountedPrice < bestPrice) {
          bestPrice = discountedPrice;
        }
      });
      return Math.ceil(Math.max(0, bestPrice));
    }

    return Math.ceil(basePrice);
  };

  const isProductAvailable = (product: Product): boolean => {
    const storeProduct = storeProducts.find(sp => sp.master_product_id === product.id);
    if (!storeProduct) return false;
    return storeProduct.is_available;
  };

  const handleSetupSubmit = () => {
    if (!setupInput.trim()) {
      toast.error("กรุณาใส่ Store ID");
      return;
    }
    localStorage.setItem("kiosk_store_id", setupInput.trim());
    setStoreId(setupInput.trim());
    setShowSetup(false);
    setLoading(true);
  };

  const handleResetKiosk = () => {
    const storeCode = prompt("กรุณาใส่รหัสร้านค้าเพื่อรีเซ็ต Kiosk:");
    if (!storeCode) return;

    if (store?.code && storeCode.toUpperCase() === store.code.toUpperCase()) {
      localStorage.removeItem("kiosk_store_id");
      setStoreId(null);
      setShowSetup(true);
      setLoading(true);
      setStore(null);
      setCategories([]);
      setProducts([]);
      setStoreProducts([]);
    } else {
      toast.error("รหัสร้านค้าไม่ถูกต้อง");
    }
  };

  const addToCart = (product: Product) => {
    const item: CartItem = {
      id: uuidv4(),
      productId: product.id,
      productName: product.name_th || product.name,
      basePrice: getProductPrice(product),
      quantity: 1,
      totalPrice: getProductPrice(product),
    };

    setCart((prev) => [...prev, item]);
    toast.success(`เพิ่ม ${product.name_th || product.name} แล้ว`, { duration: 1500 });
  };

  const updateQuantity = (itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => (item.id === itemId ? { ...item, quantity: Math.max(0, item.quantity + delta) } : item))
        .filter((item) => item.quantity > 0)
    );
  };

  const clearCart = () => {
    setCart([]);
    toast.success("ล้างตะกร้าแล้ว");
  };

  const placeOrder = () => {
    const storeIdLocal = store?.id || (typeof window !== 'undefined' ? localStorage.getItem('kiosk_store_id') : null);
    // Route to payment page to process checkout
    if (storeIdLocal) {
      router.push(`/kiosk/payment?id=${storeIdLocal}`);
    } else {
      router.push('/kiosk/payment');
    }
  };

  if (!hydrated) {
    return (
      <main className="min-h-screen bg-neutral-50 flex items-center justify-center">
        <div className="loading-spinner" />
      </main>
    );
  }

  // Setup Screen
  if (showSetup) {
    return (
      <main className="min-h-screen bg-neutral-50 relative overflow-hidden flex items-center justify-center p-8">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-ocean-foam/40 rounded-full blur-3xl animate-float" />
          <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-wave-mint/20 rounded-full blur-3xl animate-float" />
        </div>

        <div className="ocean-card p-12 max-w-2xl w-full relative z-10">
          <div className="text-center">
            <div className="w-24 h-24 bg-ocean-gradient rounded-3xl mx-auto flex items-center justify-center text-5xl mb-8 shadow-lg animate-float">
              🌊
            </div>
            <h1 className="text-4xl font-bold text-neutral-900 mb-4">Wave Kiosk</h1>
            <p className="text-neutral-600 mb-10 text-lg">
              ตั้งค่า Kiosk สำหรับร้านของคุณ
              <br />
              <span className="text-sm text-neutral-500">กรุณาใส่ Store ID ที่ได้รับจากระบบ Admin</span>
            </p>

            <div className="bg-ocean-foam rounded-2xl p-6 mb-6 text-left">
              <h2 className="font-semibold text-neutral-900 mb-3">📋 วิธีตั้งค่า:</h2>
              <ol className="text-sm text-neutral-700 space-y-2 list-decimal list-inside">
                <li>ไปที่ Admin Panel → Shop Management</li>
                <li>คัดลอก Store ID ของร้านที่ต้องการ</li>
                <li>นำ Store ID มาใส่ในช่องด้านล่าง</li>
                <li>กด &quot;เริ่มใช้งาน Kiosk&quot;</li>
              </ol>
            </div>

            <input
              type="text"
              value={setupInput}
              onChange={(e) => setSetupInput(e.target.value)}
              placeholder="ใส่ Store ID (UUID)"
              className="input font-mono text-center mb-4"
              onKeyDown={(e) => e.key === "Enter" && handleSetupSubmit()}
            />

            <button onClick={handleSetupSubmit} className="btn-primary w-full py-4 text-lg mb-4">
              เริ่มใช้งาน Kiosk
            </button>

            <Link href="/admin/shops" className="text-ocean-primary text-sm hover:underline">
              ไปหน้า Shop Management
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-ocean-gradient flex items-center justify-center">
        <div className="text-center">
          <div className="loading-spinner mx-auto mb-4" />
          <p className="text-white text-xl font-medium">กำลังตรวจสอบร้านค้า...</p>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen bg-ocean-gradient flex items-center justify-center p-8">
        <div className="text-center bg-white rounded-3xl p-12 shadow-xl max-w-lg">
          <div className="text-8xl mb-6">🚫</div>
          <h1 className="text-2xl font-semibold text-neutral-900 mb-4">ไม่สามารถใช้งานได้</h1>
          <p className="text-neutral-600 mb-8">{error}</p>
          <button onClick={handleResetKiosk} className="btn-primary px-8 py-3">
            ตั้งค่าใหม่
          </button>
        </div>
      </main>
    );
  }

  // Checkout Success Screen
  if (viewMode === "checkout") {
    return (
      <main className="min-h-screen bg-neutral-50 relative overflow-hidden flex items-center justify-center p-8">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-ocean-foam/40 rounded-full blur-3xl animate-float" />
        </div>

        <div className="text-center relative z-10">
          <div className="w-40 h-40 bg-white rounded-full flex items-center justify-center mx-auto mb-10 shadow-2xl animate-float border-8 border-ocean-foam">
            <span className="text-7xl">✅</span>
          </div>
          <h1 className="text-6xl font-bold text-neutral-900 mb-6">สั่งอาหารสำเร็จ!</h1>
          <p className="text-3xl text-neutral-600 mb-10">กรุณารอรับอาหารที่เคาน์เตอร์</p>
          <p className="text-neutral-500">หน้าจอจะกลับไปหน้าหลักโดยอัตโนมัติ...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex flex-col bg-neutral-50">
      {/* Header */}
      <header className="bg-ocean-gradient px-6 py-8 shadow-lg">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold text-white mb-2">{store?.name}</h1>
            <p className="text-white/80 text-sm">Menu Selection</p>
          </div>
          <div className="flex items-center gap-3">
            {isClient && origin && (
              <div className="bg-white p-3 rounded-2xl shadow-md">
                <QRCodeSVG value={`${origin}/kiosk?id=${store?.id}`} size={64} level="M" />
              </div>
            )}
            <button onClick={handleResetKiosk} className="btn-ghost text-white text-sm">
              Reset
            </button>
          </div>
        </div>
      </header>

      {/* Category Bar */}
      <nav className="bg-white px-6 py-4 shadow-sm flex gap-2 overflow-x-auto">
        <button
          onClick={() => setActiveCategory(null)}
          className={`px-6 py-2 rounded-lg text-sm font-semibold transition-all ${
            activeCategory === null
              ? "bg-ocean-primary text-white"
              : "text-neutral-600 hover:bg-neutral-100"
          }`}
        >
          ทั้งหมด
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setActiveCategory(cat.id)}
            className={`px-6 py-2 rounded-lg text-sm font-semibold transition-all ${
              activeCategory === cat.id
                ? "bg-ocean-primary text-white"
                : "text-neutral-600 hover:bg-neutral-100"
            }`}
          >
            {cat.name_th || cat.name}
          </button>
        ))}
      </nav>

      {/* Main Content */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Products Grid */}
        <div className="flex-1 p-6 overflow-y-auto">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filteredProducts.map((product) => {
              if (!isProductAvailable(product)) return null;

              return (
                <Link key={product.id} href={`/kiosk/product/${product.id}`}>
                  <article className="ocean-card group cursor-pointer hover-lift">
                    <div className="aspect-square bg-gradient-to-br from-ocean-foam to-wave-mint relative overflow-hidden">
                      <Image
                        src={product.image_url || "/next.svg"}
                        alt={product.name}
                        width={200}
                        height={200}
                        className="object-contain w-full h-full p-4 transition-transform duration-300 group-hover:scale-110"
                      />
                    </div>

                    <div className="p-4">
                      <h3 className="font-semibold text-neutral-900 text-base line-clamp-1 mb-2">
                        {product.name_th || product.name}
                      </h3>
                      <p className="text-xs text-neutral-600 line-clamp-2 mb-3">
                        {product.description}
                      </p>
                      <div className="flex items-center justify-between">
                        <span className="badge-primary text-lg font-bold">
                          ฿{getProductPrice(product)}
                        </span>
                      </div>
                    </div>
                  </article>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Cart Panel */}
        <div className="lg:w-96 bg-white border-l border-neutral-200 flex flex-col shadow-xl">
          <div className="p-6 border-b border-neutral-200">
            <h2 className="text-xl font-bold text-neutral-900 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <IconShoppingCart size={24} />
                Orders
              </span>
              {cartCount > 0 && (
                <span className="badge-primary">{cartCount}</span>
              )}
            </h2>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {cart.length === 0 ? (
              <div className="text-center py-12 text-neutral-500">
                <IconShoppingCart size={48} className="mx-auto mb-3 opacity-30" />
                <p className="text-sm">ตะกร้าว่างเปล่า</p>
              </div>
            ) : (
              cart.map((item) => (
                <div key={item.id} className="ocean-card p-4">
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex-1">
                      <h3 className="font-semibold text-neutral-900 text-sm">{item.productName}</h3>
                    </div>
                    <span className="text-ocean-primary font-bold text-sm ml-3">
                      ฿{item.totalPrice * item.quantity}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <button
                      onClick={() => updateQuantity(item.id, -1)}
                      className="w-8 h-8 flex items-center justify-center bg-neutral-100 rounded-lg hover:bg-error-light hover:text-error"
                    >
                      -
                    </button>
                    <span className="font-bold text-neutral-900">{item.quantity}</span>
                    <button
                      onClick={() => updateQuantity(item.id, 1)}
                      className="w-8 h-8 flex items-center justify-center bg-neutral-100 rounded-lg hover:bg-success-light hover:text-success"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="p-6 border-t border-neutral-200 bg-neutral-50">
            <div className="flex justify-between items-center mb-6">
              <span className="text-neutral-600 font-semibold">Total</span>
              <span className="text-3xl font-bold text-neutral-900">
                ฿{cartTotal.toLocaleString()}
              </span>
            </div>

            <button
              onClick={placeOrder}
              disabled={cart.length === 0 || isSubmitting}
              className="btn-primary w-full py-4 text-lg mb-3"
            >
              {isSubmitting ? "กำลังสั่ง..." : "สั่งอาหาร"}
            </button>

            <button
              onClick={clearCart}
              disabled={cart.length === 0}
              className="btn-ghost w-full py-3 text-sm"
            >
              <IconTrash size={16} />
              ล้างตะกร้า
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function KioskPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-neutral-50 flex items-center justify-center"><div className="loading-spinner" /></div>}>
      <KioskContent />
    </Suspense>
  );
}
