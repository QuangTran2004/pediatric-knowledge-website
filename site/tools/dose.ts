/** Dose arithmetic. No database access: the calculator runs in the browser on rows the server has already verified. */
import type { Citation } from "@/knowledge/claims";

export type Basis = "PER_DOSE" | "PER_DAY" | "FIXED_PER_DOSE" | "FIXED_PER_DAY" | "PER_MINUTE" | "PER_HOUR";
export interface Dose {
  id: number; key: string; indication: string; route: string; neonatal: boolean; ageMin: number | null; ageMax: number | null; weightMin: number | null; weightMax: number | null; ageText: string; basis: Basis; low: number; high: number; unit: string; perDayMin: number | null; perDayMax: number | null;
  maxSingle: number | null; maxDaily: number | null; maxUnit: string | null; maxSinglePerKg: number | null; maxDailyPerKg: number | null; maxRate: number | null; maxNote: string; duration: string | null; note: string | null; source: Citation;
}
export const BASIS_VI: Record<Basis, string> = { PER_DOSE: "mỗi lần", PER_DAY: "mỗi ngày (chia các lần)", FIXED_PER_DOSE: "liều cố định mỗi lần", FIXED_PER_DAY: "tổng liều cố định mỗi ngày", PER_MINUTE: "truyền liên tục, mỗi phút", PER_HOUR: "truyền liên tục, mỗi giờ" };
const TIME_VI: Record<Basis, string> = { PER_DOSE: "lần", FIXED_PER_DOSE: "lần", FIXED_PER_DAY: "ngày", PER_DAY: "ngày", PER_MINUTE: "phút", PER_HOUR: "giờ" };
/** The source gives one amount for newborns and older children alike ("from birth to less than 18 years"). A row that ends within
 * two months of birth ("sơ sinh đến 1 tháng", "trẻ đẻ non") stays a newborn dose. */
export const fromBirthOn = (d: Pick<Dose, "neonatal" | "ageMax">) => d.neonatal && (d.ageMax === null || d.ageMax > 60);
export const isInfusion = (b: Basis) => b === "PER_MINUTE" || b === "PER_HOUR";
/** Thousands are set apart by a space, never by a dot: "3.000 µg" can be read as three micrograms next to a source that writes decimals with a dot. */
const fmt = (n: number) => new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 3 }).format(n).replaceAll(".", "\u00a0");
export const range = (a: number, b: number) => (a === b ? fmt(a) : `${fmt(a)}–${fmt(b)}`);
/** "15 mg/kg/lần" or "40–90 mg/kg/ngày": the time base is always written out. */
export const doseText = (d: Pick<Dose, "basis" | "low" | "high" | "unit">) => `${range(d.low, d.high)} ${d.unit}/${TIME_VI[d.basis]}`;

export interface DoseInput { weightKg: number; ageDays: number; heightCm?: number }
export interface DoseResult { ok: boolean; reasons: string[]; steps: string[]; perDose: [number, number] | null; perDay: [number, number] | null; rate: { value: [number, number]; per: string }[] | null; unit: string; capped: string[]; warnings: string[] }

