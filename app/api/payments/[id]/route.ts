///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { paymentsService } from "@/lib/services/paymentsService";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/check-access";
import { createEventEnvelope, eventDispatcher } from "@/lib/platform/eventDispatcher";

export async function GET(
  _request: Request,
  context: { params: { id: string } }
) {
  try {
    const payment = await paymentsService.getPaymentById(context.params.id);
    if (!payment) {
      return NextResponse.json({ error: "Payment not found" }, { status: 404 });
    }
    return NextResponse.json({ payment });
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
    const payload = await request.json();
    const updated = await paymentsService.updatePayment(context.params.id, payload);

    const correlationId = request.headers.get("x-correlation-id") || crypto.randomUUID();
    await eventDispatcher.dispatch(
      createEventEnvelope({
        type: "PaymentVoided",
        source: "payments",
        correlationId,
        payload: {
          paymentId: updated.id,
          paymentNo: updated.payment_no,
          reason: payload?.reason || "updated",
        },
      })
    );

    return NextResponse.json({ payment: updated });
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
