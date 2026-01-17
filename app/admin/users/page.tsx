"use client";
///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2025-12-27
///-----------------------------------------------------------------
import { IconUserPlus, IconShield, IconUserCheck, IconUserX, IconBuildingStore, IconKey } from "@tabler/icons-react";
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { createUser, deleteUser, updateUser } from "@/app/actions/user";
import { PermissionsEditor } from "./components/PermissionsEditor";
import type { PermissionsStructure } from "@/lib/auth/permissions";

interface UserProfile {
  id: string;
  email: string | null;
  full_name: string | null;
  role: "super_admin" | "manager" | "staff";
  store_id: string | null;
  permissions: PermissionsStructure | null;
  is_active: boolean | null;
  last_active: string | null;
  created_at: string;
}

interface Store {
  id: string;
  name: string;
  code: string;
}

const ROLE_PERMISSIONS = {
  super_admin: ["Full Access", "User Management", "System Settings", "Shop Management", "Order Management", "Reports"],
  manager: ["Shop Management", "Order Management", "Reports"],
  staff: ["View Orders", "Update Inventory", "Basic Reports"],
};

const ROLE_LABELS = {
  super_admin: "Super Admin",
  manager: "Manager",
  staff: "Staff",
};

export default function UsersPage() {
  const [selectedTab, setSelectedTab] = useState<"users" | "roles" | "staff" | "permissions">("users");
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showPermissionsModal, setShowPermissionsModal] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);

  // States
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Forms
  const [createForm, setCreateForm] = useState({
    email: "",
    password: "",
    fullName: "",
    role: "staff" as "super_admin" | "manager" | "staff",
    storeId: "",
  });

  const fetchData = useCallback(async () => {
    setLoading(true);

    try {
      const [profilesRes, storesRes] = await Promise.all([
        fetch("/api/users"),
        fetch("/api/stores"),
      ]);

      const profilesPayload = await profilesRes.json();
      const storesPayload = await storesRes.json();

      if (!profilesRes.ok) throw new Error(profilesPayload.error || "Failed to fetch users");
      if (!storesRes.ok) throw new Error(storesPayload.error || "Failed to fetch stores");

      setUsers(profilesPayload.users || []);
      setStores(storesPayload.stores || []);
    } catch (error) {
      toast.error("Failed to fetch data: " + String(error));
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchCurrentUserRole = useCallback(async () => {
    const response = await fetch("/api/profile/me");
    if (!response.ok) return;
    const payload = await response.json();
    if (payload?.profile) {
      setCurrentUserId(payload.profile.id);
      setCurrentUserRole(payload.profile.role || null);
    }
  }, []);

  useEffect(() => {
    fetchData();
    fetchCurrentUserRole();
  }, [fetchData, fetchCurrentUserRole]);

  // Actions
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.email || !createForm.password || !createForm.fullName) {
      toast.error("Please fill in all required fields");
      return;
    }

    setIsSubmitting(true);
    const result = await createUser({
      email: createForm.email,
      password: createForm.password,
      fullName: createForm.fullName,
      role: createForm.role,
      storeId: createForm.storeId || undefined,
    });

    if (result.success) {
      toast.success("User created successfully!");
      setShowCreateModal(false);
      setCreateForm({ email: "", password: "", fullName: "", role: "staff", storeId: "" });
      fetchData();
    } else {
      toast.error("Failed to create user: " + result.error);
    }
    setIsSubmitting(false);
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    setIsSubmitting(true);
    const form = e.target as HTMLFormElement;
    const fullName = (form.elements.namedItem("fullName") as HTMLInputElement).value;
    const role = (form.elements.namedItem("role") as HTMLSelectElement).value as "super_admin" | "manager" | "staff";
    const storeId = (form.elements.namedItem("storeId") as HTMLSelectElement).value;
    const password = (form.elements.namedItem("password") as HTMLInputElement).value;

    const result = await updateUser(editingUser.id, {
      fullName,
      role,
      storeId,
      password: password || undefined,
    });

    if (result.success) {
      toast.success("User updated successfully!");
      setShowEditModal(false);
      setEditingUser(null);
      fetchData();
    } else {
      toast.error("Failed to update user: " + result.error);
    }
    setIsSubmitting(false);
  };

  const handleDeleteUser = async (userId: string) => {
    if (!confirm("Are you sure you want to delete this user? This action cannot be undone.")) return;

    setIsSubmitting(true); // ideally separate state for deleting
    const result = await deleteUser(userId);

    if (result.success) {
      toast.success("User deleted successfully!");
      fetchData();
    } else {
      toast.error("Failed to delete user: " + result.error);
    }
    setIsSubmitting(false);
  };

  const toggleUserActive = async (userId: string, currentStatus: boolean) => {
    try {
      const response = await fetch(`/api/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !currentStatus }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to update user status");
      toast.success(`User ${currentStatus ? "deactivated" : "activated"}!`);
      fetchData();
    } catch (error) {
      toast.error("Failed to update user status: " + String(error));
    }
  };

  const handleSavePermissions = async (permissions: PermissionsStructure) => {
    if (!editingUser) return;

    const result = await updateUser(editingUser.id, { permissions });

    if (result.success) {
      toast.success("Permissions updated successfully!");
      setShowPermissionsModal(false);
      setEditingUser(null);
      fetchData();
    } else {
      toast.error("Failed to update permissions: " + result.error);
    }
  };

  if (loading) {
    return (
      <div className="p-6 max-w-7xl mx-auto">
        <div className="animate-pulse space-y-4">
          <div className="h-12 bg-ocean-foam rounded-xl w-64"></div>
          <div className="h-96 bg-ocean-foam rounded-2xl"></div>
        </div>
      </div>
    );
  }

  const isSuperAdmin = currentUserRole === "super_admin";
  const staffUsers = users.filter(u => u.role === "staff" || u.role === "manager");

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="glass-card bg-white/70 backdrop-blur-xl border border-white/50 rounded-2xl p-6 sm:p-8 shadow-xl mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl sm:text-4xl font-bold text-text-primary mb-2 drop-shadow-sm">👥 User Management</h2>
          <p className="text-text-secondary text-sm sm:text-base">Manage users, roles, and staff assignments</p>
        </div>
        {isSuperAdmin && (
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-6 py-3 bg-gradient-to-r from-ocean-primary to-wave-teal text-white rounded-xl hover:scale-105 hover:shadow-lg transition-all flex items-center gap-2 justify-center font-semibold shadow-md"
          >
            <IconUserPlus size={20} />
            <span className="hidden sm:inline">Add User</span>
          </button>
        )}
      </div>

      {!isSuperAdmin && (
        <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-800">
          <p className="text-sm">⚠️ You need Super Admin privileges to manage users. Current role: <strong>{currentUserRole ? ROLE_LABELS[currentUserRole as keyof typeof ROLE_LABELS] : "Unknown"}</strong></p>
        </div>
      )}

      {/* Tabs */}
      <div className="mb-6 flex gap-2 overflow-x-auto pb-2">
        <button
          onClick={() => setSelectedTab("users")}
          className={`px-4 py-2 rounded-lg font-medium transition-all whitespace-nowrap ${selectedTab === "users"
            ? "bg-ocean-primary text-white"
            : "glass-card text-text-secondary hover:bg-ocean-foam hover:text-ocean-primary"
            }`}
        >
          All Users ({users.length})
        </button>
        <button
          onClick={() => setSelectedTab("staff")}
          className={`px-4 py-2 rounded-lg font-medium transition-all whitespace-nowrap ${selectedTab === "staff"
            ? "bg-ocean-primary text-white"
            : "glass-card text-text-secondary hover:bg-ocean-foam hover:text-ocean-primary"
            }`}
        >
          Staff & Managers ({staffUsers.length})
        </button>
        <button
          onClick={() => setSelectedTab("roles")}
          className={`px-4 py-2 rounded-lg font-medium transition-all whitespace-nowrap ${selectedTab === "roles"
            ? "bg-ocean-primary text-white"
            : "glass-card text-text-secondary hover:bg-ocean-foam hover:text-ocean-primary"
            }`}
        >
          Roles & Permissions
        </button>
      </div>

      {/* Users Tab */}
      {(selectedTab === "users" || selectedTab === "staff") && (
        <div className="glass-card bg-white/50 backdrop-blur-md rounded-2xl border border-white/40 overflow-hidden shadow-lg">
          {/* Mobile cards */}
          <div className="sm:hidden p-4 space-y-4">
            {(selectedTab === "users" ? users : staffUsers).map((user) => {
              const userStore = stores.find(s => s.id === user.store_id);
              return (
                <div key={user.id} className="rounded-2xl border border-white/40 bg-white/80 p-4 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-ocean-foam to-white flex items-center justify-center text-ocean-primary font-bold shadow-inner">
                      {user.full_name?.charAt(0) || user.email?.charAt(0) || "?"}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-text-primary text-sm truncate">
                        {user.full_name || "No Name"}
                      </div>
                      <div className="text-xs text-text-secondary truncate">
                        {user.email || "-"}
                      </div>
                    </div>
                    <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${user.role === 'super_admin' ? 'bg-coral/20 text-coral' :
                      user.role === 'manager' ? 'bg-ocean-primary/20 text-ocean-primary' :
                        'bg-wave-teal/20 text-wave-teal-dark'
                      }`}>
                      {ROLE_LABELS[user.role]}
                    </span>
                  </div>

                  <div className="mt-3 space-y-1 text-xs text-text-secondary">
                    <div className="flex items-center gap-1.5">
                      <IconBuildingStore size={14} className="text-ocean-primary" />
                      <span>{userStore?.name || "Unassigned"}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {user.is_active ? (
                        <span className="flex items-center gap-1 text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg w-fit text-[11px] font-medium">
                          <IconUserCheck size={12} /> Active
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-rose-500 bg-rose-50 px-2 py-1 rounded-lg w-fit text-[11px] font-medium">
                          <IconUserX size={12} /> Inactive
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-text-secondary font-mono">
                      Last active: {user.last_active ? new Date(user.last_active).toLocaleString() : "-"}
                    </div>
                  </div>

                  {isSuperAdmin && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {user.id === currentUserId ? (
                        <span className="text-xs text-text-secondary italic px-2">You</span>
                      ) : (
                        <>
                          <button
                            onClick={() => {
                              setEditingUser(user);
                              setShowEditModal(true);
                            }}
                            className="px-3 py-2 rounded-lg bg-white text-text-secondary hover:text-ocean-primary border border-white/50 text-xs font-semibold"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => toggleUserActive(user.id, Boolean(user.is_active))}
                            className={`px-3 py-2 rounded-lg text-xs font-semibold border ${user.is_active
                              ? "bg-rose-50 border-rose-100 text-rose-600"
                              : "bg-emerald-50 border-emerald-100 text-emerald-600"
                              }`}
                          >
                            {user.is_active ? "Deactivate" : "Activate"}
                          </button>
                          <button
                            onClick={() => {
                              setEditingUser(user);
                              setShowPermissionsModal(true);
                            }}
                            className="px-3 py-2 rounded-lg bg-ocean-foam text-ocean-primary border border-ocean-primary/20 text-xs font-semibold"
                          >
                            Permissions
                          </button>
                          <button
                            onClick={() => handleDeleteUser(user.id)}
                            className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-100 text-rose-500 text-xs font-semibold"
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            {(selectedTab === "users" ? users : staffUsers).length === 0 && (
              <div className="p-6 text-center text-text-secondary">
                No users found.
              </div>
            )}
          </div>

          {/* Desktop table */}
          <div className="overflow-x-auto hidden sm:block">
            <table className="w-full">
              <thead className="bg-ocean-primary/5 backdrop-blur-sm border-b border-ocean-primary/10">
                <tr>
                  <th className="px-4 sm:px-6 py-4 text-left text-xs sm:text-sm font-semibold text-text-primary uppercase tracking-wider">User</th>
                  <th className="px-4 sm:px-6 py-4 text-left text-xs sm:text-sm font-semibold text-text-primary uppercase tracking-wider">Role</th>
                  <th className="px-4 sm:px-6 py-4 text-left text-xs sm:text-sm font-semibold text-text-primary uppercase tracking-wider">Store</th>
                  <th className="px-4 sm:px-6 py-4 text-left text-xs sm:text-sm font-semibold text-text-primary uppercase tracking-wider hidden sm:table-cell">Status</th>
                  <th className="px-4 sm:px-6 py-4 text-left text-xs sm:text-sm font-semibold text-text-primary uppercase tracking-wider hidden md:table-cell">Last Active</th>
                  {isSuperAdmin && (
                    <th className="px-4 sm:px-6 py-4 text-right text-xs sm:text-sm font-semibold text-text-primary uppercase tracking-wider">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-ocean-primary/10">
                {(selectedTab === "users" ? users : staffUsers).map((user) => {
                  const userStore = stores.find(s => s.id === user.store_id);
                  return (
                    <tr key={user.id} className="hover:bg-white/60 transition-colors">
                      <td className="px-4 sm:px-6 py-4">
                        <div className="flex items-center">
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-ocean-foam to-white flex items-center justify-center text-ocean-primary font-bold mr-3 shadow-inner">
                            {user.full_name?.charAt(0) || user.email.charAt(0)}
                          </div>
                          <div>
                            <div className="font-semibold text-text-primary text-sm sm:text-base">
                              {user.full_name || "No Name"}
                            </div>
                            <div className="text-xs text-text-secondary truncate max-w-[150px] sm:max-w-xs">
                              {user.email}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 sm:px-6 py-4">
                        <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${user.role === 'super_admin' ? 'bg-coral/20 text-coral' :
                          user.role === 'manager' ? 'bg-ocean-primary/20 text-ocean-primary' :
                            'bg-wave-teal/20 text-wave-teal-dark'
                          }`}>
                          {ROLE_LABELS[user.role]}
                        </span>
                      </td>
                      <td className="px-4 sm:px-6 py-4">
                        {userStore ? (
                          <div className="flex items-center gap-1.5 text-text-secondary text-sm">
                            <IconBuildingStore size={16} className="text-ocean-primary" />
                            <span>{userStore.name}</span>
                          </div>
                        ) : (
                          <span className="text-text-secondary/50 text-xs italic">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 sm:px-6 py-4 hidden sm:table-cell">
                        {user.is_active ? (
                          <span className="flex items-center gap-1.5 text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg w-fit text-xs font-medium">
                            <IconUserCheck size={14} />
                            Active
                          </span>
                        ) : (
                          <span className="flex items-center gap-1.5 text-rose-500 bg-rose-50 px-2 py-1 rounded-lg w-fit text-xs font-medium">
                            <IconUserX size={14} />
                            Inactive
                          </span>
                        )}
                      </td>
                      <td className="px-4 sm:px-6 py-4 text-xs sm:text-sm text-text-secondary hidden md:table-cell font-mono">
                        {user.last_active ? new Date(user.last_active).toLocaleString() : "-"}
                      </td>
                      {isSuperAdmin && (
                        <td className="px-4 sm:px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {user.id === currentUserId ? (
                              <span className="text-xs text-text-secondary italic px-2">You</span>
                            ) : (
                              <>
                                <button
                                  onClick={() => {
                                    setEditingUser(user);
                                    setShowEditModal(true);
                                  }}
                                  className="p-2 text-text-secondary hover:text-ocean-primary hover:bg-white rounded-lg transition-all"
                                  title="Edit User"
                                >
                                  ✏️
                                </button>
                                <button
                                  onClick={() => toggleUserActive(user.id, user.is_active)}
                                  className={`p-2 rounded-lg transition-all ${user.is_active
                                    ? "text-text-secondary hover:text-rose-600 hover:bg-rose-50"
                                    : "text-text-secondary hover:text-emerald-600 hover:bg-emerald-50"
                                    }`}
                                  title={user.is_active ? "Deactivate" : "Activate"}
                                >
                                  {user.is_active ? "🛑" : "✅"}
                                </button>
                                <button
                                  onClick={() => {
                                    setEditingUser(user);
                                    setShowPermissionsModal(true);
                                  }}
                                  className="p-2 text-text-secondary hover:text-ocean-primary hover:bg-ocean-foam rounded-lg transition-all"
                                  title="Edit Permissions"
                                >
                                  🔑
                                </button>
                                <button
                                  onClick={() => handleDeleteUser(user.id)}
                                  className="p-2 text-text-secondary hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                                  title="Delete User"
                                >
                                  🗑️
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {(selectedTab === "users" ? users : staffUsers).length === 0 && (
              <div className="p-8 text-center text-text-secondary">
                No users found.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Roles Tab */}
      {selectedTab === "roles" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
          {(Object.entries(ROLE_PERMISSIONS) as [keyof typeof ROLE_PERMISSIONS, string[]][]).map(([role, permissions]) => {
            const roleCount = users.filter((u) => u.role === role).length;
            const colors = {
              super_admin: { bg: "bg-coral", text: "text-coral" },
              manager: { bg: "bg-ocean-primary", text: "text-ocean-primary" },
              staff: { bg: "bg-wave-teal", text: "text-wave-teal" },
            };

            return (
              <div key={role} className="glass-card bg-white/70 backdrop-blur-xl rounded-2xl p-6 border border-white/50 hover:shadow-lg transition-all duration-300">
                <div className="flex items-center gap-4 mb-6">
                  <div className={`w-14 h-14 ${colors[role].bg} rounded-2xl flex items-center justify-center text-white shadow-lg`}>
                    <IconShield size={28} />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-text-primary">{ROLE_LABELS[role]}</h3>
                    <p className="text-sm text-text-secondary font-medium">{roleCount} active users</p>
                  </div>
                </div>
                <div className="space-y-3 mb-6 bg-white/40 p-4 rounded-xl">
                  {permissions.map((perm, i) => (
                    <div key={i} className="flex items-center gap-3 text-sm text-text-secondary">
                      <div className={`w-2 h-2 ${colors[role].bg} rounded-full`}></div>
                      <span>{perm}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create User Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="glass-card bg-white/95 backdrop-blur-xl rounded-2xl max-w-lg w-full shadow-2xl border border-white/40 animate-in zoom-in-95 duration-200 overflow-hidden">
            <div className="bg-gradient-to-r from-ocean-primary to-wave-teal p-6">
              <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
                <IconUserPlus /> Add New User
              </h2>
            </div>
            <form onSubmit={handleCreateUser} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-bold text-text-primary mb-1">Email <span className="text-rose-500">*</span></label>
                <input
                  type="email"
                  value={createForm.email}
                  onChange={e => setCreateForm({ ...createForm, email: e.target.value })}
                  className="w-full px-4 py-2 bg-white/80 border border-gray-200 rounded-xl focus:ring-2 focus:ring-ocean-primary focus:border-transparent transition-all"
                  placeholder="user@example.com"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-text-primary mb-1">Password <span className="text-rose-500">*</span></label>
                <input
                  type="password"
                  value={createForm.password}
                  onChange={e => setCreateForm({ ...createForm, password: e.target.value })}
                  className="w-full px-4 py-2 bg-white/80 border border-gray-200 rounded-xl focus:ring-2 focus:ring-ocean-primary focus:border-transparent transition-all"
                  placeholder="Min 6 characters"
                  required
                  minLength={6}
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-text-primary mb-1">Full Name <span className="text-rose-500">*</span></label>
                <input
                  type="text"
                  value={createForm.fullName}
                  onChange={e => setCreateForm({ ...createForm, fullName: e.target.value })}
                  className="w-full px-4 py-2 bg-white/80 border border-gray-200 rounded-xl focus:ring-2 focus:ring-ocean-primary focus:border-transparent transition-all"
                  placeholder="John Doe"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-text-primary mb-1">Role</label>
                  <select
                    value={createForm.role}
                    onChange={e => setCreateForm({ ...createForm, role: e.target.value as any })}
                    className="w-full px-4 py-2 bg-white/80 border border-gray-200 rounded-xl focus:ring-2 focus:ring-ocean-primary focus:border-transparent transition-all"
                  >
                    <option value="staff">Staff</option>
                    <option value="manager">Manager</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-text-primary mb-1">Assigned Store</label>
                  <select
                    value={createForm.storeId}
                    onChange={e => setCreateForm({ ...createForm, storeId: e.target.value })}
                    className="w-full px-4 py-2 bg-white/80 border border-gray-200 rounded-xl focus:ring-2 focus:ring-ocean-primary focus:border-transparent transition-all"
                  >
                    <option value="">Unassigned</option>
                    {stores.map(store => (
                      <option key={store.id} value={store.id}>{store.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex gap-3 mt-6 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-all font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 px-4 py-2.5 bg-gradient-to-r from-ocean-primary to-wave-teal text-white rounded-xl hover:shadow-lg transition-all font-semibold disabled:opacity-50"
                >
                  {isSubmitting ? "Creating..." : "Create User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {showEditModal && editingUser && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="glass-card bg-white/95 backdrop-blur-xl rounded-2xl max-w-lg w-full shadow-2xl border border-white/40 animate-in zoom-in-95 duration-200 overflow-hidden">
            <div className="bg-gradient-to-r from-ocean-primary to-wave-teal p-6">
              <h2 className="text-xl sm:text-2xl font-bold text-white">✏️ Edit User</h2>
              <p className="text-white/80 text-sm mt-1">Update information for {editingUser.email}</p>
            </div>
            <form onSubmit={handleUpdateUser} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-bold text-text-primary mb-1">Full Name</label>
                <input
                  type="text"
                  name="fullName"
                  defaultValue={editingUser.full_name || ""}
                  className="w-full px-4 py-2 bg-white/80 border border-gray-200 rounded-xl focus:ring-2 focus:ring-ocean-primary focus:border-transparent"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-text-primary mb-1">Role</label>
                  <select
                    name="role"
                    defaultValue={editingUser.role}
                    className="w-full px-4 py-2 bg-white/80 border border-gray-200 rounded-xl focus:ring-2 focus:ring-ocean-primary focus:border-transparent"
                  >
                    <option value="staff">Staff</option>
                    <option value="manager">Manager</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-text-primary mb-1">Assigned Store</label>
                  <select
                    name="storeId"
                    defaultValue={editingUser.store_id || ""}
                    className="w-full px-4 py-2 bg-white/80 border border-gray-200 rounded-xl focus:ring-2 focus:ring-ocean-primary focus:border-transparent"
                  >
                    <option value="">Unassigned</option>
                    {stores.map(store => (
                      <option key={store.id} value={store.id}>{store.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t border-gray-100">
                <label className="block text-sm font-bold text-text-primary mb-1">Change Password <span className="text-xs font-normal text-text-secondary">(Leave blank to keep current)</span></label>
                <input
                  type="password"
                  name="password"
                  className="w-full px-4 py-2 bg-white/80 border border-gray-200 rounded-xl focus:ring-2 focus:ring-ocean-primary focus:border-transparent"
                  placeholder="New password"
                  minLength={6}
                />
              </div>

              <div className="flex gap-3 mt-6 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-all font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 px-4 py-2.5 bg-gradient-to-r from-ocean-primary to-wave-teal text-white rounded-xl hover:shadow-lg transition-all font-semibold disabled:opacity-50"
                >
                  {isSubmitting ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Permissions Modal */}
      {showPermissionsModal && editingUser && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="glass-card bg-white/95 backdrop-blur-xl rounded-2xl max-w-2xl w-full shadow-2xl border border-white/40 animate-in zoom-in-95 duration-200 overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="bg-gradient-to-r from-ocean-primary to-wave-teal p-6 sticky top-0 z-10">
              <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
                <IconKey /> Edit Permissions
              </h2>
              <p className="text-white/80 text-sm mt-1">
                Manage access permissions for {editingUser.full_name || editingUser.email}
              </p>
            </div>
            <div className="p-6">
              <PermissionsEditor
                userId={editingUser.id}
                currentRole={editingUser.role}
                currentPermissions={editingUser.permissions}
                onSave={handleSavePermissions}
                isSuperAdmin={isSuperAdmin}
              />
              <div className="mt-6 pt-4 border-t border-gray-100">
                <button
                  onClick={() => {
                    setShowPermissionsModal(false);
                    setEditingUser(null);
                  }}
                  className="w-full px-4 py-2.5 border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-all font-semibold"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
