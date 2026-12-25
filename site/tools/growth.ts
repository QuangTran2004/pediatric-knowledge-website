/** LMS z-scores for the WHO Child Growth Standards (0–5 y) and Growth Reference (5–19 y). */
export type Lms = { l: number; m: number; s: number };
export type Indicator = "wfa" | "lhfa" | "hcfa" | "bfa" | "wfl" | "wfh";
export const WEIGHT_BASED: Indicator[] = ["wfa", "bfa", "wfl", "wfh"];

export const lmsZ = (y: number, { l, m, s }: Lms) => (Math.abs(l) < 1e-9 ? Math.log(y / m) / s : ((y / m) ** l - 1) / (l * s));
export const lmsValue = (z: number, { l, m, s }: Lms) => (Math.abs(l) < 1e-9 ? m * Math.exp(s * z) : m * (1 + l * s * z) ** (1 / l));

/** WHO restricts the LMS method to |z| ≤ 3 for weight-based indicators; beyond that the distance between SD2 and SD3 is used. */
export function whoZ(y: number, p: Lms, weightBased: boolean): number {
  const z = lmsZ(y, p);
  if (!weightBased || Math.abs(z) <= 3) return z;
  if (z > 3) { const sd3 = lmsValue(3, p); return 3 + (y - sd3) / (sd3 - lmsValue(2, p)); }
  const sd3 = lmsValue(-3, p);
  return -3 + (y - sd3) / (lmsValue(-2, p) - sd3);
}
/** Normal cumulative distribution (Abramowitz–Stegun 26.2.17, error < 7.5e-8). */
export function percentile(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989422804014327 * Math.exp((-z * z) / 2);
  const p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return 100 * (z > 0 ? 1 - p : p);
}
/** A z-score this far out is more often a measuring or typing error than a child (WHO flagging limits). */
export const IMPLAUSIBLE: Record<Indicator, [number, number]> = { wfa: [-6, 5], lhfa: [-6, 6], hcfa: [-5, 5], bfa: [-5, 5], wfl: [-5, 5], wfh: [-5, 5] };
export const INDICATOR_VI: Record<Indicator, string> = { wfa: "Cân nặng theo tuổi", lhfa: "Chiều dài/chiều cao theo tuổi", hcfa: "Vòng đầu theo tuổi", bfa: "BMI theo tuổi", wfl: "Cân nặng theo chiều dài", wfh: "Cân nặng theo chiều cao" };

export interface Band { text: string; tone: "ok" | "watch" | "alert" }
/** WHO names for the z-score bands. Classification only; it does not diagnose. */
export function band(ind: Indicator, z: number, ageDays: number): Band {
  const older = ageDays > 1856;
  if (ind === "lhfa") return z < -3 ? { text: "Dưới −3 SD: thấp còi mức độ nặng", tone: "alert" } : z < -2 ? { text: "Dưới −2 SD: thấp còi", tone: "watch" } : z > 3 ? { text: "Trên +3 SD: rất cao", tone: "watch" } : { text: "Từ −2 đến +3 SD", tone: "ok" };
  if (ind === "hcfa") return z < -3 ? { text: "Dưới −3 SD: đầu rất nhỏ so với tuổi", tone: "alert" } : z < -2 ? { text: "Dưới −2 SD: đầu nhỏ so với tuổi", tone: "watch" } : z > 3 ? { text: "Trên +3 SD: đầu rất to so với tuổi", tone: "alert" } : z > 2 ? { text: "Trên +2 SD: đầu to so với tuổi", tone: "watch" } : { text: "Từ −2 đến +2 SD", tone: "ok" };
  if (ind === "wfa") return z < -3 ? { text: "Dưới −3 SD: nhẹ cân mức độ nặng", tone: "alert" } : z < -2 ? { text: "Dưới −2 SD: nhẹ cân", tone: "watch" } : z > 1 ? { text: "Trên +1 SD: cần xét BMI hoặc cân nặng theo chiều cao", tone: "watch" } : { text: "Từ −2 đến +1 SD", tone: "ok" };
  if (z < -3) return { text: older ? "Dưới −3 SD: gầy mức độ nặng" : "Dưới −3 SD: gầy còm mức độ nặng", tone: "alert" };
  if (z < -2) return { text: older ? "Dưới −2 SD: gầy" : "Dưới −2 SD: gầy còm", tone: "watch" };
  if (older) return z > 2 ? { text: "Trên +2 SD: béo phì", tone: "alert" } : z > 1 ? { text: "Trên +1 SD: thừa cân", tone: "watch" } : { text: "Từ −2 đến +1 SD", tone: "ok" };
  return z > 3 ? { text: "Trên +3 SD: béo phì", tone: "alert" } : z > 2 ? { text: "Trên +2 SD: thừa cân", tone: "watch" } : z > 1 ? { text: "Trên +1 SD: có nguy cơ thừa cân", tone: "watch" } : { text: "Từ −2 đến +1 SD", tone: "ok" };
}
