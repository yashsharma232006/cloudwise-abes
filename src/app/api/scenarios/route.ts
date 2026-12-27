import crypto from "crypto";
import { NextResponse } from "next/server";
import { saveScenarioSchema } from "@/lib/cloudwise/schema";
import { runCloudWiseEstimate } from "@/lib/cloudwise/engine";
import {
  insertScenario,
  isDatabaseConfigured,
  listScenarios,
} from "@/lib/db";
import { getCurrentSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

function generateShortId(): string {
  return crypto.randomBytes(5).toString("base64url").replace(/[_-]/g, "x").slice(0, 8);
}

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "Cloud database is not configured. Set DATABASE_URL (Neon or Supabase Postgres) in environment variables.",
        code: "DATABASE_UNCONFIGURED",
      },
      { status: 503 }
    );
  }

  try {
    const scenarios = await listScenarios(100);
    return NextResponse.json({ scenarios }, { status: 200 });
  } catch (err) {
    console.error("GET /api/scenarios failed:", err);
    return NextResponse.json(
      { error: "Could not load saved scenarios from PostgreSQL." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "Cloud database is not configured. Set DATABASE_URL (Neon or Supabase Postgres) in environment variables to save shareable scenarios.",
        code: "DATABASE_UNCONFIGURED",
      },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = saveScenarioSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid scenario input.",
        details: parsed.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 }
    );
  }

  try {
    const estimate = runCloudWiseEstimate(parsed.data.workload);
    const sessionUser = await getCurrentSessionUser();
    const id = generateShortId();

    const saved = await insertScenario({
      id,
      name: parsed.data.name,
      description: parsed.data.description,
      workload: parsed.data.workload,
      estimate,
      createdBy: sessionUser?.email || "guest",
    });

    return NextResponse.json(
      {
        scenario: saved,
        shareUrl: `/scenario/${saved.id}`,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/scenarios failed:", err);
    return NextResponse.json(
      { error: "Failed to save scenario to PostgreSQL." },
      { status: 500 }
    );
  }
}
