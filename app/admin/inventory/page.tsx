///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-14
///-----------------------------------------------------------------

'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { InventoryValuation, LowStockAlert } from '@/types/inventory';
import { M3Button } from '@/components/m3/Button';
import { M3Card } from '@/components/m3/Card';

export default function InventoryDashboard() {
  const [valuations, setValuations] = useState<InventoryValuation[]>([]);
  const [lowStock, setLowStock] = useState<LowStockAlert[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboard();
  }, []);

  const totalValuation = useMemo(
    () => valuations.reduce((sum, item) => sum + (item.total_value || 0), 0),
    [valuations]
  );

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/admin/inventory/dashboard');
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Failed to load inventory dashboard');

      setValuations((payload.valuations || []) as InventoryValuation[]);
      setLowStock((payload.lowStock || []) as LowStockAlert[]);
    } catch (error) {
      console.error('Error loading inventory dashboard:', error);
      setValuations([]);
      setLowStock([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-headline-large font-medium text-on-surface">Inventory Management</h1>
        <p className="text-body-medium text-on-surface-variant mt-2">
          Monitor stock levels, valuations, and manage purchases
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <M3Card className="p-6">
          <div className="space-y-3">
            <p className="text-label-medium text-on-surface-variant">Total Inventory Value</p>
            <p className="text-headline-large font-medium text-on-surface">
              ฿{totalValuation.toLocaleString('th-TH', { maximumFractionDigits: 2 })}
            </p>
            <p className="text-label-small text-on-surface-variant">
              {valuations.length} items in stock
            </p>
          </div>
        </M3Card>

        <M3Card className="p-6">
          <div className="space-y-3">
            <p className="text-label-medium text-on-surface-variant">Low Stock Items</p>
            <p className="text-headline-large font-medium text-error">
              {lowStock.length}
            </p>
            <p className="text-label-small text-on-surface-variant">
              Items below reorder point
            </p>
          </div>
        </M3Card>

        <M3Card className="p-6">
          <div className="space-y-3">
            <p className="text-label-medium text-on-surface-variant">Actions</p>
            <div className="flex gap-2 pt-2">
              <Link href="/admin/inventory/grn" className="flex-1">
                <M3Button variant="filled" className="w-full">
                  New GRN
                </M3Button>
              </Link>
            </div>
          </div>
        </M3Card>
      </div>

      {loading && (
        <M3Card className="p-6">
          <p className="text-body-medium text-on-surface-variant">Loading inventory...</p>
        </M3Card>
      )}

      {/* Low Stock Alert */}
      {!loading && lowStock.length > 0 && (
        <M3Card className="p-6 border-l-4 border-warning">
          <div className="space-y-4">
            <h2 className="text-title-medium font-medium text-on-surface">Low Stock Alert</h2>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {lowStock.slice(0, 10).map((item) => (
                <div key={item.product_id} className="flex justify-between items-center p-3 bg-surface-dim rounded">
                  <div className="flex-1">
                    <p className="text-body-medium font-medium text-on-surface">
                      {item.product_name} ({item.sku})
                    </p>
                    <p className="text-label-small text-on-surface-variant">
                      {item.warehouse_name}: {item.qty_on_hand} / {item.reorder_point} reorder
                    </p>
                  </div>
                  <span className="text-label-medium text-error font-medium">
                    -{item.qty_below_reorder}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </M3Card>
      )}

      {/* Recent Inventory */}
      {!loading && (
        <M3Card className="p-6">
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-title-medium font-medium text-on-surface">Inventory by Warehouse</h2>
              <Link href="/admin/inventory/valuation">
                <M3Button variant="text">View Report</M3Button>
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-outline">
                  <tr className="bg-surface-container">
                    <th className="text-left py-3 px-4 text-label-medium text-on-surface-variant">Item</th>
                    <th className="text-left py-3 px-4 text-label-medium text-on-surface-variant">Warehouse</th>
                    <th className="text-right py-3 px-4 text-label-medium text-on-surface-variant">Qty</th>
                    <th className="text-right py-3 px-4 text-label-medium text-on-surface-variant">Unit Cost</th>
                    <th className="text-right py-3 px-4 text-label-medium text-on-surface-variant">Total Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline">
                  {valuations.slice(0, 10).map((item) => (
                    <tr key={`${item.warehouse_id}-${item.product_id || item.ingredient_id}`} className="hover:bg-surface-dim">
                      <td className="py-3 px-4">
                        <p className="text-body-medium text-on-surface font-medium">{item.item_name}</p>
                        <p className="text-label-small text-on-surface-variant">{item.item_code}</p>
                      </td>
                      <td className="py-3 px-4 text-body-medium text-on-surface-variant">{item.warehouse_name}</td>
                      <td className="py-3 px-4 text-right text-body-medium text-on-surface">
                        {item.qty_on_hand.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right text-body-medium text-on-surface">
                        ฿{item.avg_cost.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right text-body-medium font-medium text-on-surface">
                        ฿{item.total_value.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </M3Card>
      )}
    </div>
  );
}
