///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-13
///-----------------------------------------------------------------
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { IconTrash, IconCheck } from "@tabler/icons-react";

interface Order {
  id: string;
  order_number: string;
  status: "pending" | "confirmed" | "preparing" | "ready" | "completed" | "cancelled";
  total_amount: number;
  created_at: string;
}

interface OrderItem {
  id: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  total: number;
  selected_options?: Record<string, unknown> | null;
}

const STATUS_CONFIG = {
  pending: { label: "รอยืนยัน", color: "text-yellow-600", bg: "bg-yellow-100" },
  confirmed: { label: "ยืนยันแล้ว", color: "text-blue-600", bg: "bg-blue-100" },
  preparing: { label: "กำลังเตรียม", color: "text-purple-600", bg: "bg-purple-100" },
  ready: { label: "พร้อมเสิร์ฟ", color: "text-green-600", bg: "bg-green-100" },
  completed: { label: "เสร็จสิ้น", color: "text-gray-600", bg: "bg-gray-100" },
  cancelled: { label: "ยกเลิก", color: "text-red-600", bg: "bg-red-100" },
};

export function ShopOrdersManager({ storeId }: { storeId: string }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingItems, setLoadingItems] = useState(false);
  const [filter, setFilter] = useState<"all" | "pending" | "completed">( "pending");

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    const statusParam = filter === "pending"
      ? "pending,confirmed,preparing,ready"
      : filter === "completed"
        ? "completed,cancelled"
        : null;

    const params = new URLSearchParams({ storeId, limit: "50" });
    if (statusParam) params.set("status", statusParam);

    const response = await fetch(`/api/store/orders?${params.toString()}`);
    if (!response.ok) {
      const error = await response.json();
      toast.error(error.error || "ไม่สามารถโหลดออเดอร์ได้");
      setOrders([]);
    } else {
      const data = await response.json();
      setOrders((data.orders as Order[]) || []);
    }
    setLoading(false);
  }, [filter, storeId]);

  const fetchOrderItems = async (orderId: string) => {
    setLoadingItems(true);
    const response = await fetch(`/api/store/orders/items?storeId=${storeId}&orderIds=${orderId}`);
    if (!response.ok) {
      const error = await response.json();
      toast.error(error.error || "ไม่สามารถโหลดรายการสินค้าได้");
      setOrderItems([]);
    } else {
      const data = await response.json();
      setOrderItems((data.items as OrderItem[]) || []);
    }
    setLoadingItems(false);
  };

  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    const now = new Date().toISOString();
    const response = await fetch(`/api/store/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        storeId,
        status: newStatus,
        completedAt: newStatus === "completed" ? now : undefined,
        readyAt: newStatus === "ready" ? now : undefined,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      toast.error(error.error || "ไม่สามารถอัปเดตได้");
      return;
    }

    toast.success(`อัปเดตสถานะเป็น ${STATUS_CONFIG[newStatus as keyof typeof STATUS_CONFIG]?.label}`);
    if (selectedOrder?.id === orderId) {
      setSelectedOrder({ ...selectedOrder, status: newStatus as Order["status"] });
    }
    await fetchOrders();
  };

  const cancelOrder = async (orderId: string) => {
    if (!confirm("ยกเลิกออเดอร์นี้?")) return;
    await updateOrderStatus(orderId, "cancelled");
  };

  useEffect(() => {
    (async () => {
      await fetchOrders();
    })();
  }, [fetchOrders]);

  return (
    <div className="space-y-6">
      {/* Filter Tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        {(["all", "pending", "completed"] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`px-4 py-3 text-sm font-semibold border-b-2 transition-all ${
              filter === tab
                ? "border-ocean-primary text-ocean-primary"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            {tab === "all" && "ทั้งหมด"}
            {tab === "pending" && "ต้องจัดการ"}
            {tab === "completed" && "เสร็จสิ้น"}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Orders List */}
        <div className="lg:col-span-2 space-y-3">
          {loading ? (
            <div className="text-center py-8 text-gray-500">กำลังโหลด...</div>
          ) : orders.length === 0 ? (
            <div className="text-center py-8 text-gray-500">ไม่มีออเดอร์</div>
          ) : (
            orders.map(order => {
              const statusInfo = STATUS_CONFIG[order.status];
              const isSelected = selectedOrder?.id === order.id;

              return (
                <div
                  key={order.id}
                  onClick={() => {
                    setSelectedOrder(order);
                    fetchOrderItems(order.id);
                  }}
                  className={`p-4 rounded-lg cursor-pointer transition-all border-2 ${
                    isSelected
                      ? "border-ocean-primary bg-ocean-foam/10"
                      : "border-slate-200 hover:border-ocean-primary hover:bg-ocean-foam/5"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-gray-900">#{order.order_number}</span>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusInfo.bg} ${statusInfo.color}`}>
                      {statusInfo.label}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">
                      {new Date(order.created_at).toLocaleTimeString("th-TH")}
                    </span>
                    <span className="font-semibold text-ocean-primary">฿{order.total_amount.toFixed(2)}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Order Detail */}
        <div className="lg:col-span-1 bg-white rounded-lg border border-slate-200 p-6 h-fit sticky top-32">
          {selectedOrder ? (
            <div className="space-y-4">
              <div>
                <div className="text-sm text-gray-600 mb-1">ออเดอร์</div>
                <div className="text-2xl font-bold text-gray-900">#{selectedOrder.order_number}</div>
              </div>

              <div className="space-y-2 border-t border-b py-4">
                {loadingItems ? (
                  <p className="text-sm text-gray-500">กำลังโหลด...</p>
                ) : (
                  orderItems.map(item => (
                    <div key={item.id} className="text-sm">
                      <div className="flex justify-between">
                        <span className="font-medium">{item.product_name}</span>
                        <span className="text-gray-600">x{item.quantity}</span>
                      </div>
                      {item.selected_options && (
                        <div className="text-xs text-gray-500 ml-2">
                          {Object.values(item.selected_options).map((value, i) => {
                            // Handle both object format {label, priceDelta} and string format
                            const renderValue = (val: unknown) => {
                              if (typeof val === 'string') return val;
                              if (val && typeof val === 'object' && 'label' in val) {
                                const label = (val as { label?: string }).label ?? '';
                                const priceDelta = (val as { priceDelta?: number }).priceDelta ?? 0;
                                return `${label}${priceDelta > 0 ? ` (+฿${priceDelta})` : ''}`;
                              }
                              return String(val);
                            };

                            if (Array.isArray(value)) {
                              return value.map((val, j) => (
                                <div key={`${i}-${j}`}>• {renderValue(val)}</div>
                              ));
                            }
                            return <div key={i}>• {renderValue(value)}</div>;
                          })}
                        </div>
                      )}
                      <div className="flex justify-between text-gray-600 mt-1">
                        <span>฿{item.unit_price} × {item.quantity}</span>
                        <span>฿{item.total.toFixed(2)}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="flex justify-between items-center text-lg font-bold">
                <span>รวม</span>
                <span className="text-ocean-primary">฿{selectedOrder.total_amount.toFixed(2)}</span>
              </div>

              <div className="space-y-2">
                {selectedOrder.status === "pending" && (
                  <>
                    <button
                      onClick={() => updateOrderStatus(selectedOrder.id, "confirmed")}
                      className="w-full py-2 bg-green-600 text-white rounded-lg text-sm font-semibold hover:bg-green-700 flex items-center justify-center gap-2"
                    >
                      <IconCheck size={16} /> ยืนยัน
                    </button>
                    <button
                      onClick={() => cancelOrder(selectedOrder.id)}
                      className="w-full py-2 bg-red-600 text-white rounded-lg text-sm font-semibold hover:bg-red-700 flex items-center justify-center gap-2"
                    >
                      <IconTrash size={16} /> ยกเลิก
                    </button>
                  </>
                )}
                {selectedOrder.status === "confirmed" && (
                  <>
                    <button
                      onClick={() => updateOrderStatus(selectedOrder.id, "preparing")}
                      className="w-full py-2 bg-purple-600 text-white rounded-lg text-sm font-semibold hover:bg-purple-700"
                    >
                      🍳 เตรียมอาหาร
                    </button>
                    <button
                      onClick={() => cancelOrder(selectedOrder.id)}
                      className="w-full py-2 bg-red-600 text-white rounded-lg text-sm font-semibold hover:bg-red-700 flex items-center justify-center gap-2"
                    >
                      <IconTrash size={16} /> ยกเลิก
                    </button>
                  </>
                )}
                {["preparing", "ready"].includes(selectedOrder.status) && (
                  <button
                    onClick={() => updateOrderStatus(selectedOrder.id, "completed")}
                    className="w-full py-2 bg-gray-600 text-white rounded-lg text-sm font-semibold hover:bg-gray-700"
                  >
                    ✓ เสร็จสิ้น
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500 space-y-2">
              <div className="text-4xl">👈</div>
              <p className="text-sm">เลือกออเดอร์เพื่อดูรายละเอียด</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
