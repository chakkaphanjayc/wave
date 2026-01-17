"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2025-12-27
///-----------------------------------------------------------------
import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

interface Order {
  id: string;
  order_number: string;
  status: "pending" | "confirmed" | "preparing" | "ready" | "completed";
  total_amount: number;
  created_at: string;
  paid_at: string;
  payment_method: string;
}

interface OrderItem {
  id: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  total: number;
}

const STATUS_DISPLAY = {
  pending: { label: "รอทำสินค้า", emoji: "⏳", color: "text-yellow-600" },
  confirmed: { label: "กำลังทำสินค้า", emoji: "👨‍🍳", color: "text-blue-600" },
  preparing: { label: "กำลังจัดเตรียม", emoji: "🔄", color: "text-purple-600" },
  ready: { label: "พร้อมรับ", emoji: "✅", color: "text-green-600" },
  completed: { label: "เสร็จสิ้น", emoji: "🎉", color: "text-gray-600" },
};


function OrderConfirmationContent() {
  const searchParams = useSearchParams();
  const orderId = searchParams?.get("orderId") || null;

  const [order, setOrder] = useState<Order | null>(null);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [storeId, setStoreId] = useState<string | null>(null);
  const handleReceive = async () => {
    if (!order) return;
    const response = await fetch(`/api/orders/public/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "completed" }),
    });

    if (response.ok) {
      const payload = await response.json();
      setOrder(payload.order || { ...order, status: "completed" });
    }
  };

  useEffect(() => {
    const fetchOrder = async () => {
      if (!orderId) {
        setLoading(false);
        return;
      }

      const response = await fetch(`/api/orders/public/${orderId}`);
      if (response.ok) {
        const payload = await response.json();
        setOrder(payload.order || null);
        setStoreId(payload.order?.store_id || null);
        setItems(payload.items || []);
      }

      setLoading(false);
    };

    fetchOrder();

    const interval = setInterval(fetchOrder, 5000);
    return () => clearInterval(interval);
  }, [orderId]);

  if (loading) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-[#f7b7b7]/80 via-[#e1f3ff]/80 to-[#5ac8d8]/90 p-3 sm:p-6 flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl sm:text-5xl mb-3 sm:mb-4 animate-spin">⏳</div>
          <p className="text-gray-700 text-base sm:text-lg">กำลังโหลดข้อมูลออเดอร์...</p>
        </div>
      </main>
    );
  }

  if (!order) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-[#f7b7b7]/80 via-[#e1f3ff]/80 to-[#5ac8d8]/90 p-3 sm:p-6 flex items-center justify-center">
        <div className="bg-white rounded-2xl shadow-lg p-6 sm:p-8 max-w-md w-full text-center">
          <div className="text-4xl sm:text-5xl mb-3 sm:mb-4">❌</div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 mb-3 sm:mb-4">ไม่พบออเดอร์</h1>
          <p className="text-gray-600 mb-4 sm:mb-6 text-sm sm:text-base">อาจมีข้อผิดพลาดเกิดขึ้น กรุณากลับไปที่หน้าหลัก</p>
          <Link
            href={storeId ? `/shop?id=${storeId}` : "/"}
            className="inline-block px-4 sm:px-6 py-2 sm:py-3 bg-gradient-to-r from-[#5ac8d8] to-[#4cb3c0] text-white rounded-xl font-semibold hover:shadow-lg transition-all text-sm sm:text-base"
          >
            ← กลับไปเลือกสินค้า
          </Link>
        </div>
      </main>
    );
  }

  const statusInfo = STATUS_DISPLAY[order.status];

  return (
    <main className="min-h-screen bg-gradient-to-br from-[#f7b7b7]/80 via-[#e1f3ff]/80 to-[#5ac8d8]/90 p-3 sm:p-6">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="mb-6 sm:mb-8 text-center">
          <h1 className="text-3xl sm:text-4xl font-bold text-white mb-1 sm:mb-2">ออเดอร์ของคุณ</h1>
          <p className="text-white/80 text-base sm:text-lg">#{order.order_number}</p>
        </div>

        {/* Status Card */}
        <div className="bg-white rounded-2xl shadow-lg p-4 sm:p-8 mb-4 sm:mb-6">
          <div className="text-center">
            <div className="text-5xl sm:text-6xl mb-2 sm:mb-4">{statusInfo.emoji}</div>
            <p className={`text-2xl sm:text-4xl font-bold mb-1 sm:mb-2 ${statusInfo.color}`}>
              {statusInfo.label}
            </p>
            <p className="text-gray-600 text-sm sm:text-lg">
              รอสักครู่ เจ้าหน้าที่กำลังจัดเตรียมสินค้าของคุณ
            </p>
          </div>

          {/* Progress Bar */}
          <div className="mt-6 sm:mt-8">
            <div className="flex justify-between mb-2 gap-1 sm:gap-2">
              {["pending", "confirmed", "preparing", "ready", "completed"].map((status) => {
                const isActive = ["pending", "confirmed", "preparing", "ready", "completed"]
                  .slice(0, ["pending", "confirmed", "preparing", "ready", "completed"].indexOf(order.status) + 1)
                  .includes(status);

                return (
                  <div
                    key={status}
                    className={`w-8 h-8 sm:w-12 sm:h-12 rounded-full flex items-center justify-center font-bold text-xs sm:text-sm ${isActive
                      ? "bg-gradient-to-r from-[#5ac8d8] to-[#4cb3c0] text-white"
                      : "bg-gray-200 text-gray-400"
                      }`}
                  >
                    {["pending", "confirmed", "preparing", "ready", "completed"].indexOf(status) + 1}
                  </div>
                );
              })}
            </div>
            <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#5ac8d8] to-[#4cb3c0] transition-all duration-500"
                style={{
                  width: `${(["pending", "confirmed", "preparing", "ready", "completed"].indexOf(order.status) + 1) * 20}%`,
                }}
              ></div>
            </div>
          </div>
        </div>

        {/* Order Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-6 mb-4 sm:mb-6">
          {/* Order Info */}
          <div className="bg-white rounded-2xl shadow-lg p-4 sm:p-6">
            <h2 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 sm:mb-4">ข้อมูลออเดอร์</h2>
            <div className="space-y-2 sm:space-y-3 text-sm sm:text-base">
              <div>
                <p className="text-xs sm:text-sm text-gray-600">หมายเลขออเดอร์</p>
                <p className="text-lg sm:text-xl font-bold text-gray-900">{order.order_number}</p>
              </div>
              <div>
                <p className="text-xs sm:text-sm text-gray-600">เวลาที่สั่ง</p>
                <p className="text-gray-900 text-sm sm:text-base">
                  {new Date(order.created_at).toLocaleString("th-TH", {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}
                </p>
              </div>
              <div>
                <p className="text-xs sm:text-sm text-gray-600">วิธีชำระเงิน</p>
                <p className="text-gray-900 font-medium text-sm sm:text-base">
                  {order.payment_method === "cash"
                    ? "💰 เงินสด"
                    : order.payment_method === "card"
                      ? "💳 บัตรเครดิต"
                      : "📱 QR Code"}
                </p>
              </div>
            </div>
          </div>

          {/* Price Info */}
          <div className="bg-white rounded-2xl shadow-lg p-4 sm:p-6">
            <h2 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 sm:mb-4">รายละเอียดราคา</h2>
            <div className="space-y-2 sm:space-y-3 text-sm sm:text-base">
              <div className="flex justify-between text-gray-700 text-xs sm:text-sm">
                <span>รวมสินค้า</span>
                <span>฿{(order.total_amount * (100 / 107)).toFixed(0)}</span>
              </div>
              <div className="flex justify-between text-gray-700 text-xs sm:text-sm">
                <span>ภาษี VAT (7%)</span>
                <span>฿{order.total_amount - Math.floor(order.total_amount * (100 / 107))}</span>
              </div>
              <div className="border-t-2 border-gray-200 pt-2 sm:pt-3 flex justify-between">
                <span className="font-bold text-gray-900 text-sm sm:text-base">รวมทั้งสิ้น</span>
                <span className="text-xl sm:text-2xl font-bold text-[#FF6B6B]">฿{order.total_amount}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Order Items */}
        <div className="bg-white rounded-2xl shadow-lg p-4 sm:p-6 mb-4 sm:mb-6">
          <h2 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 sm:mb-4">รายการสินค้า</h2>
          <div className="space-y-2 sm:space-y-3 text-sm sm:text-base">
            {items.length > 0 ? (
              items.map((item) => (
                <div key={item.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-2 sm:pb-3 border-b last:border-0 gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-900 text-sm sm:text-base">{item.product_name}</p>
                    <p className="text-xs sm:text-sm text-gray-500">
                      ฿{item.unit_price} × {item.quantity}
                    </p>
                  </div>
                  <p className="font-bold text-gray-900 text-sm sm:text-base">฿{item.total}</p>
                </div>
              ))
            ) : (
              <p className="text-gray-500 text-center py-3 sm:py-4 text-sm">ไม่มีรายการสินค้า</p>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-4">
          {order.status === "ready" && (
            <button
              onClick={handleReceive}
              className="flex-1 py-3 sm:py-4 bg-green-600 text-white rounded-xl font-bold text-base sm:text-lg hover:bg-green-700 transition-colors"
            >
              ✓ รับสินค้า
            </button>
          )}
          <Link
            href={storeId ? `/shop?id=${storeId}` : "/"}
            className="flex-1 py-3 sm:py-4 bg-white text-gray-900 rounded-xl font-bold text-base sm:text-lg hover:bg-gray-50 transition-colors text-center"
          >
            ← สั่งซื้อเพิ่มเติม
          </Link>
        </div>

        {/* Info Message */}
        <div className="mt-4 sm:mt-6 bg-blue-50 border border-blue-200 rounded-lg p-3 sm:p-4 text-center">
          <p className="text-xs sm:text-sm text-blue-800">
            <strong>💡 Tip:</strong> ข้อมูลออเดอร์นี้จะอัพเดทเมื่อสจ้าที่อัพเดทสถานะ
          </p>
        </div>
      </div>
    </main>
  );
}

export default function OrderConfirmationPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <OrderConfirmationContent />
    </Suspense>
  );
}
