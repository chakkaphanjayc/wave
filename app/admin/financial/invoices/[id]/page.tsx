"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-15
///-----------------------------------------------------------------

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { M3Card } from '@/components/m3/Card';
import { M3Button } from '@/components/m3/Button';
import { getInvoice, listInvoiceLines, createInvoice, addInvoiceLines, createInvoiceFromGRNs } from '@/lib/financial/client';
import { SupplierInvoice, SupplierInvoiceLine } from '@/types/financial';

export default function InvoiceDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = params?.id as string;
  const isNew = id === 'new';

  const [invoice, setInvoice] = useState<SupplierInvoice | null>(null);
  const [lines, setLines] = useState<SupplierInvoiceLine[]>([]);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);

  // GRN selector
  const [grnCandidates, setGrnCandidates] = useState<any[]>([]);
  const [selectedGrns, setSelectedGrns] = useState<string[]>([]);
  const [grnLoading, setGrnLoading] = useState(false);

  useEffect(() => {
    if (isNew) loadCandidateGRNs();
  }, [isNew]);

  async function loadCandidateGRNs() {
    setGrnLoading(true);
    try {
      const { data, error } = await fetch('/api/_internal/list-posted-grns').then((r) => r.json());
      if (error) throw error;
      setGrnCandidates(data || []);
    } catch (err) {
      console.error('Failed to load GRNs', err);
    } finally {
      setGrnLoading(false);
    }
  }

  function toggleGrn(id: string) {
    setSelectedGrns((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  const selectedTotal = selectedGrns.reduce((sum, id) => {
    const g = grnCandidates.find((x) => x.id === id);
    return sum + (g ? Number(g.grand_total) : 0);
  }, 0);

  useEffect(() => {
    if (!isNew) load();
  }, [id]);

  async function load() {
    setLoading(true);
    try {
      const inv = await getInvoice(id);
      setInvoice(inv);
      const l = await listInvoiceLines(id);
      setLines(l || []);
    } catch (err) {
      console.error(err);
      alert('Failed to load invoice');
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate() {
    setSaving(true);
    try {
      if (selectedGrns.length > 0) {
        if (!invoice || !invoice.supplier_id) {
          alert('Please fill supplier');
          setSaving(false);
          return;
        }
        const created = await createInvoiceFromGRNs({ supplier_id: invoice.supplier_id, grn_ids: selectedGrns, due_date: invoice?.due_date || null });
        alert('Invoice created from GRNs');
        router.push(`/admin/financial/invoices/${created.id}`);
        return;
      }

      if (!invoice) return;

      const created = await createInvoice(invoice);
      if (lines.length) {
        await addInvoiceLines(lines.map((ln) => ({ ...ln, invoice_id: created.id })));
      }
      alert('Invoice created');
      router.push(`/admin/financial/invoices/${created.id}`);
    } catch (err) {
      console.error(err);
      alert('Failed to create invoice');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="p-6">Loading...</div>;

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">{isNew ? 'New Invoice' : invoice?.invoice_no}</h1>
        <div className="flex gap-3">
          {isNew ? (
            <M3Button variant="filled" onClick={handleCreate} disabled={saving}>{saving ? 'Creating...' : 'Create'}</M3Button>
          ) : (
            <M3Button variant="outlined" onClick={() => alert('Not implemented yet')}>Record Payment</M3Button>
          )}
        </div>
      </div>

      <M3Card className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-sm text-text-secondary">Supplier</label>
            <input className="w-full px-3 py-2 border rounded" value={invoice?.supplier_id || ''} onChange={(e) => setInvoice((p) => p ? { ...p, supplier_id: e.target.value } : null)} />
          </div>
          <div>
            <label className="text-sm text-text-secondary">Invoice Date</label>
            <input className="w-full px-3 py-2 border rounded" type="date" value={invoice?.invoice_date?.split('T')[0] || ''} onChange={(e) => setInvoice((p) => p ? { ...p, invoice_date: e.target.value } : null)} />
          </div>
        </div>

        <div className="mt-6">
          <h3 className="font-semibold mb-2">Create from Posted GRNs</h3>
          <p className="text-sm text-text-secondary mb-3">Select one or more POSTED GRNs to create an invoice with aggregated lines and totals.</p>

          {grnLoading ? (
            <div className="text-center py-4">Loading GRNs...</div>
          ) : grnCandidates.length === 0 ? (
            <div className="text-center py-4">No posted GRNs available</div>
          ) : (
            <div className="space-y-2 max-h-48 overflow-auto border rounded p-3">
              {grnCandidates.map((g) => (
                <label key={g.id} className="flex items-center justify-between gap-3 p-2 rounded hover:bg-surface-dim">
                  <div className="flex items-center gap-3">
                    <input type="checkbox" checked={selectedGrns.includes(g.id)} onChange={() => toggleGrn(g.id)} />
                    <div>
                      <div className="font-medium">{g.grn_no}</div>
                      <div className="text-sm text-text-secondary">{g.supplier_name} • {new Date(g.received_at).toLocaleDateString()}</div>
                    </div>
                  </div>
                  <div className="font-medium">฿{Number(g.grand_total).toLocaleString()}</div>
                </label>
              ))}
            </div>
          )}

          <div className="mt-4 flex items-center justify-between">
            <div className="text-sm text-text-secondary">Selected total</div>
            <div className="text-lg font-semibold">฿{selectedTotal.toLocaleString()}</div>
          </div>

        </div>

        <div className="mt-6">
          <h3 className="font-semibold mb-2">Lines</h3>
          <div className="space-y-2">
            {lines.map((ln, i) => (
              <div key={ln.id || i} className="flex gap-2">
                <input className="flex-1 px-2 py-1 border rounded" value={ln.description || ''} onChange={(e) => setLines((s) => s.map((x, idx) => idx === i ? { ...x, description: e.target.value } : x))} />
                <input className="w-24 px-2 py-1 border rounded text-right" value={String(ln.qty)} onChange={(e) => setLines((s) => s.map((x, idx) => idx === i ? { ...x, qty: Number(e.target.value) } : x))} />
                <input className="w-24 px-2 py-1 border rounded text-right" value={String(ln.unit_price)} onChange={(e) => setLines((s) => s.map((x, idx) => idx === i ? { ...x, unit_price: Number(e.target.value) } : x))} />
              </div>
            ))}
          </div>
        </div>
      </M3Card>
    </div>
  );
}
