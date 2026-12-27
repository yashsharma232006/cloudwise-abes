import { NextResponse } from "next/server";
import { PROJECT_METADATA } from "@/config/abesCloud";

export const dynamic = "force-dynamic";

export async function GET() {
  const rollNo = process.env.ROLL_NO?.trim() || PROJECT_METADATA.defaultRollNo;
  const rawCommit =
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.GIT_COMMIT_SHA ||
    process.env.NEXT_PUBLIC_GIT_COMMIT_SHA;
  const commit = rawCommit ? rawCommit.trim().slice(0, 7) : "local-dev";

  return NextResponse.json(
    {
      roll_no: rollNo,
      problem: PROJECT_METADATA.problemNumber,
      commit,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
