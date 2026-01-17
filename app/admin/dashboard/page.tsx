"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-14 (M3 Redesign)
///-----------------------------------------------------------------
import { useState, useEffect, useCallback } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Download,
  DollarSign,
  ShoppingCart,
  Users,
  Package,
  LineChart,
} from "lucide-react";
import * as XLSX from "xlsx";

interface DashboardStats {
  totalRevenue: number;
  totalOrders: number;
  totalStores: number;
  totalProducts: number;
  revenueGrowth: number;
  ordersGrowth: number;
  storesGrowth: number;
  productsGrowth: number;
}

interface ChartData {
  date: string;
  label?: string;
  revenue: number;
  orders: number;
}

interface TopStore {
  id: string;
  name: string;
  code: string;
  revenue: number;
  orders: number;
  completedOrders: number;
  cancelledOrders: number;
  avgOrderValue: number;
}

interface TopProduct {
  id: string;
  name: string;
  quantity: number;
  revenue: number;
}

interface DashboardOrder {
  id: string;
  status: string;
  total_amount: number;
  created_at: string;
}

interface StoreListItem {
  id: string;
  name: string;
  code: string;
}

interface StoreDetail {
  id: string;
  name: string;
  code: string;
  revenue: number;
  orders: number;
  completedOrders: number;
  cancelledOrders: number;
  pendingOrders: number;
  avgOrderValue: number;
  topProduct: string;
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<DashboardStats>({
    totalRevenue: 0,
    totalOrders: 0,
    totalStores: 0,
    totalProducts: 0,
    revenueGrowth: 0,
    ordersGrowth: 0,
    storesGrowth: 0,
    productsGrowth: 0,
  });
  const [chartData, setChartData] = useState<ChartData[]>([]);
  const [topStores, setTopStores] = useState<TopStore[]>([]);
  const [topProducts, setTopProducts] = useState<TopProduct[]>([]);
  const [storeDetails, setStoreDetails] = useState<StoreDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<"today" | "week" | "month">("week");
  const [showStoreDetails, setShowStoreDetails] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Inventory valuation split (central vs shops)
  const [valuation, setValuation] = useState<{ central: number; shops: number }>({ central: 0, shops: 0 });

  useEffect(() => {
    async function loadValuation() {
      try {
        const { central, shops } = await (await import('@/lib/financial/client')).getInventoryValuationByType();
        setValuation({ central, shops });
      } catch (err) {
        console.error('Failed to load inventory valuation', err);
      }
    }
    loadValuation();
  }, []);

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    
    const now = new Date();
    let startDate: Date;
    let prevStartDate: Date;

    switch (period) {
      case "today":
        startDate = new Date(now.setHours(0, 0, 0, 0));
        prevStartDate = new Date(startDate);
        prevStartDate.setDate(prevStartDate.getDate() - 1);
        break;
      case "week":
        startDate = new Date(now);
        startDate.setDate(startDate.getDate() - 7);
        prevStartDate = new Date(startDate);
        prevStartDate.setDate(prevStartDate.getDate() - 7);
        break;
      case "month":
        startDate = new Date(now);
        startDate.setDate(startDate.getDate() - 30);
        prevStartDate = new Date(startDate);
        prevStartDate.setDate(prevStartDate.getDate() - 30);
        break;
    }

    // Fetch current period orders via BFF
    const currentResponse = await fetch(
      `/api/orders?statuses=completed&from=${startDate.toISOString()}&to=${new Date().toISOString()}`
    );
    const previousResponse = await fetch(
      `/api/orders?statuses=completed&from=${prevStartDate.toISOString()}&to=${startDate.toISOString()}`
    );

    const currentOrders = currentResponse.ok ? ((await currentResponse.json()).orders as DashboardOrder[]) : [];
    const previousOrders = previousResponse.ok ? ((await previousResponse.json()).orders as DashboardOrder[]) : [];

    // Calculate stats
    const totalRevenue = currentOrders.reduce((sum, o) => sum + o.total_amount, 0);
    const totalOrders = currentOrders.length;
    const prevRevenue = previousOrders.reduce((sum, o) => sum + o.total_amount, 0);
    const prevOrders = previousOrders.length;

    const revenueGrowth = prevRevenue > 0 ? ((totalRevenue - prevRevenue) / prevRevenue) * 100 : 0;
    const ordersGrowth = prevOrders > 0 ? ((totalOrders - prevOrders) / prevOrders) * 100 : 0;

    // Fetch stores count
    const storesCountRes = await fetch("/api/stores/count?isActive=true");
    const productsCountRes = await fetch("/api/catalog/products/count?isActive=true");
    const storesCount = storesCountRes.ok ? (await storesCountRes.json()).count : 0;
    const productsCount = productsCountRes.ok ? (await productsCountRes.json()).count : 0;

