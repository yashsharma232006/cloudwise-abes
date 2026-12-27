/**
 * Automated verification script for CloudWise calculation engine.
 * Verifies every Page 1 formula and system parameter by hand-checked assertions.
 *
 * Run with: npm run test:engine
 */
import assert from "node:assert/strict";
import { SYSTEM_PARAMETERS, WORKLOAD_TEMPLATES } from "../src/config/abesCloud";
import { calculateInstancesNeeded, simulateElasticity } from "../src/lib/cloudwise/simulator";
import { runCloudWiseEstimate } from "../src/lib/cloudwise/engine";

// 1. Verify Page 1 system parameters
assert.equal(SYSTEM_PARAMETERS.targetUtilisation, 0.7, "Target utilisation must be 70%");
assert.equal(SYSTEM_PARAMETERS.minInstances, 1, "Minimum instances must be 1");
assert.equal(SYSTEM_PARAMETERS.scaleUpDelayHours, 1, "Scale-up delay must be 1 hour");
assert.equal(SYSTEM_PARAMETERS.daysPerMonth, 30, "Billing month must be 30 days");
assert.equal(SYSTEM_PARAMETERS.hoursPerMonth, 720, "Billing month must be 720 hours");

// 2. Verify instance calculation formula: ceil(rps / (capacity * 0.7)), min 1
assert.equal(calculateInstancesNeeded(0, 100), 1, "0 req/s must still keep min 1 instance");
assert.equal(calculateInstancesNeeded(70, 100), 1, "70 req/s on 100 cap @70% = exactly 1");
assert.equal(calculateInstancesNeeded(71, 100), 2, "71 req/s on 100 cap @70% = ceil(1.014) = 2");
assert.equal(calculateInstancesNeeded(105, 150), 1, "105 req/s on PaaS 150 cap @70% = 1");
assert.equal(calculateInstancesNeeded(106, 150), 2, "106 req/s on PaaS 150 cap @70% = 2");
assert.equal(calculateInstancesNeeded(280, 400), 1, "280 req/s on VM Large 400 cap @70% = 1");
assert.equal(calculateInstancesNeeded(281, 400), 2, "281 req/s on VM Large 400 cap @70% = 2");

// 3. Verify 1-hour scale-up delay & SLA breach detection
const spikeCurve = new Array(24).fill(50);
spikeCurve[5] = 280; // on VM Small (eff cap 70 req/s): needs 4 instances
spikeCurve[6] = 280; // scale-up from hour 5 arrives now -> no breach
const sim = simulateElasticity(spikeCurve, "iaas_small");
assert.equal(sim.hourlySeries[5].neededInstances, 4);
assert.equal(sim.hourlySeries[5].activeInstances, 1, "Hour 5 must still have only 1 active due to 1h delay");
assert.equal(sim.hourlySeries[5].slaBreach, true, "Hour 5 must be flagged as SLA breach");
assert.equal(sim.hourlySeries[6].activeInstances, 4, "Hour 6 must have all 4 instances active");
assert.equal(sim.hourlySeries[6].slaBreach, false, "Hour 6 should recover with no SLA breach");
assert.equal(sim.slaBreachCount, 1);

// 4. Verify Reserved IaaS 40% discount, 720h billing, On-Premise amortization, and Mixed Plan <= min(OD, Res)
const flatCurve = new Array(24).fill(140); // VM Small needs 2 every hour (eff cap 70)
const flatEst = runCloudWiseEstimate({
  users: 100,
  trafficCurve: flatCurve,
  storageGb: 100,
  dataOutGb: 50,
  needsOsControl: false,
  dataMustStayOnCampus: false,
});
const smallOd = flatEst.costs.iaasOnDemandOptions.find((o) => o.id === "ondemand_iaas_small")!;
const smallRes = flatEst.costs.iaasReservedOptions.find((o) => o.id === "reserved_iaas_small")!;
assert.equal(smallOd.computeInr, 2 * 720 * 4, "On-demand VM Small compute = 2 * 720 * 4");
assert.equal(smallRes.computeInr, 2 * 720 * 4 * 0.6, "Reserved VM Small compute = 40% off");
assert.equal(flatEst.costs.storageCostInr, 200, "100 GB * ₹2 = ₹200");
assert.equal(flatEst.costs.transferCostInr, 250, "50 GB * ₹5 = ₹250");
assert.equal(flatEst.costs.saas.computeInr, 15000, "100 users * ₹150 = ₹15,000");
assert.equal(
  flatEst.costs.mixedPlan.totalMonthlyInr <= flatEst.costs.bestIaasOnDemand.totalInr,
  true,
  "Optimal mixed plan must never exceed pure on-demand"
);
assert.equal(
  flatEst.costs.mixedPlan.totalMonthlyInr <= flatEst.costs.bestIaasReserved.totalInr,
  true,
  "Optimal mixed plan must never exceed pure reserved"
);

// 5. Verify all templates pass and produce sensible recommendations
for (const tpl of WORKLOAD_TEMPLATES) {
  const est = runCloudWiseEstimate({
    users: tpl.users,
    trafficCurve: tpl.trafficCurve,
    storageGb: tpl.storageGb,
    dataOutGb: tpl.dataOutGb,
    needsOsControl: tpl.needsOsControl,
    dataMustStayOnCampus: tpl.dataMustStayOnCampus,
  });
  assert.ok(est.recommendation.reasons.length >= 2, `${tpl.name} must produce reasons`);
  if (tpl.needsOsControl) {
    assert.equal(est.recommendation.serviceModel, "IaaS", `${tpl.name} with OS control must recommend IaaS`);
  }
  if (tpl.dataMustStayOnCampus) {
    assert.ok(
      est.recommendation.deploymentModel === "Private" ||
        est.recommendation.deploymentModel === "Hybrid",
      `${tpl.name} with campus data must recommend Private or Hybrid`
    );
  }
  console.log(
    `[OK] ${tpl.name}: ${est.recommendation.serviceModel} + ${est.recommendation.deploymentModel} | Cheapest: ${est.costs.cheapestOption.name} (₹${est.costs.cheapestOption.totalInr}) | Waste: ${est.simulation.overProvisioningWastePct}% | Breaches: ${est.simulation.slaBreachCount} | Mixed: ₹${est.costs.mixedPlan.totalMonthlyInr}`
  );
}

console.log("\nAll CloudWise engine assertions passed!");
