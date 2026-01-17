"use client";

import { useMemo } from "react";

export function QrShare({ storeId }: { storeId?: string }) {
  const link = useMemo(() => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const target = `${origin}/order${storeId ? `?store=${encodeURIComponent(storeId)}` : ""}`;
    return target;
  }, [storeId]);

  const qrSrc = useMemo(() => {
    const encoded = encodeURIComponent(link);
    return `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encoded}`;
  }, [link]);

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4 flex items-center gap-4 shadow-sm">
      <img src={qrSrc} alt="QR" width={80} height={80} className="rounded" />
      <div className="flex-1">
        <div className="font-semibold text-gray-900">สแกนสั่งผ่านมือถือ</div>
        <div className="text-xs break-all text-gray-500 mt-1">{link}</div>
        <div className="mt-2">
          <button
            className="px-3 py-1.5 rounded-lg border border-gray-300 text-sm text-gray-700 hover:bg-gray-100"
            onClick={() => navigator.clipboard?.writeText(link)}
          >คัดลอกลิงก์</button>
        </div>
      </div>
    </div>
  );
}
