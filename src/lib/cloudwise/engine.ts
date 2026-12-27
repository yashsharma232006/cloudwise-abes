import {
  ABES_CLOUD_RATE_CARD,
  SYSTEM_PARAMETERS,
  type ComputeOptionId,
} from "@/config/abesCloud";
import type { WorkloadInput } from "./schema";
import { calculateCosts, type CostComparisonResult } from "./costs";
import { recommendArchitecture, type RecommendationResult } from "./recommend";
import {
  simulateElasticity,
  type ElasticitySimulationResult,
} from "./simulator";

export interface CloudWiseEstimate {
  generatedAt: string;
  systemParameters: typeof SYSTEM_PARAMETERS;
  rateCardProvider: string;
  workload: WorkloadInput;
  recommendation: RecommendationResult;
  costs: CostComparisonResult;
  simulation: ElasticitySimulationResult;
}

/**
 * Picks the default compute option to simulate in the 24-hour elasticity chart
 * based on the workload's recommended model and cheapest IaaS VM tier.
 */
function pickDefaultSimulationOption(
  workload: WorkloadInput,
  costs: CostComparisonResult,
  recommendation: RecommendationResult
): ComputeOptionId {
  if (workload.simulationOption) {
    return workload.simulationOption;
  }
  if (recommendation.serviceModel === "PaaS") {
    return "paas";
  }
  // Extract VM id from best on-demand id (e.g. "ondemand_iaas_medium" -> "iaas_medium")
  const raw = costs.bestIaasOnDemand.id.replace("ondemand_", "");
  if (
    raw === "iaas_small" ||
    raw === "iaas_medium" ||
    raw === "iaas_large"
  ) {
    return raw;
  }
  return "iaas_medium";
}

export function runCloudWiseEstimate(
  workload: WorkloadInput
): CloudWiseEstimate {
  const costs = calculateCosts(workload);
  const recommendation = recommendArchitecture(workload, costs);
  const simOption = pickDefaultSimulationOption(
    workload,
    costs,
    recommendation
  );
  const simulation = simulateElasticity(workload.trafficCurve, simOption);

  return {
    generatedAt: new Date().toISOString(),
    systemParameters: SYSTEM_PARAMETERS,
    rateCardProvider: ABES_CLOUD_RATE_CARD.providerName,
    workload,
    recommendation,
    costs,
    simulation,
  };
}
