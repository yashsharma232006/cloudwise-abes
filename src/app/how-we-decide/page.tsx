import Link from "next/link";
import { BookOpen, ArrowLeft, Cpu, IndianRupee, ShieldCheck, Code2 } from "lucide-react";
import { ABES_CLOUD_RATE_CARD, SYSTEM_PARAMETERS } from "@/config/abesCloud";
import { DECISION_RULES } from "@/lib/cloudwise/recommend";
import { formatInr } from "@/lib/cloudwise/format";

export default function HowWeDecidePage() {
  const serviceRules = DECISION_RULES.filter((r) => r.category === "Service Model");
  const deploymentRules = DECISION_RULES.filter(
    (r) => r.category === "Deployment Model"
  );

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <div className="space-y-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-800 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Advisor
        </Link>
        <div className="flex items-start gap-3">
          <div className="h-11 w-11 rounded-2xl bg-blue-900 text-white flex items-center justify-center shrink-0">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              How We Decide
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Every recommendation rule, system parameter, formula, and ABES
              Cloud price is rendered live from the single source-of-truth config
              and rule engine — zero hidden heuristics.
            </p>
          </div>
        </div>
      </div>

      {/* System Parameters */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <Cpu className="h-5 w-5 text-blue-900" />
          <h2 className="text-lg font-bold text-slate-900">
            System Parameters (Single Config File)
          </h2>
        </div>
        <p className="text-xs text-slate-500">
          Defined in{" "}
          <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-slate-800">
            src/config/abesCloud.ts
          </code>
          . Editing one value updates the UI, simulator, PDF export, and REST
          API together.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="text-xs font-medium text-slate-500">
              Target Utilisation
            </div>
            <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
              {Math.round(SYSTEM_PARAMETERS.targetUtilisation * 100)}%
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Per instance effective headroom
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="text-xs font-medium text-slate-500">
              Minimum Instances
            </div>
            <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
              {SYSTEM_PARAMETERS.minInstances}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Always kept running at every hour
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="text-xs font-medium text-slate-500">
              Scale-Up Delay
            </div>
            <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
              {SYSTEM_PARAMETERS.scaleUpDelayHours} hr
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              New capacity serves traffic from next hour
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 font-mono text-xs sm:text-sm text-blue-950">
          instancesNeeded(h) = max({SYSTEM_PARAMETERS.minInstances}, ceil(rps[h]
          ÷ (instanceCapacity × {SYSTEM_PARAMETERS.targetUtilisation})))
        </div>
      </section>

      {/* Service Model Rules */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-blue-900" />
          <h2 className="text-lg font-bold text-slate-900">
            Service Model Rules (Evaluated Top to Bottom)
          </h2>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-600">
              <tr>
                <th className="py-3 px-4">Rule</th>
                <th className="py-3 px-4">Condition</th>
                <th className="py-3 px-4">Outcome</th>
                <th className="py-3 px-4">Rationale</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {serviceRules.map((rule) => (
                <tr key={rule.id} className="align-top">
                  <td className="py-3 px-4 font-mono font-bold text-blue-900">
                    {rule.id}
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-900">
                    {rule.condition}
                  </td>
                  <td className="py-3 px-4">
                    <span className="inline-flex rounded-full bg-blue-50 text-blue-900 border border-blue-200 px-2.5 py-0.5 text-xs font-bold">
                      {rule.outcome}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600">
                    {rule.rationale}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Deployment Model Rules */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-emerald-700" />
          <h2 className="text-lg font-bold text-slate-900">
            Deployment Model Rules (Evaluated Top to Bottom)
          </h2>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-600">
              <tr>
                <th className="py-3 px-4">Rule</th>
                <th className="py-3 px-4">Condition</th>
                <th className="py-3 px-4">Outcome</th>
                <th className="py-3 px-4">Rationale</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {deploymentRules.map((rule) => (
                <tr key={rule.id} className="align-top">
                  <td className="py-3 px-4 font-mono font-bold text-emerald-800">
                    {rule.id}
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-900">
                    {rule.condition}
                  </td>
                  <td className="py-3 px-4">
                    <span className="inline-flex rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 text-xs font-bold">
                      {rule.outcome}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600">
                    {rule.rationale}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ABES Cloud Rate Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <IndianRupee className="h-5 w-5 text-blue-900" />
          <h2 className="text-lg font-bold text-slate-900">
            ABES Cloud Rate Card (Fictional)
          </h2>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-600">
              <tr>
                <th className="py-3 px-4">Option</th>
                <th className="py-3 px-4">Price</th>
                <th className="py-3 px-4 text-right">Capacity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {Object.values(ABES_CLOUD_RATE_CARD.iaasVms).map((vm) => (
                <tr key={vm.id}>
                  <td className="py-2.5 px-4 font-medium text-slate-900">
                    {vm.name}{" "}
                    <span className="text-xs text-slate-500">({vm.specs})</span>
                  </td>
                  <td className="py-2.5 px-4 tabular-nums">
                    ₹{vm.hourlyRateInr} per hour
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums">
                    {vm.capacityRps} req/s
                  </td>
                </tr>
              ))}
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-900">
                  Reserved IaaS (any size)
                </td>
                <td className="py-2.5 px-4">
                  {Math.round(ABES_CLOUD_RATE_CARD.reservedDiscountRate * 100)}%
                  off, charged for all {SYSTEM_PARAMETERS.hoursPerMonth} hours of
                  the month
                </td>
                <td className="py-2.5 px-4 text-right">Same as on-demand</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-900">
                  {ABES_CLOUD_RATE_CARD.paas.name}
                </td>
                <td className="py-2.5 px-4 tabular-nums">
                  ₹{ABES_CLOUD_RATE_CARD.paas.hourlyRateInr} per hour, scales 1
                  instance at a time
                </td>
                <td className="py-2.5 px-4 text-right tabular-nums">
                  {ABES_CLOUD_RATE_CARD.paas.capacityRps} req/s
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-900">
                  {ABES_CLOUD_RATE_CARD.saas.name}
                </td>
                <td className="py-2.5 px-4 tabular-nums">
                  ₹{ABES_CLOUD_RATE_CARD.saas.perUserMonthlyInr} per user per
                  month
                </td>
                <td className="py-2.5 px-4 text-right">Unlimited</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-900">
                  {ABES_CLOUD_RATE_CARD.onPremise.name} (= VM Large)
                </td>
                <td className="py-2.5 px-4 tabular-nums">
                  {formatInr(ABES_CLOUD_RATE_CARD.onPremise.oneTimeCostInr)}{" "}
                  one-time over{" "}
                  {ABES_CLOUD_RATE_CARD.onPremise.amortizationMonths} months +{" "}
                  {formatInr(
                    ABES_CLOUD_RATE_CARD.onPremise.monthlyPowerAndUpkeepInr
                  )}
                  /mo power &amp; upkeep
                </td>
                <td className="py-2.5 px-4 text-right tabular-nums">
                  {ABES_CLOUD_RATE_CARD.onPremise.capacityRps} req/s
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-900">
                  Storage
                </td>
                <td className="py-2.5 px-4 tabular-nums">
                  ₹{ABES_CLOUD_RATE_CARD.storagePerGbMonthInr} per GB-month
                </td>
                <td className="py-2.5 px-4 text-right">—</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-900">
                  Data transfer out
                </td>
                <td className="py-2.5 px-4 tabular-nums">
                  ₹{ABES_CLOUD_RATE_CARD.dataTransferOutPerGbInr} per GB
                </td>
                <td className="py-2.5 px-4 text-right">—</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* REST API quick reference */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
        <div className="flex items-center gap-2">
          <Code2 className="h-5 w-5 text-blue-900" />
          <h2 className="text-lg font-bold text-slate-900">REST API Endpoints</h2>
        </div>
        <div className="space-y-2 text-xs font-mono">
          <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5">
            <span className="font-bold text-emerald-700 mr-2">GET</span>
            /health → Returns{" "}
            {`{ "roll_no": "...", "problem": 2, "commit": "..." }`}
          </div>
          <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5">
            <span className="font-bold text-blue-800 mr-2">POST</span>
            /api/estimate → Validates workload JSON and returns full cost
            breakdown, recommendation, elasticity simulation, mixed plan &amp;
            break-even JSON.
          </div>
          <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5">
            <span className="font-bold text-emerald-700 mr-2">GET</span> /{" "}
            <span className="font-bold text-blue-800 mr-2">POST</span>
            /api/scenarios → List or save scenarios in PostgreSQL.
          </div>
          <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5">
            <span className="font-bold text-emerald-700 mr-2">GET</span> /{" "}
            <span className="font-bold text-rose-700 mr-2">DELETE</span>
            /api/scenarios/[id] → Fetch or remove a saved shareable scenario.
          </div>
        </div>
      </section>
    </div>
  );
}
