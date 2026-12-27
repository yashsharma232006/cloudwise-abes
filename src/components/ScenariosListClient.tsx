"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Copy,
  Check,
  ExternalLink,
  Scale,
  Trash2,
  Loader2,
  Database,
} from "lucide-react";
import type { SavedScenarioRecord } from "@/lib/db";
import { formatInr, formatNumber } from "@/lib/cloudwise/format";

interface ScenariosListClientProps {
  initialScenarios: SavedScenarioRecord[];
  dbConfigured: boolean;
  dbError?: string;
}

export function ScenariosListClient({
  initialScenarios,
  dbConfigured,
  dbError,
}: ScenariosListClientProps) {
  const [scenarios, setScenarios] = useState(initialScenarios);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(dbError || null);

  const handleCopy = async (id: string) => {
    const url = `${window.location.origin}/scenario/${id}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/scenarios/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Could not delete scenario.");
        return;
      }
      setScenarios((prev) => prev.filter((s) => s.id !== id));
    } catch {
      setError("Network error while deleting scenario.");
    } finally {
      setDeletingId(null);
    }
  };

  if (!dbConfigured) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-900 space-y-2">
        <div className="flex items-center gap-2 font-bold">
          <Database className="h-5 w-5" />
          PostgreSQL Database Not Configured Yet
        </div>
        <p className="text-sm">
          Connect a free <strong>Neon</strong> or <strong>Supabase</strong>{" "}
          PostgreSQL database by setting{" "}
          <code className="bg-white/80 px-1.5 py-0.5 rounded font-mono text-xs">
            DATABASE_URL
          </code>{" "}
          in{" "}
          <code className="bg-white/80 px-1.5 py-0.5 rounded font-mono text-xs">
            .env.local
          </code>{" "}
          (and in Vercel Environment Variables) to persist shareable scenarios.
        </p>
        <p className="text-xs text-amber-800">
          Schema file is ready at <code>db/schema.sql</code> and also
          auto-initializes on first query.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {scenarios.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-3">
          <p className="text-slate-600 text-sm">
            No saved scenarios yet. Run an estimate on the Advisor page and
            click <strong>Save &amp; Generate Share Link</strong>.
          </p>
          <Link
            href="/"
            className="inline-flex items-center rounded-xl bg-blue-900 text-white px-4 py-2 text-sm font-semibold hover:bg-blue-800"
          >
            Open CloudWise Advisor
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {scenarios.map((s) => (
            <div
              key={s.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-4 hover:border-blue-300 transition-colors"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link
                      href={`/scenario/${s.id}`}
                      className="text-base font-bold text-slate-900 hover:text-blue-900"
                    >
                      {s.name}
                    </Link>
                    <div className="text-[11px] text-slate-500 font-mono">
                      /scenario/{s.id} ·{" "}
                      {new Date(s.createdAt).toLocaleString("en-IN")}
                    </div>
                  </div>
                  <span className="inline-flex items-center rounded-full bg-blue-50 border border-blue-200 text-blue-900 px-2.5 py-0.5 text-xs font-bold shrink-0">
                    {s.estimate.recommendation.serviceModel} +{" "}
                    {s.estimate.recommendation.deploymentModel}
                  </span>
                </div>

                {s.description && (
                  <p className="text-xs text-slate-600 line-clamp-2">
                    {s.description}
                  </p>
                )}

                <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                  <div className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1.5">
                    <div className="text-[10px] text-slate-500">Users</div>
                    <div className="font-bold tabular-nums">
                      {formatNumber(s.workload.users)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1.5">
                    <div className="text-[10px] text-slate-500">Lowest / mo</div>
                    <div className="font-bold tabular-nums text-emerald-800">
                      {formatInr(s.estimate.costs.cheapestOption.totalInr)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1.5">
                    <div className="text-[10px] text-slate-500">SLA Breaches</div>
                    <div className="font-bold tabular-nums">
                      {s.estimate.simulation.slaBreachCount}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                <Link
                  href={`/scenario/${s.id}`}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-900 text-white px-3 py-1.5 text-xs font-semibold hover:bg-blue-800"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open
                </Link>
                <button
                  type="button"
                  onClick={() => handleCopy(s.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {copiedId === s.id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Link
                    </>
                  )}
                </button>
                <Link
                  href={`/compare?a=${s.id}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Scale className="h-3.5 w-3.5" />
                  Compare
                </Link>
                <button
                  type="button"
                  onClick={() => handleDelete(s.id)}
                  disabled={deletingId === s.id}
                  className="ml-auto inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                  title="Delete scenario"
                >
                  {deletingId === s.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
