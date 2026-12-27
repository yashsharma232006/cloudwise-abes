import { NextResponse } from "next/server";
import { workloadSchema } from "@/lib/cloudwise/schema";
import { runCloudWiseEstimate } from "@/lib/cloudwise/engine";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        error: "Invalid JSON request body.",
        hint: "Send Content-Type: application/json with users, trafficCurve (24 numbers), storageGb, dataOutGb, needsOsControl, and dataMustStayOnCampus.",
      },
      { status: 400 }
    );
  }

  const parsed = workloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Workload validation failed.",
        details: parsed.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 }
    );
  }

  const estimate = runCloudWiseEstimate(parsed.data);
  return NextResponse.json(estimate, { status: 200 });
}

export async function GET() {
  return NextResponse.json({
    endpoint: "POST /api/estimate",
    description:
      "Accepts a workload JSON payload and returns service/deployment recommendation, 30-day ABES Cloud cost breakdown, 24-hour elasticity simulation, optimal mixed plan, and 48-month break-even analysis.",
    exampleBody: {
      users: 800,
      trafficCurve: [
        10, 8, 5, 5, 8, 15, 35, 80, 190, 290, 320, 280,
        210, 270, 310, 295, 220, 120, 80, 65, 55, 40, 25, 15,
      ],
      storageGb: 500,
      dataOutGb: 1200,
      needsOsControl: false,
      dataMustStayOnCampus: true,
    },
  });
}
