"use client";

import React, { useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  LineChart,
  ReferenceLine,
} from "recharts";
import {
  CheckCircle2,
  AlertTriangle,
  TrendingDown,
  Server,
  ShieldCheck,
  Cpu,
  Layers,
  Sparkles,
  Download,
  Clock,
  Info,
  Zap,
} from "lucide-react";
import type { CloudWiseEstimate } from "@/lib/cloudwise/engine";
import {
  formatHourRange,
  formatInr,
  formatInrCompact,
  formatNumber,
} from "@/lib/cloudwise/format";
import { simulateElasticity } from "@/lib/cloudwise/simulator";
import { exportEstimateToPdf } from "@/lib/cloudwise/pdfExport";
import type { ComputeOptionId } from "@/config/abesCloud";

interface EstimateResultsViewProps {
  estimate: CloudWiseEstimate;
  scenarioName?: string;
  showPdfButton?: boolean;
  onSimulationOptionChange?: (optionId: ComputeOptionId) => void;
}

const SIM_OPTIONS: Array<{ id: ComputeOptionId; label: string }> = [
  { id: "iaas_small", label: "VM Small (100 req/s, ₹4/hr)" },
  { id: "iaas_medium", label: "VM Medium (200 req/s, ₹8/hr)" },
  { id: "iaas_large", label: "VM Large (400 req/s, ₹16/hr)" },
  { id: "paas", label: "PaaS App (150 req/s, ₹6/hr)" },
];

