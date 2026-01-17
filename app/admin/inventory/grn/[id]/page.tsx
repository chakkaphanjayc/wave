///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-14
///-----------------------------------------------------------------

'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import {
  PurchaseGRN,
  PurchaseGRNLine,
  PurchaseGRNAdditionalCost,
  CreateGRNLineRequest,
  CreateGRNAdditionalCostRequest,
  Supplier,
  FreeQtyCostPolicy,
  AllocationMethod,
  CostType,
} from '@/types/inventory';
import { M3Button } from '@/components/m3/Button';
import { M3Card } from '@/components/m3/Card';

type FormLine = Omit<CreateGRNLineRequest, 'product_id' | 'ingredient_id' | 'batch_no' | 'expiry_date' | 'notes'> & {
  tempId?: string;
  product_id?: string | null;
  ingredient_id?: string | null;
  batch_no?: string | null;
  expiry_date?: string | null;
  notes?: string | null;
};

type FormCost = Omit<CreateGRNAdditionalCostRequest, 'description'> & {
  tempId?: string;
  description?: string | null;
};

type FormData = {
  supplier_id?: string | null;
  warehouse_id?: string | null;
  received_at?: string | null;
  price_includes_vat?: boolean;
  vat_rate?: number;
  free_qty_cost_policy?: FreeQtyCostPolicy;
  supplier_invoice_no?: string | null;
  purchase_order_no?: string | null;
  notes?: string | null;
  lines: FormLine[];
  costs: FormCost[];
};

