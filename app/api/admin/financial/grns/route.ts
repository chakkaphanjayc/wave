///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { adminFinancialService } from "@/lib/services/adminFinancialService";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/check-access";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const grns = await adminFinancialService.listGrnSummary({
      from: url.searchParams.get("from"),
      to: url.searchParams.get("to"),
      supplierId: url.searchParams.get("supplierId"),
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
