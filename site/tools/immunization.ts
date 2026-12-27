/** Dates and ages for the immunization tools (directive 16, IV). Pure functions: the rules come in as data, each with its source; nothing here knows a medical number.
 * What these functions never do: say that a child may be vaccinated. They say which published rule covers the age, what it asks for, and what is missing. */
export interface Span { d?: number; w?: number; m?: number; y?: number }
export interface ScheduleRow { id: string; vaccine: string; covers?: string[]; name?: string; dose: string; kind?: string; age: string; at: Span; until?: Span; after?: { row: string; gap: Span }; gap?: string; rollout?: string; note?: string }
export interface CatchRule { id: string; vaccine: string; by: string; who: string; from: Span; to?: Span; through?: Span; naive?: boolean; doses?: number; offsets?: Span[]; min_gap?: Span; rule: string; refer?: boolean }
export interface MinRule { vaccine: string; series?: string; by: string; doses: { min_age?: Span; gap?: Span; plan_age?: Span; plan_gap?: Span }[]; max_age?: Span; first_max?: Span; text: string }

const DAY = 86_400_000;
/** "2026-02-30" is no date: it must not turn into 2 March without a word. */
export function parseDay(s: string | undefined | null): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? ""); if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t); return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? t / DAY : null;
}
export const iso = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);
export const vi = (day: number) => iso(day).split("-").reverse().join("/");
/** Calendar months and years, as sources count them: one month after 31 January is the last day of February. */
export function addSpan(day: number, s: Span): number {
  const d = new Date(day * DAY), months = (s.y ?? 0) * 12 + (s.m ?? 0), y = d.getUTCFullYear(), m = d.getUTCMonth() + months, last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return Date.UTC(y, m, Math.min(d.getUTCDate(), last)) / DAY + (s.w ?? 0) * 7 + (s.d ?? 0);
}
/** The end of an age written "đến 12 tuổi" or "đến 15 tháng": the day on which the next year or month begins. */
const beyond = (s: Span): Span => (s.y !== undefined ? { ...s, y: s.y + 1 } : s.m !== undefined ? { ...s, m: s.m + 1 } : s.w !== undefined ? { ...s, w: s.w + 1 } : { ...s, d: (s.d ?? 0) + 1 });
const UNIT: [keyof Span, string][] = [["y", "năm"], ["m", "tháng"], ["w", "tuần"], ["d", "ngày"]];
export const spanText = (s: Span) => UNIT.filter(([k]) => s[k]).map(([k, w]) => `${s[k]} ${w}`).join(" ") || "0 ngày";

export interface Age { days: number; weeks: number; months: number; text: string }
export function ageAt(birth: number, on: number): Age | null {
  if (on < birth) return null;
  let months = 0; { const a = new Date(birth * DAY), b = new Date(on * DAY); months = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth(); if (addSpan(birth, { m: months }) > on) months--; }
  const days = on - birth, rest = on - addSpan(birth, { m: months }), y = Math.floor(months / 12), m = months % 12;
  const text = days < 28 ? `${days} ngày` : months < 3 ? `${Math.floor(days / 7)} tuần ${days % 7 ? `${days % 7} ngày` : ""}`.trim() : months < 24 ? `${months} tháng${rest ? ` ${rest} ngày` : ""}` : `${y} tuổi${m ? ` ${m} tháng` : ""}`;
  return { days, weeks: Math.floor(days / 7), months, text };
}
/** Corrected age of a child born before 37 weeks: counted from the day the child would have been 40 weeks. Used by the Ministry for BCG and the birth dose of hepatitis B; other vaccines go by the date of birth. */
export function corrected(birth: number, on: number, weeks: number, days = 0): { due: number; age: Age | null; pma: { w: number; d: number } } | null {
  if (!(weeks >= 22 && weeks < 37) || !(days >= 0 && days <= 6)) return null;
  const ga = weeks * 7 + days, due = birth + (280 - ga), pma = ga + (on - birth); return { due, age: ageAt(due, on), pma: { w: Math.floor(pma / 7), d: pma % 7 } };
}

