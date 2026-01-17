"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-15
///-----------------------------------------------------------------

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { M3Card } from '@/components/m3/Card';
import { M3Button } from '@/components/m3/Button';
import { listInvoices } from '@/lib/financial/client';
import { SupplierInvoice } from '@/types/financial';

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<SupplierInvoice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    try {
      const items = await listInvoices({});
      setInvoices(items || []);
    } catch (err) {
      console.error(err);
      alert('Failed to load invoices');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Supplier Invoices</h1>
        <Link href="/admin/financial/invoices/new">
          <M3Button variant="filled">+ New Invoice</M3Button>
        </Link>
      </div>

      <M3Card className="p-4">
        {loading ? (
          <div className="text-center py-8">Loading...</div>
        ) : invoices.length === 0 ? (
          <div className="text-center py-8">No invoices found</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-2">Invoice #</th>
                  <th className="text-left p-2">Date</th>
                  <th className="text-left p-2">Supplier</th>
                  <th className="text-right p-2">Amount</th>
                  <th className="text-left p-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.id} className="border-b hover:bg-surface-dim">
                    <td className="p-2 font-medium">
                      <Link href={`/admin/financial/invoices/${inv.id}`}>{inv.invoice_no}</Link>
                    </td>
                    <td className="p-2">{new Date(inv.invoice_date).toLocaleDateString()}</td>
                    <td className="p-2">{inv.supplier_id}</td>
                    <td className="p-2 text-right">฿{inv.total_amount.toLocaleString()}</td>
                    <td className="p-2">{inv.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </M3Card>
    </div>
  );
}
