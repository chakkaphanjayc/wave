"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2025-12-27
///-----------------------------------------------------------------
import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import Link from "next/link";

interface CartItem {
  id: string;
  productId: string;
  productName: string;
  basePrice: number;
  selectedOptions: Record<string, { id: string; label: string; priceDelta: number }>;
  quantity: number;
  totalPrice: number;
}

interface Store {
  id: string;
  name: string;
  code: string;
}

type Channel = "kiosk" | "mobile";


function CheckoutContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const storeId = searchParams?.get("storeId") || searchParams?.get("id") || null;
  const channelParam = (searchParams?.get("channel") as Channel) || "kiosk";

  const [store, setStore] = useState<Store | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "card" | "qr">("cash");

  // Fetch store info and load cart
  useEffect(() => {
    const fetchStore = async () => {
      if (!storeId) {
        router.push("/shop");
        return;
      }

      // Load cart from sessionStorage
      const savedCart = sessionStorage.getItem("cart");
      if (savedCart) {
        try {
          setCart(JSON.parse(savedCart));
        } catch (e) {
          console.error("Failed to parse cart", e);
        }
      }

      const response = await fetch(`/api/stores/public/${storeId}`);
      const payload = await response.json();
      if (!response.ok) {
        toast.error(payload.error || "ไม่พบร้านค้า");
        setLoading(false);
        return;
      }

      setStore(payload.store);
      setLoading(false);
    };

    fetchStore();
  }, [storeId, router]);

  const subtotal = cart.reduce((sum, item) => sum + item.totalPrice * item.quantity, 0);
  const tax = Math.ceil(subtotal * 0.07); // 7% VAT
  const total = subtotal + tax;

  const handlePrintReceipt = (order: unknown, orderNumber: string, paymentMethod: string) => {
    const receiptWindow = window.open("", "receipt", "width=400,height=600");
    if (!receiptWindow) return;

    const receiptHTML = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <style>
          * { margin: 0; padding: 0; }
          body { font-family: monospace; width: 80mm; margin: 0 auto; }
          .receipt { padding: 10px; text-align: center; }
          .header { font-size: 16px; font-weight: bold; margin-bottom: 10px; }
          .divider { border-top: 1px dashed #000; margin: 10px 0; }
          .items { text-align: left; margin: 10px 0; }
          .item-row { display: flex; justify-content: space-between; font-size: 12px; margin: 5px 0; }
          .total-section { text-align: right; margin: 10px 0; }
          .total-row { display: flex; justify-content: space-between; font-size: 14px; font-weight: bold; margin: 5px 0; }
          .footer { text-align: center; margin-top: 10px; font-size: 10px; }
        </style>
      </head>
      <body>
        <div class="receipt">
          <div class="header">${store?.name}</div>
          <div style="font-size: 12px;">${new Date().toLocaleString('th-TH')}</div>
          <div class="divider"></div>
          
          <div class="items">
            ${cart.map((item) => `
              <div class="item-row">
                <span>${item.productName} ×${item.quantity}</span>
                <span>฿${(item.totalPrice * item.quantity).toFixed(2)}</span>
              </div>
            `).join('')}
          </div>
          
          <div class="divider"></div>
          
          <div class="total-section">
            <div class="item-row">
              <span>รวมสินค้า</span>
              <span>฿${subtotal.toFixed(2)}</span>
            </div>
            <div class="item-row">
              <span>ภาษี (7%)</span>
              <span>฿${tax.toFixed(2)}</span>
            </div>
            <div class="total-row">
              <span>รวมทั้งสิ้น</span>
              <span>฿${total.toFixed(2)}</span>
            </div>
          </div>
          
          <div class="divider"></div>
          
          <div style="font-size: 12px; margin: 10px 0;">
            <div style="font-weight: bold;">ออเดอร์ #${orderNumber}</div>
            <div>วิธีชำระ: ${paymentMethod === 'cash' ? 'เงินสด' : paymentMethod === 'card' ? 'บัตรเครดิต' : 'QR Code'}</div>
          </div>
          
          <div class="footer">
            <div>ขอบคุณที่ใช้บริการ</div>
            <div>Thank you!</div>
          </div>
        </div>
        <script>
          window.print();
          setTimeout(() => window.close(), 500);
        </script>
      </body>
      </html>
    `;

    receiptWindow.document.write(receiptHTML);
    receiptWindow.document.close();
  };

  const handlePayment = async () => {
    if (!store) return;

    setSubmitting(true);

    try {
      // Create order
      // Map channel: mobile -> qr (for database enum compatibility)
      const dbChannel = channelParam === "mobile" ? "qr" : channelParam;

      // Create order items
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
          channel: dbChannel,
          subtotal,
          taxAmount: tax,
          totalAmount: total,
          paymentMethod,
          paidAt: new Date().toISOString(),
          items,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        toast.error(errorData.error || "ไม่สามารถสร้างออเดอร์ได้");
        setSubmitting(false);
        return;
      }

      const result = await response.json();
      const order = result.order;

      if (!order) {
        toast.error("ไม่สามารถสร้างออเดอร์ได้");
        setSubmitting(false);
        return;
      }

      if (itemsError) {
        toast.error("ไม่สามารถบันทึกรายการสินค้าได้");
        setSubmitting(false);
        return;
      }

      // Clear cart and sessionStorage
      sessionStorage.removeItem("cart");
      setCart([]);

      // Show success message
      toast.success(`ออเดอร์ ${orderNumber} สำเร็จ!`, { duration: 2000 });

      // Channel-specific redirect
      setTimeout(() => {
        if (channelParam === "kiosk") {
          // Kiosk: Print receipt and return to menu
          handlePrintReceipt(order, orderNumber, paymentMethod);
          setTimeout(() => {
            router.push(`/shop?id=${storeId}`);
          }, 2000);
        } else {
          // Mobile: Show order confirmation
          router.push(`/shop/order-confirmation?orderId=${order.id}`);
        }
      }, 1500);
    } catch (err) {
      console.error("Payment error:", err);
      toast.error("เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง");
    }
    setSubmitting(false);
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-[#f7b7b7]/80 via-[#e1f3ff]/80 to-[#5ac8d8]/90 p-6 flex items-center justify-center">
        <div className="text-center">
          <div className="text-5xl mb-4">⏳</div>
          <p className="text-gray-700">กำลังโหลด...</p>
        </div>
      </main>
    );
  }

  if (!store || cart.length === 0) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-[#f7b7b7]/80 via-[#e1f3ff]/80 to-[#5ac8d8]/90 p-6 flex items-center justify-center">
        <div className="bg-white rounded-2xl shadow-lg p-8 max-w-md text-center">
          <div className="text-5xl mb-4">🛒</div>
          <h1 className="text-2xl font-bold text-gray-900 mb-4">ตะกร้าว่าง</h1>
          <p className="text-gray-600 mb-6">
            {store ? "คุณยังไม่ได้เลือกสินค้า" : "ไม่พบข้อมูลร้าน"}
          </p>
          <Link
            href={`/shop?id=${storeId}`}
            className="inline-block px-6 py-3 bg-gradient-to-r from-[#5ac8d8] to-[#4cb3c0] text-white rounded-xl font-semibold hover:shadow-lg transition-all"
          >
            ← กลับไปเลือกสินค้า
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-[#f7b7b7]/80 via-[#e1f3ff]/80 to-[#5ac8d8]/90 p-4 md:p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-6 flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-4">
          <Link
            href={`/shop?id=${storeId}`}
            className="px-4 py-2 bg-white rounded-lg text-gray-700 hover:bg-gray-50 font-medium transition-colors text-sm sm:text-base"
          >
            ← ย้อนกลับ
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">สรุปออเดอร์</h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6">
          {/* Order Details */}
          <div className="lg:col-span-2 space-y-4 md:space-y-6">
            {/* Store Info */}
            <div className="bg-white rounded-2xl shadow-lg p-4 md:p-6">
              <h2 className="text-lg md:text-xl font-semibold text-gray-900 mb-3">ร้านค้า</h2>
              <p className="text-gray-700 text-base md:text-lg font-medium">{store.name}</p>
              <p className="text-gray-500 text-sm mt-1">รหัส: {store.code}</p>
            </div>

            {/* Order Items */}
            <div className="bg-white rounded-2xl shadow-lg p-4 md:p-6">
              <h2 className="text-lg md:text-xl font-semibold text-gray-900 mb-4">รายการสินค้า</h2>
              <div className="space-y-3 md:space-y-4">
                {cart.map((item) => (
                  <div key={item.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 border-b last:border-0 last:pb-0 gap-2">
                    <div className="flex-1">
                      <p className="font-semibold text-gray-900 text-sm md:text-base">{item.productName}</p>
                      <p className="text-xs md:text-sm text-gray-500 mt-1">
                        ฿{item.totalPrice} × {item.quantity} = ฿{item.totalPrice * item.quantity}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Payment Method */}
            <div className="bg-white rounded-2xl shadow-lg p-4 md:p-6">
              <h2 className="text-lg md:text-xl font-semibold text-gray-900 mb-4">วิธีชำระเงิน</h2>
              <div className="space-y-2 md:space-y-3">
                {[
                  { id: "cash" as const, label: "💰 เงินสด", icon: "🏧" },
                  { id: "card" as const, label: "💳 บัตรเครดิต", icon: "🏦" },
                  { id: "qr" as const, label: "📱 QR Code", icon: "📲" },
                ].map((method) => (
                  <label
                    key={method.id}
                    className={`flex items-center gap-3 p-3 md:p-4 rounded-xl cursor-pointer transition-all text-sm md:text-base ${paymentMethod === method.id
                      ? "bg-gradient-to-r from-[#5ac8d8] to-[#4cb3c0] text-white shadow-lg"
                      : "bg-gray-50 hover:bg-gray-100 text-gray-700"
                      }`}
                  >
                    <input
                      type="radio"
                      name="payment"
                      value={method.id}
                      checked={paymentMethod === method.id}
                      onChange={(e) => setPaymentMethod(e.target.value as "cash" | "card" | "qr")}
                      className="w-4 h-4 md:w-5 md:h-5"
                    />
                    <span className="text-xl md:text-2xl">{method.icon}</span>
                    <span className="font-medium">{method.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Summary & Payment */}
          <div className="bg-white rounded-2xl shadow-lg p-4 md:p-6 lg:h-fit lg:sticky lg:top-6">
            <h2 className="text-lg md:text-xl font-semibold text-gray-900 mb-4">สรุปราคา</h2>

            <div className="space-y-2 md:space-y-3 mb-6">
              <div className="flex justify-between text-gray-700 text-sm md:text-base">
                <span>รวมสินค้า</span>
                <span>฿{subtotal}</span>
              </div>
              <div className="flex justify-between text-gray-700 text-sm md:text-base">
                <span>ภาษี VAT (7%)</span>
                <span>฿{tax}</span>
              </div>
              <div className="border-t-2 border-gray-200 pt-3 flex justify-between text-lg md:text-2xl font-bold text-gray-900">
                <span>รวมทั้งสิ้น</span>
                <span className="text-[#FF6B6B]">฿{total}</span>
              </div>
            </div>

            {/* Mock Payment Message */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 md:p-4 mb-6">
              <p className="text-xs md:text-sm text-blue-800">
                <strong>Mock Payment:</strong> นี่คือระบบเพื่อการทดสอบ คลิกปุ่มด้านล่างเพื่อยืนยันการสั่งซื้อ
              </p>
            </div>

            <button
              onClick={handlePayment}
              disabled={submitting}
              className={`w-full py-3 md:py-4 rounded-xl font-bold text-white text-base md:text-lg transition-all ${submitting
                ? "bg-gray-400 cursor-not-allowed"
                : "bg-gradient-to-r from-[#FF6B6B] to-[#FF5252] hover:shadow-lg active:scale-95"
                }`}
            >
              {submitting ? "กำลังประมวลผล..." : "✓ ยืนยันการสั่งซื้อ"}
            </button>

            <p className="text-xs text-gray-500 text-center mt-4">
              โดยการกดปุ่ม คุณยอมรับเงื่อนไขการใช้บริการ
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <CheckoutContent />
    </Suspense>
  );
}
