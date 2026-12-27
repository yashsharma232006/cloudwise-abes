import { NextResponse } from "next/server";
import { parsePromptSchema } from "@/lib/cloudwise/schema";
import { parseWorkloadFromEnglish } from "@/lib/cloudwise/nlParser";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = parsePromptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Invalid description.",
      },
      { status: 400 }
    );
  }

  const result = await parseWorkloadFromEnglish(parsed.data.prompt);
  return NextResponse.json(result, { status: 200 });
}
