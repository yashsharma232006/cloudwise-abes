import {
  ABES_CLOUD_RATE_CARD,
  SYSTEM_PARAMETERS,
  type ComputeOptionId,
} from "@/config/abesCloud";

export interface HourlySimulationPoint {
  hour: number;
  label: string;
  rps: number;
  neededInstances: number;
  activeInstances: number;
  fixedPeakInstances: number;
  effectiveCapacityRps: number;
  deficitInstances: number;
  deficitRps: number;
  slaBreach: boolean;
  scaleEvent: "up-delayed" | "down" | "steady";
  hourlyCostElasticInr: number;
  hourlyCostFixedInr: number;
}

export interface ElasticitySimulationResult {
  optionId: ComputeOptionId;
  optionName: string;
  capacityRps: number;
  effectiveCapacityPerInstanceRps: number;
  hourlyRateInr: number;
  targetUtilisation: number;
  minInstances: number;
  scaleUpDelayHours: number;
  peakRps: number;
  avgRps: number;
  peakInstances: number;
  minNeededInstances: number;
  totalNeededInstanceHoursPerDay: number;
  totalFixedInstanceHoursPerDay: number;
  totalActiveInstanceHoursPerDay: number;
  overProvisioningWastePct: number;
  dailyElasticCostInr: number;
  dailyFixedCostInr: number;
  dailySavingsInr: number;
  monthlyElasticCostInr: number;
  monthlyFixedCostInr: number;
  monthlySavingsInr: number;
  slaBreachCount: number;
  slaBreachHours: number[];
  hourlySeries: HourlySimulationPoint[];
  assumptionNote: string;
}

export function getComputeOptionMeta(optionId: ComputeOptionId) {
  if (optionId === "paas") {
    return {
      id: "paas" as const,
      name: ABES_CLOUD_RATE_CARD.paas.name,
      shortName: ABES_CLOUD_RATE_CARD.paas.shortName,
      capacityRps: ABES_CLOUD_RATE_CARD.paas.capacityRps,
      hourlyRateInr: ABES_CLOUD_RATE_CARD.paas.hourlyRateInr,
    };
  }
  const vm = ABES_CLOUD_RATE_CARD.iaasVms[optionId];
  return {
    id: vm.id,
    name: vm.name,
    shortName: vm.shortName,
    capacityRps: vm.capacityRps,
    hourlyRateInr: vm.hourlyRateInr,
  };
}

/**
 * Core formula from Page 1:
 *   Instances needed in an hour = ceiling(rps / (capacity * targetUtilisation)),
 *   never below minimum instances.
 */
export function calculateInstancesNeeded(
  rps: number,
  instanceCapacityRps: number,
  targetUtilisation: number = SYSTEM_PARAMETERS.targetUtilisation,
  minInstances: number = SYSTEM_PARAMETERS.minInstances
): number {
  const effectiveCapacity = instanceCapacityRps * targetUtilisation;
  const raw = Math.ceil(rps / effectiveCapacity);
  return Math.max(minInstances, raw);
}

/**
 * Simulates 24-hour elastic scaling with the configured scale-up delay.
 *
 * Delay model:
 * - At hour 0, the cluster starts at `minInstances` (baseline provisioned instance).
 * - Whenever `needed[h] > ready`, new instances are requested during hour `h`
 *   and become active starting from hour `h + scaleUpDelayHours`.
 * - Because only scale-up has a delay, scale-down takes effect immediately when
 *   demand falls below the ready pool.
 * - Any hour where `activeInstances < neededInstances` is flagged as an SLA breach.
 */
