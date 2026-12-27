import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { CloudWiseEstimate } from "./engine";
import { formatHourRange } from "./format";

function inrPlain(n: number): string {
  return `Rs. ${new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 2,
  }).format(n)}`;
}

export function exportEstimateToPdf(
  estimate: CloudWiseEstimate,
  scenarioName = "CloudWise Workload Scenario"
) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 28, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text("CloudWise — Cost & Elasticity Report", 14, 13);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(
    `ABES Cloud (Simulated) | Generated ${new Date(
      estimate.generatedAt
    ).toLocaleString("en-IN")}`,
    14,
    21
  );

  // Scenario summary
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(scenarioName, 14, 38);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Users: ${estimate.workload.users.toLocaleString("en-IN")}   |   Storage: ${
      estimate.workload.storageGb
    } GB   |   Egress: ${estimate.workload.dataOutGb} GB/mo   |   OS Control: ${
      estimate.workload.needsOsControl ? "Yes" : "No"
    }   |   On-Campus Data: ${
      estimate.workload.dataMustStayOnCampus ? "Yes" : "No"
    }`,
    14,
    45
  );

  // Recommendation box
  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(191, 219, 254);
  doc.roundedRect(14, 51, pageWidth - 28, 28, 2, 2, "FD");
  doc.setTextColor(30, 58, 138);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(
    `Recommended: ${estimate.recommendation.serviceModel} + ${estimate.recommendation.deploymentModel} Cloud`,
    18,
    59
  );
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  const reasonsWrapped = doc.splitTextToSize(
    estimate.recommendation.reasons.join(" "),
    pageWidth - 36
  );
  doc.text(reasonsWrapped.slice(0, 3), 18, 66);

  // Monthly Cost Comparison Table
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("Monthly Cost Comparison (30-day month, ABES Cloud rate card)", 14, 89);

  autoTable(doc, {
    startY: 93,
    head: [["Option", "Specs", "Compute", "Storage", "Transfer", "Total / mo"]],
    body: estimate.costs.primaryComparison.map((row) => [
      row.name + (row.isOverallCheapest ? " (Lowest)" : ""),
      row.specs,
      inrPlain(row.computeInr),
      inrPlain(row.storageInr),
      inrPlain(row.transferInr),
      inrPlain(row.totalInr),
    ]),
    styles: { fontSize: 8.2, cellPadding: 2.5 },
    headStyles: { fillColor: [30, 58, 138], textColor: 255 },
    columnStyles: {
      2: { halign: "right" },
      3: { halign: "right" },
      4: { halign: "right" },
      5: { halign: "right", fontStyle: "bold" },
    },
  });

  const afterCostY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 140;

  // Mixed Plan & Break-even summary
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Bonus Analysis: Optimal Mixed Plan & Break-Even", 14, afterCostY + 10);

  autoTable(doc, {
    startY: afterCostY + 14,
    head: [["Metric", "Value"]],
    body: [
      [
        "Optimal Mixed Plan",
        `${estimate.costs.mixedPlan.vmName}: ${estimate.costs.mixedPlan.reservedBaseInstances} reserved base + up to ${estimate.costs.mixedPlan.maxOnDemandBurstInstances} on-demand burst`,
      ],
      [
        "Mixed Plan Monthly Total",
        `${inrPlain(estimate.costs.mixedPlan.totalMonthlyInr)} (saves ${inrPlain(
          estimate.costs.mixedPlan.savingsVsPureOnDemandInr
        )} vs pure on-demand)`,
      ],
      [
        "On-Premise Break-Even vs Cheapest Cloud",
        estimate.costs.breakEven.breakEvenVsCheapestCloudMonth
          ? `Month ${estimate.costs.breakEven.breakEvenVsCheapestCloudMonth} (vs ${estimate.costs.breakEven.cheapestCloudLabel})`
          : `Beyond ${estimate.costs.breakEven.horizonMonths} months (cloud remains cheaper)`,
      ],
      [
        "Elasticity Over-Provisioning Waste",
        `${estimate.simulation.overProvisioningWastePct}% (${estimate.simulation.optionName})`,
      ],
      [
        "Money Saved by Elastic Scaling",
        `${inrPlain(estimate.simulation.monthlySavingsInr)}/month (${inrPlain(
          estimate.simulation.dailySavingsInr
        )}/day)`,
      ],
      [
        "SLA Breach Hours (1h scale-up delay)",
        estimate.simulation.slaBreachCount > 0
          ? estimate.simulation.slaBreachHours.map(formatHourRange).join(", ")
          : "None (0 breaches)",
      ],
    ],
    styles: { fontSize: 8.2, cellPadding: 2.5 },
    headStyles: { fillColor: [15, 23, 42], textColor: 255 },
    columnStyles: { 0: { fontStyle: "bold", cellWidth: 72 } },
  });

  const afterBonusY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? 210;

  // Hourly simulation table on page 2 for complete auditability
  doc.addPage();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `24-Hour Elasticity Simulation — ${estimate.simulation.optionName}`,
    14,
    16
  );
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Target utilisation: ${Math.round(
      estimate.systemParameters.targetUtilisation * 100
    )}% | Min instances: ${
      estimate.systemParameters.minInstances
    } | Scale-up delay: ${estimate.systemParameters.scaleUpDelayHours} hr`,
    14,
    22
  );

  autoTable(doc, {
    startY: 27,
    head: [
      [
        "Hour",
        "Traffic (req/s)",
        "Needed",
        "Active",
        "Fixed Peak",
        "Deficit (req/s)",
        "Status",
      ],
    ],
    body: estimate.simulation.hourlySeries.map((h) => [
      formatHourRange(h.hour),
      String(h.rps),
      String(h.neededInstances),
      String(h.activeInstances),
      String(h.fixedPeakInstances),
      h.deficitRps > 0 ? String(h.deficitRps) : "0",
      h.slaBreach ? "SLA BREACH" : "OK",
    ]),
    styles: { fontSize: 7.8, cellPadding: 2 },
    headStyles: { fillColor: [30, 58, 138], textColor: 255 },
    didParseCell(data) {
      if (data.section === "body" && data.column.index === 6) {
        if (data.cell.raw === "SLA BREACH") {
          data.cell.styles.textColor = [190, 18, 60];
          data.cell.styles.fontStyle = "bold";
        } else {
          data.cell.styles.textColor = [4, 120, 87];
        }
      }
    },
  });

  // Suppress unused variable warning for clarity
  void afterBonusY;

  const safeSlug = scenarioName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 48);

  doc.save(`cloudwise-${safeSlug || "report"}.pdf`);
}