export default function GRNDetailPage() {
  const router = useRouter();
  const params = useParams();
  const grnId = params?.id as string;
  const isNew = grnId === 'new';

  const [grn, setGrn] = useState<PurchaseGRN | null>(null);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Array<{ id: string; name: string; sku: string }>>([]);
  const [warehouses, setWarehouses] = useState<Array<{ id: string; store_name: string; warehouse_type: string | null }>>([]);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<FormData>({
    supplier_id: '',
    warehouse_id: '',
    received_at: new Date().toISOString().split('T')[0],
    price_includes_vat: false,
    vat_rate: 0.07,
    free_qty_cost_policy: 'INCLUDE_IN_QTY',
    lines: [],
    costs: [],
  });

  const COST_TYPES: { value: CostType; label: string }[] = [
    { value: 'SHIPPING', label: 'Shipping' },
    { value: 'HANDLING', label: 'Handling' },
    { value: 'IMPORT_DUTY', label: 'Import Duty' },
    { value: 'INSURANCE', label: 'Insurance' },
    { value: 'OTHER', label: 'Other' },
  ];

  const loadMasterData = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/inventory/grn/master-data');
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Failed to load master data');

      setSuppliers((payload.suppliers || []) as Supplier[]);
      const whs = (payload.warehouses || []) as Array<{ id: string; store_name: string; warehouse_type: string | null }>;
      setWarehouses(whs);
      setProducts((payload.products || []) as Array<{ id: string; name: string; sku: string }>);

      if (isNew && (!form.warehouse_id || form.warehouse_id === '')) {
        const central = whs.find((w) => w.warehouse_type === 'CENTRAL');
        if (central) setForm((f) => ({ ...f, warehouse_id: central.id }));
      }
    } catch (error) {
      console.error('Error loading master data:', error);
    }
  }, [form.warehouse_id, isNew]);

  const loadGRN = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/admin/inventory/grn/${grnId}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Failed to load GRN');

      const grnData = payload.grn as PurchaseGRN | undefined;
      const linesData = (payload.lines || []) as PurchaseGRNLine[];
      const costsData = (payload.costs || []) as PurchaseGRNAdditionalCost[];

      if (grnData) {
        setGrn(grnData);
        setForm({
          ...grnData,
          lines: (linesData || []).map((l) => ({ ...l, tempId: l.id })),
          costs: (costsData || []).map((c) => ({ ...c, tempId: c.id, description: c.description ?? undefined })),
        });
      }
    } catch (error) {
      console.error('Error loading GRN:', error);
    } finally {
      setLoading(false);
    }
  }, [grnId]);

  useEffect(() => {
    loadMasterData();
    if (!isNew) {
      loadGRN();
    }
  }, [isNew, loadGRN, loadMasterData]);

  const addLine = () => {
    const newLine: FormLine = {
      tempId: `new_${Date.now()}`,
      product_id: '',
      qty_received: 1,
      free_qty: 0,
      unit_price: 0,
      line_discount_amount: 0,
    };
    setForm({ ...form, lines: [...form.lines, newLine] });
  };

  const updateLine = (index: number, line: FormLine) => {
    const updated = [...form.lines];
    updated[index] = line;
    setForm({ ...form, lines: updated });
  };

  const deleteLine = (index: number) => {
    setForm({ ...form, lines: form.lines.filter((_, i) => i !== index) });
  };

  const addCost = () => {
    const newCost: FormCost = {
      tempId: `new_${Date.now()}`,
      cost_type: 'SHIPPING',
      description: '',
      allocation_method: 'BY_VALUE',
      amount: 0,
    };
    setForm({ ...form, costs: [...form.costs, newCost] });
  };

  const updateCost = (index: number, cost: FormCost) => {
    const updated = [...form.costs];
    updated[index] = cost;
    setForm({ ...form, costs: updated });
  };

  const deleteCost = (index: number) => {
    setForm({ ...form, costs: form.costs.filter((_, i) => i !== index) });
  };

  const calculateTotals = () => {
    let subtotal = 0;
    let lineDiscounts = 0;

    form.lines.forEach((line) => {
      const lineTotal = (line.qty_received || 0) * (line.unit_price || 0);
      subtotal += lineTotal;
      lineDiscounts += line.line_discount_amount || 0;
    });

    const subtotalAfterDiscount = subtotal - lineDiscounts;
    const vat = form.price_includes_vat ? 0 : subtotalAfterDiscount * (form.vat_rate || 0);
    const additionalCostsTotal = form.costs.reduce((sum, c) => sum + (c.amount || 0), 0);
    const grandTotal = subtotalAfterDiscount + vat + additionalCostsTotal;

    return {
      subtotal,
      lineDiscounts,
      subtotalAfterDiscount,
      vat,
      additionalCostsTotal,
      grandTotal,
    };
  };

  const totals = calculateTotals();

  const handleSave = async () => {
    if (!form.supplier_id || !form.warehouse_id) {
      alert('Please select supplier and warehouse');
      return;
    }

    if (!form.lines.length) {
      alert('Please add at least one line item');
      return;
    }

    setSaving(true);
    try {
      if (isNew) {
        const response = await fetch('/api/admin/inventory/grn', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...form,
            lines: form.lines,
            additional_costs: form.costs,
          }),
        });

        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'Failed to create GRN');

        router.push(`/admin/inventory/grn/${payload.grnId}`);
      } else {
        const response = await fetch(`/api/admin/inventory/grn/${grnId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...form,
            lines: form.lines,
            additional_costs: form.costs,
          }),
        });

        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'Failed to update GRN');

        await loadGRN();
      }

      alert('GRN saved successfully');
    } catch (error) {
      console.error('Error saving GRN:', error);
      alert('Failed to save GRN');
    } finally {
      setSaving(false);
    }
  };

  const handlePost = async () => {
    if (!form.lines.length) {
      alert('Please add line items before posting');
      return;
    }

    if (!confirm('Post this GRN? This will update inventory balances and cannot be undone.')) {
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(`/api/admin/inventory/grn/${grnId}/post`, {
        method: 'POST',
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Failed to post GRN');

      alert(payload.result?.message || 'GRN posted successfully');
      await loadGRN();
    } catch (error) {
      console.error('Error posting GRN:', error);
      alert(`Failed to post GRN: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async () => {
    const reason = prompt('Enter cancellation reason:');
    if (!reason) return;

    setSaving(true);
    try {
      const response = await fetch(`/api/admin/inventory/grn/${grnId}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Failed to cancel GRN');

      alert(payload.result?.message || 'GRN cancelled successfully');
      await loadGRN();
    } catch (error) {
      console.error('Error cancelling GRN:', error);
      alert(`Failed to cancel GRN: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="text-center py-8">Loading...</div>;
  }

  const isEditable = isNew || grn?.status === 'DRAFT';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-headline-large font-medium text-on-surface">
          {isNew ? 'Create GRN' : grn?.grn_no}
        </h1>
        {grn && (
          <p className="text-body-medium text-on-surface-variant mt-2">
            Status: <span className={`font-medium ${grn.status === 'DRAFT' ? 'text-orange-600' : grn.status === 'POSTED' ? 'text-green-600' : 'text-red-600'}`}>
              {grn.status}
            </span>
          </p>
        )}
      </div>

      {/* Header Section */}
      <M3Card className="p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-label-medium text-on-surface mb-2">Supplier *</label>
            <select
              value={form.supplier_id || ''}
              onChange={(e) => setForm({ ...form, supplier_id: e.target.value })}
              disabled={!isEditable}
              className="w-full px-4 py-2 border border-outline rounded bg-surface text-on-surface disabled:bg-surface-dim disabled:text-on-surface-variant"
            >
              <option value="">Select supplier...</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-label-medium text-on-surface mb-2">Warehouse *</label>
            <select
              value={form.warehouse_id || ''}
              onChange={(e) => setForm({ ...form, warehouse_id: e.target.value })}
              disabled={!isEditable}
              className="w-full px-4 py-2 border border-outline rounded bg-surface text-on-surface disabled:bg-surface-dim disabled:text-on-surface-variant"
            >
              <option value="">Select warehouse...</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.store_name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <label className="block text-label-medium text-on-surface mb-2">Received Date</label>
            <input
              type="date"
              value={form.received_at || ''}
              onChange={(e) => setForm({ ...form, received_at: e.target.value })}
              disabled={!isEditable}
              className="w-full px-4 py-2 border border-outline rounded bg-surface text-on-surface disabled:bg-surface-dim disabled:text-on-surface-variant"
            />
          </div>

          <div>
            <label className="block text-label-medium text-on-surface mb-2">Free Qty Policy</label>
            <select
              value={form.free_qty_cost_policy || 'INCLUDE_IN_QTY'}
              onChange={(e) =>
                setForm({ ...form, free_qty_cost_policy: e.target.value as FreeQtyCostPolicy })
              }
              disabled={!isEditable}
              className="w-full px-4 py-2 border border-outline rounded bg-surface text-on-surface disabled:bg-surface-dim disabled:text-on-surface-variant"
            >
              <option value="INCLUDE_IN_QTY">Include in Qty (Reduces Cost)</option>
              <option value="EXCLUDE_FROM_COST_BASIS">Exclude from Cost</option>
            </select>
          </div>

          <div className="flex items-end">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.price_includes_vat || false}
                onChange={(e) => setForm({ ...form, price_includes_vat: e.target.checked })}
                disabled={!isEditable}
                className="w-4 h-4 disabled:opacity-50"
              />
              <span className="text-label-medium text-on-surface">Price Includes VAT</span>
            </label>
          </div>
        </div>
      </M3Card>

      {/* Line Items Section */}
      <M3Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-headline-small font-medium text-on-surface">Line Items</h2>
          {isEditable && (
            <M3Button variant="outlined" size="small" onClick={addLine}>
              + Add Line
            </M3Button>
          )}
        </div>

        {form.lines.length === 0 ? (
          <p className="text-center text-on-surface-variant py-8">No line items. Click &quot;Add Line&quot; to start.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b-2 border-outline-variant">
                  <th className="text-left text-label-medium text-on-surface p-3">Product</th>
                  <th className="text-right text-label-medium text-on-surface p-3">Qty Received</th>
                  <th className="text-right text-label-medium text-on-surface p-3">Free Qty</th>
                  <th className="text-right text-label-medium text-on-surface p-3">Unit Price</th>
                  <th className="text-right text-label-medium text-on-surface p-3">Discount</th>
                  <th className="text-right text-label-medium text-on-surface p-3">Line Total</th>
                  {isEditable && <th className="text-center text-label-medium text-on-surface p-3">Action</th>}
                </tr>
              </thead>
              <tbody>
                {form.lines.map((line, idx) => {
                  const lineTotal = (line.qty_received || 0) * (line.unit_price || 0) - (line.line_discount_amount || 0);
                  return (
                    <tr key={line.tempId} className="border-b border-outline hover:bg-surface-dim">
                      <td className="p-3">
                        <select
                          value={line.product_id || ''}
                          onChange={(e) =>
                            updateLine(idx, { ...line, product_id: e.target.value })
                          }
                          disabled={!isEditable}
                          className="w-full px-2 py-1 border border-outline rounded text-sm disabled:bg-surface-dim"
                        >
                          <option value="">Select product...</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.sku})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-3">
                        <input
                          type="number"
                          value={line.qty_received || 0}
                          onChange={(e) =>
                            updateLine(idx, {
                              ...line,
                              qty_received: parseFloat(e.target.value),
                            })
                          }
                          disabled={!isEditable}
                          className="w-full px-2 py-1 border border-outline rounded text-right text-sm disabled:bg-surface-dim"
                          step="0.01"
                        />
                      </td>
                      <td className="p-3">
                        <input
                          type="number"
                          value={line.free_qty || 0}
                          onChange={(e) =>
                            updateLine(idx, {
                              ...line,
                              free_qty: parseFloat(e.target.value),
                            })
                          }
                          disabled={!isEditable}
                          className="w-full px-2 py-1 border border-outline rounded text-right text-sm disabled:bg-surface-dim"
                          step="0.01"
                        />
                      </td>
                      <td className="p-3">
                        <input
                          type="number"
                          value={line.unit_price || 0}
                          onChange={(e) =>
                            updateLine(idx, {
                              ...line,
                              unit_price: parseFloat(e.target.value),
                            })
                          }
                          disabled={!isEditable}
                          className="w-full px-2 py-1 border border-outline rounded text-right text-sm disabled:bg-surface-dim"
                          step="0.01"
                        />
                      </td>
                      <td className="p-3">
                        <input
                          type="number"
                          value={line.line_discount_amount || 0}
                          onChange={(e) =>
                            updateLine(idx, {
                              ...line,
                              line_discount_amount: parseFloat(e.target.value),
                            })
                          }
                          disabled={!isEditable}
                          className="w-full px-2 py-1 border border-outline rounded text-right text-sm disabled:bg-surface-dim"
                          step="0.01"
                        />
                      </td>
                      <td className="p-3 text-right font-medium">
                        ฿{lineTotal.toFixed(2)}
                      </td>
                      {isEditable && (
                        <td className="p-3 text-center">
                          <button
                            onClick={() => deleteLine(idx)}
                            className="text-error hover:text-error-dark text-sm font-medium"
                          >
                            Delete
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </M3Card>

      {/* Additional Costs Section */}
      <M3Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-headline-small font-medium text-on-surface">Additional Costs (Landed Cost)</h2>
          {isEditable && (
            <M3Button variant="outlined" size="small" onClick={addCost}>
              + Add Cost
            </M3Button>
          )}
        </div>

        {form.costs.length === 0 ? (
          <p className="text-center text-on-surface-variant py-8">No additional costs. Click &quot;Add Cost&quot; to add shipping, handling, duties, etc.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b-2 border-outline-variant">
                  <th className="text-left text-label-medium text-on-surface p-3">Cost Type</th>
                  <th className="text-left text-label-medium text-on-surface p-3">Description</th>
                  <th className="text-left text-label-medium text-on-surface p-3">Allocation</th>
                  <th className="text-right text-label-medium text-on-surface p-3">Amount</th>
                  {isEditable && <th className="text-center text-label-medium text-on-surface p-3">Action</th>}
                </tr>
              </thead>
              <tbody>
                {form.costs.map((cost, idx) => (
                  <tr key={cost.tempId} className="border-b border-outline hover:bg-surface-dim">
                    <td className="p-3">
                      <select
                        value={cost.cost_type || 'SHIPPING'}
                        onChange={(e) =>
                          updateCost(idx, { ...cost, cost_type: e.target.value as CostType })
                        }
                        disabled={!isEditable}
                        className="w-full px-2 py-1 border border-outline rounded text-sm disabled:bg-surface-dim"
                      >
                        {COST_TYPES.map((ct) => (
                          <option key={ct.value} value={ct.value}>
                            {ct.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-3">
                      <input
                        type="text"
                        value={cost.description || ''}
                        onChange={(e) =>
                          updateCost(idx, { ...cost, description: e.target.value })
                        }
                        disabled={!isEditable}
                        placeholder="e.g., DHL shipping"
                        className="w-full px-2 py-1 border border-outline rounded text-sm disabled:bg-surface-dim"
                      />
                    </td>
                    <td className="p-3">
                      <select
                        value={cost.allocation_method || 'BY_VALUE'}
                        onChange={(e) =>
                          updateCost(idx, {
                            ...cost,
                            allocation_method: e.target.value as AllocationMethod,
                          })
                        }
                        disabled={!isEditable}
                        className="w-full px-2 py-1 border border-outline rounded text-sm disabled:bg-surface-dim"
                      >
                        <option value="BY_VALUE">By Value</option>
                        <option value="BY_QTY">By Quantity</option>
                      </select>
                    </td>
                    <td className="p-3">
                      <input
                        type="number"
                        value={cost.amount || 0}
                        onChange={(e) =>
                          updateCost(idx, { ...cost, amount: parseFloat(e.target.value) })
                        }
                        disabled={!isEditable}
                        className="w-full px-2 py-1 border border-outline rounded text-right text-sm disabled:bg-surface-dim"
                        step="0.01"
                      />
                    </td>
                    {isEditable && (
                      <td className="p-3 text-center">
                        <button
                          onClick={() => deleteCost(idx)}
                          className="text-error hover:text-error-dark text-sm font-medium"
                        >
                          Delete
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </M3Card>

      {/* Totals Summary */}
      <M3Card className="p-6 bg-surface-dim">
        <h2 className="text-headline-small font-medium text-on-surface mb-4">Summary</h2>
        <div className="space-y-3">
          <div className="flex justify-between text-body-medium">
            <span className="text-on-surface-variant">Subtotal:</span>
            <span className="text-on-surface font-medium">฿{totals.subtotal.toFixed(2)}</span>
          </div>
          {totals.lineDiscounts > 0 && (
            <div className="flex justify-between text-body-medium">
              <span className="text-on-surface-variant">Line Discounts:</span>
              <span className="text-on-surface font-medium">-฿{totals.lineDiscounts.toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between text-body-medium">
            <span className="text-on-surface-variant">After Discount:</span>
            <span className="text-on-surface font-medium">฿{totals.subtotalAfterDiscount.toFixed(2)}</span>
          </div>
          {totals.vat > 0 && (
            <div className="flex justify-between text-body-medium">
              <span className="text-on-surface-variant">VAT ({((form.vat_rate || 0) * 100).toFixed(0)}%):</span>
              <span className="text-on-surface font-medium">฿{totals.vat.toFixed(2)}</span>
            </div>
          )}
          {totals.additionalCostsTotal > 0 && (
            <div className="flex justify-between text-body-medium">
              <span className="text-on-surface-variant">Additional Costs:</span>
              <span className="text-on-surface font-medium">฿{totals.additionalCostsTotal.toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between text-headline-small font-medium pt-3 border-t border-outline">
            <span className="text-on-surface">Grand Total:</span>
            <span className="text-primary">฿{totals.grandTotal.toFixed(2)}</span>
          </div>
        </div>
      </M3Card>

      {/* Action Buttons */}
      <div className="flex gap-3">
        {isEditable && (
          <M3Button variant="filled" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : isNew ? 'Create GRN' : 'Save Changes'}
          </M3Button>
        )}

        {grn && grn.status === 'DRAFT' && (
          <M3Button variant="filled" onClick={handlePost} disabled={saving}>
            {saving ? 'Posting...' : 'Post & Update Inventory'}
          </M3Button>
        )}

        {grn && grn.status === 'POSTED' && (
          <M3Button variant="filled" color="error" onClick={handleCancel} disabled={saving}>
            {saving ? 'Cancelling...' : 'Cancel GRN'}
          </M3Button>
        )}

        <M3Button variant="outlined" onClick={() => router.back()}>
          Back
        </M3Button>
      </div>
    </div>
  );
}
