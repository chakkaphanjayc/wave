///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { getAdminClient } from "@/lib/supabase/admin";
import { ForbiddenError, requireAdmin, type UserSession } from "@/lib/auth/check-access";

export interface AuditLogEntry {
  id: string;
  user_email: string | null;
  store_id: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  changes: Record<string, unknown> | null;
  ip_address: string | null;
  created_at: string;
}

export interface AuditLogStore {
  id: string;
  name: string;
}

export interface AuditLogFilters {
  action?: string | null;
  storeId?: string | null;
  userEmail?: string | null;
  dateFrom?: string | null;
  dateTo?: string | null;
  limit?: number | null;
}

export interface AdminLogsService {
  listLogs(filters?: AuditLogFilters): Promise<AuditLogEntry[]>;
  listStores(): Promise<AuditLogStore[]>;
  requireAdmin(): Promise<UserSession>;
}

export class SupabaseAdminLogsService implements AdminLogsService {
  async requireAdmin(): Promise<UserSession> {
    return requireAdmin();
  }

  private async requireSuperAdmin(): Promise<UserSession> {
    const user = await this.requireAdmin();
    if (user.role !== "super_admin") {
      throw new ForbiddenError("Super admin access required");
    }
    return user;
  }

  async listLogs(filters?: AuditLogFilters): Promise<AuditLogEntry[]> {
    await this.requireSuperAdmin();

    const adminClient = getAdminClient();
    let query = adminClient
      .from("audit_logs")
      .select("id, user_email, store_id, action, entity_type, entity_id, changes, ip_address, created_at")
      .order("created_at", { ascending: false })
      .limit(filters?.limit ?? 100);

    if (filters?.action) {
      query = query.ilike("action", `%${filters.action}%`);
    }

    if (filters?.storeId) {
      query = query.eq("store_id", filters.storeId);
    }

    if (filters?.userEmail) {
      query = query.ilike("user_email", `%${filters.userEmail}%`);
    }

    if (filters?.dateFrom) {
      query = query.gte("created_at", new Date(filters.dateFrom).toISOString());
    }

    if (filters?.dateTo) {
      query = query.lte("created_at", new Date(`${filters.dateTo}T23:59:59`).toISOString());
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data as AuditLogEntry[]) || [];
  }

  async listStores(): Promise<AuditLogStore[]> {
    await this.requireSuperAdmin();

    const adminClient = getAdminClient();
    const { data, error } = await adminClient
      .from("stores")
      .select("id, name")
      .order("name");

    if (error) throw error;
    return (data as AuditLogStore[]) || [];
  }
}

export const adminLogsService: AdminLogsService = new SupabaseAdminLogsService();
