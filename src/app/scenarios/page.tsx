import Link from "next/link";
import { Plus, Scale } from "lucide-react";
import { isDatabaseConfigured, listScenarios, type SavedScenarioRecord } from "@/lib/db";
import { ScenariosListClient } from "@/components/ScenariosListClient";

export const dynamic = "force-dynamic";

export default async function ScenariosPage() {
  const dbConfigured = isDatabaseConfigured();
  let scenarios: SavedScenarioRecord[] = [];
  let dbError: string | undefined;

  if (dbConfigured) {
    try {
      scenarios = await listScenarios(100);
    } catch (err) {
      console.error("Failed to list scenarios:", err);
      dbError = "Could not connect to PostgreSQL to load saved scenarios.";
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Saved Scenarios
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Stored in cloud PostgreSQL. Every scenario has a permanent shareable
            URL (<code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">/scenario/&#123;id&#125;</code>).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/compare"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Scale className="h-4 w-4" />
            Compare Two
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 text-white px-4 py-2 text-sm font-semibold hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" />
            New Estimate
          </Link>
        </div>
      </div>

      <ScenariosListClient
        initialScenarios={scenarios}
        dbConfigured={dbConfigured}
        dbError={dbError}
      />
    </div>
  );
}
