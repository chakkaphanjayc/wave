"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2025-01-25
///-----------------------------------------------------------------
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";


function OrderSuccessContent() {
  const searchParams = useSearchParams();
  const orderNumber = searchParams?.get("order") || null;
  const storeName = searchParams?.get("store") || null;

  return (
    <main className="min-h-screen bg-gradient-to-br from-green-50 to-indigo-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl p-8 shadow-xl max-w-md w-full text-center">
        {/* Success Animation */}
        <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <div className="text-5xl animate-bounce">✅</div>
        </div>

        <h1 className="text-2xl font-bold text-gray-900 mb-2">สั่งอาหารสำเร็จ!</h1>

        {storeName && (
          <p className="text-gray-600 mb-4">ร้าน {storeName}</p>
        )}

        {orderNumber && (
          <div className="bg-gray-100 rounded-2xl p-6 mb-6">
            <p className="text-sm text-gray-500 mb-1">หมายเลขออเดอร์</p>
            <p className="text-2xl font-bold text-indigo-600 font-mono">{orderNumber}</p>
          </div>
        )}

        <div className="space-y-3 text-left bg-indigo-50 rounded-xl p-4 mb-6">
          <div className="flex items-start gap-3">
            <span className="text-xl">⏳</span>
            <div>
              <p className="font-medium text-gray-900">รอยืนยันจากร้านค้า</p>
              <p className="text-sm text-gray-600">ทางร้านกำลังตรวจสอบออเดอร์ของคุณ</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <span className="text-xl">🔔</span>
            <div>
              <p className="font-medium text-gray-900">รอรับอาหาร</p>
              <p className="text-sm text-gray-600">เมื่อออเดอร์พร้อม ทางร้านจะเรียกคุณ</p>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <Link
            href={`/order/track?order=${orderNumber}`}
            className="block w-full py-4 bg-indigo-600 text-white rounded-xl font-semibold"
          >
            ติดตามออเดอร์
          </Link>

          <button
            onClick={() => window.history.back()}
            className="block w-full py-4 bg-gray-100 text-gray-700 rounded-xl font-medium"
          >
            สั่งเพิ่ม
          </button>
        </div>
      </div>
    </main>
  );
}

export default function OrderSuccessPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <OrderSuccessContent />
    </Suspense>
  );
}