export type RowState = "past" | "now" | "soon" | "later";
/** When each dose of a schedule falls for a child born on that day. A dose given later than planned moves those that count from it. */
export function plan(rows: ScheduleRow[], birth: number, on: number, given: Record<string, number> = {}): { row: ScheduleRow; due: number; until?: number; given?: number; state: RowState }[] {
  const at = new Map<string, number>(); return rows.map((row) => {
    let due = addSpan(birth, row.at); if (row.after) { const prev = at.get(row.after.row); if (prev !== undefined) due = Math.max(addSpan(prev, row.after.gap), given[row.after.row] === undefined ? due : 0); }
    const g = given[row.id]; at.set(row.id, g ?? due); const until = row.until ? addSpan(birth, row.until) : undefined;
    return { row, due, until, given: g, state: due > addSpan(on, { m: 1 }) ? "later" : due > on ? "soon" : (until ?? addSpan(due, { m: 1 })) >= on ? "now" : "past" };
  });
}

/** Four days before the minimum age or interval still count, except between two different live vaccines (CDC). */
export const GRACE = 4;
export interface DoseCheck { n: number; date: number; ok: boolean; grace?: boolean; why: string }
/** Every dose against the minimum age and the minimum interval of one published series. A dose that does not count is left out, and the next interval runs from it (the repeat dose must keep its distance from the invalid one). */
export function checkDoses(rule: MinRule, birth: number, dates: number[]): { checks: DoseCheck[]; valid: number; next: { n: number; from: number } | null; late?: string } {
  const checks: DoseCheck[] = []; let valid = 0, last: number | null = null;
  for (const date of [...dates].sort((a, b) => a - b)) {
    const d = rule.doses[valid]; if (!d) { checks.push({ n: valid + 1, date, ok: true, why: "Nhiều hơn số liều của loạt này" }); continue; }
    const min = d.min_age ? addSpan(birth, d.min_age) : birth, gap = last !== null && d.gap ? addSpan(last, d.gap) : -Infinity, need = Math.max(min, gap), ok = date >= need - GRACE;
    checks.push({ n: valid + 1, date, ok, grace: ok && date < need, why: ok ? (date < need ? `Sớm ${need - date} ngày so với mức tối thiểu, vẫn được tính` : "Đúng tuổi và khoảng cách tối thiểu") : date < min - GRACE ? `Trước tuổi tối thiểu ${spanText(d.min_age!)}, không được tính` : `Cách liều trước chưa đủ ${spanText(d.gap!)}, không được tính` });
    if (ok) valid++; last = date;
  }
  const d = rule.doses[valid]; if (!d) return { checks, valid, next: null };
  const age = d.plan_age ?? d.min_age, gap = d.plan_gap ?? d.gap, from = Math.max(age ? addSpan(birth, age) : birth, last !== null && gap ? addSpan(last, gap) : birth);
  const cap = valid === 0 && rule.first_max ? addSpan(birth, rule.first_max) : rule.max_age ? addSpan(birth, rule.max_age) : Infinity;
  return { checks, valid, next: { n: valid + 1, from }, late: from > cap ? "Đã qua giới hạn tuổi của quy tắc này" : undefined };
}

