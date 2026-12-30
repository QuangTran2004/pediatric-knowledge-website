/** Reading a laboratory result beside the child it belongs to (directive 18). This file knows no medicine: it asks, checks what was typed, and puts together a report
 * from the rows of content/reasoning/*.yaml, each of which cites checked statements. A module (khi-mau, dich-nao-tuy) turns the numbers into facts and says nothing in words.
 * A fact is true, false or not known. Not known is never taken for false: it goes to what is missing. Pure functions; nothing is stored or sent. */
export type Tri = boolean | undefined;
export type Facts = Record<string, Tri>;
export type Values = Record<string, string | undefined>;
export type Kind = "TINH" | "NHAN_DINH" | "GIA_THUYET";
export const KIND_VI: Record<Kind, string> = { TINH: "Phép tính", NHAN_DINH: "Nhận định", GIA_THUYET: "Giả thuyết" };

/** One question. A number is typed in the first unit, or in another whose factor brings it to the first. */
export interface Ask {
  key: string; label: string; group: string; type: "number" | "select" | "tri" | "age"; need?: true; units?: [string, number][]; min?: number; max?: number; options?: [string, string][]; help?: string;
  /** asked only when the reading is about one child */ patient?: true;
  /** at least one of the questions with this mark must be answered; the words say so when none is */ one?: string;
  /** shown only while this holds, e.g. the gestational age of a baby */ when?: (v: Values) => boolean;
}
export interface Limit { v: number[]; t: string; c: string[] }
export interface Row { id: string; if: string; t: string; c?: string[]; kind?: Kind; tone?: "alert" | "watch" | "ok"; topic?: string; /** a remark of the tool about itself: it states no medical fact */ tool?: true }
export interface Missing extends Row { /** without it the main conclusion can change */ big?: true }
export interface Sign { if: string; yes?: string; no?: string; c: string[] }
export interface Next { t: string; c: string[]; unless?: string; topic?: string }
export interface Cause { id: string; group: string; name: string; topic: string; /** dangerous to miss: its tests are listed however little speaks for it */ keep?: true; if: string; signs: Sign[]; next?: Next[] }
export interface Ref { id: string; label: string; /** gestational age at birth, in whole weeks: from, up to but not including */ ga?: [number, number]; /** age it begins at: number and unit */ from?: [number, string]; r: Record<string, [number, number]>; c: string[]; t: string }
export interface Module { slug: string; limits: Record<string, Limit>; refs: Ref[]; problems: Row[]; findings: Row[]; mechanisms: Row[]; patterns: Row[]; match: Row[]; causes: Cause[]; next: (Next & { if: string; id: string })[]; missing: Missing[]; caveats: Row[] }

/** A measured value beside the range it was read against. */
export interface Reading { label: string; value: string; range?: string; state: "low" | "high" | "in" | "edge" | "none"; c?: string[] }
export interface Read { facts: Facts; vars: Record<string, string>; given: [string, string][]; readings: Reading[]; /** what a result rests on contradicts itself */ clash: boolean }
export type Engine = (v: Values, m: Module) => Read;

const made = new Map<string, Intl.NumberFormat>(), shape = (lo: number, hi: number) => { const k = `${lo}/${hi}`; let f = made.get(k); if (!f) made.set(k, (f = new Intl.NumberFormat("vi-VN", { minimumFractionDigits: lo, maximumFractionDigits: hi }))); return f; };
/** Numbers for the reader: comma for decimals, a space that does not break between thousands, never a dot. */
export const nf = (x: number, d = 1) => (Object.is(x, -0) ? "0" : shape(0, d).format(x).replaceAll(".", "\u00a0").replace("-", "−"));
export const fx = (x: number, d: number) => shape(d, d).format(x).replaceAll(".", "\u00a0").replace("-", "−");
export const plain = (x: string | undefined): number | undefined => { const t = String(x ?? "").trim().replace("−", "-").replace(/\s/g, "").replace(",", "."); return t === "" ? undefined : /^[+-]?\d*\.?\d+$|^[+-]?\d+\.$/.test(t) ? Number(t) : NaN; };

