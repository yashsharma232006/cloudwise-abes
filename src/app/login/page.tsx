"use client";

import React, { useEffect, useState } from "react";
import { LogIn, LogOut, CheckCircle2, AlertCircle, Shield } from "lucide-react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{
    configured: boolean;
    authenticated: boolean;
    user: { email: string } | null;
  } | null>(null);
  const [message, setMessage] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const refreshStatus = async () => {
    const res = await fetch("/api/auth/me");
    const data = await res.json();
    setStatus(data);
  };

  useEffect(() => {
    refreshStatus();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ kind: "error", text: data.error || "Sign in failed." });
        return;
      }
      setMessage({ kind: "success", text: `Signed in as ${data.user.email}.` });
      setPassword("");
      await refreshStatus();
    } catch {
      setMessage({ kind: "error", text: "Network error during sign in." });
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setMessage({ kind: "success", text: "Signed out." });
    await refreshStatus();
  };

  return (
    <div className="max-w-md mx-auto py-8 space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-blue-900 text-white flex items-center justify-center">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Evaluator Sign In
            </h1>
            <p className="text-xs text-slate-500">
              Optional signed session to tag saved scenarios.
            </p>
          </div>
        </div>

        {status?.authenticated && status.user ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>
                Signed in as <strong>{status.user.email}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        ) : (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="evaluator@abes.ac.in"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-900 text-white px-4 py-2.5 text-sm font-semibold hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
            >
              <LogIn className="h-4 w-4" />
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>
        )}

        {message && (
          <div
            className={`rounded-xl border p-3 text-xs flex items-start gap-2 ${
              message.kind === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-800"
            }`}
          >
            {message.kind === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        <p className="text-[11px] text-slate-500 border-t border-slate-100 pt-3">
          Credentials are read strictly from environment variables (
          <code>EVALUATOR_EMAIL</code>, <code>EVALUATOR_PASSWORD</code>,{" "}
          <code>SESSION_SECRET</code>) — never hardcoded in source control.
          Public estimation, simulation, comparison, and{" "}
          <code>/scenario/[id]</code> links remain accessible without sign-in.
        </p>
      </div>
    </div>
  );
}
