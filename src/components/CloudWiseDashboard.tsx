"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  BookmarkPlus,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Copy,
  ExternalLink,
  SlidersHorizontal,
  Code2,
} from "lucide-react";
import { WORKLOAD_TEMPLATES, type ComputeOptionId } from "@/config/abesCloud";
import { runCloudWiseEstimate } from "@/lib/cloudwise/engine";
import type { WorkloadInput } from "@/lib/cloudwise/schema";
import { EstimateResultsView } from "./EstimateResultsView";

const DEFAULT_TEMPLATE = WORKLOAD_TEMPLATES[1]; // Food Delivery shows dramatic elasticity + SLA breaches!

export function CloudWiseDashboard() {
  const [scenarioName, setScenarioName] = useState(DEFAULT_TEMPLATE.name);
  const [description, setDescription] = useState(DEFAULT_TEMPLATE.description);
  const [users, setUsers] = useState(DEFAULT_TEMPLATE.users);
  const [storageGb, setStorageGb] = useState(DEFAULT_TEMPLATE.storageGb);
  const [dataOutGb, setDataOutGb] = useState(DEFAULT_TEMPLATE.dataOutGb);
  const [needsOsControl, setNeedsOsControl] = useState(
    DEFAULT_TEMPLATE.needsOsControl
  );
  const [dataMustStayOnCampus, setDataMustStayOnCampus] = useState(
    DEFAULT_TEMPLATE.dataMustStayOnCampus
  );
  const [trafficCurve, setTrafficCurve] = useState<number[]>(
    DEFAULT_TEMPLATE.trafficCurve
  );
  const [simulationOption, setSimulationOption] = useState<
    ComputeOptionId | undefined
  >(undefined);

  // Plain-English AI auto-fill state
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiStatus, setAiStatus] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  // Save scenario state
  const [saving, setSaving] = useState(false);
  const [saveResult, setSaveResult] = useState<{
    kind: "success" | "error";
    text: string;
    shareUrl?: string;
  } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState(false);
  const [showRawCurve, setShowRawCurve] = useState(false);

  const workload: WorkloadInput = useMemo(
    () => ({
      users: Math.max(1, Number(users) || 1),
      storageGb: Math.max(0, Number(storageGb) || 0),
      dataOutGb: Math.max(0, Number(dataOutGb) || 0),
      needsOsControl,
      dataMustStayOnCampus,
      trafficCurve: trafficCurve.map((v) => Math.max(0, Number(v) || 0)),
      simulationOption,
    }),
    [
      users,
      storageGb,
      dataOutGb,
      needsOsControl,
      dataMustStayOnCampus,
      trafficCurve,
      simulationOption,
    ]
  );

  const estimate = useMemo(() => runCloudWiseEstimate(workload), [workload]);
  const maxTraffic = Math.max(1, ...workload.trafficCurve);

  const applyTemplate = (templateId: string) => {
    const tpl = WORKLOAD_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    setScenarioName(tpl.name);
    setDescription(tpl.description);
    setUsers(tpl.users);
    setStorageGb(tpl.storageGb);
    setDataOutGb(tpl.dataOutGb);
    setNeedsOsControl(tpl.needsOsControl);
    setDataMustStayOnCampus(tpl.dataMustStayOnCampus);
    setTrafficCurve([...tpl.trafficCurve]);
    setSimulationOption(undefined);
    setSaveResult(null);
  };

  const handleHourChange = (hour: number, raw: string) => {
    const nextVal = Math.max(0, Math.min(100_000, Math.round(Number(raw) || 0)));
    setTrafficCurve((prev) => {
      const copy = [...prev];
      copy[hour] = nextVal;
      return copy;
    });
  };

  const handleAiParse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (aiPrompt.trim().length < 8) {
      setAiStatus({
        kind: "error",
        text: "Please describe your workload in at least 8 characters.",
      });
      return;
    }

    setAiLoading(true);
    setAiStatus(null);
    try {
      const res = await fetch("/api/parse-workload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiPrompt.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiStatus({
          kind: "error",
          text: data.error || "Could not parse description.",
        });
        return;
      }
      setScenarioName(data.suggestedName || "Generated Scenario");
      setDescription(aiPrompt.trim());
      setUsers(data.workload.users);
      setStorageGb(data.workload.storageGb);
      setDataOutGb(data.workload.dataOutGb);
      setNeedsOsControl(data.workload.needsOsControl);
      setDataMustStayOnCampus(data.workload.dataMustStayOnCampus);
      setTrafficCurve(data.workload.trafficCurve);
      setSimulationOption(undefined);
      const badge =
        data.source === "huggingface-ai"
          ? `AI parsed via ${data.modelUsed}`
          : "Smart rule parser (add HF_TOKEN for LLM mode)";
      setAiStatus({
        kind: "success",
        text: `${badge} — ${(data.notes || []).join(" ")}`,
      });
    } catch {
      setAiStatus({
        kind: "error",
        text: "Network error while parsing description.",
      });
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveScenario = async () => {
    if (scenarioName.trim().length < 2) {
      setSaveResult({
        kind: "error",
        text: "Give your scenario a name (at least 2 characters) before saving.",
      });
      return;
    }
    setSaving(true);
    setSaveResult(null);
    try {
      const res = await fetch("/api/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: scenarioName.trim(),
          description: description.trim(),
          workload,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveResult({
          kind: "error",
          text:
            data.error ||
            "Could not save scenario. Verify PostgreSQL DATABASE_URL is configured.",
        });
        return;
      }
      setSaveResult({
        kind: "success",
        text: "Scenario saved to cloud PostgreSQL!",
        shareUrl: data.shareUrl,
      });
    } catch {
      setSaveResult({
        kind: "error",
        text: "Network error while saving scenario.",
      });
    } finally {
      setSaving(false);
    }
  };

  const copyShareUrl = async () => {
    if (!saveResult?.shareUrl) return;
    const full = `${window.location.origin}${saveResult.shareUrl}`;
    await navigator.clipboard.writeText(full);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const copyApiPayload = async () => {
    const payload = JSON.stringify(
      {
        users: workload.users,
        trafficCurve: workload.trafficCurve,
        storageGb: workload.storageGb,
        dataOutGb: workload.dataOutGb,
        needsOsControl: workload.needsOsControl,
        dataMustStayOnCampus: workload.dataMustStayOnCampus,
      },
      null,
      2
    );
    await navigator.clipboard.writeText(payload);
    setCopiedCurl(true);
    setTimeout(() => setCopiedCurl(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Intro Heading + Quick Templates */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Service-Model &amp; Cloud Cost Advisor
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Model your startup workload, get a transparent IaaS / PaaS / SaaS
            and deployment recommendation, compare 30-day costs on the{" "}
            <strong className="text-slate-800">ABES Cloud</strong> rate card,
            and simulate 24-hour elastic scaling.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {WORKLOAD_TEMPLATES.map((tpl) => {
            const selected = scenarioName === tpl.name;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => applyTemplate(tpl.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                  selected
                    ? "bg-blue-900 text-white border-blue-900 shadow-sm"
                    : "bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:bg-blue-50"
                }`}
                title={tpl.tagline}
              >
                {tpl.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Optional AI Plain-English Quick-Fill Bar */}
      <section className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50/90 via-white to-blue-50/70 p-4 shadow-sm">
        <form
          onSubmit={handleAiParse}
          className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center"
        >
          <div className="flex items-center gap-2 text-indigo-900 font-semibold text-xs shrink-0">
            <Sparkles className="h-4 w-4 text-indigo-600" />
            <span>Describe workload (optional AI bonus):</span>
          </div>
          <input
            type="text"
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder='e.g. "Hostel mess app for 1,200 students, peak at lunch and dinner, 300 GB storage, data must stay on campus"'
            className="flex-1 rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
          <button
            type="submit"
            disabled={aiLoading}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-700 text-white px-4 py-2 text-sm font-semibold hover:bg-indigo-800 disabled:opacity-60 transition-colors shrink-0 cursor-pointer"
          >
            {aiLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            Auto-fill
          </button>
        </form>
        {aiStatus && (
          <p
            className={`mt-2 text-xs flex items-start gap-1.5 ${
              aiStatus.kind === "success" ? "text-emerald-800" : "text-rose-700"
            }`}
          >
            {aiStatus.kind === "success" ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            )}
            <span>{aiStatus.text}</span>
          </p>
        )}
      </section>

      {/* Main Split: Workload Form + Live Results */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Workload Form */}
        <aside className="xl:col-span-4 xl:sticky xl:top-20 space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-blue-800" />
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                  Workload Inputs
                </h2>
              </div>
              <button
                type="button"
                onClick={copyApiPayload}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-blue-800 cursor-pointer"
                title="Copy JSON payload for POST /api/estimate"
              >
                <Code2 className="h-3.5 w-3.5" />
                {copiedCurl ? "Copied!" : "Copy JSON"}
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Scenario Name
              </label>
              <input
                type="text"
                value={scenarioName}
                onChange={(e) => setScenarioName(e.target.value)}
                maxLength={80}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Users
                </label>
                <input
                  type="number"
                  min={1}
                  max={1000000}
                  value={users}
                  onChange={(e) => setUsers(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Storage (GB)
                </label>
                <input
                  type="number"
                  min={0}
                  max={1000000}
                  value={storageGb}
                  onChange={(e) => setStorageGb(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Data Out (GB)
                </label>
                <input
                  type="number"
                  min={0}
                  max={10000000}
                  value={dataOutGb}
                  onChange={(e) => setDataOutGb(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
            </div>

            {/* Governance toggles */}
            <div className="space-y-2.5 pt-1">
              <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 cursor-pointer hover:bg-slate-50 transition-colors">
                <input
                  type="checkbox"
                  checked={needsOsControl}
                  onChange={(e) => setNeedsOsControl(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-800 focus:ring-blue-600"
                />
                <div className="leading-snug">
                  <div className="text-xs font-semibold text-slate-900">
                    OS-level control needed
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Requires root access, custom kernel modules, or OS packages.
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 cursor-pointer hover:bg-slate-50 transition-colors">
                <input
                  type="checkbox"
                  checked={dataMustStayOnCampus}
                  onChange={(e) => setDataMustStayOnCampus(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-800 focus:ring-blue-600"
                />
                <div className="leading-snug">
                  <div className="text-xs font-semibold text-slate-900">
                    Data must stay on campus
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Strict residency constraint (routes to Private or Hybrid).
                  </div>
                </div>
              </label>
            </div>

            {/* 24-hour Traffic Curve Editor */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  24-Hour Traffic Curve (req/s)
                </span>
                <button
                  type="button"
                  onClick={() => setShowRawCurve((s) => !s)}
                  className="text-[11px] font-semibold text-blue-800 hover:underline cursor-pointer"
                >
                  {showRawCurve ? "Hide Inputs" : "Edit Hours 00–23"}
                </button>
              </div>

              {/* Mini visual bar sparkline */}
              <div className="flex items-end gap-0.5 h-16 rounded-lg bg-slate-50 border border-slate-200 p-2">
                {trafficCurve.map((val, h) => {
                  const pct = Math.max(4, Math.round((val / maxTraffic) * 100));
                  return (
                    <div
                      key={h}
                      className="flex-1 bg-blue-600/85 hover:bg-blue-900 rounded-t-sm transition-all"
                      style={{ height: `${pct}%` }}
                      title={`${String(h).padStart(2, "0")}:00 → ${val} req/s`}
                    />
                  );
                })}
              </div>
              <div className="flex justify-between text-[10px] text-slate-400 tabular-nums px-1">
                <span>00:00</span>
                <span>06:00</span>
                <span>12:00</span>
                <span>18:00</span>
                <span>23:00</span>
              </div>

              {showRawCurve && (
                <div className="grid grid-cols-4 gap-1.5 pt-2">
                  {trafficCurve.map((val, h) => (
                    <div key={h} className="space-y-0.5">
                      <label className="block text-[10px] font-medium text-slate-500 tabular-nums">
                        {String(h).padStart(2, "0")}h
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100000}
                        value={val}
                        onChange={(e) => handleHourChange(h, e.target.value)}
                        className="w-full rounded border border-slate-300 px-1.5 py-1 text-[11px] tabular-nums focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Save & Share */}
            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              <button
                type="button"
                onClick={handleSaveScenario}
                disabled={saving}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-900 text-white px-4 py-2.5 text-sm font-semibold hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <BookmarkPlus className="h-4 w-4" />
                )}
                Save &amp; Generate Share Link
              </button>

              {saveResult && (
                <div
                  className={`rounded-xl border p-3 text-xs space-y-2 ${
                    saveResult.kind === "success"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : "border-rose-200 bg-rose-50 text-rose-800"
                  }`}
                >
                  <div className="flex items-start gap-1.5 font-medium">
                    {saveResult.kind === "success" ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
                    )}
                    <span>{saveResult.text}</span>
                  </div>
                  {saveResult.shareUrl && (
                    <div className="flex items-center gap-2">
                      <Link
                        href={saveResult.shareUrl}
                        className="inline-flex items-center gap-1 font-semibold text-blue-900 underline"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        {saveResult.shareUrl}
                      </Link>
                      <button
                        type="button"
                        onClick={copyShareUrl}
                        className="ml-auto inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                      >
                        <Copy className="h-3 w-3" />
                        {copiedUrl ? "Copied" : "Copy"}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <Link
            href="/how-we-decide"
            className="block rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 hover:border-blue-300 hover:text-blue-900 transition-colors"
          >
            Want to audit the formulas, rate card, or every decision rule?{" "}
            <span className="font-semibold text-blue-900 underline">
              Open &ldquo;How we decide&rdquo; →
            </span>
          </Link>
        </aside>

        {/* Right: Results Dashboard */}
        <div className="xl:col-span-8">
          <EstimateResultsView
            estimate={estimate}
            scenarioName={scenarioName}
            onSimulationOptionChange={(optId) => setSimulationOption(optId)}
          />
        </div>
      </div>
    </div>
  );
}
