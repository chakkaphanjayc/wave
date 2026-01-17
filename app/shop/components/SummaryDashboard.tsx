///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-13
///-----------------------------------------------------------------
import { useState, useEffect } from "react";
import { IconTrendingUp } from "@tabler/icons-react";

interface DailySummary {
  date: string;
  total_orders: number;
  completed_orders: number;
  cancelled_orders: number;
  total_revenue: number;
  average_order: number;
}

export function ShopSummaryDashboard({ storeId }: { storeId: string }) {
  const [summary, setSummary] = useState<DailySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<"today" | "week" | "month">("today");

  useEffect(() => {
    const fetchSummary = async () => {
      setLoading(true);

      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);

      if (period === "week") {
        startDate.setDate(startDate.getDate() - 7);
      } else if (period === "month") {
        startDate.setDate(startDate.getDate() - 30);
      }

      const response = await fetch(
        `/api/store/orders?storeId=${storeId}&from=${startDate.toISOString()}`
      );
      const orders = response.ok ? (await response.json()).orders : [];

      if (orders) {
        const completed = orders.filter((o: { status: string }) => o.status === "completed").length;
        const cancelled = orders.filter((o: { status: string }) => o.status === "cancelled").length;
        const revenue = orders
          .filter((o: { status: string }) => o.status === "completed")
          .reduce((sum: number, o: { total_amount: number }) => sum + o.total_amount, 0);

        setSummary({
          date: startDate.toLocaleDateString("th-TH"),
          total_orders: orders.length,
          completed_orders: completed,
          cancelled_orders: cancelled,
          total_revenue: revenue,
          average_order: completed > 0 ? revenue / completed : 0,
        });
      }

      setLoading(false);
    };

    fetchSummary();
  }, [period, storeId]);

  if (loading) {
    return <div className="text-center py-8 text-gray-500">กำลังโหลด...</div>;
  }

  if (!summary) {
    return <div className="text-center py-8 text-gray-500">ไม่มีข้อมูล</div>;
  }

  const stats = [
    { label: "ออเดอร์ทั้งหมด", value: summary.total_orders, icon: "📋", color: "bg-blue-100" },
    { label: "ทำสำเร็จ", value: summary.completed_orders, icon: "✓", color: "bg-green-100" },
    { label: "ยกเลิก", value: summary.cancelled_orders, icon: "✕", color: "bg-red-100" },
    { label: "รวมรายได้", value: `฿${summary.total_revenue.toFixed(0)}`, icon: "💰", color: "bg-yellow-100" },
    { label: "เฉลี่ยต่อออเดอร์", value: `฿${summary.average_order.toFixed(0)}`, icon: "📊", color: "bg-purple-100" },
  ];

  return (
    <div className="space-y-6">
      {/* Period Filter */}
      <div className="flex gap-2 border-b border-slate-200">
        {(["today", "week", "month"] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setPeriod(tab)}
            className={`px-4 py-3 text-sm font-semibold border-b-2 transition-all ${
              period === tab
                ? "border-ocean-primary text-ocean-primary"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            {tab === "today" && "วันนี้"}
            {tab === "week" && "7 วัน"}
            {tab === "month" && "30 วัน"}
          </button>
        ))}
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {stats.map((stat, idx) => (
          <div
            key={idx}
            className={`${stat.color} rounded-lg p-6 border border-slate-200`}
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="text-sm text-gray-600 mb-2">{stat.label}</div>
                <div className="text-3xl font-bold text-gray-900">{stat.value}</div>
              </div>
              <div className="text-4xl">{stat.icon}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Detailed Info */}
      <div className="bg-white rounded-lg border border-slate-200 p-6">
        <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
          <IconTrendingUp size={20} className="text-ocean-primary" />
          สรุปสถิติ
        </h3>
        <div className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-600">อัตราสำเร็จ</span>
            <span className="font-semibold">
              {summary.total_orders > 0
                ? `${((summary.completed_orders / summary.total_orders) * 100).toFixed(0)}%`
                : "0%"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">อัตรายกเลิก</span>
            <span className="font-semibold">
              {summary.total_orders > 0
                ? `${((summary.cancelled_orders / summary.total_orders) * 100).toFixed(0)}%`
                : "0%"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
