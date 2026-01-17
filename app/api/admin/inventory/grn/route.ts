///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { adminInventoryGrnService } from "@/lib/services/adminInventoryGrnService";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/check-access";
import type { CreateGRNRequest } from "@/types/inventory";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const status = url.searchParams.get("status");
    const grns = await adminInventoryGrnService.listGrns({
      status: status && status !== "ALL" ? status : null,
    });
    return NextResponse.json({ grns });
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
    const body = await request.json();
    const payload = normalizePayload(body);
    const grnId = await adminInventoryGrnService.createGrn(payload);
    return NextResponse.json({ grnId });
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

function normalizePayload(body: unknown): CreateGRNRequest {
  const data = (body ?? {}) as Record<string, unknown>;
  const lines = Array.isArray(data.lines) ? (data.lines as CreateGRNRequest["lines"]) : [];
  const additionalCosts = Array.isArray(data.additional_costs)
    ? (data.additional_costs as CreateGRNRequest["additional_costs"])
    : Array.isArray(data.costs)
      ? (data.costs as CreateGRNRequest["additional_costs"])
      : [];

  return {
    supplier_id: typeof data.supplier_id === "string" ? data.supplier_id : "",
    warehouse_id: typeof data.warehouse_id === "string" ? data.warehouse_id : "",
    received_at: typeof data.received_at === "string" ? data.received_at : "",
    price_includes_vat: Boolean(data.price_includes_vat),
    vat_rate: typeof data.vat_rate === "number" ? data.vat_rate : 0.07,
    free_qty_cost_policy: data.free_qty_cost_policy as CreateGRNRequest["free_qty_cost_policy"],
    supplier_invoice_no: typeof data.supplier_invoice_no === "string" ? data.supplier_invoice_no : undefined,
    purchase_order_no: typeof data.purchase_order_no === "string" ? data.purchase_order_no : undefined,
    notes: typeof data.notes === "string" ? data.notes : undefined,
    lines,
    additional_costs: additionalCosts,
  };
}
