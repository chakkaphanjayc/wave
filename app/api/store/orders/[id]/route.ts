///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { storeOrdersService } from "@/lib/services/storeOrdersService";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/check-access";
import { createEventEnvelope, eventDispatcher } from "@/lib/platform/eventDispatcher";

export async function PATCH(
  request: Request,
  context: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const storeId = body?.storeId as string | undefined;
    const status = body?.status as string | undefined;

    if (!storeId || !status) {
      return NextResponse.json(
        { error: "storeId and status are required" },
        { status: 400 }
      );
    }

    const updated = await storeOrdersService.updateOrderStatus({
      storeId,
      orderId: context.params.id,
      status,
      readyAt: body.readyAt ?? undefined,
      completedAt: body.completedAt ?? undefined,
    });

    if (!updated) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const correlationId = request.headers.get("x-correlation-id") || crypto.randomUUID();
    await eventDispatcher.dispatch(
      createEventEnvelope({
        type: "OrderStatusChanged",
        source: "orders",
        correlationId,
        payload: {
          orderId: updated.id,
          orderNumber: updated.order_number,
          toStatus: updated.status,
        },
      })
    );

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
