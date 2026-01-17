///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { getAdminClient } from "@/lib/supabase/admin";
import { requireAdmin, type UserSession } from "@/lib/auth/check-access";

export interface SystemTestResult {
  name: string;
  status: "pending" | "success" | "error";
  message: string;
  duration?: number;
}

export interface AdminTestService {
  runTests(): Promise<SystemTestResult[]>;
  requireAdmin(): Promise<UserSession>;
}

export class SupabaseAdminTestService implements AdminTestService {
  async requireAdmin(): Promise<UserSession> {
    return requireAdmin();
  }

  async runTests(): Promise<SystemTestResult[]> {
    const user = await this.requireAdmin();
    const adminClient = getAdminClient();
    const results: SystemTestResult[] = [];

    const runTest = async (name: string, action: () => Promise<string>) => {
      const start = Date.now();
      try {
        const message = await action();
        results.push({ name, status: "success", message, duration: Date.now() - start });
      } catch (error) {
        results.push({
          name,
          status: "error",
          message: error instanceof Error ? error.message : String(error),
          duration: Date.now() - start,
        });
      }
    };

    await runTest("Database Connection", async () => {
      const { error } = await adminClient.from("stores").select("id").limit(1);
      if (error) throw error;
      return "Connected to Supabase";
    });

    await runTest("Read Stores", async () => {
      const { data, error } = await adminClient.from("stores").select("id");
      if (error) throw error;
      return `Found ${data?.length || 0} stores`;
    });

    await runTest("Read Master Categories", async () => {
      const { data, error } = await adminClient.from("master_categories").select("id");
      if (error) throw error;
      return `Found ${data?.length || 0} categories`;
    });

    await runTest("Read Master Products", async () => {
      const { data, error } = await adminClient.from("master_products").select("id");
      if (error) throw error;
      return `Found ${data?.length || 0} products`;
    });

    await runTest("Read Orders", async () => {
      const { data, error } = await adminClient.from("orders").select("id").limit(10);
      if (error) throw error;
      return `Found ${data?.length || 0} orders (limit 10)`;
    });

    let testOrderId: string | null = null;

    await runTest("Create Test Order", async () => {
      const { data: stores, error: storeError } = await adminClient.from("stores").select("id").limit(1);
      if (storeError) throw storeError;
      if (!stores || stores.length === 0) {
        throw new Error("No stores found. Create a store first.");
      }

      const { data, error } = await adminClient
        .from("orders")
        .insert({
          store_id: stores[0].id,
          order_number: `TEST-${Date.now()}`,
          status: "pending",
          channel: "kiosk",
          total_amount: 100,
          idempotency_key: `test-${Date.now()}`,
        })
        .select("id, order_number")
        .single();

      if (error) throw error;
      testOrderId = data.id;
      return `Created order: ${data.order_number}`;
    });

    await runTest("Update Order Status", async () => {
      if (!testOrderId) throw new Error("No test order created");
      const { error } = await adminClient
        .from("orders")
        .update({ status: "confirmed" })
        .eq("id", testOrderId);
      if (error) throw error;
      return "Order status updated to confirmed";
    });

    await runTest("Delete Test Order", async () => {
      if (!testOrderId) throw new Error("No test order created");
      const { error } = await adminClient
        .from("orders")
        .delete()
        .eq("id", testOrderId);
      if (error) throw error;
      return "Test order cleaned up";
    });

    await runTest("Auth Session", async () => {
      return `Logged in as: ${user.email}`;
    });

    await runTest("Realtime Connection", async () => {
      return "Realtime test is client-only in BFF mode";
    });

    return results;
  }
}

export const adminTestService: AdminTestService = new SupabaseAdminTestService();
