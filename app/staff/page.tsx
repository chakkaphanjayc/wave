"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2025-01-25
///-----------------------------------------------------------------
import { useState, useEffect, useCallback, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { IconHome } from "@tabler/icons-react";
import Link from "next/link";

interface Order {
  id: string;
  order_number: string;
  status: "pending" | "confirmed" | "preparing" | "ready" | "completed" | "cancelled";
  channel: "kiosk" | "qr";
  total_amount: number;
  created_at: string;
  store_id: string;
}

interface SelectedOption {
  label: string;
  priceDelta?: number;
}

interface OrderItem {
  id: string;
  order_id: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  total: number;
  selected_options?: Record<string, SelectedOption | SelectedOption[]> | null;
}

type StatusFilter = "all" | "pending" | "confirmed" | "preparing" | "ready" | "completed" | "cancelled";

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  pending: { label: "รอยืนยัน", color: "text-yellow-600", bg: "bg-yellow-100" },
  confirmed: { label: "ยืนยันแล้ว", color: "text-blue-600", bg: "bg-blue-100" },
  preparing: { label: "กำลังเตรียม", color: "text-purple-600", bg: "bg-purple-100" },
  ready: { label: "พร้อมเสิร์ฟ", color: "text-green-600", bg: "bg-green-100" },
  completed: { label: "เสร็จสิ้น", color: "text-gray-600", bg: "bg-gray-100" },
  cancelled: { label: "ยกเลิก", color: "text-red-600", bg: "bg-red-100" },
};


