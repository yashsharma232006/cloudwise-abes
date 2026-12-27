import { NextResponse } from "next/server";
import { getCurrentSessionUser, isAuthConfigured } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentSessionUser();
  return NextResponse.json({
    configured: isAuthConfigured(),
    authenticated: Boolean(user),
    user,
  });
}
