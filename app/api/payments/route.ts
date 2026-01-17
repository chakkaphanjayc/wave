///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { paymentsService } from "@/lib/services/paymentsService";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/check-access";
import { createEventEnvelope, eventDispatcher } from "@/lib/platform/eventDispatcher";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    const supplierId = url.searchParams.get("supplierId");
    const limitParam = url.searchParams.get("limit");
    const offsetParam = url.searchParams.get("offset");

    const limit = limitParam ? Number(limitParam) : null;
    const offset = offsetParam ? Number(offsetParam) : null;

    const payments = await paymentsService.listPayments({
      from,
      to,
      supplierId,
      limit,
      offset,
    });

    return NextResponse.json({ payments });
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
    const created = await paymentsService.createPayment(payload);

    const correlationId = request.headers.get("x-correlation-id") || crypto.randomUUID();
    await eventDispatcher.dispatch(
      createEventEnvelope({
        type: "PaymentRecorded",
        source: "payments",
        correlationId,
        payload: {
          paymentId: created.id,
          paymentNo: created.payment_no,
          amount: created.amount,
          method: created.method,
          reference: created.reference,
        },
      })
    );

    return NextResponse.json({ payment: created }, { status: 201 });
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
