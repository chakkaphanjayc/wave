"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-15
///-----------------------------------------------------------------

import { useCallback, useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { M3Card } from '@/components/m3/Card';
import { M3Button } from '@/components/m3/Button';
import { Payment, SupplierInvoice } from '@/types/financial';

export default function PaymentDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = params?.id as string;
  const isNew = id === 'new';

  const [payment, setPayment] = useState<Payment | null>(null);
  const [allocations, setAllocations] = useState<Array<{ invoice_id: string; amount: number }>>([]);
  const [supplierInvoices, setSupplierInvoices] = useState<SupplierInvoice[]>([]);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/payments/${id}`);
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || response.statusText);
      }
      const result = await response.json();
      setPayment(result.payment || null);
    } catch (err) {
      console.error(err);
      alert('Failed to load payment');
    } finally { setLoading(false); }
  }, [id]);

  const loadOpenInvoices = useCallback(async () => {
    // load supplier invoices with status OPEN or PARTIALLY_PAID
    try {
      const res = await fetch('/api/_internal/list-open-invoices').then((r) => r.json());
      setSupplierInvoices(res.data || []);
    } catch (err) {
      console.error('Failed to load invoices', err);
    }
  }, []);

  useEffect(() => { if (isNew) loadOpenInvoices(); else load(); }, [id, isNew, load, loadOpenInvoices]);

  function toggleAlloc(invId: string, amount: number) {
    setAllocations((s) => {
      const existing = s.find((a) => a.invoice_id === invId);
      if (existing) return s.filter((x) => x.invoice_id !== invId);
      return [...s, { invoice_id: invId, amount }];
    });
  }

  async function handleRecord() {
    if (!payment) return;
    setSaving(true);
    try {
      const response = await fetch('/api/payments/record', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supplierId: (payment.supplier_id as string) || '',
          paymentDate: (payment.payment_date as string) || new Date().toISOString().split('T')[0],
          amount: payment.amount,
          method: payment.method || 'OTHER',
          reference: payment.reference || undefined,
          allocations,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || response.statusText);
      }

      const result = await response.json();
      const created = result.payment;
      alert('Payment recorded');
      router.push(`/admin/financial/payments/${created.id}`);
    } catch (err) {
      console.error(err);
      alert('Failed to record payment');
    } finally { setSaving(false); }
  }

  if (loading) return <div className="p-6">Loading...</div>;

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">{isNew ? 'New Payment' : payment?.payment_no}</h1>
        <div className="flex gap-3">
          {isNew ? <M3Button variant="filled" onClick={handleRecord} disabled={saving}>{saving ? 'Recording...' : 'Record Payment'}</M3Button> : <M3Button variant="outlined">Allocate</M3Button>}
        </div>
      </div>

      <M3Card className="p-4">
        <div className="mb-4">
          <label className="text-sm text-text-secondary">Supplier</label>
          <input className="w-full px-3 py-2 border rounded" value={payment?.supplier_id || ''} onChange={(e) => setPayment((p) => p ? { ...p, supplier_id: e.target.value } : null)} />
        </div>

        <div className="mb-4">
          <h3 className="font-semibold">Allocate to Open Invoices</h3>
          <div className="space-y-2 mt-2">
            {supplierInvoices.map((inv) => (
              <label key={inv.id} className="flex items-center justify-between p-2 border rounded">
                <div>
                  <div className="font-medium">{inv.invoice_no}</div>
                  <div className="text-sm text-text-secondary">Due: {inv.due_date}</div>
                </div>
                <div>
                  <input type="number" className="w-28 px-2 py-1 border rounded text-right" onChange={(e) => toggleAlloc(inv.id, Number(e.target.value))} placeholder={String(inv.total_amount)} />
                </div>
              </label>
            ))}
          </div>
        </div>
      </M3Card>
    </div>
  );
}
