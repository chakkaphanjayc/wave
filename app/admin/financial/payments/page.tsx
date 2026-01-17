"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-15
///-----------------------------------------------------------------

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { M3Card } from '@/components/m3/Card';
import { M3Button } from '@/components/m3/Button';
import { Payment } from '@/types/financial';

export default function PaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const response = await fetch('/api/payments?limit=100');
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || response.statusText);
      }
      const result = await response.json();
      setPayments(result.payments || []);
    } catch (err) {
      console.error(err);
      alert('Failed to load payments');
    } finally { setLoading(false); }
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Payments</h1>
        <Link href="/admin/financial/payments/new">
          <M3Button variant="filled">+ New Payment</M3Button>
        </Link>
      </div>

      <M3Card className="p-4">
        {loading ? <div className="text-center py-8">Loading...</div> : (
          payments.length === 0 ? <div className="text-center py-8">No payments</div> : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="p-2 text-left">Payment #</th>
                  <th className="p-2 text-left">Date</th>
                  <th className="p-2 text-left">Supplier</th>
                  <th className="p-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id} className="border-b hover:bg-surface-dim">
                    <td className="p-2 font-medium"><Link href={`/admin/financial/payments/${p.id}`}>{p.payment_no}</Link></td>
                    <td className="p-2">{new Date(p.payment_date).toLocaleDateString()}</td>
                    <td className="p-2">{p.supplier_id}</td>
                    <td className="p-2 text-right">฿{p.amount.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        )}
      </M3Card>
    </div>
  );
}
