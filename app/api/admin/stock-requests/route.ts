///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { adminStockRequestsService } from "@/lib/services/adminStockRequestsService";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/check-access";

export async function GET() {
  try {
    const requests = await adminStockRequestsService.listRequests();
    return NextResponse.json({ requests });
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