const UNIT_MG: Record<string, number> = { mg: 1, g: 1000, mcg: 0.001, "µg": 0.001 };
/** Pure arithmetic on a verified dose row. Refuses instead of guessing when an input is missing or outside the range the source covers. */
export function computeDose(d: Dose, i: DoseInput): DoseResult {
  const base = d.unit.split("/")[0];
  const res: DoseResult = { ok: false, reasons: [], steps: [], perDose: null, perDay: null, rate: null, unit: base, capped: [], warnings: [] };
  if (!(i.weightKg > 0.3 && i.weightKg < 200)) res.reasons.push("Cần nhập cân nặng thực của trẻ (0,3–200 kg)");
  if (!(i.ageDays >= 0 && i.ageDays <= 19 * 366)) res.reasons.push("Cần nhập tuổi của trẻ");
  if (d.ageMin !== null && i.ageDays < d.ageMin) res.reasons.push(`Nguồn chỉ nêu liều này cho: ${d.ageText}`);
  if (d.ageMax !== null && i.ageDays > d.ageMax) res.reasons.push(`Nguồn chỉ nêu liều này cho: ${d.ageText}`);
  if (i.ageDays <= 28 && !d.neonatal) res.reasons.push("Trẻ sơ sinh cần liều riêng; dòng này không phải liều sơ sinh");
  if (d.neonatal && i.ageDays > 28 && (d.ageMax ?? 28) <= 28) res.reasons.push("Dòng này chỉ dùng cho trẻ sơ sinh");
  if (d.weightMin !== null && i.weightKg < d.weightMin) res.reasons.push(`Nguồn chỉ áp dụng khi cân nặng từ ${fmt(d.weightMin)} kg`);
  if (d.weightMax !== null && i.weightKg > d.weightMax) res.reasons.push(`Nguồn chỉ áp dụng khi cân nặng đến ${fmt(d.weightMax)} kg`);
  const perM2 = /\/m2$|\/m²$/.test(d.unit);
  if (perM2 && !i.heightCm) res.reasons.push("Liều theo diện tích da cần thêm chiều cao");
  if (res.reasons.length) return res;

  let factor = 1, by = "";
  const fixed = d.basis === "FIXED_PER_DOSE" || d.basis === "FIXED_PER_DAY";
  if (fixed) by = "liều cố định";
  else if (perM2) { factor = Math.sqrt((i.heightCm! * i.weightKg) / 3600); by = `${fmt(factor)} m²`; res.steps.push(`Diện tích da (Mosteller) = √(${fmt(i.heightCm!)} × ${fmt(i.weightKg)} / 3600) = ${fmt(factor)} m²`); }
  else { factor = i.weightKg; by = `${fmt(i.weightKg)} kg`; }
  let lo = d.low * factor, hi = d.high * factor;
  if (!fixed) res.steps.push(`${doseText(d)} × ${by} = ${range(lo, hi)} ${base}/${TIME_VI[d.basis]}`);
  else res.steps.push(`Liều cố định theo nguồn: ${range(lo, hi)} ${base}/${TIME_VI[d.basis]}`);
  const toBase = (v: number, u: string | null) => (u && u !== base && UNIT_MG[u] && UNIT_MG[base] ? (v * UNIT_MG[u]) / UNIT_MG[base] : v);
  const capSingle = Math.min(d.maxSingle !== null ? toBase(d.maxSingle, d.maxUnit) : Infinity, d.maxSinglePerKg !== null ? d.maxSinglePerKg * i.weightKg : Infinity);
  const capDaily = Math.min(d.maxDaily !== null ? toBase(d.maxDaily, d.maxUnit) : Infinity, d.maxDailyPerKg !== null ? d.maxDailyPerKg * i.weightKg : Infinity);
  const clip = (cap: number, label: string, unitTime: string) => { if (hi > cap + 1e-9) { res.capped.push(`${label}: ${fmt(cap)} ${base}/${unitTime}`); res.steps.push(`Vượt ${label.toLowerCase()} ${fmt(cap)} ${base}/${unitTime} → dùng mức tối đa`); hi = cap; lo = Math.min(lo, cap); } };
  if (isInfusion(d.basis)) {
    const t = TIME_VI[d.basis];
    if (d.maxRate !== null) clip(d.maxRate * factor, "Tốc độ tối đa", t);
    res.rate = [{ value: [lo, hi], per: t }];
    if (d.basis === "PER_MINUTE") {
      const inMg = /^(µg|mcg)$/.test(base) && hi * 60 >= 1000 ? ` = ${range((lo * 60) / 1000, (hi * 60) / 1000)} mg/giờ` : "";
      res.rate.push({ value: [lo * 60, hi * 60], per: "giờ" }); res.steps.push(`× 60 phút = ${range(lo * 60, hi * 60)} ${base}/giờ${inMg}`);
    }
    res.warnings.push("Tốc độ bơm tính bằng ml/giờ phụ thuộc nồng độ đã pha. Hệ thống không giả định nồng độ; muốn đổi thì tự nhập lượng thuốc và thể tích đã pha.");
    if (d.maxRate === null) res.warnings.push(d.maxNote);
    res.ok = true;
    return res;
  }
  const n: [number, number] | null = d.perDayMin !== null ? [d.perDayMin, d.perDayMax ?? d.perDayMin] : null;
  if (d.basis === "PER_DAY" || d.basis === "FIXED_PER_DAY") {
    clip(capDaily, "Liều tối đa mỗi ngày", "ngày");
    res.perDay = [lo, hi];
    if (n) {
      let a = lo / n[1], b = hi / n[0];
      if (b > capSingle) { res.capped.push(`Liều tối đa mỗi lần: ${fmt(capSingle)} ${base}`); b = capSingle; a = Math.min(a, b); }
      res.perDose = [a, b];
      res.steps.push(`Chia ${range(n[0], n[1])} lần/ngày: ${range(a, b)} ${base}/lần`);
    } else res.warnings.push("Nguồn không ghi số lần dùng trong ngày; không tự chia liều.");
  } else {
    clip(capSingle, "Liều tối đa mỗi lần", "lần");
    res.perDose = [lo, hi];
    if (n) {
      const day = hi * n[1];
      res.steps.push(`Tối đa ${fmt(n[1])} lần/ngày: ${fmt(day)} ${base}/ngày`);
      if (day > capDaily + 1e-9) { res.warnings.push(`Dùng đủ ${fmt(n[1])} lần sẽ vượt liều tối đa mỗi ngày (${fmt(capDaily)} ${base}/ngày): phải giảm số lần hoặc liều mỗi lần.`); res.steps.push(`Giới hạn tổng liều ngày: ${fmt(capDaily)} ${base}/ngày`); }
      res.perDay = [lo * n[0], Math.min(day, capDaily)];
    } else if (Number.isFinite(capDaily)) res.warnings.push(`Tổng liều trong ngày không quá ${fmt(capDaily)} ${base}.`);
  }
  if (!Number.isFinite(capSingle) && !Number.isFinite(capDaily)) res.warnings.push(d.maxNote);
  res.ok = true;
  return res;
}

