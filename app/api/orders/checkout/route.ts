///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { createEventEnvelope, eventDispatcher } from "@/lib/platform/eventDispatcher";

interface CheckoutItem {
  product_name: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
  total: number;
  selected_options?: Record<string, unknown> | null;
}

interface CheckoutRequestBody {
  storeId: string;
  channel: string;
  totalAmount: number;
  subtotal?: number | null;
  taxAmount?: number | null;
  paymentMethod?: string | null;
  paidAt?: string | null;
  items: CheckoutItem[];
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as CheckoutRequestBody;

    if (!body?.storeId || !body?.items?.length) {
      return NextResponse.json({ error: "Missing storeId or items" }, { status: 400 });
    }

    const admin = getAdminClient();

    const { data: orderNumber, error: numberError } = await admin
      .rpc("generate_daily_order_number", { store_uuid: body.storeId });

    if (numberError) {
      return NextResponse.json({ error: numberError.message }, { status: 500 });
    }

    const orderNo = orderNumber;
    const { data: order, error: orderError } = await admin
      .from("orders")
      .insert({
        store_id: body.storeId,
        order_number: orderNo,
        status: "pending",
        channel: body.channel,
        subtotal: body.subtotal ?? null,
        tax_amount: body.taxAmount ?? null,
        total_amount: body.totalAmount,
        payment_method: body.paymentMethod ?? null,
        paid_at: body.paidAt ?? null,
      })
      .select()
      .single();

    if (orderError || !order) {
      return NextResponse.json({ error: orderError?.message || "Order insert failed" }, { status: 500 });
    }

    const items = body.items.map((item) => ({
      order_id: order.id,
      product_name: item.product_name,
      quantity: item.quantity,
      unit_price: item.unit_price,
      subtotal: item.subtotal,
      total: item.total,
      selected_options: item.selected_options || {},
    }));

    const { error: itemsError } = await admin
      .from("order_items")
      .insert(items);

    if (itemsError) {
      return NextResponse.json({ error: itemsError.message }, { status: 500 });
    }

    const correlationId = request.headers.get("x-correlation-id") || crypto.randomUUID();
    await eventDispatcher.dispatch(
      createEventEnvelope({
        type: "OrderPlaced",
        source: "orders",
        correlationId,
        payload: {
          orderId: order.id,
          orderNumber: order.order_number,
          storeId: order.store_id,
          totalAmount: order.total_amount,
          status: order.status,
          channel: order.channel,
        },
      })
    );

    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
