import { workloadSchema, type WorkloadInput } from "./schema";

export interface ParsedWorkloadResponse {
  workload: WorkloadInput;
  suggestedName: string;
  source: "huggingface-ai" | "deterministic-parser";
  modelUsed?: string;
  notes: string[];
}

function buildCurveFromPattern(
  pattern: "erp" | "meals" | "exam" | "steady" | "night" | "ecommerce",
  peakRps: number
): number[] {
  const shapes: Record<typeof pattern, number[]> = {
    erp: [
      0.04, 0.03, 0.02, 0.02, 0.03, 0.05, 0.12, 0.25, 0.6, 0.9, 1.0, 0.88,
      0.66, 0.84, 0.97, 0.92, 0.7, 0.4, 0.25, 0.2, 0.16, 0.12, 0.08, 0.05,
    ],
    meals: [
      0.06, 0.04, 0.02, 0.02, 0.03, 0.06, 0.1, 0.18, 0.35, 0.25, 0.32, 0.68,
      0.92, 0.76, 0.28, 0.22, 0.28, 0.42, 0.65, 1.0, 0.92, 0.58, 0.28, 0.12,
    ],
    exam: [
      0.02, 0.02, 0.01, 0.01, 0.02, 0.03, 0.05, 0.08, 0.14, 0.22, 0.78, 1.0,
      0.82, 0.58, 0.4, 0.28, 0.2, 0.14, 0.11, 0.09, 0.06, 0.04, 0.03, 0.02,
    ],
    steady: [
      0.72, 0.7, 0.68, 0.68, 0.7, 0.74, 0.8, 0.88, 0.94, 0.98, 1.0, 0.98,
      0.96, 0.98, 1.0, 0.98, 0.94, 0.88, 0.84, 0.8, 0.78, 0.76, 0.74, 0.72,
    ],
    night: [
      0.82, 0.65, 0.42, 0.25, 0.15, 0.1, 0.12, 0.18, 0.25, 0.3, 0.34, 0.38,
      0.42, 0.4, 0.38, 0.42, 0.52, 0.65, 0.82, 0.95, 1.0, 0.98, 0.94, 0.88,
    ],
    ecommerce: [
      0.1, 0.07, 0.05, 0.04, 0.05, 0.08, 0.15, 0.28, 0.42, 0.55, 0.68, 0.76,
      0.82, 0.74, 0.68, 0.72, 0.8, 0.88, 0.95, 1.0, 0.96, 0.78, 0.45, 0.22,
    ],
  };

  return shapes[pattern].map((mult) => Math.max(1, Math.round(peakRps * mult)));
}

/**
 * Deterministic fallback parser so the plain-English auto-fill bonus works
 * reliably with zero paid API keys or card requirements.
 */
