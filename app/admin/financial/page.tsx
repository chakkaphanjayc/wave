"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2025-12-27
///-----------------------------------------------------------------
import { useMemo, useState, useEffect } from "react";
import { IconChartBar, IconTrendingUp, IconCash, IconReceipt, IconDownload, IconPackage, IconFileSpreadsheet } from "@tabler/icons-react";
import { M3Card } from '@/components/m3/Card';
import { M3Button } from '@/components/m3/Button';
import { GRNSummary } from '@/types/inventory';

// Generate mock transaction amounts at module level to avoid impure function calls during render
const MOCK_TRANSACTION_AMOUNTS = [
  (Math.random() * 500 + 100).toFixed(0),
  (Math.random() * 500 + 100).toFixed(0),
  (Math.random() * 500 + 100).toFixed(0),
  (Math.random() * 500 + 100).toFixed(0),
];

import { useRouter } from 'next/navigation';

export default function FinancialPage() {
  const transactionAmounts = useMemo(() => MOCK_TRANSACTION_AMOUNTS, []);
  const router = useRouter();

  // Finance: GRN state
  const today = new Date().toISOString().split('T')[0];
  const defaultFrom = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const [filters, setFilters] = useState({ from: defaultFrom, to: today, supplier: '' });
  const [suppliers, setSuppliers] = useState<Array<{ id: string; name: string }>>([]);
  const [grns, setGrns] = useState<GRNSummary[]>([]);
  const [summary, setSummary] = useState({ count: 0, total: 0, unpaid: 0 });

  const [invoicesCount, setInvoicesCount] = useState(0);
  const [paymentsCount, setPaymentsCount] = useState(0);
  const [grnCount, setGrnCount] = useState(0);

  useEffect(() => { loadCounts(); }, []);

  async function loadCounts() {
    try {
      const response = await fetch('/api/admin/financial/counts');
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Failed to load counts');

      setInvoicesCount(payload.invoicesCount || 0);
      setPaymentsCount(payload.paymentsCount || 0);
      setGrnCount(payload.grnCount || 0);
    } catch (err) {
      console.error('Failed to load counts', err);
    }
  }

  useEffect(() => {
    loadSuppliers();
  }, []);

  useEffect(() => {
    loadGRNs();
  }, [filters]);

  async function loadSuppliers() {
    try {
      const response = await fetch('/api/admin/financial/suppliers');
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Failed to load suppliers');
      setSuppliers(payload.suppliers || []);
    } catch (err) {
      console.error('Failed to load suppliers', err);
    }
  }

  async function loadGRNs() {
    try {
      const params = new URLSearchParams();
      if (filters.from) params.set('from', filters.from);
      if (filters.to) params.set('to', filters.to);
      if (filters.supplier) params.set('supplierId', filters.supplier);

      const response = await fetch(`/api/admin/financial/grns?${params.toString()}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Failed to load GRNs');

      const items: GRNSummary[] = (payload.grns || []) as GRNSummary[];
      setGrns(items);

      const total = items.reduce((sum, r) => sum + (Number(r.grand_total) || 0), 0);
      setSummary({ count: items.length, total, unpaid: 0 });
    } catch (err) {
      console.error('Failed to load GRNs', err);
    }
  }

  function exportCsv() {
    if (!grns.length) return;
    const header = ['grn_no', 'received_at', 'supplier', 'warehouse', 'grand_total', 'status'];
    const rows = grns.map((g) => [g.grn_no, g.received_at, g.supplier_name, g.warehouse_name, String(g.grand_total), g.status]);
    const csv = [header, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `grns_${filters.from || 'all'}_${filters.to || 'all'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="glass-card bg-white/70 backdrop-blur-xl border border-white/50 rounded-2xl p-6 sm:p-8 shadow-xl mb-8">
        <h2 className="text-3xl sm:text-4xl font-bold text-text-primary mb-2 drop-shadow-sm">Financial Overview</h2>
        <p className="text-text-secondary text-base">Monitor sales, revenue, and financial metrics</p>
      </div>

      {/* Documents Hub */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-white rounded-2xl p-6 shadow-sm ring-1 ring-slate-200 hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-ocean-foam rounded-xl">
              <IconReceipt size={20} className="text-ocean-primary" />
            </div>
            <div>
              <div className="text-sm text-text-secondary">Invoices</div>
              <div className="text-xl font-semibold">{invoicesCount}</div>
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <M3Button variant="outlined" size="small" onClick={() => router.push('/admin/financial/invoices')}>Manage</M3Button>
            <M3Button variant="filled" size="small" onClick={() => router.push('/admin/financial/invoices/new')}>+ New</M3Button>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-sm ring-1 ring-slate-200 hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-ocean-foam rounded-xl">
              <IconCash size={20} className="text-ocean-primary" />
            </div>
            <div>
              <div className="text-sm text-text-secondary">Payments</div>
              <div className="text-xl font-semibold">{paymentsCount}</div>
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <M3Button variant="outlined" size="small" onClick={() => router.push('/admin/financial/payments')}>Manage</M3Button>
            <M3Button variant="filled" size="small" onClick={() => router.push('/admin/financial/payments/new')}>+ Record</M3Button>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-sm ring-1 ring-slate-200 hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-ocean-foam rounded-xl">
              <IconPackage size={20} className="text-ocean-primary" />
            </div>
            <div>
              <div className="text-sm text-text-secondary">GRNs (Posted)</div>
              <div className="text-xl font-semibold">{grnCount}</div>
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <M3Button variant="outlined" size="small" onClick={() => router.push('/admin/inventory/grn')}>Manage</M3Button>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-sm ring-1 ring-slate-200 hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-ocean-foam rounded-xl">
              <IconFileSpreadsheet size={20} className="text-ocean-primary" />
            </div>
            <div>
              <div className="text-sm text-text-secondary">Reports</div>
              <div className="text-xl font-semibold">P&L • Valuation</div>
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <M3Button variant="outlined" size="small" onClick={() => router.push('/admin/inventory/reports')}>Open</M3Button>
          </div>
        </div>        </div>
      {/* GRN Section */}
      <M3Card className="p-6 mt-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-semibold text-text-primary">Purchase GRNs</h3>
            <p className="text-sm text-text-secondary">Posted GRNs and summary totals</p>
          </div>

          <div className="flex items-center gap-3">
            <M3Button variant="outlined" size="small" onClick={() => exportCsv()}>
              <IconDownload size={16} className="mr-2" /> Export CSV
            </M3Button>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
          <div>
            <label className="text-label-small text-on-surface-variant mb-1 block">From</label>
            <input type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} className="w-full px-3 py-2 border rounded" />
          </div>
          <div>
            <label className="text-label-small text-on-surface-variant mb-1 block">To</label>
            <input type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} className="w-full px-3 py-2 border rounded" />
          </div>
          <div>
            <label className="text-label-small text-on-surface-variant mb-1 block">Supplier</label>
            <select value={filters.supplier} onChange={(e) => setFilters({ ...filters, supplier: e.target.value })} className="w-full px-3 py-2 border rounded">
              <option value="">All suppliers</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <M3Button variant="filled" onClick={() => loadGRNs()}>
              Refresh
            </M3Button>
          </div>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <div className="p-4 bg-surface rounded-lg">
            <div className="text-sm text-text-secondary">Total GRNs</div>
            <div className="text-2xl font-semibold">{summary.count}</div>
          </div>
          <div className="p-4 bg-surface rounded-lg">
            <div className="text-sm text-text-secondary">Total Value</div>
            <div className="text-2xl font-semibold">฿{summary.total.toLocaleString()}</div>
          </div>
          <div className="p-4 bg-surface rounded-lg">
            <div className="text-sm text-text-secondary">Uninvoiced (placeholder)</div>
            <div className="text-2xl font-semibold">฿{summary.unpaid.toLocaleString()}</div>
          </div>
        </div>

        {/* Table */}
        {/* Mobile cards */}
        <div className="sm:hidden space-y-3">
          {grns.map((g) => (
            <div key={g.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold text-slate-900">{g.grn_no}</div>
                <div className="text-xs text-slate-500">{new Date(g.received_at).toLocaleDateString()}</div>
              </div>
              <div className="mt-2 text-sm text-slate-700">
                <div><span className="text-slate-500">Supplier:</span> {g.supplier_name}</div>
                <div><span className="text-slate-500">Warehouse:</span> {g.warehouse_name}</div>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <div className="text-base font-semibold text-slate-900">฿{g.grand_total.toLocaleString()}</div>
                <span className="text-xs px-2 py-1 rounded-full bg-slate-100 text-slate-700">
                  {g.status}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop table */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <th className="text-left p-2">GRN #</th>
                <th className="text-left p-2">Date</th>
                <th className="text-left p-2">Supplier</th>
                <th className="text-left p-2">Warehouse</th>
                <th className="text-right p-2">Amount</th>
                <th className="text-left p-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {grns.map((g) => (
                <tr key={g.id} className="border-b hover:bg-surface-dim">
                  <td className="p-2 font-medium">{g.grn_no}</td>
                  <td className="p-2">{new Date(g.received_at).toLocaleDateString()}</td>
                  <td className="p-2">{g.supplier_name}</td>
                  <td className="p-2">{g.warehouse_name}</td>
                  <td className="p-2 text-right">฿{g.grand_total.toLocaleString()}</td>
                  <td className="p-2">{g.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </M3Card>

      {/* Coming Soon Badge */}
      <div className="mt-8 p-4 bg-ocean-foam/50 border border-ocean-primary/20 rounded-xl text-center">
        <p className="text-text-secondary">
          <span className="font-semibold text-ocean-primary">Coming Soon:</span> Advanced analytics, export reports, and financial forecasting
        </p>
      </div>
    </div>
  );
}
