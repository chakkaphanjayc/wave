"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2025-01-25
///-----------------------------------------------------------------
import { useState, useEffect, useMemo, useCallback, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { v4 as uuidv4 } from "uuid";
import Image from "next/image";
import Link from "next/link";

interface Category {
  id: string;
  name: string;
  name_th: string | null;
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

interface CartItem {
  id: string;
  productId: string;
  productName: string;
  basePrice: number;
  selectedOptions: Record<string, { id: string; label: string; priceDelta: number }>;
  quantity: number;
  totalPrice: number;
}

interface OrderNotification {
  id: string;
  order_number: string;
  status: string;
  message: string;
  created_at: string;
}

function MobileOrderContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const storeId = searchParams?.get("store") || null;

  const [store, setStore] = useState<{ id: string; name: string; code: string } | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showCart, setShowCart] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [orderNotifications, setOrderNotifications] = useState<OrderNotification[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);

  // Suppress unused router warning - keep for future navigation
  void router;

  const fetchStoreData = useCallback(async (id: string) => {
    try {
      const storeResponse = await fetch(`/api/stores/public/${id}`);
      if (!storeResponse.ok) {
        toast.error("ไม่พบร้านค้าหรือร้านค้าไม่เปิดให้บริการ");
        setLoading(false);
        return;
      }

      const storePayload = await storeResponse.json();
      setStore(storePayload.store);

      const [categoriesResponse, productsResponse] = await Promise.all([
        fetch("/api/catalog/public/categories"),
        fetch("/api/catalog/public/products"),
      ]);

      const categoriesPayload = categoriesResponse.ok ? await categoriesResponse.json() : { categories: [] };
      const productsPayload = productsResponse.ok ? await productsResponse.json() : { products: [] };

      setCategories(categoriesPayload.categories || []);
      if (categoriesPayload.categories && categoriesPayload.categories.length > 0) {
        setActiveCategory(categoriesPayload.categories[0].id);
      }

      setProducts(productsPayload.products || []);
      setLoading(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "เกิดข้อผิดพลาด");
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const loadData = async () => {
      if (!storeId) {
        toast.error("กรุณาสแกน QR Code จากร้านค้า");
        setLoading(false);
        return;
      }
      await fetchStoreData(storeId);
    };
    loadData();
  }, [storeId, fetchStoreData]);

  const getStatusMessage = useCallback((status: string) => {
    switch (status) {
      case "pending": return "รอยืนยัน";
      case "confirmed": return "ยืนยันแล้ว กำลังเตรียม";
      case "preparing": return "กำลังเตรียมอาหาร";
      case "ready": return "พร้อมเสิร์ฟแล้ว!";
      case "completed": return "เสร็จสิ้น";
      case "cancelled": return "ยกเลิกแล้ว";
      default: return status;
    }
  }, []);

  // Load saved orders from localStorage via BFF polling
  useEffect(() => {
    if (!storeId) return;

    const savedOrders = JSON.parse(localStorage.getItem(`my_orders_${storeId}`) || "[]");
    if (savedOrders.length === 0) return;

    const fetchOrderStatus = async () => {
      const response = await fetch(`/api/orders/public/bulk?ids=${savedOrders.join(",")}`);
      if (!response.ok) return;
      const payload = await response.json();
      const data = payload.orders || [];

      if (data) {
        const notifications = data
          .filter((order: { status: string }) => !["completed", "cancelled"].includes(order.status))
          .map((order: { id: string; order_number: string; status: string; updated_at: string }) => ({
            id: order.id,
            order_number: order.order_number,
            status: order.status,
            message: getStatusMessage(order.status),
            created_at: order.updated_at,
          }));
        setOrderNotifications(notifications);
      }
    };

    fetchOrderStatus();
    const interval = setInterval(fetchOrderStatus, 5000);
    return () => clearInterval(interval);
  }, [storeId, getStatusMessage]);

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

  const addToCart = (product: Product) => {
    const item: CartItem = {
      id: uuidv4(),
      productId: product.id,
      productName: product.name_th || product.name,
      basePrice: product.base_price,
      selectedOptions: {},
      quantity: 1,
      totalPrice: product.base_price,
    };
    setCart((prev) => [...prev, item]);
    toast.success(`เพิ่ม ${product.name_th || product.name} แล้ว`);
    setSelectedProduct(null);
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
    setShowCart(false);
  };

  const placeOrder = async () => {
    if (!store || cart.length === 0) return;

    const items = cart.map((item) => ({
      product_name: item.productName,
      quantity: item.quantity,
      unit_price: item.totalPrice,
      subtotal: item.totalPrice * item.quantity,
      total: item.totalPrice * item.quantity,
      selected_options: item.selectedOptions,
    }));

    const response = await fetch("/api/orders/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        storeId: store.id,
        channel: "qr",
        totalAmount: cartTotal,
        items,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      toast.error("ไม่สามารถสร้างออเดอร์ได้: " + (errorData.error || response.statusText));
      return;
    }

    const payload = await response.json();
    const order = payload.order;
    const orderNumber = order?.order_number || "";
    
    // Save order ID to localStorage for tracking
    const savedOrders = JSON.parse(localStorage.getItem(`my_orders_${store.id}`) || "[]");
    savedOrders.push(order.id);
    localStorage.setItem(`my_orders_${store.id}`, JSON.stringify(savedOrders));

    // Add to notifications
    setOrderNotifications((prev) => [
      ...prev,
      {
        id: order.id,
        order_number: orderNumber,
        status: "pending",
        message: "รอยืนยัน",
        created_at: new Date().toISOString(),
      },
    ]);

    toast.success(`ส่งออเดอร์ #${orderNumber} สำเร็จ!`);
    setCart([]);
    setShowCart(false);
    router.push(`/order/success?order=${orderNumber}&store=${store.name}`);

    // Save order ID to localStorage for tracking
    const savedOrders = JSON.parse(localStorage.getItem(`my_orders_${store.id}`) || "[]");
    savedOrders.push(order.id);
    localStorage.setItem(`my_orders_${store.id}`, JSON.stringify(savedOrders));

    // Add to notifications
    setOrderNotifications((prev) => [
      ...prev,
      {
        id: order.id,
        order_number: orderNumber,
        status: "pending",
        message: "รอยืนยัน",
        created_at: new Date().toISOString(),
      },
    ]);

    toast.success(`ส่งออเดอร์ #${orderNumber} สำเร็จ!`);
    setCart([]);
    setShowCart(false);
    router.push(`/order/success?order=${orderNumber}&store=${store.name}`);
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
          <p className="text-gray-600">กำลังโหลด...</p>
        </div>
      </main>
    );
  }

  if (!store) {
    return (
      <main className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
        <div className="text-center bg-white rounded-2xl p-8 shadow-lg max-w-sm w-full">
          <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
            <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h1 className="text-xl font-bold text-gray-900 mb-2">ไม่พบร้านค้า</h1>
          <p className="text-gray-600 mb-6">กรุณาสแกน QR Code จากร้านค้าที่คุณต้องการสั่งอาหาร</p>
          <Link href="/" className="inline-block px-6 py-3 bg-indigo-600 text-white rounded-xl font-medium">
            กลับหน้าหลัก
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-100 pb-32 max-w-md mx-auto shadow-2xl min-h-screen-ios">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-40">
        <div className="px-4 py-3 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900">{store.name}</h1>
            <p className="text-sm text-gray-500">สแกน QR สั่งอาหาร</p>
          </div>

          {/* Order Notifications Button */}
          {orderNotifications.length > 0 && (
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="relative p-2 rounded-full bg-gray-100 hover:bg-gray-200 transition-colors"
            >
              <svg className="w-6 h-6 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
              <span className="absolute -top-1 -right-1 bg-indigo-600 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                {orderNotifications.length}
              </span>
            </button>
          )}
        </div>

        {/* Category Tabs */}
        <div className="flex gap-2 px-4 pb-3 overflow-x-auto scrollbar-hide">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${activeCategory === cat.id
                ? "bg-indigo-600 text-white"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
            >
              {cat.name_th || cat.name}
            </button>
          ))}
        </div>
      </header>

      {/* Order Notifications Dropdown */}
      {showNotifications && orderNotifications.length > 0 && (
        <div className="fixed inset-x-0 top-16 mx-4 bg-white rounded-xl shadow-xl z-50 max-h-80 overflow-y-auto">
          <div className="p-3 border-b flex items-center justify-between">
            <h3 className="font-semibold text-gray-900">คำสั่งซื้อของฉัน</h3>
            <button
              onClick={() => setShowNotifications(false)}
              className="p-1 rounded-full hover:bg-gray-100"
            >
              <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <div className="divide-y">
            {orderNotifications.map((notif) => (
              <div key={notif.id} className="p-3">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-gray-900">#{notif.order_number.split("-").pop()}</span>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${notif.status === "ready" ? "bg-green-100 text-green-700" :
                    notif.status === "preparing" ? "bg-amber-100 text-amber-700" :
                      notif.status === "confirmed" ? "bg-blue-100 text-blue-700" :
                        "bg-gray-100 text-gray-700"
                    }`}>
                    {notif.message}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Product Grid */}
      <div className="p-4">
        <div className="grid grid-cols-2 gap-3">
          {filteredProducts.map((product) => (
            <button
              key={product.id}
              onClick={() => setSelectedProduct(product)}
              className="bg-white rounded-xl overflow-hidden shadow-sm text-left active:scale-95 transition-transform"
            >
              <div className="aspect-square bg-gray-100 relative">
                {product.image_url ? (
                  <Image
                    src={product.image_url}
                    alt={product.name}
                    fill
                    className="object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <svg className="w-12 h-12 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                )}
              </div>
              <div className="p-3">
                <h3 className="font-semibold text-gray-900 text-sm line-clamp-1">
                  {product.name_th || product.name}
                </h3>
                <p className="text-xs text-gray-500 line-clamp-1 mt-0.5">{product.description}</p>
                <div className="mt-2 font-bold text-indigo-600">฿{product.base_price}</div>
              </div>
            </button>
          ))}
        </div>

        {filteredProducts.length === 0 && (
          <div className="text-center py-12 text-gray-500">ไม่มีสินค้าในหมวดนี้</div>
        )}
      </div>

      {/* Product Detail Modal */}
      {selectedProduct && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end justify-center">
          <div className="bg-white w-full rounded-t-3xl max-h-[80vh] overflow-y-auto animate-slide-up max-w-md">
            <div className="aspect-video bg-gray-100 relative">
              {selectedProduct.image_url ? (
                <Image
                  src={selectedProduct.image_url}
                  alt={selectedProduct.name}
                  fill
                  className="object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <svg className="w-24 h-24 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
              )}
              <button
                onClick={() => setSelectedProduct(null)}
                className="absolute top-4 right-4 w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-lg"
              >
                <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-6">
              <h2 className="text-2xl font-bold text-gray-900">{selectedProduct.name_th || selectedProduct.name}</h2>
              <p className="text-gray-600 mt-2">{selectedProduct.description}</p>
              <div className="text-2xl font-bold text-indigo-600 mt-4">฿{selectedProduct.base_price}</div>

              <button
                onClick={() => addToCart(selectedProduct)}
                className="w-full mt-6 py-4 bg-indigo-600 text-white rounded-xl font-semibold text-lg active:bg-indigo-700"
              >
                เพิ่มลงตะกร้า
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cart Button */}
      {cartCount > 0 && (
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t shadow-lg z-40 max-w-md mx-auto">
          <button
            onClick={() => setShowCart(true)}
            className="w-full py-4 bg-indigo-600 text-white rounded-xl font-semibold flex items-center justify-between px-6"
          >
            <span className="flex items-center gap-2">
              <span className="bg-white text-indigo-600 px-2 py-0.5 rounded-full text-sm font-bold">{cartCount}</span>
              ดูตะกร้า
            </span>
            <span>฿{cartTotal.toLocaleString()}</span>
          </button>
        </div>
      )}

      {/* Cart Sheet */}
      {showCart && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end justify-center">
          <div className="bg-white w-full rounded-t-3xl max-h-[80vh] overflow-y-auto animate-slide-up max-w-md">
            <div className="p-6 border-b sticky top-0 bg-white flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900">ตะกร้าของคุณ</h2>
              <button onClick={() => setShowCart(false)} className="text-gray-500 text-2xl">
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4">
              {cart.map((item) => (
                <div key={item.id} className="flex items-center gap-4 pb-4 border-b">
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900">{item.productName}</h3>
                    <p className="text-sm text-gray-500">฿{item.totalPrice}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => updateQuantity(item.id, -1)}
                      className="w-8 h-8 bg-gray-100 rounded-full font-bold text-gray-600"
                    >
                      -
                    </button>
                    <span className="w-8 text-center font-semibold">{item.quantity}</span>
                    <button
                      onClick={() => updateQuantity(item.id, 1)}
                      className="w-8 h-8 bg-indigo-100 rounded-full font-bold text-indigo-600"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}

              {cart.length === 0 && (
                <div className="text-center py-8 text-gray-500">ตะกร้าว่างเปล่า</div>
              )}
            </div>

            {cart.length > 0 && (
              <div className="p-6 border-t bg-gray-50 space-y-4">
                <div className="flex justify-between text-lg font-bold">
                  <span>รวมทั้งหมด</span>
                  <span className="text-indigo-600">฿{cartTotal.toLocaleString()}</span>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={clearCart}
                    className="px-6 py-3 border border-gray-300 rounded-xl font-medium text-gray-700"
                  >
                    ล้าง
                  </button>
                  <button
                    onClick={placeOrder}
                    className="flex-1 py-3 bg-green-600 text-white rounded-xl font-semibold"
                  >
                    สั่งเลย
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <style jsx global>{`
        @keyframes slide-up {
          from {
            transform: translateY(100%);
          }
          to {
            transform: translateY(0);
          }
        }
        .animate-slide-up {
          animation: slide-up 0.3s ease-out;
        }
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
      `}</style>
    </main>
  );
}

export default function MobileOrderPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <MobileOrderContent />
    </Suspense>
  );
}
