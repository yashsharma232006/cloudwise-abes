"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { Database, ArrowRight } from "lucide-react";
import type { SavedScenarioRecord } from "@/lib/db";
import { formatInr, formatInrCompact, formatNumber } from "@/lib/cloudwise/format";

interface CompareClientProps {
  scenarios: SavedScenarioRecord[];
  dbConfigured: boolean;
  initialA?: string;
  initialB?: string;
}

export function CompareClient({
  scenarios,
  dbConfigured,
  initialA,
  initialB,
}: CompareClientProps) {
  const defaultA =
    scenarios.find((s) => s.id === initialA)?.id || scenarios[0]?.id || "";
  const defaultB =
    scenarios.find((s) => s.id === initialB && s.id !== defaultA)?.id ||
    scenarios.find((s) => s.id !== defaultA)?.id ||
    defaultA;

  const [idA, setIdA] = useState(defaultA);
  const [idB, setIdB] = useState(defaultB);

  const scenarioA = useMemo(
    () => scenarios.find((s) => s.id === idA),
    [scenarios, idA]
  );
  const scenarioB = useMemo(
    () => scenarios.find((s) => s.id === idB),
    [scenarios, idB]
  );

  if (!dbConfigured) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-900 space-y-2">
        <div className="flex items-center gap-2 font-bold">
          <Database className="h-5 w-5" />
          PostgreSQL Database Not Configured
        </div>
        <p className="text-sm">
          Connect a free Neon or Supabase PostgreSQL database via{" "}
          <code>DATABASE_URL</code> to save and compare scenarios side by side.
        </p>
      </div>
    );
  }

  if (scenarios.length < 2) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-3">
        <p className="text-slate-600 text-sm">
          You need at least <strong>2 saved scenarios</strong> in PostgreSQL to
          run a side-by-side comparison (currently {scenarios.length}).
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 text-white px-4 py-2 text-sm font-semibold hover:bg-blue-800"
        >
          Create &amp; Save Scenarios
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  if (!scenarioA || !scenarioB) return null;

  const chartData = [
    {
      metric: "On-Demand IaaS",
      [scenarioA.name]: Math.round(
        scenarioA.estimate.costs.bestIaasOnDemand.totalInr
      ),
      [scenarioB.name]: Math.round(
        scenarioB.estimate.costs.bestIaasOnDemand.totalInr
      ),
    },
    {
      metric: "Reserved IaaS",
      [scenarioA.name]: Math.round(
        scenarioA.estimate.costs.bestIaasReserved.totalInr
      ),
      [scenarioB.name]: Math.round(
        scenarioB.estimate.costs.bestIaasReserved.totalInr
      ),
    },
    {
      metric: "PaaS",
      [scenarioA.name]: Math.round(scenarioA.estimate.costs.paas.totalInr),
      [scenarioB.name]: Math.round(scenarioB.estimate.costs.paas.totalInr),
    },
    {
      metric: "SaaS",
      [scenarioA.name]: Math.round(scenarioA.estimate.costs.saas.totalInr),
      [scenarioB.name]: Math.round(scenarioB.estimate.costs.saas.totalInr),
    },
    {
      metric: "On-Premise",
      [scenarioA.name]: Math.round(scenarioA.estimate.costs.onPremise.totalInr),
      [scenarioB.name]: Math.round(scenarioB.estimate.costs.onPremise.totalInr),
    },
    {
      metric: "Mixed Plan",
      [scenarioA.name]: Math.round(
        scenarioA.estimate.costs.mixedPlan.totalMonthlyInr
      ),
      [scenarioB.name]: Math.round(
        scenarioB.estimate.costs.mixedPlan.totalMonthlyInr
      ),
    },
  ];

  const rows: Array<{
    label: string;
    a: string;
    b: string;
    delta?: string;
  }> = [
    {
      label: "Service Model",
      a: scenarioA.estimate.recommendation.serviceModel,
      b: scenarioB.estimate.recommendation.serviceModel,
    },
    {
      label: "Deployment Model",
      a: scenarioA.estimate.recommendation.deploymentModel,
      b: scenarioB.estimate.recommendation.deploymentModel,
    },
    {
      label: "Users",
      a: formatNumber(scenarioA.workload.users),
      b: formatNumber(scenarioB.workload.users),
      delta: `${scenarioB.workload.users - scenarioA.workload.users >= 0 ? "+" : ""}${formatNumber(
        scenarioB.workload.users - scenarioA.workload.users
      )}`,
    },
    {
      label: "Peak Traffic (req/s)",
      a: `${scenarioA.estimate.recommendation.workloadStats.peakRps} req/s`,
      b: `${scenarioB.estimate.recommendation.workloadStats.peakRps} req/s`,
      delta: `${
        scenarioB.estimate.recommendation.workloadStats.peakRps -
          scenarioA.estimate.recommendation.workloadStats.peakRps >=
        0
          ? "+"
          : ""
      }${
        scenarioB.estimate.recommendation.workloadStats.peakRps -
        scenarioA.estimate.recommendation.workloadStats.peakRps
      } req/s`,
    },
    {
      label: "Storage / Egress (GB)",
      a: `${scenarioA.workload.storageGb} / ${scenarioA.workload.dataOutGb}`,
      b: `${scenarioB.workload.storageGb} / ${scenarioB.workload.dataOutGb}`,
    },
    {
      label: "OS Control / Campus Data",
      a: `${scenarioA.workload.needsOsControl ? "Yes" : "No"} / ${
        scenarioA.workload.dataMustStayOnCampus ? "Yes" : "No"
      }`,
      b: `${scenarioB.workload.needsOsControl ? "Yes" : "No"} / ${
        scenarioB.workload.dataMustStayOnCampus ? "Yes" : "No"
      }`,
    },
    {
      label: "Lowest Monthly Cost",
      a: `${formatInr(
        scenarioA.estimate.costs.cheapestOption.totalInr
      )} (${scenarioA.estimate.costs.cheapestOption.shortName})`,
      b: `${formatInr(
        scenarioB.estimate.costs.cheapestOption.totalInr
      )} (${scenarioB.estimate.costs.cheapestOption.shortName})`,
      delta: formatInr(
        scenarioB.estimate.costs.cheapestOption.totalInr -
          scenarioA.estimate.costs.cheapestOption.totalInr
      ),
    },
    {
      label: "Mixed Plan Optimal Monthly",
      a: formatInr(scenarioA.estimate.costs.mixedPlan.totalMonthlyInr),
      b: formatInr(scenarioB.estimate.costs.mixedPlan.totalMonthlyInr),
      delta: formatInr(
        scenarioB.estimate.costs.mixedPlan.totalMonthlyInr -
          scenarioA.estimate.costs.mixedPlan.totalMonthlyInr
      ),
    },
    {
      label: "Over-Provisioning Waste",
      a: `${scenarioA.estimate.simulation.overProvisioningWastePct}%`,
      b: `${scenarioB.estimate.simulation.overProvisioningWastePct}%`,
    },
    {
      label: "Elasticity Monthly Savings",
      a: formatInr(scenarioA.estimate.simulation.monthlySavingsInr),
      b: formatInr(scenarioB.estimate.simulation.monthlySavingsInr),
    },
    {
      label: "SLA Breach Hours (1h delay)",
      a: `${scenarioA.estimate.simulation.slaBreachCount} hr(s)`,
      b: `${scenarioB.estimate.simulation.slaBreachCount} hr(s)`,
    },
    {
      label: "On-Prem Break-Even",
      a: scenarioA.estimate.costs.breakEven.breakEvenVsCheapestCloudMonth
        ? `Month ${scenarioA.estimate.costs.breakEven.breakEvenVsCheapestCloudMonth}`
        : "> 48 months",
      b: scenarioB.estimate.costs.breakEven.breakEvenVsCheapestCloudMonth
        ? `Month ${scenarioB.estimate.costs.breakEven.breakEvenVsCheapestCloudMonth}`
        : "> 48 months",
    },
  ];

  // Ensure Recharts keys are distinct if user selects the same scenario twice
  const keyA =
    scenarioA.id === scenarioB.id ? `${scenarioA.name} (A)` : scenarioA.name;
  const keyB =
    scenarioA.id === scenarioB.id ? `${scenarioB.name} (B)` : scenarioB.name;

  const safeChartData = chartData.map((row) => ({
    metric: row.metric,
    [keyA]: row[scenarioA.name],
    [keyB]: row[scenarioB.name],
  }));

  return (
    <div className="space-y-6">
      {/* Selector row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-blue-900 mb-1.5">
            Scenario A
          </label>
          <select
            value={idA}
            onChange={(e) => setIdA(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            {scenarios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} — {formatInr(s.estimate.costs.cheapestOption.totalInr)}
                /mo
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-emerald-800 mb-1.5">
            Scenario B
          </label>
          <select
            value={idB}
            onChange={(e) => setIdB(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          >
            {scenarios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} — {formatInr(s.estimate.costs.cheapestOption.totalInr)}
                /mo
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Grouped Bar Chart */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-bold text-slate-900">
          Monthly Cost Comparison Across Models
        </h2>
        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={safeChartData}
              margin={{ top: 10, right: 16, left: 4, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="metric" tick={{ fontSize: 11, fill: "#334155" }} />
              <YAxis
                tick={{ fontSize: 11, fill: "#475569" }}
                tickFormatter={(v) => formatInrCompact(Number(v))}
              />
              <Tooltip
                formatter={(v: number, name: string) => [formatInr(v), name]}
                contentStyle={{
                  borderRadius: "10px",
                  borderColor: "#cbd5e1",
                  fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar dataKey={keyA} fill="#1e3a8a" radius={[5, 5, 0, 0]} />
              <Bar dataKey={keyB} fill="#059669" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Side-by-side table */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-600">
              <tr>
                <th className="py-3 px-4 font-semibold">Metric</th>
                <th className="py-3 px-4 font-semibold text-blue-900">
                  {scenarioA.name}
                </th>
                <th className="py-3 px-4 font-semibold text-emerald-800">
                  {scenarioB.name}
                </th>
                <th className="py-3 px-4 font-semibold text-right">
                  Diff (B − A)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => (
                <tr key={row.label} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-medium text-slate-700">
                    {row.label}
                  </td>
                  <td className="py-3 px-4 tabular-nums text-slate-900 font-semibold">
                    {row.a}
                  </td>
                  <td className="py-3 px-4 tabular-nums text-slate-900 font-semibold">
                    {row.b}
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums text-xs text-slate-500 font-mono">
                    {row.delta || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
