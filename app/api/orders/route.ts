///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { ordersService } from "@/lib/services/ordersService";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/check-access";
import { createEventEnvelope, eventDispatcher } from "@/lib/platform/eventDispatcher";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const status = url.searchParams.get("status");
    const statusesParam = url.searchParams.get("statuses");
    const storeId = url.searchParams.get("storeId");
    const search = url.searchParams.get("search");
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    const limitParam = url.searchParams.get("limit");
    const offsetParam = url.searchParams.get("offset");

    const limit = limitParam ? Number(limitParam) : null;
    const offset = offsetParam ? Number(offsetParam) : null;

    const statuses = statusesParam
      ? statusesParam.split(",").map(s => s.trim()).filter(Boolean)
      : null;

    const orders = await ordersService.listOrders({
      status,
      statuses,
      storeId,
      from,
      to,
      search,
      limit,
      offset,
    });

    return NextResponse.json({ orders });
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

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    const created = await ordersService.createOrder(payload);

    const correlationId = request.headers.get("x-correlation-id") || crypto.randomUUID();
    await eventDispatcher.dispatch(
      createEventEnvelope({
        type: "OrderPlaced",
        source: "orders",
        correlationId,
        payload: {
          orderId: created.id,
          orderNumber: created.order_number,
          storeId: created.store_id,
          totalAmount: created.total_amount,
          status: created.status,
          channel: created.channel,
        },
      })
    );

    return NextResponse.json({ order: created }, { status: 201 });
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