export const FLAGS: [string, string][] = [
  ["preterm", "Đẻ non hoặc cân nặng dưới 2000 g"], ["immune", "Nghi hoặc mắc suy giảm miễn dịch, nhiễm HIV, đang hóa trị, xạ trị, ghép, dùng corticosteroid liều cao hoặc thuốc ức chế miễn dịch"],
  ["reaction", "Từng phản vệ hoặc phản ứng nặng sau tiêm"], ["ill", "Đang sốt, ốm vừa hoặc nặng, bệnh mạn tính chưa ổn định"], ["blood", "Mới truyền máu, huyết tương hoặc dùng globulin miễn dịch"], ["pregnant", "Đang mang thai"],
];
export interface CatchInput { birth?: string; on: string; dates: string[]; undated?: number; flags: string[] }
export interface CatchResult { state: "missing" | "refer" | "ok"; age?: Age; rules: { rule: CatchRule; fits: boolean }[]; use?: CatchRule[]; next?: { rule: CatchRule; n: number; from: number }[]; done?: CatchRule[]; missing: string[]; refer: string[]; notes: string[] }
const covers = (r: CatchRule, birth: number, on: number) => on >= addSpan(birth, r.from) && (!r.to || on < addSpan(birth, r.to)) && (!r.through || on < addSpan(birth, beyond(r.through)));
/** Which published catch-up rules cover this child today. It computes the earliest date of the next dose only when the birth date and every earlier dose are known and nothing asks for a direct look. */
export function catchUp(rules: CatchRule[], i: CatchInput): CatchResult {
  const missing: string[] = [], refer: string[] = [], notes: string[] = [], birth = parseDay(i.birth), on = parseDay(i.on), dates = i.dates.filter(Boolean).map(parseDay);
  if (birth === null) missing.push("Ngày sinh"); if (on === null) missing.push("Ngày xem lịch"); if (dates.includes(null)) missing.push("Ngày tiêm hợp lệ của các liều đã ghi"); if (i.undated) missing.push(`Ngày tiêm của ${i.undated} liều đã khai`);
  const known = dates.filter((d): d is number => d !== null).sort((a, b) => a - b); if (birth !== null && known.some((d) => d < birth)) missing.push("Ngày tiêm đứng trước ngày sinh: kiểm tra lại"); if (on !== null && known.some((d) => d > on)) missing.push("Ngày tiêm đứng sau ngày xem lịch: kiểm tra lại"); if (birth !== null && on !== null && on < birth) missing.push("Ngày xem lịch đứng trước ngày sinh: kiểm tra lại");
  for (const f of i.flags) refer.push(FLAGS.find(([k]) => k === f)?.[1] ?? f);
  if (birth === null || on === null || on < birth) return { state: "missing", rules: rules.map((rule) => ({ rule, fits: false })), missing, refer, notes };
  const age = ageAt(birth, on)!, marked = rules.map((rule) => ({ rule, fits: covers(rule, birth, on) })), use = marked.filter((x) => x.fits).map((x) => x.rule);
  if (!use.length) notes.push("Không có quy tắc nào đã đối chiếu cho tuổi này; không có nghĩa là không cần tiêm.");
  for (const r of use) if (r.refer) refer.push(r.rule);
  const n = known.length + (i.undated ?? 0); if (n) notes.push("Lịch bị gián đoạn thì tiêm tiếp, không làm lại từ đầu.");
  if (use.some((r) => r.naive) && n) refer.push(`Quy tắc viết cho trẻ chưa tiêm liều nào; trẻ này đã có ${n} liều nên số liều còn thiếu phải xem trên sổ tiêm.`);
  const base = { age, rules: marked, use, missing, refer, notes }; if (missing.length) return { state: "missing", ...base }; if (refer.length || !use.length) return { state: "refer", ...base };
  const done = use.filter((r) => r.doses !== undefined && n >= r.doses), next = use.filter((r) => r.doses !== undefined && n < r.doses).map((rule) => {
    const last = known.at(-1), byGap = last !== undefined && rule.min_gap ? addSpan(last, rule.min_gap) : -Infinity, byPlan = known.length && rule.offsets ? addSpan(known[0], rule.offsets[n]) : -Infinity;
    return { rule, n: n + 1, from: Math.max(on, byGap, byPlan) };
  });
  return { state: "ok", ...base, done, next };
}
/** Days between two dates and the first day an interval is reached. */
export const interval = (a: number, b: number) => { const [x, y] = a <= b ? [a, b] : [b, a], g = ageAt(x, y)!; return { days: y - x, weeks: Math.floor((y - x) / 7), months: g.months, text: `${y - x} ngày${y - x >= 7 ? ` (${Math.floor((y - x) / 7)} tuần${(y - x) % 7 ? ` ${(y - x) % 7} ngày` : ""}${g.months ? `, ${g.months} tháng tròn` : ""})` : ""}` }; };