// ------------------------------------------------------------------ conditions: a, !a, a & b, a | b, ( ), and ~a: "a is not known to be true", for a row that another one would replace
type Node = { op: "id"; id: string } | { op: "!"; a: Node } | { op: "~"; a: Node } | { op: "&" | "|"; a: Node; b: Node };
const parsed = new Map<string, Node>();
export function parseIf(s: string): Node {
  const had = parsed.get(s); if (had) return had;
  const tok = s.match(/[a-z][a-z0-9_]*|[!~&|()]|\S/g) ?? []; let i = 0;
  const atom = (): Node => { const t = tok[i++]; if (t === "!" || t === "~") return { op: t, a: atom() }; if (t === "(") { const n = or(); if (tok[i++] !== ")") throw new Error(`thiếu ngoặc: ${s}`); return n; } if (!t || !/^[a-z]/.test(t)) throw new Error(`điều kiện sai: ${s}`); return { op: "id", id: t }; };
  const and = (): Node => { let n = atom(); while (tok[i] === "&") { i++; n = { op: "&", a: n, b: atom() }; } return n; };
  const or = (): Node => { let n = and(); while (tok[i] === "|") { i++; n = { op: "|", a: n, b: and() }; } return n; };
  const n = or(); if (i !== tok.length) throw new Error(`điều kiện sai: ${s}`); parsed.set(s, n); return n;
}
export const namesIn = (s: string): string[] => { const out: string[] = [], go = (n: Node) => { if (n.op === "id") out.push(n.id); else { go(n.a); if ("b" in n) go(n.b); } }; go(parseIf(s)); return out; };
/** Three-valued: a false side settles "and", a true side settles "or"; otherwise one unknown side leaves it unknown. */
export function holds(s: string, f: Facts): Tri {
  const go = (n: Node): Tri => {
    if (n.op === "id") return f[n.id];
    if (n.op === "!") { const a = go(n.a); return a === undefined ? undefined : !a; }
    if (n.op === "~") return go(n.a) !== true;
    const a = go(n.a), b = go(n.b);
    return n.op === "&" ? (a === false || b === false ? false : a === undefined || b === undefined ? undefined : true) : a === true || b === true ? true : a === undefined || b === undefined ? undefined : false;
  };
  return go(parseIf(s));
}
export const and = (...xs: Tri[]): Tri => (xs.includes(false) ? false : xs.includes(undefined) ? undefined : true), or = (...xs: Tri[]): Tri => (xs.includes(true) ? true : xs.includes(undefined) ? undefined : false), not = (x: Tri): Tri => (x === undefined ? undefined : !x);
export const over = (x: number | undefined, k: number): Tri => (x === undefined ? undefined : x > k), under = (x: number | undefined, k: number): Tri => (x === undefined ? undefined : x < k), least = (x: number | undefined, k: number): Tri => (x === undefined ? undefined : x >= k), most = (x: number | undefined, k: number): Tri => (x === undefined ? undefined : x <= k);