export function EstimateResultsView({
  estimate,
  scenarioName = "CloudWise Scenario",
  showPdfButton = true,
  onSimulationOptionChange,
}: EstimateResultsViewProps) {
  const [localSimOption, setLocalSimOption] = useState<ComputeOptionId>(
    estimate.simulation.optionId
  );
  const [showAllVmTiers, setShowAllVmTiers] = useState(false);

  // Sync if parent refreshes estimate with a different default option
  const activeSimOption = onSimulationOptionChange
    ? estimate.simulation.optionId
    : localSimOption;

  const activeSim =
    activeSimOption === estimate.simulation.optionId
      ? estimate.simulation
      : simulateElasticity(estimate.workload.trafficCurve, activeSimOption);

  const handleSimOptionChange = (next: ComputeOptionId) => {
    setLocalSimOption(next);
    if (onSimulationOptionChange) {
      onSimulationOptionChange(next);
    }
  };

  const { recommendation, costs } = estimate;

  const costChartData = costs.primaryComparison.map((row) => ({
    name: row.shortName,
    Compute: Math.round(row.computeInr),
    Storage: Math.round(row.storageInr),
    Transfer: Math.round(row.transferInr),
    Total: Math.round(row.totalInr),
  }));

  const simChartData = activeSim.hourlySeries.map((pt) => ({
    hour: pt.label,
    hourNum: pt.hour,
    rps: pt.rps,
    Needed: pt.neededInstances,
    Active: pt.activeInstances,
    FixedPeak: pt.fixedPeakInstances,
    slaBreach: pt.slaBreach,
    deficitInstances: pt.deficitInstances,
    deficitRps: pt.deficitRps,
  }));

  const mixedChartData = costs.mixedPlan.hourlyMix.map((pt) => ({
    hour: pt.label,
    ReservedBase: pt.reservedInstances,
    OnDemandBurst: pt.onDemandInstances,
    Needed: pt.neededInstances,
  }));

  const breakEvenChartData = costs.breakEven.series.map((pt) => ({
    month: `M${pt.month}`,
    monthNum: pt.month,
    "On-Premise": Math.round(pt.onPremiseCumulativeInr),
    "On-Demand IaaS": Math.round(pt.iaasOnDemandCumulativeInr),
    "Reserved IaaS": Math.round(pt.iaasReservedCumulativeInr),
    PaaS: Math.round(pt.paasCumulativeInr),
    SaaS: Math.round(pt.saasCumulativeInr),
    "Mixed Plan": Math.round(pt.mixedPlanCumulativeInr),
  }));

  const breachRows = activeSim.hourlySeries.filter((p) => p.slaBreach);

  return (
    <div className="space-y-6">
      {/* 1. Recommendation Banner */}
      <section className="rounded-2xl border border-blue-200 bg-gradient-to-br from-slate-900 via-blue-950 to-blue-900 text-white p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="space-y-3 flex-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-xs font-medium text-blue-100">
              <Sparkles className="h-3.5 w-3.5" />
              CloudWise Recommendation Engine
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-xl bg-white/10 border border-white/20 px-4 py-2.5">
                <div className="text-[11px] uppercase tracking-wider text-blue-200">
                  Service Model · Rule {recommendation.serviceRuleId}
                </div>
                <div className="text-2xl font-bold tracking-tight flex items-center gap-2 mt-0.5">
                  <Layers className="h-5 w-5 text-blue-300" />
                  {recommendation.serviceModel}
                </div>
              </div>
              <div className="rounded-xl bg-white/10 border border-white/20 px-4 py-2.5">
                <div className="text-[11px] uppercase tracking-wider text-blue-200">
                  Deployment Model · Rule {recommendation.deploymentRuleId}
                </div>
                <div className="text-2xl font-bold tracking-tight flex items-center gap-2 mt-0.5">
                  <ShieldCheck className="h-5 w-5 text-emerald-300" />
                  {recommendation.deploymentModel} Cloud
                </div>
              </div>
              <div className="rounded-xl bg-emerald-500/20 border border-emerald-400/30 px-4 py-2.5">
                <div className="text-[11px] uppercase tracking-wider text-emerald-200">
                  Lowest Monthly Cost
                </div>
                <div className="text-2xl font-bold tracking-tight tabular-nums text-emerald-100 mt-0.5">
                  {formatInr(costs.cheapestOption.totalInr)}
                </div>
                <div className="text-[11px] text-emerald-200">
                  {costs.cheapestOption.shortName}
                </div>
              </div>
            </div>
          </div>

          {showPdfButton && (
            <button
              type="button"
              onClick={() => exportEstimateToPdf(estimate, scenarioName)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white text-slate-900 px-4 py-2.5 text-sm font-semibold hover:bg-blue-50 transition-colors shrink-0 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Export PDF Report
            </button>
          )}
        </div>

        <ul className="mt-4 pt-4 border-t border-white/15 space-y-1.5 text-sm text-blue-100">
          {recommendation.reasons.map((reason, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0 mt-0.5" />
              <span>{reason}</span>
            </li>
          ))}
        </ul>

        <div className="mt-4 flex flex-wrap gap-3 text-xs text-blue-200">
          <span className="rounded-md bg-white/10 px-2.5 py-1 tabular-nums">
            Peak: <strong className="text-white">{formatNumber(recommendation.workloadStats.peakRps)} req/s</strong>
          </span>
          <span className="rounded-md bg-white/10 px-2.5 py-1 tabular-nums">
            Avg: <strong className="text-white">{formatNumber(recommendation.workloadStats.avgRps, 1)} req/s</strong>
          </span>
          <span className="rounded-md bg-white/10 px-2.5 py-1 tabular-nums">
            Peak/Avg Ratio: <strong className="text-white">{recommendation.workloadStats.peakToAvgRatio}×</strong>
          </span>
          <span className="rounded-md bg-white/10 px-2.5 py-1">
            Profile:{" "}
            <strong className="text-white">
              {recommendation.workloadStats.isBursty ? "Bursty / Elastic" : "Steady"}
            </strong>
          </span>
        </div>
      </section>

      {/* 2. Monthly Cost Comparison */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Monthly Cost Comparison (30-Day Month)
            </h2>
            <p className="text-xs text-slate-500">
              Compute, storage (₹2/GB-month), and egress transfer (₹5/GB) shown
              separately using the ABES Cloud rate card.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAllVmTiers((prev) => !prev)}
            className="self-start sm:self-auto text-xs font-semibold text-blue-800 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
          >
            {showAllVmTiers ? "Hide VM Tier Breakdown" : "Show All VM Sizes"}
          </button>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={costChartData}
              margin={{ top: 10, right: 16, left: 4, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#334155" }} />
              <YAxis
                tick={{ fontSize: 11, fill: "#475569" }}
                tickFormatter={(v) => formatInrCompact(Number(v))}
              />
              <Tooltip
                formatter={(val: number, name: string) => [formatInr(val), name]}
                contentStyle={{
                  borderRadius: "10px",
                  borderColor: "#cbd5e1",
                  fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar dataKey="Compute" stackId="a" fill="#1e3a8a" radius={[0, 0, 0, 0]} />
              <Bar dataKey="Storage" stackId="a" fill="#0d9488" radius={[0, 0, 0, 0]} />
              <Bar dataKey="Transfer" stackId="a" fill="#f59e0b" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-600">
              <tr>
                <th className="py-3 px-4 font-semibold">Option</th>
                <th className="py-3 px-3 font-semibold text-right">Peak Inst.</th>
                <th className="py-3 px-3 font-semibold text-right">Compute</th>
                <th className="py-3 px-3 font-semibold text-right">Storage</th>
                <th className="py-3 px-3 font-semibold text-right">Transfer</th>
                <th className="py-3 px-4 font-semibold text-right">Total / mo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {costs.primaryComparison.map((row) => (
                <tr
                  key={row.id}
                  className={
                    row.isOverallCheapest ? "bg-emerald-50/70" : "hover:bg-slate-50/70"
                  }
                >
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2 font-semibold text-slate-900">
                      <span>{row.name}</span>
                      {row.isOverallCheapest && (
                        <span className="inline-flex items-center rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide">
                          Lowest
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">{row.notes}</div>
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums text-slate-700">
                    {row.category === "saas" ? "Unlimited" : row.peakInstances}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums text-slate-800">
                    {formatInr(row.computeInr)}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums text-slate-600">
                    {formatInr(row.storageInr)}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums text-slate-600">
                    {formatInr(row.transferInr)}
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums font-bold text-slate-900">
                    {formatInr(row.totalInr)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {showAllVmTiers && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              All IaaS VM Sizes (On-Demand &amp; Reserved)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="text-slate-500 border-b border-slate-200">
                    <th className="py-2 pr-3">Tier</th>
                    <th className="py-2 px-2 text-right">Peak Inst.</th>
                    <th className="py-2 px-2 text-right">Inst-Hrs/mo</th>
                    <th className="py-2 px-2 text-right">Compute</th>
                    <th className="py-2 pl-2 text-right">Total/mo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70">
                  {[...costs.iaasOnDemandOptions, ...costs.iaasReservedOptions].map(
                    (opt) => (
                      <tr key={opt.id}>
                        <td className="py-2 pr-3 font-medium text-slate-800">
                          {opt.name}
                        </td>
                        <td className="py-2 px-2 text-right tabular-nums">
                          {opt.peakInstances}
                        </td>
                        <td className="py-2 px-2 text-right tabular-nums">
                          {formatNumber(opt.instanceHoursPerMonth)}
                        </td>
                        <td className="py-2 px-2 text-right tabular-nums">
                          {formatInr(opt.computeInr)}
                        </td>
                        <td className="py-2 pl-2 text-right tabular-nums font-semibold">
                          {formatInr(opt.totalInr)}
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* 3. 24-Hour Elasticity Simulator */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              24-Hour Elasticity Simulator
            </h2>
            <p className="text-xs text-slate-500">
              Target utilisation{" "}
              <strong>{Math.round(activeSim.targetUtilisation * 100)}%</strong> ·
              Min instances <strong>{activeSim.minInstances}</strong> · Scale-up
              delay <strong>{activeSim.scaleUpDelayHours} hr</strong>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label
              htmlFor="sim-option-select"
              className="text-xs font-medium text-slate-600 shrink-0"
            >
              Simulate:
            </label>
            <select
              id="sim-option-select"
              value={activeSimOption}
              onChange={(e) =>
                handleSimOptionChange(e.target.value as ComputeOptionId)
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              {SIM_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* KPI row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Server className="h-3.5 w-3.5" />
              Over-Provisioning Waste
            </div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
              {activeSim.overProvisioningWastePct}%
            </div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              {activeSim.totalFixedInstanceHoursPerDay -
                activeSim.totalNeededInstanceHoursPerDay}{" "}
              idle inst-hrs/day at peak
            </div>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
              <TrendingDown className="h-3.5 w-3.5" />
              Saved by Scaling
            </div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-emerald-900">
              {formatInr(activeSim.monthlySavingsInr)}
            </div>
            <div className="text-[11px] text-emerald-700 tabular-nums">
              {formatInr(activeSim.dailySavingsInr)}/day vs fixed peak
            </div>
          </div>

          <div
            className={`rounded-xl border p-3.5 ${
              activeSim.slaBreachCount > 0
                ? "border-rose-200 bg-rose-50/80"
                : "border-emerald-200 bg-emerald-50/50"
            }`}
          >
            <div
              className={`flex items-center gap-1.5 text-xs font-medium ${
                activeSim.slaBreachCount > 0
                  ? "text-rose-700"
                  : "text-emerald-700"
              }`}
            >
              {activeSim.slaBreachCount > 0 ? (
                <AlertTriangle className="h-3.5 w-3.5" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              SLA Breach Hours
            </div>
            <div
              className={`mt-1 text-2xl font-bold tabular-nums ${
                activeSim.slaBreachCount > 0
                  ? "text-rose-900"
                  : "text-emerald-900"
              }`}
            >
              {activeSim.slaBreachCount}
            </div>
            <div className="text-[11px] text-slate-600">
              {activeSim.slaBreachCount > 0
                ? "Caused by 1-hr scale-up delay"
                : "No capacity deficit"}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Cpu className="h-3.5 w-3.5" />
              Effective Capacity
            </div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
              {activeSim.effectiveCapacityPerInstanceRps}
            </div>
            <div className="text-[11px] text-slate-500">
              req/s per inst @70% ({activeSim.capacityRps} max)
            </div>
          </div>
        </div>

        {/* Chart */}
        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={simChartData}
              margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="hour"
                tick={{ fontSize: 11, fill: "#475569" }}
                interval={1}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: "#475569" }}
                label={{
                  value: "Instances",
                  angle: -90,
                  position: "insideLeft",
                  style: { fontSize: 11, fill: "#64748b" },
                }}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: "10px",
                  borderColor: "#cbd5e1",
                  fontSize: "12px",
                }}
                formatter={(value: number, name) => [
                  `${value} inst.`,
                  String(name) === "FixedPeak"
                    ? "Fixed for Peak"
                    : String(name) === "Active"
                    ? "Active (w/ 1h delay)"
                    : "Needed (ideal)",
                ]}
                labelFormatter={(label, payload) => {
                  const row = payload?.[0]?.payload as
                    | { rps?: number; slaBreach?: boolean }
                    | undefined;
                  if (!row) return String(label);
                  return `${label} · ${row.rps} req/s${
                    row.slaBreach ? " · SLA BREACH" : ""
                  }`;
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Area
                type="stepAfter"
                dataKey="Needed"
                name="Needed (ideal)"
                fill="#dbeafe"
                stroke="#2563eb"
                strokeWidth={2}
              />
              <Line
                type="stepAfter"
                dataKey="Active"
                name="Active (w/ 1h delay)"
                stroke="#e11d48"
                strokeWidth={2.5}
                dot={(props) => {
                  const { cx, cy, payload } = props;
                  if (!payload?.slaBreach || cx === undefined || cy === undefined) {
                    return <g key={`dot-${payload?.hour}`} />;
                  }
                  return (
                    <circle
                      key={`breach-${payload.hour}`}
                      cx={cx}
                      cy={cy}
                      r={5}
                      fill="#e11d48"
                      stroke="#ffffff"
                      strokeWidth={2}
                    />
                  );
                }}
              />
              <Line
                type="monotone"
                dataKey="FixedPeak"
                name="Fixed for Peak"
                stroke="#64748b"
                strokeDasharray="6 4"
                strokeWidth={2}
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {/* Assumption callout */}
        <p className="flex items-start gap-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-600">
          <Info className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
          <span>{activeSim.assumptionNote}</span>
        </p>

        {/* SLA Breach Hours list */}
        {breachRows.length > 0 ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-rose-900">
              <Clock className="h-4 w-4 text-rose-600" />
              SLA Breach Hours ({breachRows.length}) — Traffic Exceeded Active
              Capacity
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-rose-800 border-b border-rose-200">
                  <tr>
                    <th className="py-1.5 pr-3">Hour Window</th>
                    <th className="py-1.5 px-2 text-right">Traffic</th>
                    <th className="py-1.5 px-2 text-right">Needed</th>
                    <th className="py-1.5 px-2 text-right">Active</th>
                    <th className="py-1.5 px-2 text-right">Shortfall</th>
                    <th className="py-1.5 pl-2 text-right">Unserved req/s</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rose-200/60">
                  {breachRows.map((b) => (
                    <tr key={b.hour}>
                      <td className="py-1.5 pr-3 font-semibold text-rose-900 tabular-nums">
                        {formatHourRange(b.hour)}
                      </td>
                      <td className="py-1.5 px-2 text-right tabular-nums">
                        {b.rps} req/s
                      </td>
                      <td className="py-1.5 px-2 text-right tabular-nums">
                        {b.neededInstances}
                      </td>
                      <td className="py-1.5 px-2 text-right tabular-nums font-medium">
                        {b.activeInstances}
                      </td>
                      <td className="py-1.5 px-2 text-right tabular-nums font-bold text-rose-700">
                        -{b.deficitInstances} inst.
                      </td>
                      <td className="py-1.5 pl-2 text-right tabular-nums text-rose-700">
                        {b.deficitRps} req/s
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 px-4 py-3 text-sm text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            Zero SLA breaches on this traffic curve with {activeSim.optionName}.
          </div>
        )}
      </section>

      {/* 4. Bonus Features: Mixed Plan Optimizer & Break-Even Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Mixed Plan Optimizer */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                <Zap className="h-3 w-3" /> Bonus · Auto-Optimized
              </span>
              <h2 className="text-base font-bold text-slate-900 mt-1.5">
                Cheapest Mixed Plan (Reserved + On-Demand)
              </h2>
              <p className="text-xs text-slate-500">
                Searches every base reserved count across Small, Medium &amp;
                Large VMs.
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-indigo-50/70 border border-indigo-200 p-4 space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <div className="text-sm font-bold text-indigo-950">
                {costs.mixedPlan.vmName}
              </div>
              <div className="text-xl font-bold tabular-nums text-indigo-900">
                {formatInr(costs.mixedPlan.totalMonthlyInr)}
                <span className="text-xs font-medium text-indigo-600">/mo</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-indigo-900">
              <div className="bg-white/80 rounded-lg px-3 py-2 border border-indigo-100">
                <div className="text-[10px] uppercase text-indigo-600 font-semibold">
                  Reserved Base
                </div>
                <div className="font-bold tabular-nums text-sm">
                  {costs.mixedPlan.reservedBaseInstances} inst.
                </div>
                <div className="text-[11px] text-slate-500 tabular-nums">
                  {formatInr(costs.mixedPlan.reservedComputeInr)}/mo
                </div>
              </div>
              <div className="bg-white/80 rounded-lg px-3 py-2 border border-indigo-100">
                <div className="text-[10px] uppercase text-indigo-600 font-semibold">
                  Max On-Demand Burst
                </div>
                <div className="font-bold tabular-nums text-sm">
                  +{costs.mixedPlan.maxOnDemandBurstInstances} inst.
                </div>
                <div className="text-[11px] text-slate-500 tabular-nums">
                  {formatInr(costs.mixedPlan.onDemandComputeInr)}/mo
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs font-medium text-emerald-800">
              <span className="tabular-nums">
                Saves {formatInr(costs.mixedPlan.savingsVsPureOnDemandInr)} vs
                pure On-Demand
              </span>
              <span className="tabular-nums">
                Saves {formatInr(costs.mixedPlan.savingsVsPureReservedInr)} vs
                pure Reserved
              </span>
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={mixedChartData}
                margin={{ top: 6, right: 8, left: -10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="hour"
                  tick={{ fontSize: 10, fill: "#475569" }}
                  interval={3}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 10, fill: "#475569" }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "8px",
                    borderColor: "#cbd5e1",
                    fontSize: "11px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar
                  dataKey="ReservedBase"
                  name="Reserved Base"
                  stackId="mix"
                  fill="#4338ca"
                />
                <Bar
                  dataKey="OnDemandBurst"
                  name="On-Demand Burst"
                  stackId="mix"
                  fill="#f59e0b"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Break-Even Chart */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
              Bonus · 48-Month TCO
            </span>
            <h2 className="text-base font-bold text-slate-900 mt-1.5">
              On-Premise vs Cloud Break-Even Chart
            </h2>
            <p className="text-xs text-slate-500">
              {costs.breakEven.breakEvenVsCheapestCloudMonth ? (
                <>
                  On-premise ({costs.breakEven.onPremiseServers} server(s),{" "}
                  {formatInrCompact(costs.breakEven.onPremiseUpfrontCapexInr)}{" "}
                  upfront) becomes cheaper than{" "}
                  <strong>{costs.breakEven.cheapestCloudLabel}</strong> in{" "}
                  <strong className="text-amber-800">
                    Month {costs.breakEven.breakEvenVsCheapestCloudMonth}
                  </strong>
                  .
                </>
              ) : (
                <>
                  Over {costs.breakEven.horizonMonths} months,{" "}
                  <strong>{costs.breakEven.cheapestCloudLabel}</strong> stays
                  cheaper than on-premise ({costs.breakEven.onPremiseServers}{" "}
                  server(s),{" "}
                  {formatInrCompact(costs.breakEven.onPremiseUpfrontCapexInr)}{" "}
                  upfront).
                </>
              )}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2">
              <div className="text-[10px] text-slate-500">vs On-Demand</div>
              <div className="font-bold text-slate-900 tabular-nums">
                {costs.breakEven.breakEvenVsOnDemandMonth
                  ? `Month ${costs.breakEven.breakEvenVsOnDemandMonth}`
                  : "> 48 mo"}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2">
              <div className="text-[10px] text-slate-500">vs Reserved</div>
              <div className="font-bold text-slate-900 tabular-nums">
                {costs.breakEven.breakEvenVsReservedMonth
                  ? `Month ${costs.breakEven.breakEvenVsReservedMonth}`
                  : "> 48 mo"}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2">
              <div className="text-[10px] text-slate-500">vs PaaS</div>
              <div className="font-bold text-slate-900 tabular-nums">
                {costs.breakEven.breakEvenVsPaaSMonth
                  ? `Month ${costs.breakEven.breakEvenVsPaaSMonth}`
                  : "> 48 mo"}
              </div>
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={breakEvenChartData}
                margin={{ top: 6, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 10, fill: "#475569" }}
                  interval={5}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "#475569" }}
                  tickFormatter={(v) => formatInrCompact(Number(v))}
                />
                <Tooltip
                  formatter={(v: number, name: string) => [formatInr(v), name]}
                  contentStyle={{
                    borderRadius: "8px",
                    borderColor: "#cbd5e1",
                    fontSize: "11px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                {costs.breakEven.breakEvenVsCheapestCloudMonth && (
                  <ReferenceLine
                    x={`M${costs.breakEven.breakEvenVsCheapestCloudMonth}`}
                    stroke="#d97706"
                    strokeDasharray="4 3"
                  />
                )}
                <Line
                  type="monotone"
                  dataKey="On-Premise"
                  stroke="#0f172a"
                  strokeWidth={2.5}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="On-Demand IaaS"
                  stroke="#2563eb"
                  strokeWidth={1.8}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="PaaS"
                  stroke="#0d9488"
                  strokeWidth={1.8}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="Mixed Plan"
                  stroke="#4338ca"
                  strokeWidth={1.8}
                  strokeDasharray="5 3"
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
}
