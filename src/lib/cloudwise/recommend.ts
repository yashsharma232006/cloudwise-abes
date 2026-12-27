import type { WorkloadInput } from "./schema";
import type { CostComparisonResult } from "./costs";

export type ServiceModel = "IaaS" | "PaaS" | "SaaS";
export type DeploymentModel = "Public" | "Private" | "Hybrid" | "Community";

export interface DecisionRule {
  id: string;
  category: "Service Model" | "Deployment Model";
  priority: number;
  condition: string;
  outcome: string;
  rationale: string;
}

/**
 * Single source of truth for EVERY recommendation rule.
 * Rendered directly on the "/how-we-decide" page so code and documentation never drift.
 */
export const DECISION_RULES: DecisionRule[] = [
  // Service Model rules (evaluated in priority order)
  {
    id: "S1",
    category: "Service Model",
    priority: 1,
    condition: "OS-level control is required (needsOsControl = true)",
    outcome: "IaaS",
    rationale:
      "Only Infrastructure as a Service gives root access, custom OS packages, kernel tuning, and networking control.",
  },
  {
    id: "S2",
    category: "Service Model",
    priority: 2,
    condition:
      "No OS control needed AND SaaS is cheaper than both PaaS and cheapest IaaS (and traffic peak ≤ 200 req/s, users ≤ 500)",
    outcome: "SaaS",
    rationale:
      "For smaller user bases with light/moderate workloads, per-user SaaS removes engineering and ops overhead at the lowest total cost.",
  },
  {
    id: "S3",
    category: "Service Model",
    priority: 3,
    condition:
      "No OS control needed AND peak-to-average traffic ratio ≥ 2.0 (elastic / bursty workload)",
    outcome: "PaaS",
    rationale:
      "PaaS scales one managed instance at a time with minimal operational effort — ideal for spiky workloads like food delivery or exam portals.",
  },
  {
    id: "S4",
    category: "Service Model",
    priority: 4,
    condition:
      "No OS control needed AND steady traffic (peak-to-average < 2.0)",
    outcome: "PaaS (unless IaaS Reserved / Mixed saves > 15%)",
    rationale:
      "PaaS is preferred for developer velocity on steady workloads; however, when Reserved/Mixed IaaS saves more than 15% per month, IaaS is recommended on cloud-economics grounds.",
  },

  // Deployment Model rules (evaluated in priority order)
  {
    id: "D1",
    category: "Deployment Model",
    priority: 1,
    condition:
      "Data must stay on campus AND traffic is bursty (peak-to-average ≥ 2.5) or egress > 1,000 GB/month",
    outcome: "Hybrid",
    rationale:
      "Sensitive campus data remains in an on-campus private cluster while public cloud absorbs peak bursts and heavy external egress (cloud bursting).",
  },
  {
    id: "D2",
    category: "Deployment Model",
    priority: 2,
    condition:
      "Data must stay on campus AND traffic is steady (peak-to-average < 2.5) and egress ≤ 1,000 GB/month",
    outcome: "Private",
    rationale:
      "Keeping the full stack inside an on-campus private cloud satisfies strict residency without paying public cloud burst complexity.",
  },
  {
    id: "D3",
    category: "Deployment Model",
    priority: 3,
    condition:
      "Data does NOT need campus residency AND OS control is not required AND shared multi-campus academic/startup use case (users ≥ 500 and storage ≤ 600 GB)",
    outcome: "Community",
    rationale:
      "A shared community cloud lets peer institutions (like AKTU/ABES incubation cells) pool compliance, billing, and infrastructure costs when data is non-confidential.",
  },
  {
    id: "D4",
    category: "Deployment Model",
    priority: 4,
    condition: "All other workloads without on-campus data residency constraints",
    outcome: "Public",
    rationale:
      "Public cloud maximizes on-demand elasticity, pay-as-you-go economics, and global reach with zero upfront CapEx.",
  },
];

export interface RecommendationResult {
  serviceModel: ServiceModel;
  deploymentModel: DeploymentModel;
  serviceRuleId: string;
  deploymentRuleId: string;
  serviceSummary: string;
  deploymentSummary: string;
  reasons: string[];
  workloadStats: {
    peakRps: number;
    avgRps: number;
    minRps: number;
    peakToAvgRatio: number;
    isBursty: boolean;
  };
}