// ------------------------------------------------------------------ what was typed
export const DAY: Record<string, number> = { gio: 1 / 24, ngay: 1, tuan: 7, thang: 30.4375, nam: 365.25 };
export const AGE_UNITS: [string, string][] = [["gio", "giờ"], ["ngay", "ngày"], ["tuan", "tuần"], ["thang", "tháng"], ["nam", "tuổi"]];
/** Age in days, from number and unit. */
export const ageDays = (v: Values): number | undefined => { const a = plain(v.age); return a === undefined || Number.isNaN(a) || !v.age_unit || !(v.age_unit in DAY) ? undefined : a * DAY[v.age_unit]; };
/** A number brought to the first unit of its question. */
export function num(fields: Ask[], v: Values, key: string): number | undefined {
  const f = fields.find((x) => x.key === key); if (!f || (f.when && !f.when(v))) return undefined;
  const x = plain(v[key]); if (x === undefined || Number.isNaN(x)) return undefined;
  const u = f.units?.find(([name]) => name === v[`${key}_unit`]); return x * (u?.[1] ?? 1);
}
/** Yes, no, or not said. Nothing ticked means nobody said anything. */
export const said = (v: Values, k: string): Tri => (v[k] === "1" ? true : v[k] === "0" ? false : undefined);
/** The answers about the child, as facts: x (yes, no, not said), and x_co, x_khong, which are true only when it was said. */
export function told(fields: Ask[], v: Values): Facts {
  const out: Facts = {}, all = fields.filter((f) => f.type === "tri");
  for (const f of all) { const x = f.when && !f.when(v) ? false : said(v, f.key); /* a question that does not apply to this age is answered by the age */ out[f.key] = x; out[`${f.key}_co`] = x === true; out[`${f.key}_khong`] = x === false; }
  out.boi_canh = all.some((f) => said(v, f.key) !== undefined); return out;
}
export function check(fields: Ask[], v: Values): string[] {
  const out: string[] = [];
  for (const f of fields) {
    if (f.when && !f.when(v)) continue;
    if (f.type === "age") { const d = ageDays(v), a = plain(v.age); if (a === undefined || !v.age_unit) out.push("Nhập tuổi của trẻ kèm đơn vị: khoảng tham chiếu thay đổi theo tuổi."); else if (d === undefined || Number.isNaN(a) || d < 0) out.push("Tuổi: chỉ nhập số."); else if (d >= 18 * 365.25) out.push("Công cụ này dùng cho trẻ dưới 18 tuổi."); continue; }
    if (f.type === "select") { if (f.need && !v[f.key]) out.push(`Chọn: ${f.label.toLowerCase()}.`); continue; }
    if (f.type !== "number") continue;
    const x = plain(v[f.key]); if (x === undefined) { if (f.need) out.push(`Thiếu ${f.label}.`); continue; }
    if (Number.isNaN(x)) { out.push(`${f.label}: chỉ nhập số.`); continue; }
    const y = num(fields, v, f.key)!, u = f.units?.[0]?.[0] ?? "";
    if ((f.min !== undefined && y < f.min) || (f.max !== undefined && y > f.max)) out.push(`${f.label} = ${nf(y, 2)} ${u} nằm ngoài khoảng công cụ nhận (${nf(f.min!, 2)}–${nf(f.max!, 2)} ${u}). Kiểm lại số và đơn vị.`.replace(/ {2,}/g, " ").replace(" )", ")"));
  }
  for (const one of new Set(fields.flatMap((f) => (f.one ? [f.one] : [])))) if (!fields.some((f) => f.one === one && (v[f.key] ?? "") !== "" && (!f.when || f.when(v)))) out.push(one);
  return out;
}
/** The words of what was typed, in the order of the questions, for the summary. */
export function given(fields: Ask[], v: Values): [string, string][] {
  const out: [string, string][] = [];
  for (const f of fields) {
    if (f.when && !f.when(v)) continue;
    if (f.type === "age") { if (v.age) out.push(["Tuổi", `${nf(plain(v.age)!, 1)} ${AGE_UNITS.find(([k]) => k === v.age_unit)?.[1] ?? ""}`]); continue; }
    const x = v[f.key]; if (x === undefined || x === "") continue;
    if (f.type === "select") { const o = f.options?.find(([k]) => k === x); if (o) out.push([f.label, o[1]]); }
    else if (f.type === "tri") out.push([f.label, x === "1" ? "có" : "không"]);
    else { const u = v[`${f.key}_unit`] ?? f.units?.[0]?.[0] ?? "", y = plain(x)!, first = f.units?.[0]?.[0] ?? ""; out.push([f.label, `${nf(y, 2)} ${u}`.trim() + (u && u !== first ? ` (= ${nf(num(fields, v, f.key)!, 2)} ${first})` : "")]); }
  }
  return out;
}

