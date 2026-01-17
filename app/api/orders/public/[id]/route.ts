///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { createEventEnvelope, eventDispatcher } from "@/lib/platform/eventDispatcher";

export async function GET(
  _request: Request,
  context: { params: { id: string } }
) {
  try {
    const admin = getAdminClient();
    const { data: order, error } = await admin
      .from("orders")
      .select("id, order_number, status, total_amount, created_at, paid_at, payment_method, store_id")
      .eq("id", context.params.id)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const { data: items, error: itemsError } = await admin
      .from("order_items")
      .select("id, product_name, quantity, unit_price, total")
      .eq("order_id", context.params.id);

    if (itemsError) {
      return NextResponse.json({ error: itemsError.message }, { status: 500 });
    }

    return NextResponse.json({ order, items: items || [] });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const status = body?.status as string | undefined;
    if (!status) {
      return NextResponse.json({ error: "status is required" }, { status: 400 });
    }

    const now = new Date().toISOString();
    const updatePayload: Record<string, unknown> = {
      status,
      updated_at: now,
    };

    if (status === "completed") {
      updatePayload.completed_at = now;
    }

    const admin = getAdminClient();
    const { data: order, error } = await admin
      .from("orders")
      .update(updatePayload)
      .eq("id", context.params.id)
      .select("id, order_number, status, store_id")
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const correlationId = request.headers.get("x-correlation-id") || crypto.randomUUID();
    await eventDispatcher.dispatch(
      createEventEnvelope({
        type: "OrderStatusChanged",
        source: "orders",
        correlationId,
        payload: {
          orderId: order.id,
          orderNumber: order.order_number,
          toStatus: order.status,
        },
      })
    );

    return NextResponse.json({ order });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
