import { NextResponse } from "next/server";
import {
  deleteScenarioById,
  getScenarioById,
  isDatabaseConfigured,
} from "@/lib/db";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "Cloud database is not configured. Set DATABASE_URL in environment variables.",
        code: "DATABASE_UNCONFIGURED",
      },
      { status: 503 }
    );
  }

  const { id } = await context.params;
  if (!id || id.length > 64) {
    return NextResponse.json(
      { error: "Invalid scenario ID." },
      { status: 400 }
    );
  }

  try {
    const scenario = await getScenarioById(id);
    if (!scenario) {
      return NextResponse.json(
        { error: `Scenario "${id}" was not found.` },
        { status: 404 }
      );
    }
    return NextResponse.json({ scenario }, { status: 200 });
  } catch (err) {
    console.error(`GET /api/scenarios/${id} failed:`, err);
    return NextResponse.json(
      { error: "Failed to retrieve scenario from PostgreSQL." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Cloud database is not configured." },
      { status: 503 }
    );
  }

  const { id } = await context.params;
  try {
    const deleted = await deleteScenarioById(id);
    if (!deleted) {
      return NextResponse.json(
        { error: `Scenario "${id}" was not found.` },
        { status: 404 }
      );
    }
    return NextResponse.json({ deleted: true, id }, { status: 200 });
  } catch (err) {
    console.error(`DELETE /api/scenarios/${id} failed:`, err);
    return NextResponse.json(
      { error: "Failed to delete scenario." },
      { status: 500 }
    );
  }
}
