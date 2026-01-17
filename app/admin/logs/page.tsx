"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-04
///-----------------------------------------------------------------
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { IconFilter, IconDownload, IconRefresh } from "@tabler/icons-react";

interface AuditLog {
    id: string;
    user_email: string | null;
    store_id: string | null;
    action: string;
    entity_type: string | null;
    entity_id: string | null;
    changes: any;
    ip_address: string | null;
    created_at: string;
}

interface Store {
    id: string;
    name: string;
}

export default function AuditLogsPage() {
    const [logs, setLogs] = useState<AuditLog[]>([]);
    const [stores, setStores] = useState<Store[]>([]);
    const [loading, setLoading] = useState(true);
    const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);

    // Filters
    const [filterAction, setFilterAction] = useState("");
    const [filterStore, setFilterStore] = useState("");
    const [filterUser, setFilterUser] = useState("");
    const [filterDateFrom, setFilterDateFrom] = useState("");
    const [filterDateTo, setFilterDateTo] = useState("");

    const fetchData = useCallback(async () => {
        setLoading(true);

        try {
            const profileResponse = await fetch("/api/profile/me");
            if (profileResponse.ok) {
                const profilePayload = await profileResponse.json();
                const role = profilePayload?.profile?.role ?? null;
                setCurrentUserRole(role);

                if (role !== "super_admin") {
                    setLogs([]);
                    setStores([]);
                    setLoading(false);
                    return;
                }
            }

            const params = new URLSearchParams();
            if (filterAction) params.set("action", filterAction);
            if (filterStore) params.set("storeId", filterStore);
            if (filterUser) params.set("user", filterUser);
            if (filterDateFrom) params.set("from", filterDateFrom);
            if (filterDateTo) params.set("to", filterDateTo);

            const response = await fetch(`/api/admin/logs?${params.toString()}`);
            const payload = await response.json();
            if (!response.ok) throw new Error(payload.error || "Failed to fetch audit logs");

            setLogs(payload.logs || []);
            setStores(payload.stores || []);
        } catch (error) {
            toast.error("Failed to fetch audit logs: " + String(error));
        } finally {
            setLoading(false);
        }
    }, [filterAction, filterStore, filterUser, filterDateFrom, filterDateTo]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const handleExportCSV = () => {
        if (logs.length === 0) {
            toast.error("No logs to export");
            return;
        }

        const headers = ["Timestamp", "User", "Action", "Entity Type", "Entity ID", "Store", "IP Address"];
        const rows = logs.map(log => [
            new Date(log.created_at).toLocaleString(),
            log.user_email || "System",
            log.action,
            log.entity_type || "-",
            log.entity_id || "-",
            stores.find(s => s.id === log.store_id)?.name || "-",
            log.ip_address || "-",
        ]);

        const csv = [
            headers.join(","),
            ...rows.map(row => row.map(cell => `"${cell}"`).join(","))
        ].join("\n");

        const blob = new Blob([csv], { type: "text/csv" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `audit-logs-${new Date().toISOString().split("T")[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);

        toast.success("Exported to CSV");
    };

    const getActionColor = (action: string) => {
        if (action.includes("create")) return "text-emerald-600 bg-emerald-50";
        if (action.includes("update") || action.includes("change")) return "text-blue-600 bg-blue-50";
        if (action.includes("delete")) return "text-rose-600 bg-rose-50";
        if (action.includes("login")) return "text-purple-600 bg-purple-50";
        return "text-gray-600 bg-gray-50";
    };

    if (currentUserRole !== "super_admin") {
        return (
            <div className="p-6 max-w-7xl mx-auto">
                <div className="glass-card bg-white/70 backdrop-blur-xl border border-white/50 rounded-2xl p-8 text-center">
                    <div className="text-6xl mb-4">🔒</div>
                    <h2 className="text-2xl font-bold text-text-primary mb-2">Access Denied</h2>
                    <p className="text-text-secondary">Only Super Admins can view audit logs.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="p-4 sm:p-6 max-w-7xl mx-auto">
            {/* Header */}
            <div className="glass-card bg-white/70 backdrop-blur-xl border border-white/50 rounded-2xl p-6 sm:p-8 shadow-xl mb-8">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-3xl sm:text-4xl font-bold text-text-primary mb-2 drop-shadow-sm">📋 Audit Logs</h2>
                        <p className="text-text-secondary text-sm sm:text-base">System activity and change history</p>
                    </div>
                    <div className="flex gap-2">
                        <button
                            onClick={fetchData}
                            className="px-4 py-2 bg-white/80 text-ocean-primary rounded-xl hover:bg-white transition-all flex items-center gap-2 border border-ocean-primary/20"
                        >
                            <IconRefresh size={18} />
                            <span className="hidden sm:inline">Refresh</span>
                        </button>
                        <button
                            onClick={handleExportCSV}
                            className="px-4 py-2 bg-gradient-to-r from-ocean-primary to-wave-teal text-white rounded-xl hover:shadow-lg transition-all flex items-center gap-2"
                        >
                            <IconDownload size={18} />
                            <span className="hidden sm:inline">Export CSV</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* Filters */}
            <div className="glass-card bg-white/60 backdrop-blur-md border border-white/40 rounded-2xl p-6 mb-6 shadow-lg">
                <div className="flex items-center gap-2 mb-4">
                    <IconFilter size={20} className="text-ocean-primary" />
                    <h3 className="font-bold text-text-primary">Filters</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                    <input
                        type="text"
                        placeholder="Filter by action..."
                        value={filterAction}
                        onChange={(e) => setFilterAction(e.target.value)}
                        className="px-4 py-2 bg-white/80 border border-gray-200 rounded-xl focus:ring-2 focus:ring-ocean-primary text-sm"
                    />
                    <input
                        type="text"
                        placeholder="Filter by user email..."
                        value={filterUser}
                        onChange={(e) => setFilterUser(e.target.value)}
                        className="px-4 py-2 bg-white/80 border border-gray-200 rounded-xl focus:ring-2 focus:ring-ocean-primary text-sm"
                    />
                    <select
                        value={filterStore}
                        onChange={(e) => setFilterStore(e.target.value)}
                        className="px-4 py-2 bg-white/80 border border-gray-200 rounded-xl focus:ring-2 focus:ring-ocean-primary text-sm"
                    >
                        <option value="">All Stores</option>
                        {stores.map(store => (
                            <option key={store.id} value={store.id}>{store.name}</option>
                        ))}
                    </select>
                    <input
                        type="date"
                        placeholder="From date"
                        value={filterDateFrom}
                        onChange={(e) => setFilterDateFrom(e.target.value)}
                        className="px-4 py-2 bg-white/80 border border-gray-200 rounded-xl focus:ring-2 focus:ring-ocean-primary text-sm"
                    />
                    <input
                        type="date"
                        placeholder="To date"
                        value={filterDateTo}
                        onChange={(e) => setFilterDateTo(e.target.value)}
                        className="px-4 py-2 bg-white/80 border border-gray-200 rounded-xl focus:ring-2 focus:ring-ocean-primary text-sm"
                    />
                </div>
            </div>

            {/* Logs Table */}
            <div className="glass-card bg-white/50 backdrop-blur-md rounded-2xl border border-white/40 overflow-hidden shadow-lg">
                {loading ? (
                    <div className="p-12 text-center">
                        <div className="animate-spin w-12 h-12 border-4 border-ocean-primary border-t-transparent rounded-full mx-auto mb-4"></div>
                        <p className="text-text-secondary">Loading audit logs...</p>
                    </div>
                ) : logs.length === 0 ? (
                    <div className="p-12 text-center">
                        <div className="text-6xl mb-4">📭</div>
                        <p className="text-text-secondary">No audit logs found</p>
                    </div>
                ) : (
                    <>
                        {/* Mobile cards */}
                        <div className="sm:hidden p-4 space-y-3">
                            {logs.map((log) => (
                                <div key={log.id} className="rounded-2xl bg-white/80 border border-white/50 p-4 shadow-sm">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${getActionColor(log.action)}`}>
                                            {log.action}
                                        </span>
                                        <span className="text-[11px] text-text-secondary font-mono">
                                            {new Date(log.created_at).toLocaleString()}
                                        </span>
                                    </div>
                                    <div className="mt-2">
                                        <div className="font-medium text-text-primary">
                                            {log.user_email || "System"}
                                        </div>
                                        {log.ip_address && (
                                            <div className="text-xs text-text-secondary">{log.ip_address}</div>
                                        )}
                                    </div>
                                    {log.entity_type && (
                                        <div className="mt-2 text-xs text-text-secondary">
                                            <span className="font-medium">{log.entity_type}</span>
                                            {log.entity_id && (
                                                <span className="ml-2 font-mono">{log.entity_id.substring(0, 8)}...</span>
                                            )}
                                        </div>
                                    )}
                                    {log.changes && (
                                        <details className="mt-3 cursor-pointer">
                                            <summary className="text-xs font-medium hover:text-ocean-primary">View changes</summary>
                                            <pre className="mt-2 p-2 bg-gray-50 rounded text-[10px] overflow-auto max-h-40">
                                                {JSON.stringify(log.changes, null, 2)}
                                            </pre>
                                        </details>
                                    )}
                                </div>
                            ))}
                        </div>

                        {/* Desktop table */}
                        <div className="overflow-x-auto hidden sm:block">
                        <table className="w-full">
                            <thead className="bg-ocean-primary/5 border-b border-ocean-primary/10">
                                <tr>
                                    <th className="px-4 py-3 text-left text-xs font-bold text-text-primary uppercase">Timestamp</th>
                                    <th className="px-4 py-3 text-left text-xs font-bold text-text-primary uppercase">User</th>
                                    <th className="px-4 py-3 text-left text-xs font-bold text-text-primary uppercase">Action</th>
                                    <th className="px-4 py-3 text-left text-xs font-bold text-text-primary uppercase">Entity</th>
                                    <th className="px-4 py-3 text-left text-xs font-bold text-text-primary uppercase hidden lg:table-cell">Changes</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-ocean-primary/10">
                                {logs.map((log) => (
                                    <tr key={log.id} className="hover:bg-white/60 transition-colors">
                                        <td className="px-4 py-3 text-sm text-text-secondary font-mono whitespace-nowrap">
                                            {new Date(log.created_at).toLocaleString()}
                                        </td>
                                        <td className="px-4 py-3 text-sm">
                                            <div className="font-medium text-text-primary">{log.user_email || "System"}</div>
                                            {log.ip_address && (
                                                <div className="text-xs text-text-secondary">{log.ip_address}</div>
                                            )}
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className={`px-3 py-1 rounded-full text-xs font-bold ${getActionColor(log.action)}`}>
                                                {log.action}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-sm text-text-secondary">
                                            {log.entity_type && (
                                                <div>
                                                    <span className="font-medium">{log.entity_type}</span>
                                                    {log.entity_id && (
                                                        <div className="text-xs font-mono">{log.entity_id.substring(0, 8)}...</div>
                                                    )}
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-xs text-text-secondary hidden lg:table-cell max-w-xs">
                                            {log.changes && (
                                                <details className="cursor-pointer">
                                                    <summary className="font-medium hover:text-ocean-primary">View changes</summary>
                                                    <pre className="mt-2 p-2 bg-gray-50 rounded text-xs overflow-auto max-h-40">
                                                        {JSON.stringify(log.changes, null, 2)}
                                                    </pre>
                                                </details>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        </div>
                    </>
                )}
            </div>

            {/* Stats */}
            <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="glass-card bg-white/60 p-4 rounded-xl border border-white/40">
                    <div className="text-2xl font-bold text-ocean-primary">{logs.length}</div>
                    <div className="text-xs text-text-secondary">Total Logs</div>
                </div>
                <div className="glass-card bg-white/60 p-4 rounded-xl border border-white/40">
                    <div className="text-2xl font-bold text-emerald-600">
                        {logs.filter(l => l.action.includes("create")).length}
                    </div>
                    <div className="text-xs text-text-secondary">Created</div>
                </div>
                <div className="glass-card bg-white/60 p-4 rounded-xl border border-white/40">
                    <div className="text-2xl font-bold text-blue-600">
                        {logs.filter(l => l.action.includes("update") || l.action.includes("change")).length}
                    </div>
                    <div className="text-xs text-text-secondary">Updated</div>
                </div>
                <div className="glass-card bg-white/60 p-4 rounded-xl border border-white/40">
                    <div className="text-2xl font-bold text-rose-600">
                        {logs.filter(l => l.action.includes("delete")).length}
                    </div>
                    <div className="text-xs text-text-secondary">Deleted</div>
                </div>
            </div>
        </div>
    );
}
