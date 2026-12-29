/**
 * ============================================================================
 * CLOUDWISE — SINGLE SOURCE OF TRUTH CONFIGURATION
 * ============================================================================
 * All system parameters and ABES Cloud rate card values from Page 1 of the
 * Problem 2 (CloudWise) specification live in this one file so they are easy
 * to audit, explain, and modify live during the viva.
 */

export const SYSTEM_PARAMETERS = {
  /** Target utilisation per instance (70%) */
  targetUtilisation: 0.7,
  /** Minimum running instances at every hour */
  minInstances: 1,
  /** Scale-up delay in hours: a new instance serves traffic only from the next hour */
  scaleUpDelayHours: 1,
  /** Billing month length used for all monthly cost comparisons */
  daysPerMonth: 30,
  /** Total hours in a 30-day billing month (30 × 24) */
  hoursPerMonth: 720,
  /** On-premise server CapEx amortization period in months */
  onPremAmortizationMonths: 36,
  /** Break-even projection horizon in months (bonus feature) */
  breakEvenHorizonMonths: 48,
} as const;

export type VmSizeId = "iaas_small" | "iaas_medium" | "iaas_large";
export type ComputeOptionId = VmSizeId | "paas";

export interface VmTierConfig {
  id: VmSizeId;
  name: string;
  shortName: string;
  specs: string;
  vcpu: number;
  ramGb: number;
  hourlyRateInr: number;
  capacityRps: number;
}

export const ABES_CLOUD_RATE_CARD = {
  providerName: "ABES Cloud (Fictional)",
  currencySymbol: "₹",
  reservedDiscountRate: 0.4, // 40% off, charged for all 720 hours of the month
  iaasVms: {
    iaas_small: {
      id: "iaas_small",
      name: "IaaS VM Small",
      shortName: "VM Small",
      specs: "2 vCPU, 4 GB RAM",
      vcpu: 2,
      ramGb: 4,
      hourlyRateInr: 4,
      capacityRps: 100,
    },
    iaas_medium: {
      id: "iaas_medium",
      name: "IaaS VM Medium",
      shortName: "VM Medium",
      specs: "4 vCPU, 8 GB RAM",
      vcpu: 4,
      ramGb: 8,
      hourlyRateInr: 8,
      capacityRps: 200,
    },
    iaas_large: {
      id: "iaas_large",
      name: "IaaS VM Large",
      shortName: "VM Large",
      specs: "8 vCPU, 16 GB RAM",
      vcpu: 8,
      ramGb: 16,
      hourlyRateInr: 16,
      capacityRps: 400,
    },
  } satisfies Record<VmSizeId, VmTierConfig>,
  paas: {
    id: "paas" as const,
    name: "PaaS App Instance",
    shortName: "PaaS",
    specs: "Managed runtime, scales 1 instance at a time",
    hourlyRateInr: 6,
    capacityRps: 150,
  },
  saas: {
    id: "saas" as const,
    name: "SaaS Subscription",
    shortName: "SaaS",
    specs: "Fully managed per-user subscription",
    perUserMonthlyInr: 150,
    capacityRps: null, // Unlimited
  },
  onPremise: {
    id: "on_premise" as const,
    name: "On-Premise Server",
    shortName: "On-Prem",
    specs: "Equivalent to VM Large (8 vCPU, 16 GB RAM)",
    oneTimeCostInr: 240000,
    amortizationMonths: SYSTEM_PARAMETERS.onPremAmortizationMonths,
    monthlyPowerAndUpkeepInr: 3000,
    capacityRps: 400,
  },
  storagePerGbMonthInr: 2,
  dataTransferOutPerGbInr: 5,
} as const;

export interface WorkloadTemplate {
  id: string;
  name: string;
  tagline: string;
  users: number;
  storageGb: number;
  dataOutGb: number;
  needsOsControl: boolean;
  dataMustStayOnCampus: boolean;
  trafficCurve: number[]; // 24 hourly req/s values (00:00 to 23:00)
  description: string;
}

export const WORKLOAD_TEMPLATES: WorkloadTemplate[] = [
  {
    id: "college-erp",
    name: "College ERP",
    tagline: "Campus academic portal with 9-to-5 spikes",
    users: 800,
    storageGb: 500,
    dataOutGb: 1200,
    needsOsControl: false,
    dataMustStayOnCampus: true,
    trafficCurve: [
      10, 8, 5, 5, 8, 15, 35, 80, 190, 290, 320, 280,
      210, 270, 310, 295, 220, 120, 80, 65, 55, 40, 25, 15,
    ],
    description:
      "Student attendance, timetables, internal marks, and fee records with strict on-campus data residency.",
  },
  {
    id: "food-delivery",
    name: "Food Delivery",
    tagline: "Sharp lunch & dinner bursts around hostels",
    users: 2500,
    storageGb: 350,
    dataOutGb: 2400,
    needsOsControl: false,
    dataMustStayOnCampus: false,
    trafficCurve: [
      30, 18, 10, 8, 12, 25, 45, 70, 95, 110, 160, 340,
      460, 380, 150, 110, 145, 210, 330, 520, 480, 300, 140, 60,
    ],
    description:
      "Campus canteen & local delivery startup with dramatic meal-time traffic bursts and zero OS-level requirements.",
  },
  {
    id: "exam-results",
    name: "Exam Results Portal",
    tagline: "Massive sudden spike on result declaration",
    users: 4000,
    storageGb: 200,
    dataOutGb: 3500,
    needsOsControl: true,
    dataMustStayOnCampus: false,
    trafficCurve: [
      12, 10, 8, 8, 10, 15, 30, 55, 90, 140, 680, 920,
      740, 510, 360, 240, 170, 120, 95, 75, 55, 35, 22, 15,
    ],
    description:
      "Short-lived extreme burst workload needing custom caching/OS tuning and rapid elastic scaling.",
  },
  {
    id: "incubation-saas",
    name: "ABES Incubation SaaS",
    tagline: "Small team internal CRM / collaboration tool",
    users: 40,
    storageGb: 80,
    dataOutGb: 150,
    needsOsControl: false,
    dataMustStayOnCampus: false,
    trafficCurve: [
      4, 3, 2, 2, 2, 4, 8, 14, 24, 32, 36, 34,
      28, 30, 35, 32, 26, 18, 12, 10, 8, 6, 5, 4,
    ],
    description:
      "Early-stage startup team of 40 users with steady, light traffic — ideal to test SaaS cost effectiveness.",
  },
  {
    id: "campus-iot",
    name: "Campus IoT Telemetry",
    tagline: "Custom kernel drivers & steady 24×7 ingestion",
    users: 120,
    storageGb: 2000,
    dataOutGb: 900,
    needsOsControl: true,
    dataMustStayOnCampus: true,
    trafficCurve: [
      180, 175, 170, 172, 175, 185, 200, 220, 240, 250, 245, 240,
      235, 240, 250, 245, 235, 220, 210, 200, 195, 190, 185, 180,
    ],
    description:
      "Smart lab sensors sending continuous MQTT telemetry requiring custom Linux packages and campus privacy.",
  },
];

export const PROJECT_METADATA = {
  appName: "CloudWise",
  problemNumber: 2,
  problemTitle: "CloudWise — Service-Model & Cost Advisor",
  course: "Fundamental Cloud Computing (25VA302)",
  institution: "ABES Engineering College, Ghaziabad",
  defaultRollNo: process.env.ROLL_NO || "2500320101347",
};