// ------------------------------------------------------------------ the report
export interface Said { id: string; t: string; c: string[]; kind?: Kind; tone?: Row["tone"]; topic?: string; tool?: true }
export interface Hypothesis { id: string; group: string; name: string; topic: string; keep?: true; pro: Said[]; con: Said[]; open: Said[] }
export interface Report {
  mode: "alone" | "patient"; given: [string, string][]; readings: Reading[];
  alerts: Said[]; problems: Said[]; findings: Said[]; mechanisms: Said[]; patterns: Said[]; match: Said[]; causes: Hypothesis[]; next: Said[]; missing: Said[]; caveats: Said[];
  level: "low" | "part" | "full"; why: string;
}
export const LEVEL_VI = { low: "Thấp", part: "Vừa", full: "Khá" } as const;
const fill = (t: string, vars: Record<string, string>) => t.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? "?");
export function analyse(engine: Engine, fields: Ask[], m: Module, v: Values, mode: Report["mode"]): Report | { problems: string[] } {
  const wrong = check(fields, v); if (wrong.length) return { problems: wrong };
  // what is only asked about one child does not slip into a reading of the numbers alone
  const seen = mode === "patient" ? v : Object.fromEntries(Object.entries(v).filter(([k]) => !fields.some((f) => f.patient && f.key === k)));
  const r = engine(seen, m), f = r.facts, say = (x: { id?: string; t: string; c?: string[]; kind?: Kind; tone?: Row["tone"]; topic?: string; tool?: true }): Said => ({ id: x.id ?? "", t: fill(x.t, r.vars), c: x.c ?? [], ...(x.kind ? { kind: x.kind } : {}), ...(x.tone ? { tone: x.tone } : {}), ...(x.topic ? { topic: x.topic } : {}), ...(x.tool ? { tool: true as const } : {}) });
  const rows = (xs: Row[]) => xs.filter((x) => holds(x.if, f) === true).map(say), missing = m.missing.filter((x) => holds(x.if, f) === true), patient = mode === "patient";
  const causes: Hypothesis[] = !patient ? [] : m.causes.filter((x) => holds(x.if, f) === true).map((x) => {
    const h: Hypothesis = { id: x.id, group: x.group, name: x.name, topic: x.topic, ...(x.keep ? { keep: true as const } : {}), pro: [], con: [], open: [] };
    for (const s of x.signs) { const is = holds(s.if, f); if (is === true && s.yes) h.pro.push(say({ t: s.yes, c: s.c })); else if (is === false && s.no) h.con.push(say({ t: s.no, c: s.c })); else if (is === undefined && s.yes) h.open.push(say({ t: s.yes, c: s.c })); }
    return h;
  }).sort((a, b) => b.pro.length - b.con.length - (a.pro.length - a.con.length) || Number(!!b.keep) - Number(!!a.keep)); // equal: the dangerous one first, then the order of the file
  const shown = new Set(causes.filter((x) => x.keep || x.pro.length >= x.con.length).map((x) => x.id)) /* no test is asked for a cause that more speaks against */, next = new Map<string, Said>();
  if (patient) for (const x of [...m.next.filter((n) => holds(n.if, f) === true), ...m.causes.filter((k) => shown.has(k.id)).sort((a, b) => causes.findIndex((h) => h.id === a.id) - causes.findIndex((h) => h.id === b.id)).flatMap((k) => k.next ?? [])]) if (!(x.unless && holds(x.unless, f) === true) && !next.has(x.t)) next.set(x.t, say(x));
  const problems = rows(m.problems), big = missing.filter((x) => x.big).length, level = r.clash ? "low" : big ? "part" : "full";
  return {
    mode, given: given(fields, seen), readings: r.readings, alerts: problems.filter((x) => x.tone === "alert"), problems: problems.filter((x) => x.tone !== "alert"), findings: rows(m.findings), mechanisms: rows(m.mechanisms), patterns: patient ? [] : rows(m.patterns), match: patient ? rows(m.match) : [], causes, next: [...next.values()], missing: missing.map(say), caveats: rows(m.caveats), level,
    why: level === "low" ? "Các số nhập vào mâu thuẫn với nhau hoặc mẫu không cho phép kết luận." : level === "part" ? `Còn thiếu ${big} dữ kiện có thể làm đổi kết luận chính.` : "Đủ dữ kiện chính cho các bước đã nêu.",
  };
}
