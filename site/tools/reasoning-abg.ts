/** Blood gas: from the numbers to the facts the rows of content/reasoning/khi-mau.yaml speak of. Every medical limit is read from that file (m.limits), where it cites its statement;
 * the limits written here only say which numbers are typed wrongly. Order of reading: does the sample agree with itself, pH, primary disorder, compensation, anion gap, a second metabolic disorder, lactate and ketones, oxygen. */
import { ageDays, and, type Ask, type Engine, fx, given, least, most, nf, not, num, or, over, plain, type Reading, said, told, type Tri, under, type Values } from "./reasoning";

const baby = (v: Values) => (ageDays(v) ?? 999) <= 28, small = (v: Values) => (ageDays(v) ?? 9999) < 731, G = { sample: "Mẫu máu và tuổi", gas: "Khí máu", salt: "Điện giải và albumin", meta: "Lactat, glucose, ceton, thận", air: "Oxy và hỗ trợ hô hấp", urine: "Nước tiểu", now: "Lần bệnh này", past: "Bệnh nền và điều trị" };
const tri = (key: string, label: string, group: string, more: Partial<Ask> = {}): Ask => ({ key, label, group, type: "tri", patient: true, ...more });
const KPA = 7.50062, MGDL = 18.016, LAC = 9.008; // conversions between units: mmHg in 1 kPa; molar mass of glucose and of lactate over ten
export const ABG_FIELDS: Ask[] = [
  { key: "mau", label: "Loại mẫu", group: G.sample, type: "select", need: true, options: [["dm", "máu động mạch"], ["mm", "máu mao mạch"], ["tm", "máu tĩnh mạch"]] },
  { key: "age", label: "Tuổi sau sinh", group: G.sample, type: "age", need: true },
  { key: "ga", label: "Tuổi thai lúc sinh", group: G.sample, type: "number", units: [["tuần", 1]], min: 22, max: 44, when: small, help: "Trẻ sơ sinh và trẻ từng đẻ non. Bỏ trống nếu không rõ." },
  { key: "can", label: "Cân nặng", group: G.sample, type: "number", units: [["kg", 1]], min: 0.3, max: 150 },
  { key: "ph", label: "pH", group: G.gas, type: "number", need: true, min: 6.5, max: 7.9 },
  { key: "pco2", label: "PaCO₂", group: G.gas, type: "number", need: true, units: [["mmHg", 1], ["kPa", KPA]], min: 2, max: 250 },
  { key: "hco3", label: "HCO₃⁻", group: G.gas, type: "number", units: [["mmol/L", 1]], min: 1, max: 70, help: "Bỏ trống thì công cụ tính từ pH và PaCO₂, và không kiểm được máy đo." },
  { key: "be", label: "Kiềm dư (BE)", group: G.gas, type: "number", units: [["mmol/L", 1]], min: -45, max: 45 },
  { key: "na", label: "Na⁺", group: G.salt, type: "number", units: [["mmol/L", 1]], min: 90, max: 200 },
  { key: "cl", label: "Cl⁻", group: G.salt, type: "number", units: [["mmol/L", 1]], min: 50, max: 160 },
  { key: "k", label: "K⁺", group: G.salt, type: "number", units: [["mmol/L", 1]], min: 1, max: 12 },
  { key: "alb", label: "Albumin máu", group: G.salt, type: "number", units: [["g/L", 1], ["g/dL", 10]], min: 5, max: 70 },
  { key: "lac", label: "Lactat máu", group: G.meta, type: "number", units: [["mmol/L", 1], ["mg/dL", 1 / LAC]], min: 0.1, max: 40 },
  { key: "glu", label: "Glucose máu", group: G.meta, type: "number", units: [["mmol/L", 1], ["mg/dL", 1 / MGDL]], min: 0.2, max: 90 },
  { key: "bohb", label: "Beta-hydroxybutyrat máu", group: G.meta, type: "number", units: [["mmol/L", 1]], min: 0, max: 25 },
  { key: "ket", label: "Ceton niệu", group: G.meta, type: "select", options: [["0", "âm tính"], ["1", "1+"], ["2", "2+"], ["3", "3+ trở lên"]] },
  { key: "crea", label: "Creatinin máu so với khoảng theo tuổi", group: G.meta, type: "select", options: [["bt", "trong khoảng"], ["cao", "cao"]] },
  { key: "ho_tro", label: "Hỗ trợ hô hấp", group: G.air, type: "select", options: [["khong", "thở khí trời"], ["oxy", "thở oxy"], ["niv", "CPAP hoặc thở máy không xâm lấn"], ["imv", "thở máy xâm lấn"]] },
  { key: "po2", label: "PaO₂", group: G.air, type: "number", units: [["mmHg", 1], ["kPa", KPA]], min: 5, max: 700, when: (v) => v.mau === "dm", help: "Chỉ mẫu động mạch dùng được để đánh giá oxy hóa." },
  { key: "fio2", label: "FiO₂", group: G.air, type: "number", units: [["%", 1]], min: 21, max: 100, when: (v) => v.mau === "dm" && v.ho_tro !== "khong" },
  { key: "map", label: "Áp lực đường thở trung bình", group: G.air, type: "number", units: [["cmH₂O", 1]], min: 2, max: 50, when: (v) => v.ho_tro === "imv" },
  { key: "patm", label: "Áp suất khí quyển", group: G.air, type: "number", units: [["mmHg", 1]], min: 450, max: 800, when: (v) => v.mau === "dm", help: "Cần để tính hiệu số phế nang – động mạch. Ở mực nước biển là 760 mmHg." },
  { key: "ph_nieu", label: "pH niệu", group: G.urine, type: "number", min: 4, max: 9 },
  { key: "na_nieu", label: "Na⁺ niệu", group: G.urine, type: "number", units: [["mmol/L", 1]], min: 0, max: 400 },
  { key: "k_nieu", label: "K⁺ niệu", group: G.urine, type: "number", units: [["mmol/L", 1]], min: 0, max: 300 },
  { key: "cl_nieu", label: "Cl⁻ niệu", group: G.urine, type: "number", units: [["mmol/L", 1]], min: 0, max: 400 },
  { key: "dien_bien", label: "Khó thở hoặc thở bất thường đã bao lâu", group: G.now, type: "select", patient: true, options: [["12g", "dưới 12 giờ"], ["24g", "12–24 giờ"], ["3n", "1–3 ngày"], ["lau", "trên 3 ngày"]] },
  tri("suyhohap", "Khó thở, thở rên hoặc thở yếu", G.now), tri("soc", "Dấu hiệu sốc: chi lạnh, refill kéo dài, mạch yếu", G.now), tri("sot", "Sốt hoặc nghi nhiễm khuẩn", G.now), tri("trigiac", "Lơ mơ hoặc hôn mê", G.now), tri("cogiat", "Vừa co giật kéo dài", G.now),
  tri("tieuchay", "Tiêu chảy", G.now), tri("non_nhieu", "Nôn nhiều hoặc hút dịch dạ dày", G.now), tri("daikhat", "Uống nhiều, đái nhiều hoặc sút cân", G.now), tri("vonieu", "Đái ít hoặc vô niệu", G.now), tri("nhindoi", "Nhịn đói hoặc ăn rất kém", G.now),
  tri("ngodoc", "Có thể đã uống nhầm thuốc hoặc hóa chất", G.now), tri("garo", "Lấy máu khó hoặc buộc garo lâu", G.now), tri("dau", "Đau nhiều hoặc sau mổ", G.now, { when: baby }), tri("ngat", "Ngạt lúc sinh", G.now, { when: baby }), tri("bukem", "Bú kém, li bì không rõ nguyên nhân", G.now, { when: small }),
  tri("dtd", "Đã biết đái tháo đường", G.past), tri("benhthan", "Bệnh thận mạn hoặc bệnh ống thận", G.past), tri("phoiman", "Bệnh phổi mạn", G.past), tri("timtim", "Tim bẩm sinh tím", G.past), tri("thanco", "Bệnh thần kinh – cơ hoặc yếu cơ", G.past),
  tri("loitieu", "Đang dùng thuốc lợi tiểu", G.past), tri("anthan", "Đang dùng opioid hoặc thuốc an thần", G.past), tri("muoi", "Đã truyền nhiều natri clorid 0,9%", G.past), tri("kiemvao", "Đã dùng nhiều dung dịch kiềm", G.past), tri("giadinh", "Gia đình có trẻ tử vong sớm không rõ nguyên nhân", G.past, { when: small }),
];
const span = (a: number, b: number, d = 1) => (nf(a, d) === nf(b, d) ? nf(a, d) : `${nf(Math.min(a, b), d)}–${nf(Math.max(a, b), d)}`);
type State = -1 | 0 | 1; const place = (x: number, lo: number, hi: number): State => (x < lo ? -1 : x > hi ? 1 : 0);

