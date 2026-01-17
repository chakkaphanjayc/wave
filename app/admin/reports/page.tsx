"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2025-12-27
///-----------------------------------------------------------------
import { IconFileAnalytics, IconChartLine, IconUsers, IconShoppingCart, IconTrendingUp } from "@tabler/icons-react";

export default function ReportsPage() {
  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h2 className="text-2xl font-semibold text-text-primary mb-2">Reports & Analytics</h2>
        <p className="text-text-secondary">View detailed reports and business insights</p>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {[
          { label: "Total Orders", value: "1,234", icon: <IconShoppingCart size={24} />, trend: "+15.3%" },
          { label: "Active Users", value: "892", icon: <IconUsers size={24} />, trend: "+8.7%" },
          { label: "Revenue", value: "฿325K", icon: <IconTrendingUp size={24} />, trend: "+22.1%" },
          { label: "Avg Growth", value: "12.5%", icon: <IconChartLine size={24} />, trend: "+3.2%" },
        ].map((stat, index) => (
          <div key={index} className="glass-card rounded-2xl p-6 border border-ocean-primary/20 hover:border-ocean-primary/40 transition-all">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-ocean-primary/10 backdrop-blur-sm rounded-xl flex items-center justify-center text-ocean-primary">
                {stat.icon}
              </div>
              <span className="text-sm font-semibold text-wave-teal">{stat.trend}</span>
            </div>
            <div className="text-3xl font-bold text-text-primary mb-1">{stat.value}</div>
            <div className="text-sm text-text-secondary">{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Report Categories */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[
          {
            title: "Sales Report",
            description: "Detailed sales analysis and trends",
            icon: <IconChartLine size={32} />,
            color: "from-ocean-primary/20 to-ocean-light/20",
          },
          {
            title: "Customer Analytics",
            description: "User behavior and demographics",
            icon: <IconUsers size={32} />,
            color: "from-wave-teal/20 to-wave-aqua/20",
          },
          {
            title: "Inventory Report",
            description: "Stock levels and movement",
            icon: <IconShoppingCart size={32} />,
            color: "from-coral/20 to-sunset/20",
          },
          {
            title: "Performance Metrics",
            description: "KPIs and business performance",
            icon: <IconTrendingUp size={32} />,
            color: "from-ocean-primary/20 to-wave-teal/20",
          },
          {
            title: "Financial Summary",
            description: "Revenue, costs, and profit analysis",
            icon: <IconFileAnalytics size={32} />,
            color: "from-wave-mint/30 to-ocean-foam/30",
          },
          {
            title: "Custom Reports",
            description: "Build your own reports",
            icon: <IconFileAnalytics size={32} />,
            color: "from-ocean-light/20 to-ocean-primary/20",
          },
        ].map((report, index) => (
          <div
            key={index}
            className="glass-card rounded-2xl p-6 border border-ocean-primary/20 hover:border-ocean-primary/40 hover:scale-[1.02] transition-all cursor-pointer group"
          >
            <div className={`w-16 h-16 bg-gradient-to-br ${report.color} backdrop-blur-sm rounded-xl flex items-center justify-center text-ocean-primary mb-4 group-hover:scale-110 transition-transform`}>
              {report.icon}
            </div>
            <h3 className="text-lg font-semibold text-text-primary mb-2">{report.title}</h3>
            <p className="text-sm text-text-secondary mb-4">{report.description}</p>
            <button className="w-full px-4 py-2 bg-ocean-primary/10 hover:bg-ocean-primary hover:text-white text-ocean-primary rounded-lg transition-all font-medium">
              View Report
            </button>
          </div>
        ))}
      </div>

      {/* Export Options */}
      <div className="mt-8 glass-card rounded-2xl p-6 border border-ocean-primary/20">
        <h3 className="text-lg font-semibold text-text-primary mb-4">Export Reports</h3>
        <div className="flex flex-wrap gap-3">
          <button className="px-4 py-2 bg-ocean-primary text-white rounded-lg hover:bg-ocean-light transition-all">
            Export as PDF
          </button>
          <button className="px-4 py-2 bg-wave-teal text-white rounded-lg hover:bg-wave-aqua transition-all">
            Export as Excel
          </button>
          <button className="px-4 py-2 border border-ocean-primary/30 text-ocean-primary rounded-lg hover:bg-ocean-foam transition-all">
            Export as CSV
          </button>
          <button className="px-4 py-2 border border-ocean-primary/30 text-ocean-primary rounded-lg hover:bg-ocean-foam transition-all">
            Schedule Report
          </button>
        </div>
      </div>

      {/* Coming Soon Badge */}
      <div className="mt-8 p-4 bg-ocean-foam/50 border border-ocean-primary/20 rounded-xl text-center">
        <p className="text-text-secondary">
          <span className="font-semibold text-ocean-primary">Coming Soon:</span> Real-time analytics, custom dashboards, and automated reports
        </p>
      </div>
    </div>
  );
}
