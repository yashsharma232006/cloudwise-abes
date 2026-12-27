"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Copy, Check, Scale } from "lucide-react";

export function ShareScenarioActions({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const url = `${window.location.origin}/scenario/${id}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-600" />
            Link Copied!
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5" />
            Copy Share Link
          </>
        )}
      </button>
      <Link
        href={`/compare?a=${id}`}
        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 text-white px-3.5 py-2 text-xs font-semibold hover:bg-blue-800"
      >
        <Scale className="h-3.5 w-3.5" />
        Compare With Another
      </Link>
    </div>
  );
}
