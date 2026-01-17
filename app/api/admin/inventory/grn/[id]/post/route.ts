///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { adminInventoryGrnService } from "@/lib/services/adminInventoryGrnService";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/check-access";

export async function POST(_: Request, context: { params: { id: string } }) {
  try {
    const { id } = context.params;
    const result = await adminInventoryGrnService.postGrn(id);
    return NextResponse.json({ result });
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
