///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { ForbiddenError, UnauthorizedError, requireAdmin } from "@/lib/auth/check-access";

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const adminClient = getAdminClient();
    const payload = await request.json();
    const action = payload?.action as string | undefined;

    if (!action) {
      return NextResponse.json({ error: "action is required" }, { status: 400 });
    }

    switch (action) {
      case "store.create": {
        const { error } = await adminClient.from("stores").insert({
          name: `Test Store ${Date.now()}`,
          code: `TEST${Date.now().toString().slice(-4)}`,
        });
        if (error) throw error;
        return NextResponse.json({ ok: true }, { status: 201 });
      }
      case "category.create": {
        const { data: sortData } = await adminClient
          .from("master_categories")
          .select("sort_order")
          .order("sort_order", { ascending: false })
          .limit(1);
        const nextSort = (sortData && sortData[0]?.sort_order ? sortData[0].sort_order : 0) + 1;

        const { error } = await adminClient.from("master_categories").insert({
          name: `Test Category ${Date.now()}`,
          name_th: "หมวดทดสอบ",
          sort_order: nextSort,
          is_active: true,
        });
        if (error) throw error;
        return NextResponse.json({ ok: true }, { status: 201 });
      }
      case "product.create": {
        const { data: cats, error: catError } = await adminClient
          .from("master_categories")
          .select("id")
          .limit(1);
        if (catError) throw catError;
        if (!cats || cats.length === 0) {
          return NextResponse.json({ error: "Create a category first" }, { status: 400 });
        }

        const { data: sortData } = await adminClient
          .from("master_products")
          .select("sort_order")
          .order("sort_order", { ascending: false })
          .limit(1);
        const nextSort = (sortData && sortData[0]?.sort_order ? sortData[0].sort_order : 0) + 1;

        const { error } = await adminClient.from("master_products").insert({
          master_category_id: cats[0].id,
          name: `Test Product ${Date.now()}`,
          base_price: 99,
          is_active: true,
          sort_order: nextSort,
        });
        if (error) throw error;
        return NextResponse.json({ ok: true }, { status: 201 });
      }
      case "order.create": {
        const { data: stores, error: storeError } = await adminClient
          .from("stores")
          .select("id")
          .limit(1);
        if (storeError) throw storeError;
        if (!stores || stores.length === 0) {
          return NextResponse.json({ error: "Create a store first" }, { status: 400 });
        }

        const { error } = await adminClient.from("orders").insert({
          store_id: stores[0].id,
          order_number: `ORD-${Date.now()}`,
          total_amount: 150,
          status: "pending",
          channel: "kiosk",
        });
        if (error) throw error;
        return NextResponse.json({ ok: true }, { status: 201 });
      }
      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