function StaffDashboardContent() {
  const searchParams = useSearchParams();
  const storeId = searchParams?.get("store") || searchParams?.get("store_id") || null;

  const [store, setStore] = useState<{ id: string; name: string } | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [orderItemsMap, setOrderItemsMap] = useState<Record<string, OrderItem[]>>({});
  const [soundEnabled, setSoundEnabled] = useState(true);
  const previousOrderIdsRef = useRef<Set<string>>(new Set());
  const hasLoadedRef = useRef(false);

  const playNotificationSound = useCallback(() => {
    if (!soundEnabled) return;
    // Simple beep using Web Audio API
    try {
      const audioContext = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      oscillator.frequency.value = 800;
      oscillator.type = "sine";
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.3);
    } catch {
      // Audio not available
    }
  }, [soundEnabled]);

  const fetchStoreAndOrders = useCallback(async () => {
    if (!storeId) return;
    // Fetch store
    const storeResponse = await fetch(`/api/stores/${storeId}`);
    if (!storeResponse.ok) {
      toast.error("ไม่พบร้านค้า");
      setLoading(false);
      return;
    }
    const storeData = await storeResponse.json();
    setStore(storeData.store);

    // Fetch orders
    const ordersResponse = await fetch(`/api/store/orders?storeId=${storeId}&limit=100`);
    if (!ordersResponse.ok) {
      const err = await ordersResponse.json();
      toast.error(err.error || "ไม่สามารถโหลดออเดอร์ได้");
      setLoading(false);
      return;
    }
    const ordersPayload = await ordersResponse.json();
    const ordersData = (ordersPayload.orders as Order[]) || [];

    // Play sound for new orders after initial load
    const previousIds = previousOrderIdsRef.current;
    if (hasLoadedRef.current) {
      const newOrders = ordersData.filter((o) => !previousIds.has(o.id));
      if (newOrders.length > 0) {
        const first = newOrders[0];
        toast.info(`ออเดอร์ใหม่: #${first.order_number}`);
        playNotificationSound();
      }
    }
    previousOrderIdsRef.current = new Set(ordersData.map((o) => o.id));
    hasLoadedRef.current = true;

    setOrders(ordersData);
    setLoading(false);

    // Fetch order items for all orders
    if (ordersData.length > 0) {
      const orderIds = ordersData.map((o) => o.id).join(",");
      const itemsResponse = await fetch(`/api/store/orders/items?storeId=${storeId}&orderIds=${orderIds}`);
      if (itemsResponse.ok) {
        const itemsPayload = await itemsResponse.json();
        const itemsData = (itemsPayload.items as OrderItem[]) || [];
        const itemsByOrder: Record<string, OrderItem[]> = {};
        itemsData.forEach((item) => {
          if (!itemsByOrder[item.order_id]) {
            itemsByOrder[item.order_id] = [];
          }
          itemsByOrder[item.order_id].push(item);
        });
        setOrderItemsMap(itemsByOrder);
      }
    }
  }, [storeId, playNotificationSound]);

  useEffect(() => {
    if (!storeId) {
      toast.error("กรุณาระบุ Store ID");
      Promise.resolve().then(() => {
        setLoading(false);
      });
      return;
    }
    Promise.resolve().then(fetchStoreAndOrders);
    const interval = setInterval(() => {
      fetchStoreAndOrders();
    }, 5000);

    return () => clearInterval(interval);
  }, [storeId, fetchStoreAndOrders]);

  const fetchOrderItems = async (orderId: string) => {
    if (!storeId) return;
    setLoadingItems(true);
    const response = await fetch(`/api/store/orders/items?storeId=${storeId}&orderIds=${orderId}`);
    if (response.ok) {
      const payload = await response.json();
      setOrderItems((payload.items as OrderItem[]) || []);
    }
    setLoadingItems(false);
  };

  const selectOrder = (order: Order) => {
    setSelectedOrder(order);
    fetchOrderItems(order.id);
  };

  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    if (!storeId) return;
    const now = new Date().toISOString();

    // Prepare update object with timestamp based on status
    const updateData: Record<string, string> = { status: newStatus, updated_at: now };

    if (newStatus === "confirmed") {
      updateData.confirmed_at = now;
    } else if (newStatus === "preparing") {
      updateData.preparing_started_at = now;
    } else if (newStatus === "ready") {
      updateData.ready_at = now;
    } else if (newStatus === "completed") {
      updateData.completed_at = now;
    }

    const response = await fetch(`/api/store/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        storeId,
        status: newStatus,
        readyAt: updateData.ready_at ?? undefined,
        completedAt: updateData.completed_at ?? undefined,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      toast.error("ไม่สามารถอัปเดตสถานะได้: " + (error.error || response.statusText));
      return;
    }

    toast.success(`อัปเดตสถานะเป็น ${STATUS_CONFIG[newStatus]?.label || newStatus}`);

    // Update local state
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: newStatus as Order["status"] } : o))
    );

    if (selectedOrder?.id === orderId) {
      setSelectedOrder((prev) => (prev ? { ...prev, status: newStatus as Order["status"] } : null));
    }
  };

  const confirmOrder = (orderId: string) => updateOrderStatus(orderId, "confirmed");
  const startPreparing = (orderId: string) => updateOrderStatus(orderId, "preparing");
  const markReady = (orderId: string) => updateOrderStatus(orderId, "ready");
  const completeOrder = (orderId: string) => updateOrderStatus(orderId, "completed");

  const filteredOrders = filter === "all" ? orders : orders.filter((o) => o.status === filter);

  const pendingCount = orders.filter((o) => o.status === "pending").length;
  const preparingCount = orders.filter((o) => o.status === "preparing").length;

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
        <div className="text-center bg-white rounded-2xl p-8 shadow-lg max-w-md">
          <div className="text-6xl mb-4">🏪</div>
          <h1 className="text-xl font-bold text-gray-900 mb-2">ไม่พบร้านค้า</h1>
          <p className="text-gray-600 mb-4">กรุณาเพิ่ม ?store=UUID หรือ ?store_id=UUID ที่ URL</p>
          <a href="/admin/shops" className="text-indigo-600 underline">
            ไปหน้าจัดการร้านค้า
          </a>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-sand-light relative overflow-visible">
      {/* Dynamic Background Elements */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-1/4 -left-1/4 w-1/2 h-1/2 bg-ocean-primary/5 rounded-full blur-3xl animate-float" />
        <div className="absolute -bottom-1/4 -right-1/4 w-1/2 h-1/2 bg-wave-teal/5 rounded-full blur-3xl animate-float" style={{ animationDelay: "-2s" }} />
      </div>

      {/* Header */}
      <header className="sticky top-0 z-40 glass-card bg-white/60 backdrop-blur-md ring-1 ring-slate-200/50 border-none shadow-sm pb-0 relative">
        <div className="max-w-7xl mx-auto px-4 py-6 flex items-center justify-between">
          <div className="flex items-center gap-5">
            <Link
              href="/"
              className="p-3 text-slate-400 hover:text-ocean-primary hover:bg-ocean-foam rounded-2xl transition-all border border-slate-100"
              title="Go to Home"
            >
              <IconHome size={22} />
            </Link>
            <div className="h-10 w-px bg-slate-200 mx-1"></div>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">{store.name}</h1>
                <span className="px-3 py-1 bg-ocean-primary text-white rounded-full text-[10px] font-extrabold uppercase tracking-widest shadow-md shadow-ocean-primary/20">
                  Staff Panel
                </span>
              </div>
              <div className="flex items-center gap-4 mt-1.5 font-bold">
                {pendingCount > 0 && (
                  <span className="flex items-center gap-1.5 px-3 py-1 bg-amber/10 text-amber rounded-full text-[10px] uppercase tracking-wider ring-1 ring-amber/20">
                    <span className="w-1.5 h-1.5 bg-amber rounded-full animate-pulse" />
                    รอยืนยัน: {pendingCount}
                  </span>
                )}
                {preparingCount > 0 && (
                  <span className="flex items-center gap-1.5 px-3 py-1 bg-indigo-500/10 text-indigo-500 rounded-full text-[10px] uppercase tracking-wider ring-1 ring-indigo-500/20">
                    <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-pulse" />
                    กำลังเตรียม: {preparingCount}
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl font-bold text-xs uppercase tracking-widest transition-all border ${soundEnabled
              ? "bg-emerald/5 border-emerald/20 text-emerald hover:bg-emerald/10 shadow-sm"
              : "bg-slate-100 border-slate-200 text-slate-400 hover:bg-slate-200"
              }`}
          >
            {soundEnabled ? "🔔 Notifications On" : "🔕 Muted"}
          </button>
        </div>

        {/* Filter Tabs */}
        <div className="max-w-7xl mx-auto px-4 pb-4 flex gap-2 overflow-x-auto">
          {(["all", "pending", "confirmed", "preparing", "ready", "completed", "cancelled"] as StatusFilter[]).map((status) => (
            <button
              key={status}
              onClick={() => setFilter(status)}
              className={`px-5 py-2.5 rounded-2xl text-xs font-bold uppercase tracking-widest transition-all whitespace-nowrap border ${filter === status
                ? "bg-ocean-primary border-ocean-primary text-white shadow-lg shadow-ocean-primary/20 scale-105 z-10"
                : "bg-white/50 border-slate-100 text-slate-500 hover:bg-white hover:text-ocean-primary hover:border-ocean-primary/30"
                }`}
            >
              {status === "all" ? "ทั้งหมด" : STATUS_CONFIG[status]?.label || status}
              {status === "pending" && pendingCount > 0 && (
                <span className="ml-2 px-2 py-0.5 bg-white/20 rounded-lg text-[10px] ring-1 ring-white/50">{pendingCount}</span>
              )}
            </button>
          ))}
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-4 sm:p-8 flex flex-col lg:flex-row gap-8 relative z-10">
        {/* Orders List */}
        <div className="flex-1 space-y-3">
          {filteredOrders.length === 0 ? (
            <div className="text-center py-16 text-gray-500 bg-white rounded-xl">
              <div className="text-5xl mb-3">📋</div>
              <p>ไม่มีออเดอร์ในหมวดนี้</p>
            </div>
          ) : (
            filteredOrders.map((order) => {
              const statusInfo = STATUS_CONFIG[order.status];
              const isSelected = selectedOrder?.id === order.id;
              const items = orderItemsMap[order.id] || [];

              return (
                <div
                  key={order.id}
                  onClick={() => selectOrder(order)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === "Enter" && selectOrder(order)}
                  className={`w-full bg-white rounded-xl p-4 text-left transition-all cursor-pointer ${isSelected ? "ring-2 ring-indigo-500" : "hover:shadow-md"
                    }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-mono font-bold text-gray-900">{order.order_number}</span>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusInfo.bg} ${statusInfo.color}`}>
                          {statusInfo.label}
                        </span>
                      </div>
                      <p className="text-sm text-gray-500">
                        {order.channel === "kiosk" ? "🖥️ Kiosk" : "📱 QR"}
                        {" • "}
                        {new Date(order.created_at).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })}
                      </p>

                      {/* Order Items Preview */}
                      {items.length > 0 && (
                        <div className="mt-2 text-sm text-gray-600 space-y-1">
                          {items.slice(0, 3).map((item, idx) => (
                            <div key={idx} className="flex justify-between">
                              <span>• {item.product_name} x{item.quantity}</span>
                              <span className="text-gray-500">฿{item.total}</span>
                            </div>
                          ))}
                          {items.length > 3 && (
                            <p className="text-xs text-gray-400">...และอีก {items.length - 3} รายการ</p>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="text-right ml-4">
                      <p className="font-bold text-indigo-600">฿{order.total_amount}</p>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  {order.status === "pending" && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        confirmOrder(order.id);
                      }}
                      className="w-full mt-3 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700"
                    >
                      ✓ ยืนยันออเดอร์
                    </button>
                  )}

                  {order.status === "confirmed" && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        startPreparing(order.id);
                      }}
                      className="w-full mt-3 py-2 bg-purple-600 text-white rounded-lg text-sm font-medium hover:bg-purple-700"
                    >
                      🍳 เริ่มเตรียม
                    </button>
                  )}

                  {order.status === "preparing" && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        markReady(order.id);
                      }}
                      className="w-full mt-3 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700"
                    >
                      ✓ เสร็จแล้ว
                    </button>
                  )}

                  {order.status === "ready" && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        completeOrder(order.id);
                      }}
                      className="w-full mt-3 py-2 bg-gray-600 text-white rounded-lg text-sm font-medium hover:bg-gray-700"
                    >
                      📦 ส่งมอบแล้ว
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Order Detail Panel */}
        <div className="w-96 bg-white rounded-xl p-6 h-fit sticky top-48 transition-transform duration-300 will-change-transform">
          {selectedOrder ? (
            <>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-gray-900">#{selectedOrder.order_number}</h2>
                <span className={`px-3 py-1 rounded-full text-sm font-medium ${STATUS_CONFIG[selectedOrder.status].bg} ${STATUS_CONFIG[selectedOrder.status].color}`}>
                  {STATUS_CONFIG[selectedOrder.status].label}
                </span>
              </div>

              <div className="text-sm text-gray-500 mb-4">
                <p>{selectedOrder.channel === "kiosk" ? "🖥️ สั่งจาก Kiosk" : "📱 สั่งจาก QR"}</p>
                <p>{new Date(selectedOrder.created_at).toLocaleString("th-TH")}</p>
              </div>

              <div className="border-t border-b py-4 mb-4 space-y-3">
                <h3 className="font-semibold text-gray-900">รายการสินค้า</h3>
                {loadingItems ? (
                  <p className="text-gray-500 text-sm">กำลังโหลด...</p>
                ) : orderItems.length === 0 ? (
                  <p className="text-gray-500 text-sm">ไม่มีรายการ</p>
                ) : (
                  orderItems.map((item) => (
                    <div key={item.id} className="text-sm">
                      <div className="flex justify-between">
                        <span className="font-medium text-gray-900">
                          {item.product_name} x{item.quantity}
                        </span>
                        <span className="text-gray-600">฿{item.total}</span>
                      </div>

                      {/* Selected options display */}
                      {item.selected_options && (
                        <div className="mt-1 ml-3 space-y-1 text-gray-600">
                          {Object.entries(item.selected_options).map(([optId, value]) => {
                            // value can be a single selection object or an array of selections
                            const renderLine = (entry: SelectedOption, idx?: number) => (
                              <div key={`${optId}-${idx ?? 'single'}`} className="flex items-center justify-between">
                                <span>• {entry.label}</span>
                                {typeof entry.priceDelta === 'number' && (
                                  <span className={`text-xs ${entry.priceDelta > 0 ? 'text-teal-600' : 'text-red-600'}`}>
                                    {entry.priceDelta > 0 ? '+' : ''}฿{Number(entry.priceDelta).toFixed(2)}
                                  </span>
                                )}
                              </div>
                            );

                            if (Array.isArray(value)) {
                              return value.map((entry: SelectedOption, idx: number) => renderLine(entry, idx));
                            }
                            return renderLine(value);
                          })}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="flex justify-between text-lg font-bold mb-6">
                <span>รวม</span>
                <span className="text-indigo-600">฿{selectedOrder.total_amount}</span>
              </div>

              {/* Status Actions */}
              <div className="space-y-2">
                {selectedOrder.status === "pending" && (
                  <button
                    onClick={() => confirmOrder(selectedOrder.id)}
                    className="w-full py-3 bg-green-600 text-white rounded-xl font-semibold hover:bg-green-700"
                  >
                    ✓ ยืนยันออเดอร์
                  </button>
                )}

                {selectedOrder.status === "confirmed" && (
                  <button
                    onClick={() => startPreparing(selectedOrder.id)}
                    className="w-full py-3 bg-purple-600 text-white rounded-xl font-semibold hover:bg-purple-700"
                  >
                    🍳 เริ่มเตรียมอาหาร
                  </button>
                )}

                {selectedOrder.status === "preparing" && (
                  <button
                    onClick={() => markReady(selectedOrder.id)}
                    className="w-full py-3 bg-green-600 text-white rounded-xl font-semibold hover:bg-green-700"
                  >
                    ✓ เตรียมเสร็จแล้ว
                  </button>
                )}

                {selectedOrder.status === "ready" && (
                  <button
                    onClick={() => completeOrder(selectedOrder.id)}
                    className="w-full py-3 bg-gray-600 text-white rounded-xl font-semibold hover:bg-gray-700"
                  >
                    📦 ส่งมอบให้ลูกค้าแล้ว
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="text-center py-12 text-gray-500">
              <div className="text-5xl mb-3">👆</div>
              <p>เลือกออเดอร์เพื่อดูรายละเอียด</p>
            </div>
          )}
        </div>
      </div>

    </main>
  );
}

export default function StaffDashboardPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <StaffDashboardContent />
    </Suspense>
  );
}