function parseDeterministically(prompt: string): ParsedWorkloadResponse {
  const lower = prompt.toLowerCase();
  const notes: string[] = [];

  // Extract users
  let users = 250;
  const userMatch = lower.match(
    /(\d[\d,]*)\s*(?:users?|students?|customers?|people|employees?|members?|faculty|riders?)/
  );
  if (userMatch) {
    users = Math.max(1, parseInt(userMatch[1].replace(/,/g, ""), 10));
    notes.push(`Detected ${users.toLocaleString("en-IN")} users.`);
  }

  // Extract storage GB/TB
  let storageGb = 150;
  const storageTbMatch = lower.match(/(\d+(?:\.\d+)?)\s*tb\s*(?:of\s*)?(?:storage|data|disk|files?)?/);
  const storageGbMatch = lower.match(/(\d+(?:\.\d+)?)\s*gb\s*(?:of\s*)?(?:storage|data|disk|files?|database|db)/);
  if (storageTbMatch) {
    storageGb = Math.round(parseFloat(storageTbMatch[1]) * 1000);
    notes.push(`Converted ${storageTbMatch[1]} TB storage to ${storageGb} GB.`);
  } else if (storageGbMatch) {
    storageGb = Math.round(parseFloat(storageGbMatch[1]));
    notes.push(`Detected ${storageGb} GB storage.`);
  }

  // Extract egress/transfer GB/TB
  let dataOutGb = Math.max(100, Math.round(users * 0.6));
  const egressTbMatch = lower.match(/(\d+(?:\.\d+)?)\s*tb\s*(?:of\s*)?(?:egress|transfer|bandwidth|data[- ]?out|traffic)/);
  const egressGbMatch = lower.match(/(\d+(?:\.\d+)?)\s*gb\s*(?:of\s*)?(?:egress|transfer|bandwidth|data[- ]?out|traffic)/);
  if (egressTbMatch) {
    dataOutGb = Math.round(parseFloat(egressTbMatch[1]) * 1000);
    notes.push(`Detected ${dataOutGb} GB monthly egress.`);
  } else if (egressGbMatch) {
    dataOutGb = Math.round(parseFloat(egressGbMatch[1]));
    notes.push(`Detected ${dataOutGb} GB monthly egress.`);
  }

  // Extract explicit peak req/s if provided
  let peakRps = 0;
  const rpsMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:req\/s|rps|requests?\s*(?:per|\/)\s*sec(?:ond)?)/);
  if (rpsMatch) {
    peakRps = Math.max(1, Math.round(parseFloat(rpsMatch[1])));
    notes.push(`Detected explicit peak traffic of ${peakRps} req/s.`);
  }

  // Detect OS-level control
  const needsOsControl =
    /\b(os[- ]?level|root access|custom kernel|linux kernel|ssh|custom driver|docker host|vm control|bare metal|kernel module|system packages|custom os)\b/.test(
      lower
    );
  if (needsOsControl) {
    notes.push("Enabled OS-level control based on prompt keywords.");
  }

  // Detect campus data residency
  const dataMustStayOnCampus =
    /\b(on[- ]?campus|stay on campus|in[- ]?house|college server|campus only|strict privacy|data residency|confidential campus|local campus|cannot leave campus|must not leave campus)\b/.test(
      lower
    );
  if (dataMustStayOnCampus) {
    notes.push("Enabled on-campus data residency requirement.");
  }

  // Detect traffic shape & title
  let pattern: Parameters<typeof buildCurveFromPattern>[0] = "ecommerce";
  let suggestedName = "Custom Startup Workload";

  if (/\b(food|canteen|mess|delivery|restaurant|lunch|dinner|breakfast|zomato|swiggy)\b/.test(lower)) {
    pattern = "meals";
    suggestedName = "Campus Food / Mess App";
    if (!peakRps) peakRps = Math.max(120, Math.round(users * 0.22));
  } else if (/\b(exam|result|admit card|registration spike|flash sale|ticket|hackathon)\b/.test(lower)) {
    pattern = "exam";
    suggestedName = "High-Spike Exam / Event Portal";
    if (!peakRps) peakRps = Math.max(250, Math.round(users * 0.25));
  } else if (/\b(erp|attendance|college|timetable|office|academic|portal|faculty|9[- ]to[- ]5|weekday)\b/.test(lower)) {
    pattern = "erp";
    suggestedName = "Campus ERP / Academic Portal";
    if (!peakRps) peakRps = Math.max(100, Math.round(users * 0.35));
  } else if (/\b(iot|sensor|telemetry|24x7|24\/7|steady|constant|monitoring|mqtt)\b/.test(lower)) {
    pattern = "steady";
    suggestedName = "Steady 24×7 Telemetry Service";
    if (!peakRps) peakRps = Math.max(150, Math.round(users * 0.6));
  } else if (/\b(stream|video|gaming|night|ott|evening|music|entertainment)\b/.test(lower)) {
    pattern = "night";
    suggestedName = "Evening Streaming / Media App";
    if (!peakRps) peakRps = Math.max(180, Math.round(users * 0.28));
  } else {
    if (!peakRps) peakRps = Math.max(80, Math.round(users * 0.2));
  }

  const trafficCurve = buildCurveFromPattern(pattern, Math.min(peakRps, 20000));
  notes.push(`Generated 24-hour "${pattern}" traffic curve peaking at ${Math.max(...trafficCurve)} req/s.`);

  return {
    workload: {
      users,
      storageGb,
      dataOutGb,
      needsOsControl,
      dataMustStayOnCampus,
      trafficCurve,
    },
    suggestedName,
    source: "deterministic-parser",
    notes,
  };
}

/**
 * Optional AI Bonus: Uses Hugging Face free Inference API when HF_TOKEN is set.
 * Falls back cleanly and transparently to the deterministic parser if not configured.
 */
export async function parseWorkloadFromEnglish(
  prompt: string
): Promise<ParsedWorkloadResponse> {
  const token = process.env.HF_TOKEN;
  const model =
    process.env.HF_MODEL || "Qwen/Qwen2.5-7B-Instruct";

  if (!token) {
    return parseDeterministically(prompt);
  }

  try {
    const response = await fetch(
      "https://router.huggingface.co/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          max_tokens: 450,
          messages: [
            {
              role: "system",
              content:
                'Convert a cloud workload description into STRICT JSON with keys: {"name": string, "users": integer, "storageGb": number, "dataOutGb": number, "needsOsControl": boolean, "dataMustStayOnCampus": boolean, "trafficCurve": array of exactly 24 non-negative integers representing req/s from hour 00 to 23}. Return JSON only, no markdown.',
            },
            {
              role: "user",
              content: prompt,
            },
          ],
        }),
        signal: AbortSignal.timeout(12000),
      }
    );

    if (!response.ok) {
      const fallback = parseDeterministically(prompt);
      fallback.notes.unshift(
        `Hugging Face API returned HTTP ${response.status}; fell back to local rule parser.`
      );
      return fallback;
    }

    const data = await response.json();
    const rawContent: string = data?.choices?.[0]?.message?.content ?? "";
    const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      const fallback = parseDeterministically(prompt);
      fallback.notes.unshift(
        "AI output was not valid JSON; fell back to local rule parser."
      );
      return fallback;
    }

    const parsedJson = JSON.parse(jsonMatch[0]);
    const validated = workloadSchema.safeParse(parsedJson);
    if (!validated.success) {
      const fallback = parseDeterministically(prompt);
      fallback.notes.unshift(
        "AI output failed validation; fell back to local rule parser."
      );
      return fallback;
    }

    return {
      workload: validated.data,
      suggestedName:
        typeof parsedJson.name === "string" && parsedJson.name.trim().length > 1
          ? parsedJson.name.trim().slice(0, 80)
          : "AI-Generated Scenario",
      source: "huggingface-ai",
      modelUsed: model,
      notes: [`Parsed via Hugging Face free Inference API (${model}).`],
    };
  } catch {
    const fallback = parseDeterministically(prompt);
    fallback.notes.unshift(
      "Hugging Face API unreachable or timed out; fell back to local rule parser."
    );
    return fallback;
  }
}
