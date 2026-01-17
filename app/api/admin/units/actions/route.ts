///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { adminUnitsService } from "@/lib/services/adminUnitsService";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/check-access";

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    const action = payload?.action as string | undefined;

    if (!action) {
      return NextResponse.json({ error: "action is required" }, { status: 400 });
    }

    switch (action) {
      case "unit.create": {
        await adminUnitsService.createUnit(payload.data);
        return NextResponse.json({ ok: true }, { status: 201 });
      }
      case "unit.update": {
        await adminUnitsService.updateUnit(payload.id, payload.data);
        return NextResponse.json({ ok: true });
      }
      case "unit.delete": {
        await adminUnitsService.deleteUnit(payload.id);
        return NextResponse.json({ ok: true });
      }
      case "unit.toggle": {
        await adminUnitsService.updateUnit(payload.id, { is_active: payload.is_active });
        return NextResponse.json({ ok: true });
      }
      case "conversion.create": {
        await adminUnitsService.createConversion(payload.data);
        return NextResponse.json({ ok: true }, { status: 201 });
      }
      case "conversion.update": {
        await adminUnitsService.updateConversion(payload.id, payload.data);
        return NextResponse.json({ ok: true });
      }
      case "conversion.delete": {
        await adminUnitsService.deleteConversion(payload.id);
        return NextResponse.json({ ok: true });
      }
      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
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
