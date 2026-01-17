///-----------------------------------------------------------------
///   Author : JayC
///   Date   : 2026-01-16
///-----------------------------------------------------------------

import { NextResponse } from "next/server";
import { userService, type UserRole } from "@/lib/services/userService";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/check-access";
import type { PermissionsStructure } from "@/lib/auth/permissions";

interface UpdateRoleRequestBody {
  role: UserRole;
  permissions?: PermissionsStructure | null;
  storeId?: string | null;
}

const ROLE_VALUES: UserRole[] = ["super_admin", "manager", "staff"];

export async function PATCH(
  request: Request,
  context: { params: { id: string } }
) {
  try {
    const body = (await request.json()) as UpdateRoleRequestBody;

    if (!body?.role || !ROLE_VALUES.includes(body.role)) {
      return NextResponse.json(
        { error: "Invalid role" },
        { status: 400 }
      );
    }

    const updated = await userService.updateUserRole(
      context.params.id,
      body.role,
      body.permissions ?? null,
      body.storeId
    );

    return NextResponse.json({ user: updated });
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
