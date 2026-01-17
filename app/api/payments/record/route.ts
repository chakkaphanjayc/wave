///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { paymentsService } from "@/lib/services/paymentsService";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/check-access";
import { createEventEnvelope, eventDispatcher } from "@/lib/platform/eventDispatcher";

interface RecordPaymentRequestBody {
  supplierId: string;
  paymentDate: string;
  amount: number;
  method: string;
  reference?: string | null;
  allocations: Array<{ invoice_id: string; amount: number }>;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as RecordPaymentRequestBody;

    if (!body?.supplierId || !body?.paymentDate || !body?.amount || !body?.method) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const payment = await paymentsService.recordPaymentWithAllocations({
      supplierId: body.supplierId,
      paymentDate: body.paymentDate,
      amount: body.amount,
      method: body.method,
      reference: body.reference ?? null,
      allocations: body.allocations || [],
    });

    const correlationId = request.headers.get("x-correlation-id") || crypto.randomUUID();
    await eventDispatcher.dispatch(
      createEventEnvelope({
        type: "PaymentRecorded",
        source: "payments",
        correlationId,
        payload: {
          paymentId: payment.id,
          paymentNo: payment.payment_no,
          amount: payment.amount,
          method: payment.method,
          reference: payment.reference,
        },
      })
    );

    for (const alloc of body.allocations || []) {
      await eventDispatcher.dispatch(
        createEventEnvelope({
          type: "PaymentAllocated",
          source: "payments",
          correlationId,
          payload: {
            paymentId: payment.id,
            invoiceId: alloc.invoice_id,
            amount: alloc.amount,
          },
        })
      );
    }

    return NextResponse.json({ payment }, { status: 201 });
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