    setStats({
      totalRevenue,
      totalOrders,
      totalStores: storesCount || 0,
      totalProducts: productsCount || 0,
      revenueGrowth,
      ordersGrowth,
      storesGrowth: 0,
      productsGrowth: 0,
    });

    // Generate chart data
    const days = period === "today" ? 1 : period === "week" ? 7 : 30;
    const chartDataArr: ChartData[] = [];
    
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);
      
      const dayOrders = currentOrders.filter((o) => {
        const orderDate = new Date(o.created_at);
        return orderDate >= date && orderDate < nextDate;
      });
      
      chartDataArr.push({
        date: date.toLocaleDateString("th-TH", { month: "short", day: "numeric" }),
        revenue: dayOrders.reduce((sum, o) => sum + o.total_amount, 0),
        orders: dayOrders.length,
      });
    }
    setChartData(chartDataArr);

    // Fetch top stores with detailed info
    const storesResponse = await fetch("/api/stores?isActive=true");
    const storesData = storesResponse.ok ? ((await storesResponse.json()).stores as StoreListItem[]) : [];

    if (storesData) {
      const storeStats = await Promise.all(
        storesData.map(async (store: StoreListItem) => {
          const ordersResponse = await fetch(
            `/api/orders?storeId=${store.id}&from=${startDate.toISOString()}`
          );
          const allStoreOrders = ordersResponse.ok ? ((await ordersResponse.json()).orders as DashboardOrder[]) : [];

          const completedOrders = allStoreOrders.filter((o) => o.status === "completed");
          const cancelledOrders = allStoreOrders.filter((o) => o.status === "cancelled");
          const pendingOrders = allStoreOrders.filter((o) => 
            ["pending", "confirmed", "preparing", "ready"].includes(o.status)
          );

          const revenue = completedOrders.reduce((sum, o) => sum + o.total_amount, 0);
          const avgOrderValue = completedOrders.length > 0 ? revenue / completedOrders.length : 0;

          // Get top product for this store
          const itemsResponse = await fetch(
            `/api/orders/items?storeId=${store.id}&statuses=completed&from=${startDate.toISOString()}`
          );
          const storeItems = itemsResponse.ok ? ((await itemsResponse.json()).items as Array<{ product_name: string; quantity: number }>) : [];

          let topProduct = "N/A";
          if (storeItems && storeItems.length > 0) {
            const productMap = new Map<string, number>();
            storeItems.forEach((item) => {
              const current = productMap.get(item.product_name) || 0;
              productMap.set(item.product_name, current + item.quantity);
            });
            const sorted = Array.from(productMap.entries()).sort((a, b) => b[1] - a[1]);
            if (sorted.length > 0) {
              topProduct = sorted[0][0];
            }
          }

          return {
            id: store.id,
            name: store.name,
            code: store.code,
            revenue,
            orders: allStoreOrders?.length || 0,
            completedOrders: completedOrders.length,
            cancelledOrders: cancelledOrders.length,
            pendingOrders: pendingOrders.length,
            avgOrderValue,
            topProduct,
          };
        })
      );

      const sortedStores = storeStats.sort((a, b) => b.revenue - a.revenue);
      setTopStores(sortedStores.slice(0, 5));
      setStoreDetails(sortedStores);
    }

    // Fetch top products
    const itemsResponse = await fetch(
      `/api/orders/items?statuses=completed&from=${startDate.toISOString()}`
    );
    const orderItems = itemsResponse.ok ? ((await itemsResponse.json()).items as Array<{ product_name: string; quantity: number; total: number }>) : [];

    if (orderItems) {
      const productMap = new Map<string, { quantity: number; revenue: number }>();
      
      orderItems.forEach((item) => {
        const existing = productMap.get(item.product_name) || { quantity: 0, revenue: 0 };
        productMap.set(item.product_name, {
          quantity: existing.quantity + item.quantity,
          revenue: existing.revenue + item.total,
        });
      });

      const products = Array.from(productMap.entries()).map(([name, data]) => ({
        id: name,
        name,
        quantity: data.quantity,
        revenue: data.revenue,
      }));

      setTopProducts(products.sort((a, b) => b.revenue - a.revenue).slice(0, 5));
    }

    setLoading(false);
  }, [period]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const exportToExcel = useCallback(() => {
    setExporting(true);
    try {
      // Create workbook
      const wb = XLSX.utils.book_new();

      // Summary Sheet
      const summaryData = [
        ["Dashboard Summary", ""],
        ["Period", period],
        ["Generated", new Date().toLocaleString("th-TH")],
        [""],
        ["Metric", "Value", "Growth"],
        ["Total Revenue", `฿${stats.totalRevenue.toLocaleString()}`, `${stats.revenueGrowth >= 0 ? "+" : ""}${stats.revenueGrowth.toFixed(1)}%`],
        ["Total Orders", stats.totalOrders.toString(), `${stats.ordersGrowth >= 0 ? "+" : ""}${stats.ordersGrowth.toFixed(1)}%`],
        ["Active Stores", stats.totalStores.toString(), "-"],
        ["Products Sold", stats.totalProducts.toString(), "-"],
      ];
      const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);
      XLSX.utils.book_append_sheet(wb, wsSummary, "Summary");

      // Stores Detail Sheet
      const storesHeaders = [
        "Store Code", "Store Name", "Revenue", "Total Orders", 
        "Completed", "Pending", "Cancelled", "Avg Order Value", "Top Product"
      ];
      const storesData = storeDetails.map(store => [
        store.code || "-",
        store.name,
        store.revenue,
        store.orders,
        store.completedOrders,
        store.pendingOrders,
        store.cancelledOrders,
        parseFloat(store.avgOrderValue.toFixed(2)),
        store.topProduct,
      ]);
      const wsStores = XLSX.utils.aoa_to_sheet([storesHeaders, ...storesData]);
      XLSX.utils.book_append_sheet(wb, wsStores, "Stores");

      // Top Products Sheet
      const productsHeaders = ["Product Name", "Quantity Sold", "Revenue"];
      const productsData = topProducts.map(p => [p.name, p.quantity, p.revenue]);
      const wsProducts = XLSX.utils.aoa_to_sheet([productsHeaders, ...productsData]);
      XLSX.utils.book_append_sheet(wb, wsProducts, "Top Products");

      // Chart Data Sheet
      const chartHeaders = ["Label", "Revenue"];
      const chartDataSheet = chartData.map(d => [d.label || d.date, d.revenue]);
      const wsChart = XLSX.utils.aoa_to_sheet([chartHeaders, ...chartDataSheet]);
      XLSX.utils.book_append_sheet(wb, wsChart, "Revenue Trend");

      // Generate file
      const filename = `dashboard-${period}-${new Date().toISOString().split('T')[0]}.xlsx`;
      XLSX.writeFile(wb, filename);
    } catch (error) {
      console.error("Export failed:", error);
      alert("Failed to export data. Please try again.");
    } finally {
      setExporting(false);
    }
  }, [stats, storeDetails, topProducts, chartData, period]);

  const maxChartValue = Math.max(...chartData.map(d => d.revenue), 1);
  const maxStoreRevenue = Math.max(...topStores.map((s) => s.revenue), 1);

  const chartWidth = Math.max((chartData.length - 1) * 80, 240);
  const chartHeight = 220;

  const hasChartPoints = chartData.length > 0;
  const areaPoints = chartData.map((d, idx) => {
    const x = chartData.length > 1 ? (idx / (chartData.length - 1)) * chartWidth : chartWidth / 2;
    const y = chartHeight - (d.revenue / maxChartValue) * (chartHeight - 40);
    return `${x},${y}`;
  });

  const areaPath = hasChartPoints
    ? `M0,${chartHeight} ${areaPoints.join(" ")} L${chartWidth},${chartHeight} Z`
    : `M0,${chartHeight} L${chartWidth},${chartHeight} Z`;
  const linePath = hasChartPoints ? `M${areaPoints.join(" L")}` : `M0,${chartHeight}`;

  const periodOptions: { key: "today" | "week" | "month"; label: string }[] = [
    { key: "today", label: "Today" },
    { key: "week", label: "Last 7 Days" },
    { key: "month", label: "Last 30 Days" },
  ];

  const statCards = [
    {
      title: "Total Revenue",
      value: `฿${stats.totalRevenue.toLocaleString()}`,
      trend: stats.revenueGrowth,
      accent: "bg-blue-50/70 text-blue-600",
      icon: <DollarSign size={18} strokeWidth={1.75} />,
    },
    {
      title: "Total Orders",
      value: `${stats.totalOrders}`,
      trend: stats.ordersGrowth,
      accent: "bg-emerald-50/70 text-emerald-600",
      icon: <ShoppingCart size={18} strokeWidth={1.75} />,
    },
    {
      title: "Active Stores",
      value: `${stats.totalStores}`,
      trend: stats.storesGrowth,
      accent: "bg-violet-50/70 text-violet-600",
      icon: <Package size={18} strokeWidth={1.75} />,
    },
    {
      title: "Products",
      value: `${stats.totalProducts}`,
      trend: stats.productsGrowth,
      accent: "bg-amber-50/70 text-amber-600",
      icon: <Users size={18} strokeWidth={1.75} />,
    },
  ];

  const inventoryCards = [
    {
      title: "Central Inventory Value",
      value: `฿${valuation.central.toLocaleString()}`,
      accent: "bg-indigo-50/70 text-indigo-600",
      icon: <Package size={18} strokeWidth={1.75} />,
    },
    {
      title: "Shops Inventory Value",
      value: `฿${valuation.shops.toLocaleString()}`,
      accent: "bg-cyan-50/70 text-cyan-600",
      icon: <Package size={18} strokeWidth={1.75} />,
    },
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FDFDFD] flex items-center justify-center">
        <div className="w-14 h-14 rounded-[24px] bg-[#1a73e8]/10 animate-pulse" />
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-[#FDFDFD]">
      <div className="p-8 max-w-[1400px] mx-auto space-y-8">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-[32px] border border-gray-50 shadow-[0_8px_30px_rgb(0,0,0,0.02)]">
          <div>
            <h2 className="text-3xl font-black text-gray-800">Business Overview</h2>
            <p className="text-sm text-gray-400 font-medium">Summary of your overall performance</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center bg-gray-50 rounded-2xl p-1">
              {periodOptions.map((option) => {
                const isActive = period === option.key;
                return (
                  <button
                    key={option.key}
                    onClick={() => setPeriod(option.key)}
                    className={`px-4 py-2 text-xs font-bold rounded-2xl transition-all ${
                      isActive
                        ? "bg-[#1a73e8] text-white shadow-lg shadow-blue-100"
                        : "text-gray-500 hover:text-gray-700 hover:bg-white"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
            <button
              onClick={exportToExcel}
              disabled={exporting}
              className="flex items-center gap-2 px-5 py-3 bg-gray-50 text-gray-700 rounded-2xl font-bold text-xs hover:bg-gray-100 transition-all"
            >
              <Download size={16} />
              {exporting ? "Exporting..." : "Download Report"}
            </button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {statCards.map((card) => {
            const isPositive = card.trend >= 0;
            const TrendIcon = isPositive ? ArrowUpRight : ArrowDownRight;
            return (
              <div
                key={card.title}
                className="bg-white p-6 rounded-[28px] border border-gray-50 shadow-[0_8px_30px_rgb(0,0,0,0.02)] hover:shadow-md transition-shadow"
              >
                <div className="flex items-center justify-between">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${card.accent}`}>
                    {card.icon}
                  </div>
                  <div className={`flex items-center gap-1 text-xs font-bold ${isPositive ? "text-emerald-600" : "text-rose-600"}`}>
                    <TrendIcon size={16} />
                    {`${isPositive ? "+" : ""}${Math.abs(card.trend).toFixed(1)}%`}
                  </div>
                </div>
                <p className="text-[11px] font-bold text-gray-400 uppercase tracking-widest mt-4">{card.title}</p>
                <p className="text-2xl font-black text-gray-800 mt-1">{card.value}</p>
              </div>
            );
          })}
        </div>

        {/* Inventory Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {inventoryCards.map((card) => (
            <div
              key={card.title}
              className="bg-white p-6 rounded-[28px] border border-gray-50 shadow-[0_8px_30px_rgb(0,0,0,0.02)] hover:shadow-md transition-shadow"
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${card.accent}`}>
                {card.icon}
              </div>
              <p className="text-[11px] font-bold text-gray-400 uppercase tracking-widest mt-4">{card.title}</p>
              <p className="text-xl font-black text-gray-800 mt-1">{card.value}</p>
            </div>
          ))}
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 bg-white p-8 rounded-[32px] border border-gray-50 shadow-[0_8px_30px_rgb(0,0,0,0.02)]">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-bold text-gray-800">Revenue Trend</h3>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1">
                  {periodOptions.find((p) => p.key === period)?.label}
                </p>
              </div>
              <div className="flex items-center gap-2 text-gray-400">
                <LineChart size={18} />
              </div>
            </div>
            <div className="relative overflow-x-auto">
              <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full min-w-[320px]" role="img">
                <defs>
                  <linearGradient id="revenueGradient" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#1a73e8" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#1a73e8" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d={areaPath} fill="url(#revenueGradient)" />
                <path d={linePath} fill="none" stroke="#1a73e8" strokeWidth="3" strokeLinecap="round" />
                {chartData.map((d, idx) => {
                  const x = chartData.length > 1 ? (idx / (chartData.length - 1)) * chartWidth : chartWidth / 2;
                  const y = chartHeight - (d.revenue / maxChartValue) * (chartHeight - 40);
                  return (
                    <g key={idx}>
                      <circle cx={x} cy={y} r={4.5} fill="#1a73e8" />
                      <text x={x} y={chartHeight - 6} textAnchor="middle" className="text-[10px] fill-gray-400">
                        {d.date}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white p-6 rounded-[32px] border border-gray-50 shadow-[0_8px_30px_rgb(0,0,0,0.02)]">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-gray-800">Top Stores</h3>
                <button
                  onClick={() => setShowStoreDetails(!showStoreDetails)}
                  className="text-xs font-bold text-blue-600 hover:underline"
                >
                  {showStoreDetails ? "Hide Details" : "View All"}
                </button>
              </div>
              <div className="space-y-3">
                {topStores.map((store) => (
                  <div key={store.id} className="p-3 rounded-2xl hover:bg-gray-50 transition-colors">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold text-gray-700">{store.name}</p>
                        <p className="text-[11px] text-gray-400 font-bold uppercase tracking-widest">{store.orders} orders</p>
                      </div>
                      <p className="text-sm font-black text-blue-600">฿{store.revenue.toLocaleString()}</p>
                    </div>
                    <div className="h-2 bg-gray-100 rounded-full overflow-hidden mt-2">
                      <div
                        className="h-full bg-gradient-to-r from-blue-500 to-blue-600"
                        style={{ width: `${Math.min((store.revenue / maxStoreRevenue) * 100, 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
                {topStores.length === 0 && (
                  <p className="text-sm text-gray-400 text-center py-6">No data available</p>
                )}
              </div>
            </div>

            <div className="bg-white p-6 rounded-[32px] border border-gray-50 shadow-[0_8px_30px_rgb(0,0,0,0.02)]">
              <h3 className="text-lg font-bold text-gray-800 mb-4">Top Products</h3>
              <div className="space-y-3">
                {topProducts.slice(0, 5).map((product) => (
                  <div key={product.id} className="flex items-center justify-between p-3 rounded-2xl hover:bg-gray-50 transition-colors">
                    <div>
                      <p className="text-sm font-bold text-gray-700 line-clamp-1">{product.name}</p>
                      <p className="text-[11px] text-gray-400 font-bold uppercase tracking-widest">{product.quantity} sold</p>
                    </div>
                    <p className="text-sm font-black text-blue-600">฿{product.revenue.toLocaleString()}</p>
                  </div>
                ))}
                {topProducts.length === 0 && (
                  <p className="text-sm text-gray-400 text-center py-6">No data available</p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Store Details Table */}
        {showStoreDetails && storeDetails.length > 0 && (
          <div className="bg-white p-8 rounded-[32px] border border-gray-50 shadow-[0_8px_30px_rgb(0,0,0,0.02)]">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-gray-800">All Stores Summary</h3>
              <button
                onClick={() => setShowStoreDetails(false)}
                className="text-xs font-bold text-blue-600 hover:underline"
              >
                Close
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-gray-400 uppercase text-[11px] font-bold tracking-widest">
                    <th className="px-4 py-3 text-left">Code</th>
                    <th className="px-4 py-3 text-left">Store Name</th>
                    <th className="px-4 py-3 text-right">Revenue</th>
                    <th className="px-4 py-3 text-right">Orders</th>
                    <th className="px-4 py-3 text-right">Completed</th>
                    <th className="px-4 py-3 text-right">Pending</th>
                    <th className="px-4 py-3 text-right">Cancelled</th>
                    <th className="px-4 py-3 text-right">Avg Order</th>
                    <th className="px-4 py-3 text-left">Top Product</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {storeDetails.map((store) => (
                    <tr key={store.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-4 text-gray-500">{store.code || "-"}</td>
                      <td className="px-4 py-4 font-semibold text-gray-800">{store.name}</td>
                      <td className="px-4 py-4 text-right font-black text-blue-600">
                        ฿{store.revenue.toLocaleString()}
                      </td>
                      <td className="px-4 py-4 text-right text-gray-600">{store.orders}</td>
                      <td className="px-4 py-4 text-right text-emerald-600">{store.completedOrders}</td>
                      <td className="px-4 py-4 text-right text-amber-600">{store.pendingOrders}</td>
                      <td className="px-4 py-4 text-right text-rose-600">{store.cancelledOrders}</td>
                      <td className="px-4 py-4 text-right text-gray-600">฿{store.avgOrderValue.toFixed(2)}</td>
                      <td className="px-4 py-4 text-gray-500 text-xs">{store.topProduct}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
