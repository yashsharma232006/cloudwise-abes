import {
  ABES_CLOUD_RATE_CARD,
  SYSTEM_PARAMETERS,
  type VmSizeId,
} from "@/config/abesCloud";
import type { WorkloadInput } from "./schema";
import { calculateInstancesNeeded } from "./simulator";

export type CostCategory =
  | "iaas_on_demand"
  | "iaas_reserved"
  | "paas"
  | "saas"
  | "on_premise";

export interface MonthlyCostBreakdown {
  id: string;
  category: CostCategory;
  name: string;
  shortName: string;
  specs: string;
  peakInstances: number;
  instanceHoursPerMonth: number;
  computeInr: number;
  storageInr: number;
  transferInr: number;
  totalInr: number;
  notes: string;
  isCheapestInCategory?: boolean;
  isOverallCheapest?: boolean;
}

export interface MixedPlanHourlyPoint {
  hour: number;
  label: string;
  neededInstances: number;
  reservedInstances: number;
  onDemandInstances: number;
}

export interface MixedPlanResult {
  vmSize: VmSizeId;
  vmName: string;
  reservedBaseInstances: number;
  maxOnDemandBurstInstances: number;
  peakInstances: number;
  reservedComputeInr: number;
  onDemandComputeInr: number;
  totalComputeInr: number;
  storageInr: number;
  transferInr: number;
  totalMonthlyInr: number;
  savingsVsPureOnDemandInr: number;
  savingsVsPureReservedInr: number;
  hourlyMix: MixedPlanHourlyPoint[];
  allCandidates: Array<{
    vmSize: VmSizeId;
    vmName: string;
    reservedBaseInstances: number;
    totalMonthlyInr: number;
  }>;
}

export interface BreakEvenPoint {
  month: number;
  onPremiseCumulativeInr: number;
  iaasOnDemandCumulativeInr: number;
  iaasReservedCumulativeInr: number;
  paasCumulativeInr: number;
  saasCumulativeInr: number;
  mixedPlanCumulativeInr: number;
}

export interface BreakEvenSummary {
  horizonMonths: number;
  onPremiseServers: number;
  onPremiseUpfrontCapexInr: number;
  onPremiseMonthlyRecurringInr: number;
  breakEvenVsOnDemandMonth: number | null;
  breakEvenVsReservedMonth: number | null;
  breakEvenVsPaaSMonth: number | null;
  breakEvenVsSaaSMonth: number | null;
  breakEvenVsMixedMonth: number | null;
  cheapestCloudLabel: string;
  cheapestCloudMonthlyInr: number;
  breakEvenVsCheapestCloudMonth: number | null;
  series: BreakEvenPoint[];
}

export interface CostComparisonResult {
  storageCostInr: number;
  transferCostInr: number;
  iaasOnDemandOptions: MonthlyCostBreakdown[];
  iaasReservedOptions: MonthlyCostBreakdown[];
  bestIaasOnDemand: MonthlyCostBreakdown;
  bestIaasReserved: MonthlyCostBreakdown;
  paas: MonthlyCostBreakdown;
  saas: MonthlyCostBreakdown;
  onPremise: MonthlyCostBreakdown;
  /** The 5 headline comparison options required by the spec */
  primaryComparison: MonthlyCostBreakdown[];
  cheapestOption: MonthlyCostBreakdown;
  mixedPlan: MixedPlanResult;
  breakEven: BreakEvenSummary;
}

const VM_SIZE_ORDER: VmSizeId[] = ["iaas_small", "iaas_medium", "iaas_large"];

function round2(n: number): number {
  return Number(n.toFixed(2));
}

