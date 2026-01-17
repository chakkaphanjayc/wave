///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { authService } from "@/lib/services/authService";

export async function GET() {
  const user = await authService.getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json({ user });
}
