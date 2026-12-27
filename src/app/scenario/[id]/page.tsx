import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Database } from "lucide-react";
import { getScenarioById, isDatabaseConfigured } from "@/lib/db";
import { EstimateResultsView } from "@/components/EstimateResultsView";
import { ShareScenarioActions } from "@/components/ShareScenarioActions";
import { formatNumber } from "@/lib/cloudwise/format";

export const dynamic = "force-dynamic";

interface ScenarioPageProps {
  params: Promise<{ id: string }>;
}

export default async function ScenarioPage({ params }: ScenarioPageProps) {
  const { id } = await params;

  if (!isDatabaseConfigured()) {
    return (
      <div className="max-w-2xl mx-auto rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-900 space-y-2">
        <div className="flex items-center gap-2 font-bold">
          <Database className="h-5 w-5" />
          Database Not Configured
        </div>
        <p className="text-sm">
          Set <code>DATABASE_URL</code> in environment variables to load saved
          scenario <code>/scenario/{id}</code> from PostgreSQL.
        </p>
      </div>
    );
  }

  const scenario = await getScenarioById(id);
  if (!scenario) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="space-y-1.5">
          <Link
            href="/scenarios"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-800 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Saved Scenarios
          </Link>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            {scenario.name}
          </h1>
          {scenario.description && (
            <p className="text-sm text-slate-600 max-w-2xl">
              {scenario.description}
            </p>
          )}
          <div className="flex flex-wrap gap-2 text-xs text-slate-500 pt-1">
            <span className="font-mono bg-slate-100 px-2 py-0.5 rounded">
              ID: {scenario.id}
            </span>
            <span>
              Users: <strong>{formatNumber(scenario.workload.users)}</strong>
            </span>
            <span>
              Storage: <strong>{scenario.workload.storageGb} GB</strong>
            </span>
            <span>
              Egress: <strong>{scenario.workload.dataOutGb} GB/mo</strong>
            </span>
            <span>
              OS Control:{" "}
              <strong>{scenario.workload.needsOsControl ? "Yes" : "No"}</strong>
            </span>
            <span>
              On-Campus:{" "}
              <strong>
                {scenario.workload.dataMustStayOnCampus ? "Yes" : "No"}
              </strong>
            </span>
            <span>
              Saved {new Date(scenario.createdAt).toLocaleString("en-IN")}
            </span>
          </div>
        </div>

        <ShareScenarioActions id={scenario.id} />
      </div>

      <EstimateResultsView
        estimate={scenario.estimate}
        scenarioName={scenario.name}
      />
    </div>
  );
}
