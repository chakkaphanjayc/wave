///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { ordersService } from "@/lib/services/ordersService";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/check-access";
import { createEventEnvelope, eventDispatcher } from "@/lib/platform/eventDispatcher";

export async function GET(
  _request: Request,
  context: { params: { id: string } }
) {
  try {
    const order = await ordersService.getOrderById(context.params.id);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    return NextResponse.json({ order });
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

export async function PATCH(
  request: Request,
  context: { params: { id: string } }
) {
  try {
    const existing = await ordersService.getOrderById(context.params.id);
    if (!existing) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const payload = await request.json();
    const updated = await ordersService.updateOrder(context.params.id, payload);

    if (payload?.status && payload.status !== existing.status) {
      const correlationId = request.headers.get("x-correlation-id") || crypto.randomUUID();
      await eventDispatcher.dispatch(
        createEventEnvelope({
          type: "OrderStatusChanged",
          source: "orders",
          correlationId,
          payload: {
            orderId: updated.id,
            orderNumber: updated.order_number,
            fromStatus: existing.status,
            toStatus: updated.status,
          },
        })
      );
    }

    return NextResponse.json({ order: updated });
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

export async function DELETE(
  _request: Request,
  context: { params: { id: string } }
) {
  try {
    await ordersService.deleteOrder(context.params.id);
    return NextResponse.json({ ok: true });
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
