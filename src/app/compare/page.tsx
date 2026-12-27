import { isDatabaseConfigured, listScenarios, type SavedScenarioRecord } from "@/lib/db";
import { CompareClient } from "@/components/CompareClient";

export const dynamic = "force-dynamic";

interface ComparePageProps {
  searchParams: Promise<{ a?: string; b?: string }>;
}

export default async function ComparePage({ searchParams }: ComparePageProps) {
  const { a, b } = await searchParams;
  const dbConfigured = isDatabaseConfigured();
  let scenarios: SavedScenarioRecord[] = [];

  if (dbConfigured) {
    try {
      scenarios = await listScenarios(100);
    } catch (err) {
      console.error("Failed to fetch scenarios for comparison:", err);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          Side-by-Side Scenario Comparison
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Compare recommendations, 30-day costs, mixed plans, elasticity waste,
          SLA breaches, and break-even timelines between any two saved
          scenarios.
        </p>
      </div>

      <CompareClient
        scenarios={scenarios}
        dbConfigured={dbConfigured}
        initialA={a}
        initialB={b}
      />
    </div>
  );
}