export const abg: Engine = (v, m) => {
  const L = (id: string, i = 0) => { const x = m.limits[id]?.v[i]; if (x === undefined) throw new Error(`thiếu ngưỡng ${id}[${i}]`); return x; }, N = (k: string) => num(ABG_FIELDS, v, k);
  const days = ageDays(v)!, neo = days <= 28, ga = N("ga"), kg = N("can"), arterial = v.mau === "dm", vein = v.mau === "tm", ph = N("ph")!, pco2 = N("pco2")!, typed = N("hco3"), be = N("be");
  const na = N("na"), cl = N("cl"), k = N("k"), alb = N("alb"), lac = N("lac"), glu = N("glu"), bohb = N("bohb"), ket = v.ket === undefined || v.ket === "" ? undefined : Number(v.ket), vars: Record<string, string> = {}, readings: Reading[] = [];
  const set = (o: Record<string, string>) => Object.assign(vars, o);

  // ---------- which range: the sample first, then the age; a newborn by gestational age at birth
  const ref = vein ? (neo ? undefined : m.refs.find((r) => r.id === "tinh-mach")) : !neo ? m.refs.find((r) => r.id === "tre") : ga === undefined ? undefined : m.refs.find((r) => r.ga && ga >= r.ga[0] && ga < r.ga[1]);
  const names = neo && !vein ? m.refs.find((r) => r.id === "so-sinh")! : undefined; // the limits by which the Ministry names a disorder in any newborn
  /** Outside means outside both the range for this gestation and the limits for all newborns; between the two is a border, and is said to be one. */
  const bounds = (key: string): { lo: number; hi: number; edge: [number, number] } | undefined => { const a = ref?.r[key], b = names?.r[key]; if (!a && !b) return undefined; const x = a ?? b!, y = b ?? a!; return { lo: Math.min(x[0], y[0]), hi: Math.max(x[1], y[1]), edge: [Math.max(x[0], y[0]), Math.min(x[1], y[1])] }; };
  const read = (label: string, key: string, x: number, unit: string, d: number): State | undefined => {
    const b = bounds(key), s = b && place(x, b.lo, b.hi), edge = !!b && s === 0 && (x < b.edge[0] || x > b.edge[1]), shownRange = ref?.r[key] ?? names?.r[key];
    readings.push({ label, value: `${d === 2 ? fx(x, 2) : nf(x, d)} ${unit}`.trim(), ...(shownRange ? { range: `${d === 2 ? `${fx(shownRange[0], 2)}–${fx(shownRange[1], 2)}` : span(shownRange[0], shownRange[1], d)}` } : {}), state: s === undefined ? "none" : s < 0 ? "low" : s > 0 ? "high" : edge ? "edge" : "in", c: (ref?.r[key] ? ref.c : names?.c) ?? [] });
    return s;
  };

  // ---------- 1. does the sample agree with itself (Henderson–Hasselbalch)
  const hh = (h: number, p: number) => L("hh") + Math.log10(h / (L("hh", 1) * p)), worked = L("hh", 1) * pco2 * 10 ** (ph - L("hh")), hco3 = typed ?? worked;
  const phCalc = hh(hco3, pco2), off = Math.abs(phCalc - ph), broken = typed !== undefined && off > L("lech");
  const slip = broken && Math.abs(hh(hco3, v.pco2_unit === "kPa" ? pco2 / KPA : pco2 * KPA) - ph) <= L("lech");
  set({ ph: fx(ph, 2), pco2: nf(pco2), hco3: nf(hco3), ph_tinh: fx(phCalc, 2), lech: fx(off, 2), don_vi_khac: v.pco2_unit === "kPa" ? "mmHg" : "kPa" });
  const p = read("pH", "ph", ph, "", 2), c = read(arterial ? "PaCO₂" : "PCO₂", "pco2", pco2, "mmHg", 1), b = read(typed === undefined ? "HCO₃⁻ (tính từ pH và PCO₂)" : "HCO₃⁻", "hco3", hco3, "mmol/L", 1); if (be !== undefined) read("Kiềm dư (BE)", "be", be, "mmol/L", 1);
  const known = !broken && p !== undefined && c !== undefined && b !== undefined;

  // ---------- 2. the primary disorder: PaCO2 against the direction of pH is respiratory, with it metabolic; at a normal pH the larger change leads
  let mac: Tri, mal: Tri, rac: Tri, ral: Tri, first: "mac" | "mal" | "rac" | "ral" | "" = "", both = false, level = false; const B = L("nen"), P = L("nen", 1);
  const change = () => { const dc = Math.abs(pco2 - P) / P, db = Math.abs(hco3 - B) / B; set({ pt_co2: nf(dc * 100, 0), pt_hco3: nf(db * 100, 0) }); return { dc, db }; };
  if (known) {
    const has = { mac: false, mal: false, rac: false, ral: false };
    if (p < 0) { if (c > 0 && b < 0) { has.mac = has.rac = both = true; first = "mac"; } else if (c > 0) first = "rac"; else if (b < 0) first = "mac"; }
    else if (p > 0) { if (c < 0 && b > 0) { has.mal = has.ral = both = true; first = "mal"; } else if (c < 0) first = "ral"; else if (b > 0) first = "mal"; }
    else if (c !== 0 || b !== 0) { const { dc, db } = change(); level = c !== 0 && b !== 0; const metab = c === 0 ? true : b === 0 ? false : db >= dc; first = metab ? (hco3 < B ? "mac" : "mal") : pco2 > P ? "rac" : "ral"; }
    if (first) has[first] = true; if (both) change(); ({ mac, mal, rac, ral } = has);
  }

  // ---------- 3. compensation: the Ministry's table for children (2015) or for newborns (2025); in a child the second published formula stands beside it
  let fit: Tri, oneOnly = false, acute: Tri, chronic: Tri, between = false, late = false, early = false, nearly = false; const comp = known && !both && first !== "" && !vein, dH = Math.abs(B - hco3), dP = Math.abs(pco2 - P);
  const base = bounds("hco3") ?? { lo: 0, hi: 0 }, gestationKnown = !neo || ga !== undefined;
  if (comp && (first === "mac" || first === "mal")) {
    const ways: [number, number][] = [];
    if (first === "mac") { const w = L("winter") * hco3 + L("winter", 1); ways.push([w - L("winter", 2), w + L("winter", 2)]); if (!neo) ways.unshift([P - L("bu_mac", 1) * dH, P - L("bu_mac") * dH]); }
    else if (!neo) { ways.push([P + L("bu_mal") * dH, P + L("bu_mal", 1) * dH]); const w = L("winter_mal") * hco3 + L("winter_mal", 1); ways.push([w - L("winter_mal", 2), w + L("winter_mal", 2)]); }
    else if (!ref || (ref.r.hco3[0] <= B && ref.r.hco3[1] >= B)) { const w = P + L("ss_mal") * dH, [q0, q1] = names!.r.pco2; ways.push([w - (P - q0), w + (q1 - P)]); } // the table counts from the usual value; below 30 weeks bicarbonate is lower from the start
    if (ways.length) {
      const inside = ways.map(([lo, hi]) => pco2 >= lo - 0.5 && pco2 <= hi + 0.5), lo = Math.min(...ways.map((w) => w[0])), hi = Math.max(...ways.map((w) => w[1])); // half a mmHg: the values are printed as whole numbers
      fit = inside.some(Boolean); oneOnly = fit && !inside.every(Boolean); set({ du_doan: span(lo, hi, 0), cach_1: span(...ways[0], 0), cach_2: ways[1] ? span(...ways[1], 0) : "" });
      if (!fit) { const by = pco2 > hi ? pco2 - hi : lo - pco2; if (pco2 > hi) rac = true; else ral = true; nearly = by <= L("winter", 2); set({ bu_lech: nf(by, 1) }); } // no further out than the formula's own ± 2
    }
  }
  if (comp && (first === "rac" || first === "ral") && gestationKnown) {
    const up = first === "rac", u = neo ? 10 : 1, a = (up ? L(neo ? "ss_rac" : "bu_rac") : L(neo ? "ss_ral" : "bu_ral")) * dP / u, c1 = (up ? L(neo ? "ss_rac" : "bu_rac", 1) : L(neo ? "ss_ral" : "bu_ral", 1)) * dP / u, c2 = (up || neo ? c1 : L("bu_ral", 2) * dP / u);
    const A = up ? [base.lo + a, base.hi + a] : [base.lo - a, base.hi - a], C = up ? [base.lo + c1, base.hi + c1] : [base.lo - c2, base.hi - c1], w = v.dien_bien, lo = Math.min(A[0], C[0]), hi = Math.max(A[1], C[1]);
    set({ bu_cap: span(A[0], A[1], 0), bu_man: span(C[0], C[1], 0) });
    const quick = up ? w === "12g" || w === "24g" : w === "12g", slow = up ? w === "lau" : w === "3n" || w === "lau", inA = hco3 >= A[0] - 0.5 && hco3 <= A[1] + 0.5, inC = hco3 >= C[0] - 0.5 && hco3 <= C[1] + 0.5;
    if (hco3 < lo - 0.5) { mac = true; fit = false; } else if (hco3 > hi + 0.5) { mal = true; fit = false; }
    else { fit = quick ? inA : slow ? inC : true; acute = inA; chronic = inC; between = !inA && !inC; if (quick && !inA) { late = true; if (up) mal = undefined; else mac = undefined; } if (slow && !inC) { early = true; if (up) mac = undefined; else mal = undefined; } }
  }

  // ---------- 4. anion gap: corrected for a low albumin in a child; a newborn has limits of its own, and no correction with a source
  let gap: number | undefined, gapHigh: Tri, gap20: Tri, ratio: number | undefined, adj: number | undefined; const ungapped = !broken && (na === undefined || cl === undefined);
  if (!broken && na !== undefined && cl !== undefined) {
    const raw = na - cl - hco3; gap = raw; set({ ag: nf(raw), ag_dung: nf(raw), na: nf(na), cl: nf(cl) });
    if (!neo && alb !== undefined && alb < L("alb")) { gap = raw + L("alb", 1) * (L("alb") - alb); set({ ag_hc: nf(gap), ag_dung: nf(gap), alb: nf(alb) }); }
    const lo = neo ? L("ag_ss") : L("ag") - L("ag", 1), top = neo ? (kg !== undefined && kg < 1 ? L("ag_ss", 2) : L("ag_ss", 1)) : L("ag") + L("ag", 1);
    gapHigh = neo && kg === undefined && (ga === undefined || ga < 30) && gap > L("ag_ss", 1) && gap <= L("ag_ss", 2) ? undefined : gap > top; gap20 = neo ? undefined : gap >= L("ag20");
    readings.push({ label: gap === raw ? "Khoảng trống anion" : "Khoảng trống anion, đã hiệu chỉnh albumin", value: `${nf(gap)} mmol/L`, range: span(lo, top), state: gapHigh === undefined ? "edge" : gapHigh ? "high" : gap < lo ? "low" : "in", c: m.limits[neo ? "ag_ss" : "ag"].c }); set({ ag_tren: nf(top) });
    if (gapHigh && !neo && hco3 < B) { ratio = (gap - L("ag")) / (B - hco3); set({ ti_so: nf(ratio) }); }
    if (gapHigh && neo && mac) { adj = hco3 + (gap - L("dc", 2)); set({ hco3_dc: nf(adj) }); }
    if (gap20 && !mac) mac = true; // unmeasured acid is there whatever the pH and the bicarbonate say
  }
  const hidden = and(gap20, known ? first !== "mac" && !both : undefined), r1 = ratio === undefined ? undefined : ratio < L("ti_so"), r2 = ratio === undefined ? undefined : ratio > L("ti_so", 1), a1 = adj === undefined ? undefined : adj < L("dc", 1), a2 = adj === undefined ? undefined : adj > L("dc");
  // would the other side of the mark be reached if the gap were off by 2 mmol/L? Three measured values stand in it, each rounded
  const side = (x: number, lo: number, hi: number) => (x < lo ? -1 : x > hi ? 1 : 0), shaky = (at: (d: number) => number) => at(-2) !== at(0) || at(2) !== at(0);
  const nearMark: Tri = ratio !== undefined ? shaky((d) => side((gap! + d - L("ag")) / (B - hco3), L("ti_so"), L("ti_so", 1))) : adj !== undefined ? shaky((d) => side(adj! + d, L("dc", 1), L("dc"))) : undefined, uneven = or(or(r1, r2), or(a1, a2));

  // ---------- 5. lactate, ketones, glucose
  const row = (label: string, x: number | undefined, unit: string, state: Reading["state"], range?: string, cs?: string[]) => { if (x !== undefined) readings.push({ label, value: `${nf(x, 1)} ${unit}`, state, ...(range ? { range } : {}), ...(cs ? { c: cs } : {}) }); };
  const lac4 = over(lac, L("lac")), lac2 = over(lac, L("lac2")), gluHi = over(glu, L("dka")), ketHi = or(least(bohb, L("dka", 3)), least(ket, L("dka", 4))), acidDka = known ? ph < L("dka", 1) || hco3 < L("dka", 2) : undefined, dka = and(gluHi, acidDka, ketHi);
  const low = glu === undefined ? undefined : neo ? glu < (days * 24 < L("ha_ss", 3) ? L("ha_ss") : days * 24 <= L("ha_ss", 4) ? L("ha_ss", 1) : L("ha_ss", 2)) : glu < L("ha", 1), nearLow = glu === undefined || neo ? (glu === undefined ? undefined : false) : glu >= L("ha", 1) && glu < L("ha");
  set({ lac: lac === undefined ? "" : nf(lac), glu: glu === undefined ? "" : nf(glu), ha_moc: neo ? nf(days * 24 < L("ha_ss", 3) ? L("ha_ss") : days * 24 <= L("ha_ss", 4) ? L("ha_ss", 1) : L("ha_ss", 2)) : nf(L("ha", 1)) });
  const kLow = under(k, L("k")), kHigh = over(k, neo ? L("k", 2) : L("k", 1));
  row("Albumin máu", alb, "g/L", "none"); row("Lactat máu", lac, "mmol/L", lac4 ? "high" : "none", `báo khi trên ${nf(L("lac"))}`, m.limits.lac.c); row("Glucose máu", glu, "mmol/L", gluHi ? "high" : low ? "low" : "none", `báo khi dưới ${vars.ha_moc} hoặc trên ${nf(L("dka"))}`, [...m.limits[neo ? "ha_ss" : "ha"].c, ...m.limits.dka.c]);
  row("K⁺", k, "mmol/L", kLow ? "low" : kHigh ? "high" : "in", span(L("k"), neo ? L("k", 2) : L("k", 1)), m.limits.k.c); row("Beta-hydroxybutyrat máu", bohb, "mmol/L", least(bohb, L("dka", 3)) ? "high" : "none", `báo khi từ ${nf(L("dka", 3))}`, m.limits.dka.c);

  // ---------- 6. urine
  const up = plain(v.ph_nieu) === undefined || broken ? undefined : N("ph_nieu"), dPh = up === undefined ? undefined : ph - up, un = N("na_nieu"), uk = N("k_nieu"), uc = N("cl_nieu"), uag = un === undefined || uk === undefined || uc === undefined ? undefined : un + uk - uc;
  if (dPh !== undefined) set({ hieu_ph: fx(dPh, 2) }); if (uag !== undefined) set({ uag: nf(uag) }); if (uc !== undefined) set({ cl_nieu: nf(uc) });
  const renalPh = dPh === undefined ? undefined : dPh < L("hieu_ph") ? true : dPh > L("hieu_ph", 1) ? false : undefined, renalGap = uag === undefined ? undefined : uag > 0, clash2 = renalPh !== undefined && renalGap !== undefined && renalPh !== renalGap;

  // ---------- 7. oxygen: only an arterial sample
  const po2 = N("po2"), air = v.ho_tro === "khong", f = air ? 21 : N("fio2"), map = N("map"), sp = v.ho_tro, pb = N("patm"), ivent = sp === "" || sp === undefined ? undefined : sp === "imv", niv = sp === "" || sp === undefined ? undefined : sp === "niv", noScale = or(said(v, "phoiman"), said(v, "timtim")); let pf: number | undefined, oi: number | undefined, aa: number | undefined;
  let o2low: Tri; if (po2 !== undefined) { const s = read("PaO₂", "po2", po2, "mmHg", 0); o2low = s === undefined ? undefined : s < 0; set({ po2: nf(po2, 0) }); }
  if (po2 !== undefined && f !== undefined) { pf = po2 / (f / 100); set({ pf: nf(pf, 0), fio2: nf(f, 0) }); if (map !== undefined && ivent) { oi = map * (f / 100) / po2 * 100; set({ oi: nf(oi) }); } if (pb !== undefined) { const pA = f / 100 * (pb - L("aa")) - pco2 / L("aa", 1); aa = pA - po2; set({ pao2_pn: nf(pA, 0), aa: nf(aa, 0), patm: nf(pb, 0) }); } }
  const badAa = aa === undefined ? undefined : aa < -5, grade = oi === undefined ? "" : oi < L("oi_ss") ? "nhẹ" : oi < L("oi_ss", 1) ? "trung bình" : oi < L("oi_ss", 2) ? "nặng" : "rất nặng"; set({ oi_muc: grade });

  // ---------- the facts
  const metab = or(mac, mal), one = [mac, mal, rac, ral].filter((x) => x === true).length, gapWide = and(mac, gapHigh), gapNormal = and(mac, not(gapHigh)); set({ tuoi_thai: ga === undefined ? "" : nf(ga, 1) });
  const pma = ga !== undefined ? ga + days / 7 : undefined; if (pma !== undefined) set({ tuoi_hc: pma < 40 ? `${nf(Math.floor(pma), 0)} tuần tuổi thai hiệu chỉnh` : `${nf(Math.max(0, (pma - 40) * 7 / 30.4375), 1)} tháng tuổi hiệu chỉnh` });
  const facts: Record<string, Tri> = {
    dong_mach: arterial, mao_mach: v.mau === "mm", tinh_mach: vein, so_sinh: neo, tre_lon: !neo, co_ga: ga !== undefined, non: ga === undefined ? undefined : ga < 37, duoi_30: ga === undefined ? undefined : ga < 30, non_qua_28: !neo && ga !== undefined && ga < 37, nhe_1kg: kg === undefined ? undefined : kg < 1, co_khoang: ref !== undefined || names !== undefined,
    lech: broken, lech_don_vi: slip, hco3_tinh: typed === undefined, khop: typed === undefined ? undefined : !broken, da_doc: known,
    ph_thap: known ? p < 0 : undefined, ph_cao: known ? p > 0 : undefined, ph_bt: known ? p === 0 : undefined, ph_giap_ranh: readings[0].state === "edge", ph_bt_hai_lech: known ? level : undefined, binh_thuong: known ? !first && !gap20 && p === 0 : undefined, chua_ten: known ? !first && p !== 0 : undefined, xu_huong: known ? p === 0 && first !== "" : undefined, xu_huong_hai: known ? level && p === 0 : undefined,
    chinh_toan_ch: known ? first === "mac" && !both : undefined, chinh_kiem_ch: known ? first === "mal" && !both : undefined, chinh_toan_hh: known ? first === "rac" : undefined, chinh_kiem_hh: known ? first === "ral" : undefined, hai_toan: known ? both && p < 0 : undefined, hai_kiem: known ? both && p > 0 : undefined,
    toan_ch: mac, kiem_ch: mal, toan_hh: rac, kiem_hh: ral, chuyen_hoa: metab, hon_hop: known ? one - (nearly ? 1 : 0) > 1 : undefined, lech_ch: and(uneven, not(nearMark)), sat_moc: and(uneven, nearMark), don_thuan: known ? one === 1 && !r1 && !r2 && !a1 && !a2 && fit === true && !level : undefined, toan_hco3_18: known ? hco3 < L("toan18") : undefined, toan_nang: known ? ph < L("nang") : undefined,
    bu_tinh: vars.du_doan !== undefined, bu_tinh_hh: vars.bu_cap !== undefined, bu_dung: fit, bu_mot_cach: oneOnly, bu_lech_nho: nearly, bu_theo_cap: acute, bu_theo_man: chronic, bu_giua: between, bu_hon_cap: late, bu_chua_man: early, bu_bo_tm: known && first !== "" && vein, bu_thieu_ga: known && first !== "" && !both && !vein && vars.du_doan === undefined && vars.bu_cap === undefined, chua_ro_tg: known && (first === "rac" || first === "ral") && !vein && !v.dien_bien,
    ag_co: gap !== undefined, thieu_ag: ungapped, ag_cao: gapHigh, ag_bt: not(gapHigh), ag_20: gap20, ag_thap: gap === undefined ? undefined : gap < (neo ? L("ag_ss") : L("ag") - L("ag", 1)), ag_hieu_chinh: vars.ag_hc !== undefined, thieu_alb: !neo && gap !== undefined && alb === undefined, toan_an: hidden, kiem_che: and(gap20, known ? hco3 >= B : undefined), hai_phia: known ? both : undefined, toan_ag_cao: gapWide, toan_ag_bt: gapNormal,
    ti_so_co: ratio !== undefined, ti_so_thap: r1, ti_so_giua: ratio === undefined ? undefined : !r1 && !r2, ti_so_cao: r2, dc_co: adj !== undefined, dc_thap: a1, dc_cao: a2, dc_giua: adj === undefined ? undefined : !a1 && !a2,
    co_lac: lac !== undefined, lac_4: lac4, lac_2: lac2, toan_lactic: and(lac4, known ? ph < L("lac", 1) : undefined), glu_co: glu !== undefined, glu_cao: gluHi, glu_thap: low, glu_sat: nearLow, ceton_co: bohb !== undefined || ket !== undefined, ceton_cao: ketHi, dka, dka_dung: dka === true, dka_ro: dka !== undefined, giai_thich: dka === true || lac4 === true || v.crea === "cao", dka_nang: and(dka, known ? ph < L("dka_muc", 2) || hco3 < L("dka_muc", 3) : undefined), dka_vua: and(dka, known ? !(ph < L("dka_muc", 2) || hco3 < L("dka_muc", 3)) && (ph < L("dka_muc") || hco3 < L("dka_muc", 1)) : undefined), dka_nhe: and(dka, known ? ph >= L("dka_muc") && hco3 >= L("dka_muc", 1) : undefined),
    kali_thap: kLow, kali_cao: kHigh, crea_co: !!v.crea, crea_cao: v.crea ? v.crea === "cao" : undefined,
    nieu_ph_co: dPh !== undefined, nieu_tai_than_ph: renalPh, uag_co: uag !== undefined, uag_duong: renalGap, uag_am: not(renalGap), tai_than: clash2 ? undefined : or(renalPh, renalGap) ?? (renalPh === false || renalGap === false ? false : undefined), nieu_trai: clash2, cl_nieu_co: uc !== undefined, cl_nieu_thap: under(uc, L("cl_nieu")),
    po2_co: po2 !== undefined, po2_thap: o2low, po2_60: under(po2, L("po2_60")), po2_40: under(po2, L("po2_60", 1)), co2_70: over(pco2, L("co2_70")), oxy_100: least(f, L("oxy100")), khi_troi: sp ? air : undefined, tho_oxy: air ? false : f !== undefined ? f > 21 : sp ? true : undefined, tho_may: ivent, tho_niv: niv, thieu_fio2: po2 !== undefined && f === undefined, thieu_po2: arterial && po2 === undefined, thieu_map: ivent === true && po2 !== undefined && map === undefined, thieu_patm: po2 !== undefined && f !== undefined && pb === undefined,
    pf_co: pf !== undefined, oi_co: oi !== undefined, oi_ss: neo && oi !== undefined, khong_chia_muc: noScale, pards_xl: neo ? false : and(least(oi, L("oi")), not(noScale)), pards_nang: neo ? false : and(least(oi, L("oi", 1)), not(noScale)), niv_300: neo ? false : and(niv, most(pf, L("pf")), not(noScale)), niv_100: neo ? false : and(niv, most(pf, L("pf", 1)), not(noScale)), aa_co: aa !== undefined && !badAa, aa_sai: badAa,
    tuoi_mon_vi: days >= L("mon_vi") * 7 && days < (L("mon_vi", 1) + 1) * 7,
    ...told(ABG_FIELDS, v),
  };
  return { facts, vars, readings, given: given(ABG_FIELDS, v), clash: broken || (known === false) };
};
