///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-14
///-----------------------------------------------------------------

'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { GRNStatus, GRNSummary } from '@/types/inventory';
import { M3Button } from '@/components/m3/Button';
import { M3Card } from '@/components/m3/Card';

type FilterStatus = GRNStatus | 'ALL';

export default function GRNListPage() {
  const [grns, setGrns] = useState<GRNSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterStatus>('DRAFT');

  const loadGRNs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filter !== 'ALL') {
        params.set('status', filter);
      }

      const response = await fetch(`/api/admin/inventory/grn?${params.toString()}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Failed to load GRNs');

      setGrns((payload.grns || []) as GRNSummary[]);
    } catch (error) {
      console.error('Error loading GRNs:', error);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadGRNs();
  }, [loadGRNs]);

  const getStatusColor = (status: GRNStatus) => {
    switch (status) {
      case 'DRAFT':
        return 'bg-surface-dim text-on-surface';
      case 'POSTED':
        return 'bg-success-container text-on-success-container';
      case 'CANCELLED':
        return 'bg-error-container text-on-error-container';
      default:
        return 'bg-surface text-on-surface';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-headline-large font-medium text-on-surface">Goods Receipt Notes</h1>
          <p className="text-body-medium text-on-surface-variant mt-2">
            Manage purchase receiving and inventory intake
          </p>
        </div>
        <Link href="/admin/inventory/grn/new">
          <M3Button variant="filled">Create GRN</M3Button>
        </Link>
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        {(['ALL', 'DRAFT', 'POSTED', 'CANCELLED'] as FilterStatus[]).map((status) => (
          <button
            key={status}
            onClick={() => setFilter(status)}
            className={`px-4 py-2 rounded-full text-label-medium font-medium transition ${
              filter === status
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container text-on-surface hover:bg-surface-container-high'
            }`}
          >
            {status === 'ALL' ? 'All Status' : status}
          </button>
        ))}
      </div>

      {/* List */}
      {loading ? (
        <M3Card className="p-8 text-center">
          <p className="text-body-medium text-on-surface-variant">Loading GRNs...</p>
        </M3Card>
      ) : grns.length === 0 ? (
        <M3Card className="p-8 text-center">
          <p className="text-body-medium text-on-surface-variant">No GRNs found</p>
          <Link href="/admin/inventory/grn/new" className="mt-4 inline-block">
            <M3Button variant="filled">Create First GRN</M3Button>
          </Link>
        </M3Card>
      ) : (
        <div className="space-y-3">
          {grns.map((grn) => (
            <Link key={grn.id} href={`/admin/inventory/grn/${grn.id}`}>
              <M3Card className="p-4 hover:bg-surface-bright transition cursor-pointer">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-title-small font-medium text-on-surface">{grn.grn_no}</h3>
                      <span
                        className={`px-3 py-1 rounded-full text-label-small font-medium ${getStatusColor(
                          grn.status
                        )}`}
                      >
                        {grn.status}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-body-small">
                      <div>
                        <p className="text-on-surface-variant">Supplier</p>
                        <p className="text-on-surface font-medium">{grn.supplier_name}</p>
                      </div>
                      <div>
                        <p className="text-on-surface-variant">Warehouse</p>
                        <p className="text-on-surface font-medium">{grn.warehouse_name}</p>
                      </div>
                      <div>
                        <p className="text-on-surface-variant">Lines</p>
                        <p className="text-on-surface font-medium">{grn.line_count}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-on-surface-variant">Total</p>
                        <p className="text-on-surface font-medium">
                          ฿{grn.grand_total.toLocaleString('th-TH', { maximumFractionDigits: 2 })}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="text-right text-label-small text-on-surface-variant ml-4">
                    {grn.posted_at
                      ? new Date(grn.posted_at).toLocaleDateString('th-TH')
                      : new Date(grn.received_at).toLocaleDateString('th-TH')}
                  </div>
                </div>
              </M3Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