export function simulateElasticity(
  trafficCurve: number[],
  optionId: ComputeOptionId
): ElasticitySimulationResult {
  const option = getComputeOptionMeta(optionId);
  const { targetUtilisation, minInstances, scaleUpDelayHours, daysPerMonth } =
    SYSTEM_PARAMETERS;

  const effectiveCapacityPerInstanceRps = Number(
    (option.capacityRps * targetUtilisation).toFixed(2)
  );

  const neededByHour = trafficCurve.map((rps) =>
    calculateInstancesNeeded(
      rps,
      option.capacityRps,
      targetUtilisation,
      minInstances
    )
  );

  const peakInstances = Math.max(...neededByHour);
  const minNeededInstances = Math.min(...neededByHour);
  const peakRps = Math.max(...trafficCurve);
  const avgRps =
    trafficCurve.reduce((sum, val) => sum + val, 0) / trafficCurve.length;

  // Track scheduled scale-up completions by hour index
  const readyAtHour: number[] = new Array(24).fill(minInstances);
  const hourlySeries: HourlySimulationPoint[] = [];

  for (let h = 0; h < 24; h++) {
    const rps = trafficCurve[h];
    const needed = neededByHour[h];

    const ready =
      h === 0 ? minInstances : Math.max(minInstances, readyAtHour[h]);

    let active: number;
    let scaleEvent: HourlySimulationPoint["scaleEvent"] = "steady";

    if (needed > ready) {
      // Scale-up requested now, serves traffic only after scaleUpDelayHours
      active = ready;
      scaleEvent = "up-delayed";
      const arriveHour = h + scaleUpDelayHours;
      if (arriveHour < 24) {
        readyAtHour[arriveHour] = Math.max(readyAtHour[arriveHour], needed);
      }
    } else if (needed < ready) {
      active = needed;
      scaleEvent = "down";
      if (h + 1 < 24) {
        readyAtHour[h + 1] = Math.max(readyAtHour[h + 1], needed);
      }
    } else {
      active = ready;
      if (h + 1 < 24) {
        readyAtHour[h + 1] = Math.max(readyAtHour[h + 1], needed);
      }
    }

    const deficitInstances = Math.max(0, needed - active);
    const slaBreach = deficitInstances > 0;
    const effectiveCapacityRps = Number(
      (active * option.capacityRps * targetUtilisation).toFixed(2)
    );
    const deficitRps = Number(
      Math.max(0, rps - effectiveCapacityRps).toFixed(2)
    );

    hourlySeries.push({
      hour: h,
      label: `${String(h).padStart(2, "0")}:00`,
      rps,
      neededInstances: needed,
      activeInstances: active,
      fixedPeakInstances: peakInstances,
      effectiveCapacityRps,
      deficitInstances,
      deficitRps,
      slaBreach,
      scaleEvent,
      hourlyCostElasticInr: Number((needed * option.hourlyRateInr).toFixed(2)),
      hourlyCostFixedInr: Number(
        (peakInstances * option.hourlyRateInr).toFixed(2)
      ),
    });
  }

  const totalNeededInstanceHoursPerDay = neededByHour.reduce(
    (sum, n) => sum + n,
    0
  );
  const totalActiveInstanceHoursPerDay = hourlySeries.reduce(
    (sum, p) => sum + p.activeInstances,
    0
  );
  const totalFixedInstanceHoursPerDay = peakInstances * 24;

  const overProvisioningWastePct =
    totalFixedInstanceHoursPerDay > 0
      ? Number(
          (
            ((totalFixedInstanceHoursPerDay - totalNeededInstanceHoursPerDay) /
              totalFixedInstanceHoursPerDay) *
            100
          ).toFixed(2)
        )
      : 0;

  const dailyElasticCostInr = Number(
    (totalNeededInstanceHoursPerDay * option.hourlyRateInr).toFixed(2)
  );
  const dailyFixedCostInr = Number(
    (totalFixedInstanceHoursPerDay * option.hourlyRateInr).toFixed(2)
  );
  const dailySavingsInr = Number(
    (dailyFixedCostInr - dailyElasticCostInr).toFixed(2)
  );

  const monthlyElasticCostInr = Number(
    (dailyElasticCostInr * daysPerMonth).toFixed(2)
  );
  const monthlyFixedCostInr = Number(
    (dailyFixedCostInr * daysPerMonth).toFixed(2)
  );
  const monthlySavingsInr = Number(
    (monthlyFixedCostInr - monthlyElasticCostInr).toFixed(2)
  );

  const slaBreachHours = hourlySeries
    .filter((p) => p.slaBreach)
    .map((p) => p.hour);

  return {
    optionId: option.id,
    optionName: option.name,
    capacityRps: option.capacityRps,
    effectiveCapacityPerInstanceRps,
    hourlyRateInr: option.hourlyRateInr,
    targetUtilisation,
    minInstances,
    scaleUpDelayHours,
    peakRps,
    avgRps: Number(avgRps.toFixed(2)),
    peakInstances,
    minNeededInstances,
    totalNeededInstanceHoursPerDay,
    totalFixedInstanceHoursPerDay,
    totalActiveInstanceHoursPerDay,
    overProvisioningWastePct,
    dailyElasticCostInr,
    dailyFixedCostInr,
    dailySavingsInr,
    monthlyElasticCostInr,
    monthlyFixedCostInr,
    monthlySavingsInr,
    slaBreachCount: slaBreachHours.length,
    slaBreachHours,
    hourlySeries,
    assumptionNote: `Simulation starts hour 00:00 at ${minInstances} instance(s). New scale-up capacity becomes active ${scaleUpDelayHours} hour(s) later; scale-down is immediate.`,
  };
}