export function calculateCosts(workload: WorkloadInput): CostComparisonResult {
  const { daysPerMonth, hoursPerMonth, targetUtilisation, minInstances, breakEvenHorizonMonths } =
    SYSTEM_PARAMETERS;

  const storageInr = round2(
    workload.storageGb * ABES_CLOUD_RATE_CARD.storagePerGbMonthInr
  );
  const transferInr = round2(
    workload.dataOutGb * ABES_CLOUD_RATE_CARD.dataTransferOutPerGbInr
  );

  const peakRps = Math.max(...workload.trafficCurve);

  // 1. On-Demand IaaS (Small, Medium, Large) with elastic hourly scaling
  const iaasOnDemandOptions: MonthlyCostBreakdown[] = VM_SIZE_ORDER.map((vmId) => {
    const vm = ABES_CLOUD_RATE_CARD.iaasVms[vmId];
    const neededByHour = workload.trafficCurve.map((rps) =>
      calculateInstancesNeeded(rps, vm.capacityRps, targetUtilisation, minInstances)
    );
    const peakInstances = Math.max(...neededByHour);
    const dailyHours = neededByHour.reduce((s, n) => s + n, 0);
    const monthlyHours = dailyHours * daysPerMonth;
    const computeInr = round2(monthlyHours * vm.hourlyRateInr);

    return {
      id: `ondemand_${vmId}`,
      category: "iaas_on_demand",
      name: `${vm.name} (On-Demand)`,
      shortName: `${vm.shortName} OD`,
      specs: vm.specs,
      peakInstances,
      instanceHoursPerMonth: monthlyHours,
      computeInr,
      storageInr,
      transferInr,
      totalInr: round2(computeInr + storageInr + transferInr),
      notes: `Elastic hourly scaling at ₹${vm.hourlyRateInr}/hr, ${vm.capacityRps} req/s each.`,
    };
  });

  const bestIaasOnDemand = [...iaasOnDemandOptions].sort(
    (a, b) => a.totalInr - b.totalInr
  )[0];
  bestIaasOnDemand.isCheapestInCategory = true;

  // 2. Reserved IaaS (Small, Medium, Large): 40% off, billed for all 720 hours/month
  const reservedFactor = 1 - ABES_CLOUD_RATE_CARD.reservedDiscountRate;
  const iaasReservedOptions: MonthlyCostBreakdown[] = VM_SIZE_ORDER.map((vmId) => {
    const vm = ABES_CLOUD_RATE_CARD.iaasVms[vmId];
    const neededByHour = workload.trafficCurve.map((rps) =>
      calculateInstancesNeeded(rps, vm.capacityRps, targetUtilisation, minInstances)
    );
    const peakInstances = Math.max(...neededByHour);
    const monthlyHours = peakInstances * hoursPerMonth;
    const effectiveRate = vm.hourlyRateInr * reservedFactor;
    const computeInr = round2(monthlyHours * effectiveRate);

    return {
      id: `reserved_${vmId}`,
      category: "iaas_reserved",
      name: `${vm.name} (Reserved)`,
      shortName: `${vm.shortName} Res.`,
      specs: vm.specs,
      peakInstances,
      instanceHoursPerMonth: monthlyHours,
      computeInr,
      storageInr,
      transferInr,
      totalInr: round2(computeInr + storageInr + transferInr),
      notes: `40% off (₹${round2(effectiveRate)}/hr), billed 720 hrs/mo for ${peakInstances} peak instance(s).`,
    };
  });

  const bestIaasReserved = [...iaasReservedOptions].sort(
    (a, b) => a.totalInr - b.totalInr
  )[0];
  bestIaasReserved.isCheapestInCategory = true;

  // 3. PaaS App Instance (₹6/hr, 150 req/s, scales 1 instance at a time)
  const paasCfg = ABES_CLOUD_RATE_CARD.paas;
  const paasNeededByHour = workload.trafficCurve.map((rps) =>
    calculateInstancesNeeded(rps, paasCfg.capacityRps, targetUtilisation, minInstances)
  );
  const paasPeak = Math.max(...paasNeededByHour);
  const paasMonthlyHours =
    paasNeededByHour.reduce((s, n) => s + n, 0) * daysPerMonth;
  const paasComputeInr = round2(paasMonthlyHours * paasCfg.hourlyRateInr);

  const paas: MonthlyCostBreakdown = {
    id: "paas",
    category: "paas",
    name: paasCfg.name,
    shortName: "PaaS",
    specs: `${paasCfg.capacityRps} req/s per instance`,
    peakInstances: paasPeak,
    instanceHoursPerMonth: paasMonthlyHours,
    computeInr: paasComputeInr,
    storageInr,
    transferInr,
    totalInr: round2(paasComputeInr + storageInr + transferInr),
    notes: `Managed elastic runtime at ₹${paasCfg.hourlyRateInr}/hr; scales 1 instance at a time.`,
  };

  // 4. SaaS Subscription (₹150/user/month, unlimited capacity)
  const saasCfg = ABES_CLOUD_RATE_CARD.saas;
  const saasComputeInr = round2(workload.users * saasCfg.perUserMonthlyInr);
  const saas: MonthlyCostBreakdown = {
    id: "saas",
    category: "saas",
    name: saasCfg.name,
    shortName: "SaaS",
    specs: "Unlimited request capacity",
    peakInstances: 0,
    instanceHoursPerMonth: 0,
    computeInr: saasComputeInr,
    storageInr,
    transferInr,
    totalInr: round2(saasComputeInr + storageInr + transferInr),
    notes: `${workload.users.toLocaleString("en-IN")} users × ₹${saasCfg.perUserMonthlyInr}/mo + rate-card storage & egress.`,
  };

  // 5. On-Premise Server (= VM Large, 400 req/s)
  const onPremCfg = ABES_CLOUD_RATE_CARD.onPremise;
  const onPremServers = calculateInstancesNeeded(
    peakRps,
    onPremCfg.capacityRps,
    targetUtilisation,
    minInstances
  );
  const onPremAmortizedPerServer =
    onPremCfg.oneTimeCostInr / onPremCfg.amortizationMonths;
  const onPremMonthlyCapex = onPremServers * onPremAmortizedPerServer;
  const onPremMonthlyPower = onPremServers * onPremCfg.monthlyPowerAndUpkeepInr;
  const onPremComputeInr = round2(onPremMonthlyCapex + onPremMonthlyPower);

  const onPremise: MonthlyCostBreakdown = {
    id: "on_premise",
    category: "on_premise",
    name: onPremCfg.name,
    shortName: "On-Premise",
    specs: `${onPremServers} server(s) (= VM Large, 400 req/s)`,
    peakInstances: onPremServers,
    instanceHoursPerMonth: onPremServers * hoursPerMonth,
    computeInr: onPremComputeInr,
    storageInr,
    transferInr,
    totalInr: round2(onPremComputeInr + storageInr + transferInr),
    notes: `₹${round2(onPremMonthlyCapex).toLocaleString("en-IN")}/mo amortized CapEx (36 mo) + ₹${onPremMonthlyPower.toLocaleString("en-IN")}/mo power & upkeep.`,
  };

  const primaryComparison: MonthlyCostBreakdown[] = [
    bestIaasOnDemand,
    bestIaasReserved,
    paas,
    saas,
    onPremise,
  ];

  const cheapestOption = [...primaryComparison].sort(
    (a, b) => a.totalInr - b.totalInr
  )[0];
  cheapestOption.isOverallCheapest = true;

  // 6. BONUS: Mixed Plan Optimizer (Reserved base + On-Demand peaks)
  let bestMix: MixedPlanResult | null = null;
  const allCandidates: MixedPlanResult["allCandidates"] = [];

  for (const vmId of VM_SIZE_ORDER) {
    const vm = ABES_CLOUD_RATE_CARD.iaasVms[vmId];
    const neededByHour = workload.trafficCurve.map((rps) =>
      calculateInstancesNeeded(rps, vm.capacityRps, targetUtilisation, minInstances)
    );
    const peak = Math.max(...neededByHour);
    const reservedRate = vm.hourlyRateInr * reservedFactor;

    let bestForVm: { r: number; totalCompute: number; resCompute: number; odCompute: number } | null = null;

    for (let r = 0; r <= peak; r++) {
      const resCompute = r * hoursPerMonth * reservedRate;
      const odHours =
        daysPerMonth *
        neededByHour.reduce((sum, n) => sum + Math.max(0, n - r), 0);
      const odCompute = odHours * vm.hourlyRateInr;
      const totalCompute = resCompute + odCompute;

      if (!bestForVm || totalCompute < bestForVm.totalCompute) {
        bestForVm = { r, totalCompute, resCompute, odCompute };
      }
    }

    if (bestForVm) {
      const totalMonthlyInr = round2(
        bestForVm.totalCompute + storageInr + transferInr
      );
      allCandidates.push({
        vmSize: vmId,
        vmName: vm.name,
        reservedBaseInstances: bestForVm.r,
        totalMonthlyInr,
      });

      if (!bestMix || totalMonthlyInr < bestMix.totalMonthlyInr) {
        const hourlyMix: MixedPlanHourlyPoint[] = neededByHour.map((n, h) => ({
          hour: h,
          label: `${String(h).padStart(2, "0")}:00`,
          neededInstances: n,
          reservedInstances: Math.min(n, bestForVm!.r),
          onDemandInstances: Math.max(0, n - bestForVm!.r),
        }));

        const maxOnDemandBurstInstances = Math.max(
          ...hourlyMix.map((p) => p.onDemandInstances)
        );

        const pureOdCompute =
          daysPerMonth * neededByHour.reduce((s, n) => s + n, 0) * vm.hourlyRateInr;
        const pureResCompute = peak * hoursPerMonth * reservedRate;

        bestMix = {
          vmSize: vmId,
          vmName: vm.name,
          reservedBaseInstances: bestForVm.r,
          maxOnDemandBurstInstances,
          peakInstances: peak,
          reservedComputeInr: round2(bestForVm.resCompute),
          onDemandComputeInr: round2(bestForVm.odCompute),
          totalComputeInr: round2(bestForVm.totalCompute),
          storageInr,
          transferInr,
          totalMonthlyInr,
          savingsVsPureOnDemandInr: round2(pureOdCompute - bestForVm.totalCompute),
          savingsVsPureReservedInr: round2(pureResCompute - bestForVm.totalCompute),
          hourlyMix,
          allCandidates: [],
        };
      }
    }
  }

  const mixedPlan: MixedPlanResult = {
    ...(bestMix as MixedPlanResult),
    allCandidates: allCandidates.sort(
      (a, b) => a.totalMonthlyInr - b.totalMonthlyInr
    ),
  };

  // 7. BONUS: Break-Even Analysis (Cumulative cost over Months 1..48)
  const onPremiseUpfrontCapexInr = onPremServers * onPremCfg.oneTimeCostInr;
  const onPremiseMonthlyRecurringInr = round2(
    onPremMonthlyPower + storageInr + transferInr
  );

  const cloudCandidatesForBreakEven = [
    { label: bestIaasOnDemand.name, monthly: bestIaasOnDemand.totalInr },
    { label: bestIaasReserved.name, monthly: bestIaasReserved.totalInr },
    { label: paas.name, monthly: paas.totalInr },
    { label: saas.name, monthly: saas.totalInr },
    { label: `Mixed Plan (${mixedPlan.vmName})`, monthly: mixedPlan.totalMonthlyInr },
  ].sort((a, b) => a.monthly - b.monthly);

  const cheapestCloud = cloudCandidatesForBreakEven[0];

  const series: BreakEvenPoint[] = [];
  let breakEvenVsOnDemandMonth: number | null = null;
  let breakEvenVsReservedMonth: number | null = null;
  let breakEvenVsPaaSMonth: number | null = null;
  let breakEvenVsSaaSMonth: number | null = null;
  let breakEvenVsMixedMonth: number | null = null;
  let breakEvenVsCheapestCloudMonth: number | null = null;

  for (let m = 1; m <= breakEvenHorizonMonths; m++) {
    const onPremCum = round2(
      onPremiseUpfrontCapexInr + m * onPremiseMonthlyRecurringInr
    );
    const odCum = round2(m * bestIaasOnDemand.totalInr);
    const resCum = round2(m * bestIaasReserved.totalInr);
    const paasCum = round2(m * paas.totalInr);
    const saasCum = round2(m * saas.totalInr);
    const mixCum = round2(m * mixedPlan.totalMonthlyInr);
    const cheapestCloudCum = round2(m * cheapestCloud.monthly);

    if (breakEvenVsOnDemandMonth === null && onPremCum <= odCum) {
      breakEvenVsOnDemandMonth = m;
    }
    if (breakEvenVsReservedMonth === null && onPremCum <= resCum) {
      breakEvenVsReservedMonth = m;
    }
    if (breakEvenVsPaaSMonth === null && onPremCum <= paasCum) {
      breakEvenVsPaaSMonth = m;
    }
    if (breakEvenVsSaaSMonth === null && onPremCum <= saasCum) {
      breakEvenVsSaaSMonth = m;
    }
    if (breakEvenVsMixedMonth === null && onPremCum <= mixCum) {
      breakEvenVsMixedMonth = m;
    }
    if (breakEvenVsCheapestCloudMonth === null && onPremCum <= cheapestCloudCum) {
      breakEvenVsCheapestCloudMonth = m;
    }

    series.push({
      month: m,
      onPremiseCumulativeInr: onPremCum,
      iaasOnDemandCumulativeInr: odCum,
      iaasReservedCumulativeInr: resCum,
      paasCumulativeInr: paasCum,
      saasCumulativeInr: saasCum,
      mixedPlanCumulativeInr: mixCum,
    });
  }

  return {
    storageCostInr: storageInr,
    transferCostInr: transferInr,
    iaasOnDemandOptions,
    iaasReservedOptions,
    bestIaasOnDemand,
    bestIaasReserved,
    paas,
    saas,
    onPremise,
    primaryComparison,
    cheapestOption,
    mixedPlan,
    breakEven: {
      horizonMonths: breakEvenHorizonMonths,
      onPremiseServers: onPremServers,
      onPremiseUpfrontCapexInr,
      onPremiseMonthlyRecurringInr,
      breakEvenVsOnDemandMonth,
      breakEvenVsReservedMonth,
      breakEvenVsPaaSMonth,
      breakEvenVsSaaSMonth,
      breakEvenVsMixedMonth,
      cheapestCloudLabel: cheapestCloud.label,
      cheapestCloudMonthlyInr: cheapestCloud.monthly,
      breakEvenVsCheapestCloudMonth,
      series,
    },
  };
}
