"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-09
///-----------------------------------------------------------------
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import {
  IconCheck,
  IconX,
  IconTruck,
  IconSearch,
  IconFilter,
} from "@tabler/icons-react";

interface StockRequest {
  id: string;
  store_id: string;
  product_id: string;
  requested_quantity: number;
  approved_quantity: number | null;
  received_quantity: number | null;
  status: "pending" | "approved" | "rejected" | "in_transit" | "delivered" | "cancelled";
  request_notes: string | null;
  admin_notes: string | null;
  requested_at: string;
  approved_at: string | null;
  sent_at: string | null;
  delivered_at: string | null;
  rejected_reason: string | null;
  tracking_number: string | null;
  purchase_order_number: string | null;
  supplier_name: string | null;
  stores: {
    name: string;
    code: string;
  };
  master_products?: {
    name: string;
    name_th: string | null;
    sku: string | null;
  };
  requested_by_profile: {
    full_name: string;
    email: string;
  };
}

export default function AdminStockRequestsPage() {
  const [requests, setRequests] = useState<StockRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [approving, setApproving] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [sending, setSending] = useState<string | null>(null);

  // Modal states
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showSendModal, setShowSendModal] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<StockRequest | null>(null);
  const [approvedQty, setApprovedQty] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [purchaseOrder, setPurchaseOrder] = useState("");
  const [supplierName, setSupplierName] = useState("");

  const fetchRequests = useCallback(async () => {
    setLoading(true);

    try {
      const response = await fetch("/api/admin/stock-requests");
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to load");
      setRequests(payload.requests || []);
    } catch (error: unknown) {
      console.error("Error fetching requests:", error);
      toast.error("Failed to load stock requests");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const handleApprove = async () => {
    if (!selectedRequest || !approvedQty) {
      toast.error("Please enter approved quantity");
      return;
    }

    setApproving(selectedRequest.id);

    try {
      const response = await fetch("/api/admin/stock-requests/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId: selectedRequest.id,
          approvedQuantity: parseInt(approvedQty),
          adminNotes: adminNotes || null,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to approve");

      toast.success("Request approved successfully");
      setShowApproveModal(false);
      resetModalStates();
      fetchRequests();
    } catch (error: unknown) {
      console.error("Error approving request:", error);
      const message = error instanceof Error ? error.message : "Failed to approve request";
      toast.error(message);
    } finally {
      setApproving(null);
    }
  };

  const handleReject = async () => {
    if (!selectedRequest || !rejectReason) {
      toast.error("Please enter rejection reason");
      return;
    }

    setRejecting(selectedRequest.id);

    try {
      const response = await fetch("/api/admin/stock-requests/reject", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId: selectedRequest.id,
          reason: rejectReason,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to reject");

      toast.success("Request rejected");
      setShowRejectModal(false);
      resetModalStates();
      fetchRequests();
    } catch (error: unknown) {
      console.error("Error rejecting request:", error);
      const message = error instanceof Error ? error.message : "Failed to reject request";
      toast.error(message);
    } finally {
      setRejecting(null);
    }
  };

  const handleMarkSent = async () => {
    if (!selectedRequest) return;

    setSending(selectedRequest.id);

    try {
      const response = await fetch("/api/admin/stock-requests/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId: selectedRequest.id,
          quantity: selectedRequest.approved_quantity || selectedRequest.requested_quantity,
          trackingNumber: trackingNumber || null,
          purchaseOrder: purchaseOrder || null,
          supplierName: supplierName || null,
          storeId: selectedRequest.store_id,
          productId: selectedRequest.product_id || null,
          message: `${getItemName(selectedRequest)} กำลังถูกส่งไปยังร้านของคุณ จำนวน ${
            selectedRequest.approved_quantity || selectedRequest.requested_quantity
          } หน่วย`,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to mark as sent");

      toast.success("Stock transferred from central warehouse and marked as sent");
      setShowSendModal(false);
      resetModalStates();
      fetchRequests();
    } catch (error: unknown) {
      console.error("Error marking as sent:", error);
      const message = error instanceof Error ? error.message : "Failed to mark as sent";
      toast.error(message);
    } finally {
      setSending(null);
    }
  };

  const resetModalStates = () => {
    setSelectedRequest(null);
    setApprovedQty("");
    setAdminNotes("");
    setRejectReason("");
    setTrackingNumber("");
    setPurchaseOrder("");
    setSupplierName("");
  };

  const openApproveModal = (request: StockRequest) => {
    setSelectedRequest(request);
    setApprovedQty(request.requested_quantity.toString());
    setShowApproveModal(true);
  };

  const openRejectModal = (request: StockRequest) => {
    setSelectedRequest(request);
    setShowRejectModal(true);
  };

  const openSendModal = (request: StockRequest) => {
    setSelectedRequest(request);
    setShowSendModal(true);
  };

  const filteredRequests = requests.filter((req) => {
    const matchesStatus = statusFilter === "all" || req.status === statusFilter;
    const matchesSearch =
      searchQuery === "" ||
      req.stores.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.stores.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (req.master_products?.name || "")
        .toLowerCase()
        .includes(searchQuery.toLowerCase());

    return matchesStatus && matchesSearch;
  });

  const getStatusBadge = (status: string) => {
    const badges = {
      pending: "bg-yellow-100 text-yellow-700 border-yellow-200",
      approved: "bg-blue-100 text-blue-700 border-blue-200",
      rejected: "bg-red-100 text-red-700 border-red-200",
      in_transit: "bg-purple-100 text-purple-700 border-purple-200",
      delivered: "bg-green-100 text-green-700 border-green-200",
      cancelled: "bg-gray-100 text-gray-700 border-gray-200",
    };
    return badges[status as keyof typeof badges] || "bg-gray-100 text-gray-700";
  };

  const getItemName = (request: StockRequest) => {
    if (request.master_products) {
      return request.master_products.name_th || request.master_products.name;
    }
    return "Unknown Item";
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-gradient-ocean p-6">
        <div className="max-w-7xl mx-auto">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-white/20 rounded w-64"></div>
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 bg-white/20 rounded"></div>
            ))}
          </div>
        </div>
      </main>
    );
  }

  const pendingCount = requests.filter((r) => r.status === "pending").length;
  const approvedCount = requests.filter((r) => r.status === "approved").length;
  const inTransitCount = requests.filter((r) => r.status === "in_transit").length;

  return (
    <main className="min-h-screen bg-gradient-ocean p-6">
      <div className="max-w-7xl mx-auto">

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="glass-card p-4 rounded-xl ring-1 ring-slate-200/50">
            <div className="text-sm text-slate-600">Pending Review</div>
            <div className="text-3xl font-bold text-yellow-600">{pendingCount}</div>
          </div>
          <div className="glass-card p-4 rounded-xl ring-1 ring-slate-200/50">
            <div className="text-sm text-slate-600">Approved</div>
            <div className="text-3xl font-bold text-blue-600">{approvedCount}</div>
          </div>
          <div className="glass-card p-4 rounded-xl ring-1 ring-slate-200/50">
            <div className="text-sm text-slate-600">In Transit</div>
            <div className="text-3xl font-bold text-purple-600">{inTransitCount}</div>
          </div>
        </div>

        {/* Filters */}
        <div className="glass-card p-4 rounded-2xl mb-6 ring-1 ring-slate-200/50">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <IconSearch size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search by store or item..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input-field pl-10 w-full"
              />
            </div>
            <div className="relative">
              <IconFilter size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="input-field pl-10 sm:w-48"
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="in_transit">In Transit</option>
                <option value="delivered">Delivered</option>
                <option value="rejected">Rejected</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>
        </div>

        {/* Requests List */}
        <div className="space-y-4">
          {filteredRequests.length === 0 ? (
            <div className="glass-card p-8 rounded-2xl ring-1 ring-slate-200/50 text-center">
              <div className="text-6xl mb-4">📦</div>
              <p className="text-slate-600">No stock requests found</p>
            </div>
          ) : (
            <>
              {/* Mobile cards */}
              <div className="space-y-4 sm:hidden">
                {filteredRequests.map((request) => (
                  <div key={request.id} className="glass-card p-4 rounded-2xl ring-1 ring-slate-200/50">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`px-2 py-1 text-xs font-medium rounded-lg border ${getStatusBadge(request.status)}`}>
                        {request.status.replace("_", " ").toUpperCase()}
                      </span>
                      <span className="text-xs text-slate-500">
                        {new Date(request.requested_at).toLocaleDateString()}
                      </span>
                    </div>

                    <div className="mt-2 font-bold text-slate-900">{getItemName(request)}</div>
                    <div className="text-xs text-slate-600 mt-1">
                      Store: {request.stores.name} ({request.stores.code})
                    </div>

                    <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-slate-600">
                      <div><strong>Requested:</strong> {request.requested_quantity}</div>
                      {request.approved_quantity && (
                        <div><strong>Approved:</strong> {request.approved_quantity}</div>
                      )}
                      {request.tracking_number && (
                        <div className="col-span-2"><strong>Tracking:</strong> {request.tracking_number}</div>
                      )}
                    </div>

                    {request.request_notes && (
                      <p className="text-xs text-slate-500 mt-2 italic">Note: {request.request_notes}</p>
                    )}
                    {request.admin_notes && (
                      <p className="text-xs text-blue-600 mt-1">Admin: {request.admin_notes}</p>
                    )}
                    {request.rejected_reason && (
                      <p className="text-xs text-red-600 mt-1">Rejected: {request.rejected_reason}</p>
                    )}

                    <div className="mt-3 flex flex-wrap gap-2">
                      {request.status === "pending" && (
                        <>
                          <button onClick={() => openApproveModal(request)} className="btn-primary px-3 py-2 text-xs flex items-center gap-2">
                            <IconCheck size={14} /> Approve
                          </button>
                          <button onClick={() => openRejectModal(request)} className="px-3 py-2 text-xs rounded-lg bg-red-100 text-red-700 hover:bg-red-200 font-medium flex items-center gap-2">
                            <IconX size={14} /> Reject
                          </button>
                        </>
                      )}
                      {request.status === "approved" && (
                        <button onClick={() => openSendModal(request)} className="btn-primary px-3 py-2 text-xs flex items-center gap-2">
                          <IconTruck size={14} /> Mark as Sent
                        </button>
                      )}
                      {request.status === "in_transit" && (
                        <span className="px-3 py-2 text-xs text-slate-600 bg-slate-100 rounded-lg">
                          Waiting for shop to receive
                        </span>
                      )}
                      {request.status === "delivered" && (
                        <span className="px-3 py-2 text-xs text-green-700 bg-green-100 rounded-lg font-medium">
                          ✓ Completed
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop cards */}
              <div className="space-y-4 hidden sm:block">
                {filteredRequests.map((request) => (
                  <div
                    key={request.id}
                    className="glass-card p-4 sm:p-6 rounded-2xl ring-1 ring-slate-200/50 hover:ring-ocean-primary/30 transition-all"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2">
                          <span
                            className={`px-2 py-1 text-xs font-medium rounded-lg border ${getStatusBadge(
                              request.status
                            )}`}
                          >
                            {request.status.replace("_", " ").toUpperCase()}
                          </span>
                          <span className="text-sm text-slate-500">
                            {new Date(request.requested_at).toLocaleDateString()}
                          </span>
                        </div>
                        <h3 className="font-bold text-slate-900 text-lg mb-1">
                          {getItemName(request)}
                        </h3>
                        <p className="text-slate-600 text-sm mb-2">
                          <strong>Store:</strong> {request.stores.name} ({request.stores.code})
                        </p>
                        <div className="flex flex-wrap gap-4 text-sm text-slate-600">
                          <div>
                            <strong>Requested:</strong> {request.requested_quantity} units
                          </div>
                          {request.approved_quantity && (
                            <div>
                              <strong>Approved:</strong> {request.approved_quantity} units
                            </div>
                          )}
                          {request.tracking_number && (
                            <div>
                              <strong>Tracking:</strong> {request.tracking_number}
                            </div>
                          )}
                        </div>
                        {request.request_notes && (
                          <p className="text-sm text-slate-500 mt-2 italic">
                            Note: {request.request_notes}
                          </p>
                        )}
                        {request.admin_notes && (
                          <p className="text-sm text-blue-600 mt-1">
                            Admin: {request.admin_notes}
                          </p>
                        )}
                        {request.rejected_reason && (
                          <p className="text-sm text-red-600 mt-1">
                            Rejected: {request.rejected_reason}
                          </p>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="flex flex-wrap gap-2">
                        {request.status === "pending" && (
                          <>
                            <button
                              onClick={() => openApproveModal(request)}
                              className="btn-primary px-4 py-2 text-sm flex items-center gap-2"
                            >
                              <IconCheck size={16} />
                              Approve
                            </button>
                            <button
                              onClick={() => openRejectModal(request)}
                              className="px-4 py-2 text-sm rounded-lg bg-red-100 text-red-700 hover:bg-red-200 transition-all font-medium flex items-center gap-2"
                            >
                              <IconX size={16} />
                              Reject
                            </button>
                          </>
                        )}
                        {request.status === "approved" && (
                          <button
                            onClick={() => openSendModal(request)}
                            className="btn-primary px-4 py-2 text-sm flex items-center gap-2"
                          >
                            <IconTruck size={16} />
                            Mark as Sent
                          </button>
                        )}
                        {request.status === "in_transit" && (
                          <span className="px-4 py-2 text-sm text-slate-600 bg-slate-100 rounded-lg">
                            Waiting for shop to receive
                          </span>
                        )}
                        {request.status === "delivered" && (
                          <span className="px-4 py-2 text-sm text-green-700 bg-green-100 rounded-lg font-medium">
                            ✓ Completed
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      {/* Approve Modal */}
      {showApproveModal && selectedRequest && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="glass-card p-6 rounded-2xl max-w-md w-full">
            <h2 className="text-xl font-bold text-slate-900 mb-4">Approve Stock Request</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Item
                </label>
                <p className="text-slate-900 font-medium">{getItemName(selectedRequest)}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Store
                </label>
                <p className="text-slate-900">{selectedRequest.stores.name}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Requested Quantity
                </label>
                <p className="text-slate-900">{selectedRequest.requested_quantity} units</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Approved Quantity *
                </label>
                <input
                  type="number"
                  value={approvedQty}
                  onChange={(e) => setApprovedQty(e.target.value)}
                  className="input-field w-full"
                  min="1"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Admin Notes (optional)
                </label>
                <textarea
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  className="input-field w-full"
                  rows={3}
                  placeholder="Any notes for the shop..."
                />
              </div>
            </div>
            <div className="flex gap-2 mt-6">
              <button
                onClick={handleApprove}
                disabled={!!approving}
                className="btn-primary flex-1 py-2 disabled:opacity-50"
              >
                {approving ? "Approving..." : "Approve Request"}
              </button>
              <button
                onClick={() => {
                  setShowApproveModal(false);
                  resetModalStates();
                }}
                className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition-all font-medium"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {showRejectModal && selectedRequest && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="glass-card p-6 rounded-2xl max-w-md w-full">
            <h2 className="text-xl font-bold text-slate-900 mb-4">Reject Stock Request</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Item
                </label>
                <p className="text-slate-900 font-medium">{getItemName(selectedRequest)}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Rejection Reason *
                </label>
                <textarea
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  className="input-field w-full"
                  rows={4}
                  placeholder="Explain why this request is being rejected..."
                  required
                />
              </div>
            </div>
            <div className="flex gap-2 mt-6">
              <button
                onClick={handleReject}
                disabled={!!rejecting}
                className="flex-1 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700 transition-all font-medium disabled:opacity-50"
              >
                {rejecting ? "Rejecting..." : "Reject Request"}
              </button>
              <button
                onClick={() => {
                  setShowRejectModal(false);
                  resetModalStates();
                }}
                className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition-all font-medium"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Send Modal */}
      {showSendModal && selectedRequest && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="glass-card p-6 rounded-2xl max-w-md w-full">
            <h2 className="text-xl font-bold text-slate-900 mb-4">Mark as Sent</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Item
                </label>
                <p className="text-slate-900 font-medium">{getItemName(selectedRequest)}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Approved Quantity
                </label>
                <p className="text-slate-900">{selectedRequest.approved_quantity} units</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Tracking Number (optional)
                </label>
                <input
                  type="text"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  className="input-field w-full"
                  placeholder="e.g., TH1234567890"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Purchase Order (optional)
                </label>
                <input
                  type="text"
                  value={purchaseOrder}
                  onChange={(e) => setPurchaseOrder(e.target.value)}
                  className="input-field w-full"
                  placeholder="e.g., PO-2026-001"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Supplier Name (optional)
                </label>
                <input
                  type="text"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  className="input-field w-full"
                  placeholder="e.g., Thai Beverage Co."
                />
              </div>
            </div>
            <div className="flex gap-2 mt-6">
              <button
                onClick={handleMarkSent}
                disabled={!!sending}
                className="btn-primary flex-1 py-2 disabled:opacity-50"
              >
                {sending ? "Sending..." : "Mark as Sent"}
              </button>
              <button
                onClick={() => {
                  setShowSendModal(false);
                  resetModalStates();
                }}
                className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition-all font-medium"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </main>
  );
}