/** Units in which the amount in a syringe may be entered for a rate given in this unit; international units convert to nothing else. */
export const amountUnits = (base: string) => (UNIT_MG[base] ? ["mg", "µg", "g"] : [base]);
/** ml per hour from the amount of drug and the total volume that the user has actually prepared. Nothing is assumed: null when either is missing. */
export function pumpRate(rate: NonNullable<DoseResult["rate"]>, base: string, amount: number, amountUnit: string, volumeMl: number): { ml: [number, number]; steps: string[] } | null {
  const perHour = rate.find((r) => r.per === "giờ")?.value;
  if (!perHour || !(amount > 0) || !(volumeMl > 0) || !Number.isFinite(amount) || !Number.isFinite(volumeMl)) return null;
  const same = amountUnit === base;
  if (!same && !(UNIT_MG[amountUnit] && UNIT_MG[base])) return null;
  const inBase = same ? amount : (amount * UNIT_MG[amountUnit]) / UNIT_MG[base], conc = inBase / volumeMl;
  const ml: [number, number] = [perHour[0] / conc, perHour[1] / conc];
  return { ml, steps: [`Nồng độ = ${fmt(amount)} ${amountUnit} / ${fmt(volumeMl)} ml = ${fmt(conc)} ${base}/ml`, `${range(...perHour)} ${base}/giờ ÷ ${fmt(conc)} ${base}/ml = ${range(...ml)} ml/giờ`] };
}