export function recommendArchitecture(
  workload: WorkloadInput,
  costs: CostComparisonResult
): RecommendationResult {
  const peakRps = Math.max(...workload.trafficCurve);
  const minRps = Math.min(...workload.trafficCurve);
  const avgRps =
    workload.trafficCurve.reduce((sum, v) => sum + v, 0) /
    workload.trafficCurve.length;
  const peakToAvgRatio =
    avgRps > 0 ? Number((peakRps / avgRps).toFixed(2)) : 1;
  const isBursty = peakToAvgRatio >= 2.0;

  const reasons: string[] = [];

  // --- Service Model ---
  let serviceModel: ServiceModel;
  let serviceRuleId: string;
  let serviceSummary: string;

  const cheapestIaasCost = Math.min(
    costs.bestIaasOnDemand.totalInr,
    costs.bestIaasReserved.totalInr,
    costs.mixedPlan.totalMonthlyInr
  );

  if (workload.needsOsControl) {
    serviceModel = "IaaS";
    serviceRuleId = "S1";
    serviceSummary =
      "IaaS gives you full OS-level access, custom drivers/packages, and VM sizing control.";
    reasons.push(
      `Rule S1 matched: You enabled OS-level control, which requires IaaS rather than managed PaaS or SaaS.`
    );
  } else if (
    costs.saas.totalInr <= costs.paas.totalInr &&
    costs.saas.totalInr <= cheapestIaasCost &&
    peakRps <= 200 &&
    workload.users <= 500
  ) {
    serviceModel = "SaaS";
    serviceRuleId = "S2";
    serviceSummary =
      "SaaS delivers the lowest total cost and zero server maintenance for your team size.";
    reasons.push(
      `Rule S2 matched: With ${workload.users.toLocaleString("en-IN")} users, peak ${peakRps} req/s, and no OS control requirement, SaaS (₹${costs.saas.totalInr.toLocaleString("en-IN")}/mo) beats PaaS and IaaS.`
    );
  } else if (isBursty) {
    serviceModel = "PaaS";
    serviceRuleId = "S3";
    serviceSummary =
      "PaaS automatically scales 1 managed instance at a time to absorb traffic spikes without ops overhead.";
    reasons.push(
      `Rule S3 matched: Peak-to-average traffic ratio is ${peakToAvgRatio}× (≥ 2.0×), so bursty elastic PaaS suits this curve without requiring OS control.`
    );
  } else {
    const savingsPct =
      costs.paas.totalInr > 0
        ? ((costs.paas.totalInr - cheapestIaasCost) / costs.paas.totalInr) * 100
        : 0;
    if (savingsPct > 15) {
      serviceModel = "IaaS";
      serviceRuleId = "S4";
      serviceSummary =
        "IaaS (Reserved / Mixed) beats PaaS by more than 15% on this steady workload.";
      reasons.push(
        `Rule S4 matched: Traffic is steady (${peakToAvgRatio}× peak/avg) and IaaS saves ${savingsPct.toFixed(1)}% vs PaaS (₹${cheapestIaasCost.toLocaleString("en-IN")} vs ₹${costs.paas.totalInr.toLocaleString("en-IN")}/mo).`
      );
    } else {
      serviceModel = "PaaS";
      serviceRuleId = "S4";
      serviceSummary =
        "PaaS balances managed operations and competitive pricing on a steady workload.";
      reasons.push(
        `Rule S4 matched: Traffic is steady (${peakToAvgRatio}× peak/avg) and IaaS does not save more than 15% over PaaS, so managed PaaS wins on simplicity.`
      );
    }
  }

  // --- Deployment Model ---
  let deploymentModel: DeploymentModel;
  let deploymentRuleId: string;
  let deploymentSummary: string;

  if (
    workload.dataMustStayOnCampus &&
    (peakToAvgRatio >= 2.5 || workload.dataOutGb > 1000)
  ) {
    deploymentModel = "Hybrid";
    deploymentRuleId = "D1";
    deploymentSummary =
      "Keep sensitive data on campus while bursting peak traffic and heavy egress to the public cloud.";
    const triggers: string[] = [];
    if (peakToAvgRatio >= 2.5) {
      triggers.push(`burst ratio ${peakToAvgRatio}× (≥ 2.5×)`);
    }
    if (workload.dataOutGb > 1000) {
      triggers.push(`egress ${workload.dataOutGb.toLocaleString("en-IN")} GB/mo (> 1,000 GB)`);
    }
    reasons.push(
      `Rule D1 matched: Data must stay on campus, combined with ${triggers.join(" and ")}, pointing to a Hybrid deployment.`
    );
  } else if (workload.dataMustStayOnCampus) {
    deploymentModel = "Private";
    deploymentRuleId = "D2";
    deploymentSummary =
      "Run the full workload inside an on-campus private cloud to enforce strict data residency.";
    reasons.push(
      `Rule D2 matched: Data must stay on campus with moderate steady load (${peakToAvgRatio}× peak/avg, ${workload.dataOutGb.toLocaleString("en-IN")} GB/mo egress), favoring a dedicated Private cloud.`
    );
  } else if (
    !workload.needsOsControl &&
    workload.users >= 500 &&
    workload.storageGb <= 600 &&
    peakRps <= 400
  ) {
    deploymentModel = "Community";
    deploymentRuleId = "D3";
    deploymentSummary =
      "Share infrastructure across peer academic/incubation institutions to pool cost and governance.";
    reasons.push(
      `Rule D3 matched: Non-resident shared workload (${workload.users.toLocaleString("en-IN")} users, ${workload.storageGb} GB storage, no OS control) fits a Community cloud model.`
    );
  } else {
    deploymentModel = "Public";
    deploymentRuleId = "D4";
    deploymentSummary =
      "Public cloud offers instant on-demand elasticity and pay-as-you-go pricing with zero CapEx.";
    reasons.push(
      `Rule D4 matched: No campus data residency constraint applies, so Public cloud maximizes elasticity and measured pay-as-you-go economics.`
    );
  }

  // Helpful economic insight
  reasons.push(
    `Lowest monthly option on ABES Cloud rate card: ${costs.cheapestOption.name} at ₹${costs.cheapestOption.totalInr.toLocaleString("en-IN")}/mo (compute ₹${costs.cheapestOption.computeInr.toLocaleString("en-IN")}, storage ₹${costs.cheapestOption.storageInr.toLocaleString("en-IN")}, transfer ₹${costs.cheapestOption.transferInr.toLocaleString("en-IN")}).`
  );

  return {
    serviceModel,
    deploymentModel,
    serviceRuleId,
    deploymentRuleId,
    serviceSummary,
    deploymentSummary,
    reasons,
    workloadStats: {
      peakRps,
      avgRps: Number(avgRps.toFixed(2)),
      minRps,
      peakToAvgRatio,
      isBursty,
    },
  };
}
