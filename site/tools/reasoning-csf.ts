/** Cerebrospinal fluid: from the numbers to the facts the rows of content/reasoning/dich-nao-tuy.yaml speak of. Every medical limit is read from that file (m.limits, m.refs), where it cites its statement;
 * the limits written here only say which numbers are typed wrongly. Order of reading: do the numbers agree with each other, the range for this age, blood in the sample, cells, protein, glucose against blood glucose, lactate, what the laboratory found, then the two published scores where they apply.
 * Conclusions rest on the counts as reported: no red cell formula is trusted to take cells away. */
import { ageDays, and, type Ask, DAY, type Engine, given, least, nf, not, num, or, over, type Reading, told, type Tri, under, type Values } from "./reasoning";

const baby = (v: Values) => (ageDays(v) ?? 999) <= 28, older = (v: Values) => (ageDays(v) ?? 0) > 28, two = (v: Values) => (ageDays(v) ?? 0) >= 2 * DAY.thang;
const G = { child: "Tuổi", cells: "Tế bào", chem: "Sinh hóa", look: "Màu dịch và áp lực", lab: "Vi sinh", now: "Lần bệnh này", past: "Tiền sử và nguy cơ" }, SOME = "Nhập ít nhất một kết quả dịch não tủy.", MGDL = 18.016, LAC = 9.008;
const tri = (key: string, label: string, group: string, more: Partial<Ask> = {}): Ask => ({ key, label, group, type: "tri", patient: true, ...more });
const found = (key: string, label: string, help?: string): Ask => ({ key, label, group: G.lab, type: "select", one: SOME, options: [["am", "âm tính"], ["duong", "dương tính"]], ...(help ? { help } : {}) });
export const CSF_FIELDS: Ask[] = [
  { key: "age", label: "Tuổi sau sinh", group: G.child, type: "age", need: true },
  { key: "ga", label: "Tuổi thai lúc sinh", group: G.child, type: "number", units: [["tuần", 1]], min: 22, max: 44, when: baby, help: "Ngưỡng tế bào, protein và glucose khác nhau giữa trẻ đủ tháng và đẻ non." },
  { key: "bc", label: "Bạch cầu", group: G.cells, type: "number", units: [["tế bào/mm³", 1]], min: 0, max: 200000, one: SOME, help: "Số máy hoặc buồng đếm báo, chưa hiệu chỉnh." },
  { key: "tt", label: "Bạch cầu trung tính", group: G.cells, type: "number", units: [["%", 1]], min: 0, max: 100 },
  { key: "lp", label: "Lympho", group: G.cells, type: "number", units: [["%", 1]], min: 0, max: 100, help: "Nếu phiếu gộp lympho và mono thành bạch cầu đơn nhân thì nhập số gộp." },
  { key: "at", label: "Bạch cầu ái toan", group: G.cells, type: "number", units: [["%", 1]], min: 0, max: 100 },
  { key: "hc", label: "Hồng cầu", group: G.cells, type: "number", units: [["tế bào/mm³", 1]], min: 0, max: 5000000 },
  { key: "pro", label: "Protein", group: G.chem, type: "number", units: [["g/L", 1], ["mg/dL", 0.01]], min: 0.02, max: 30, one: SOME },
  { key: "glu", label: "Glucose dịch não tủy", group: G.chem, type: "number", units: [["mmol/L", 1], ["mg/dL", 1 / MGDL]], min: 0, max: 30, one: SOME },
  { key: "glum", label: "Glucose máu cùng lúc", group: G.chem, type: "number", units: [["mmol/L", 1], ["mg/dL", 1 / MGDL]], min: 0.5, max: 60 },
  { key: "lac", label: "Lactat dịch não tủy", group: G.chem, type: "number", units: [["mmol/L", 1], ["mg/dL", 1 / LAC]], min: 0.1, max: 40, one: SOME },
  { key: "mau", label: "Màu dịch", group: G.look, type: "select", one: SOME, options: [["trong", "trong, không màu"], ["duc", "đục hoặc như mủ"], ["vang", "vàng"], ["do", "có máu"]] },
  { key: "ap", label: "Áp lực mở", group: G.look, type: "number", units: [["cmH₂O", 1], ["mmHg", 1.35951]], min: 0, max: 100, one: SOME },
  found("gram", "Nhuộm Gram"), found("cay", "Cấy vi khuẩn"), found("pcrvk", "PCR vi khuẩn"), found("ev", "PCR enterovirus hoặc parechovirus"), found("hsv", "PCR HSV"), found("mtb", "Tìm lao", "AFB, cấy hoặc xét nghiệm sinh học phân tử tìm lao."), found("crag", "Tìm Cryptococcus", "Mực tàu, kháng nguyên CrAg hoặc cấy nấm."),
  { key: "ttm", label: "Bạch cầu trung tính máu", group: G.lab, type: "number", units: [["G/L", 1], ["tế bào/mm³", 0.001]], min: 0, max: 150 },
  { key: "ks", label: "Kháng sinh trước khi chọc dò", group: G.now, type: "select", patient: true, options: [["khong", "chưa dùng"], ["d4", "đã dùng, dưới 4 giờ"], ["d12", "đã dùng, từ 4 đến dưới 12 giờ"], ["tren", "đã dùng, từ 12 giờ trở lên"]] },
  { key: "ngay", label: "Bệnh đã bao lâu", group: G.now, type: "select", patient: true, options: [["1", "trong 24 giờ đầu"], ["5", "từ 2 đến 5 ngày"], ["6", "trên 5 ngày"]] },
  tri("sot", "Sốt hoặc nghi nhiễm khuẩn", G.now), tri("cogiat", "Co giật lúc đến hoặc trước khi đến", G.now), tri("trigiac", "Rối loạn tri giác", G.now), tri("khutru", "Dấu hiệu thần kinh khu trú", G.now), tri("soc", "Dấu hiệu sốc hoặc huyết động không ổn định", G.now),
  tri("banxh", "Ban xuất huyết", G.now), tri("tangap", "Dấu hiệu tăng áp lực nội sọ", G.now), tri("nangbenh", "Bệnh nặng hoặc đang truyền glucose", G.now, { when: baby }), tri("lietmem", "Yếu liệt mềm tăng dần, giảm phản xạ gân xương", G.now, { when: older }),
  tri("taptrung", "Giảm tập trung", G.now, { when: older }), tri("tksso", "Tổn thương dây thần kinh sọ", G.now), tri("tinhtinh", "Thay đổi tính tình", G.now, { when: older }),
  tri("sutcan", "Sút cân, ra mồ hôi đêm hoặc ho trên 2 tuần", G.past), tri("txlao", "Tiếp xúc nguồn lây lao, hoặc test lao dương tính", G.past), tri("mdich", "Suy giảm miễn dịch hoặc nhiễm HIV", G.past), tri("pttk", "Mới phẫu thuật thần kinh hoặc có dẫn lưu não thất", G.past), tri("dongkinh", "Có động kinh từ trước", G.past, { when: older }),
  tri("nkkhac", "Có nhiễm khuẩn khác cần kháng sinh tiêm", G.now, { when: two }), tri("herpes", "Mụn nước trên da, hoặc mẹ nhiễm herpes sinh dục", G.past), tri("ocsen", "Ăn ốc, sên hoặc rau sống", G.past, { when: older }), tri("xhnt", "Đã biết xuất huyết trong não thất", G.past, { when: baby }),
];

export const csf: Engine = (v, m) => {
  const L = (id: string, i = 0) => { const x = m.limits[id]?.v[i]; if (x === undefined) throw new Error(`thiếu ngưỡng ${id}[${i}]`); return x; }, N = (k: string) => num(CSF_FIELDS, v, k), S = (k: string) => told(CSF_FIELDS, v)[k];
  const days = ageDays(v)!, neo = days <= 28, ga = N("ga"), non: Tri = !neo ? false : ga === undefined ? undefined : ga < 37, months = days / DAY.thang, years = days / DAY.nam;
  const bc = N("bc"), tt = N("tt"), lp = N("lp"), at = N("at"), hc = N("hc"), pro = N("pro"), glu = N("glu"), glum = N("glum"), lac = N("lac"), ap = N("ap"), ttm = N("ttm"), vars: Record<string, string> = {}, readings: Reading[] = [], set = (o: Record<string, string>) => Object.assign(vars, o);
  const pos = (k: string): Tri => (v[k] === "duong" ? true : v[k] === "am" ? false : undefined), mg = pro === undefined ? undefined : pro * 100;
  const ref = [...m.refs].filter((r) => r.from![0] * DAY[r.from![1]] <= days).pop() ?? m.refs[0];
  const row = (label: string, x: number | undefined, unit: string, d: number, lo: number | undefined, hi: number | undefined, c: string[], edge?: boolean) => { if (x !== undefined) readings.push({ label, value: `${nf(x, d)} ${unit}`.trim(), ...(hi === undefined && lo === undefined ? {} : { range: lo === undefined ? `tới ${nf(hi!, d)}` : hi === undefined ? `từ ${nf(lo, d)}` : `${nf(lo, d)}–${nf(hi, d)}` }), state: edge ? "edge" : hi === undefined && lo === undefined ? "none" : lo !== undefined && x < lo ? "low" : hi !== undefined && x > hi ? "high" : "in", ...(c.length ? { c } : {}) }); };

  // ---------- 1. do the numbers agree with each other
  const total = [tt, lp, at].reduce<number>((a, x) => a + (x ?? 0), 0), wrongShare = total > 101, share = (x: number | undefined) => (wrongShare || bc === 0 ? undefined : x);
  const T = share(tt), P = share(lp), E = share(at);

  // ---------- 2. cells, against the limit for this age; between the Ministry's limit and a stricter study lies a border
  const top = neo ? (non ? L("bc_ss", 1) : L("bc_ss")) : L("bc_tre"), low = days <= 28 ? L("bc_nc") : days <= 60 ? L("bc_nc", 1) : top, hiB = Math.max(top, low), loB = Math.min(top, low);
  const many: Tri = bc === undefined ? undefined : neo && non === undefined && bc > L("bc_ss") && bc <= L("bc_ss", 1) ? undefined : bc > hiB, edgeB = bc !== undefined && many !== true && bc > loB;
  row("Bạch cầu", bc, "/mm³", 0, undefined, top, m.limits[neo ? "bc_ss" : "bc_tre"].c, edgeB); row("Bạch cầu trung tính", tt, "%", 0, undefined, undefined, []); row("Lympho", lp, "%", 0, undefined, undefined, []); row("Bạch cầu ái toan", at, "%", 0, undefined, L("at", 1), m.limits.at.c); row("Hồng cầu", hc, "/mm³", 0, undefined, undefined, []);
  const absT = bc === undefined || T === undefined ? undefined : bc * T / 100, absE = bc === undefined || E === undefined ? undefined : bc * E / 100, eos = or(over(absE, L("at")), over(E, L("at", 1)));
  const half = L("uu_the"), mostT: Tri = T !== undefined ? T > half : P !== undefined && P > half ? false : undefined, mostL: Tri = P !== undefined ? P > half : T !== undefined && T > half ? false : undefined;
  set({ bc: nf(bc ?? 0, 0), bc_tren: nf(top, 0), bc_nc: nf(low, 0), tt: nf(tt ?? 0, 0), lp: nf(lp ?? 0, 0), tt_tuyet_doi: nf(absT ?? 0, 0), at_tuyet_doi: nf(absE ?? 0, 0), at: nf(at ?? 0, 0), tong: nf(total, 0) });

  // ---------- 3. blood in the sample
  const blood = over(hc, 0), infant = days <= 60; let bcHc: number | undefined, proHc: number | undefined;
  if (hc && infant) { if (bc !== undefined) bcHc = Math.max(0, bc - hc / L("hc_bc")); if (mg !== undefined) proHc = Math.max(0, mg - hc / L("hc_pro") * L("hc_pro", 1)); }
  const couldBeBlood: Tri = many !== true ? false : bcHc === undefined ? (blood === false ? false : undefined) : bcHc <= hiB;
  set({ hc: nf(hc ?? 0, 0), bc_hc: nf(bcHc ?? 0, 0), pro_hc: nf((proHc ?? 0) / 100, 2) });

  // ---------- 4. protein
  const proTop = days < 15 ? L("pro_nn") / 100 : days < 29 ? L("pro_nn", 1) / 100 : days < 43 ? L("pro_nn", 2) / 100 : days < 57 ? L("pro_nn", 3) / 100 : months < 6 ? undefined : years < 6 ? L("pro_tre") : years < 12 ? L("pro_tre", 1) : L("pro_tre", 2);
  const proNeo = !neo ? undefined : non === undefined ? undefined : non ? L("pro_ss") / 100 : L("pro_ss", 1) / 100;
  const proHigh: Tri = pro === undefined || proTop === undefined ? undefined : neo ? (non === undefined ? (pro > L("pro_ss") / 100 ? true : pro <= L("pro_ss", 1) / 100 ? false : undefined) : pro > proNeo!) : pro > proTop;
  row("Protein", pro, "g/L", 2, undefined, neo ? proNeo ?? proTop : proTop, neo ? m.limits[proNeo ? "pro_ss" : "pro_nn"].c : proTop === undefined ? [] : m.limits[days < 57 ? "pro_nn" : "pro_tre"].c);
  set({ pro: nf(pro ?? 0, 2), pro_mg: nf(mg ?? 0, 0), pro_tren: nf((neo ? proNeo ?? proTop : proTop) ?? 0, 2) });

  // ---------- 5. glucose and its ratio to blood glucose; the ratio is not used in a very ill newborn
  const ratio = glu === undefined || glum === undefined ? undefined : glu / glum, noRatio = neo && S("nangbenh") !== false, R = noRatio ? undefined : ratio, [g0, g1] = ref.r.glu, [t0, t1] = ref.r.ts, [l0, l1] = ref.r.lac;
  const gluNeo = !neo ? undefined : non === undefined ? undefined : (non ? L("glu_ss", 1) : L("glu_ss")) / MGDL;
  const gluLow: Tri = neo ? (glu === undefined ? undefined : non === undefined ? (glu < L("glu_ss", 1) / MGDL ? true : glu >= L("glu_ss") / MGDL ? false : undefined) : glu < gluNeo!) : or(under(glu, g0), under(R, L("glu_nua") / 100)), halfGlu = under(R, L("glu_nua") / 100), glu22 = under(glu, L("glu_22"));
  const between = !neo && R !== undefined && R >= t0 && halfGlu === true && glu! >= g0; // low by the Ministry's criterion, inside the range of the study for this age
  row("Glucose dịch não tủy", glu, "mmol/L", 1, g0, g1, ref.c, neo && glu !== undefined && glu < g0 && gluLow !== true); row("Tỷ số glucose dịch não tủy/máu", ratio, "", 2, t0, t1, ref.c, between); row("Lactat dịch não tủy", lac, "mmol/L", 1, l0, l1, ref.c);
  set({ glu: nf(glu ?? 0), glum: nf(glum ?? 0), ti_so: nf(ratio ?? 0, 2), ts_khoang: `${nf(t0, 2)}–${nf(t1, 2)}`, glu_duoi: nf(gluNeo ?? g0), lac: nf(lac ?? 0) });

  // ---------- 6. opening pressure: percentiles 10 and 90 of one study, from one month
  const wide = months >= 1 ? (months <= 96 ? [L("ap"), L("ap", 1)] : [L("ap", 2), L("ap", 3)]) : undefined; row("Áp lực mở", ap, "cmH₂O", 0, wide?.[0], wide?.[1], wide ? m.limits.ap.c : []); set({ ap: nf(ap ?? 0, 0) });

  // ---------- 7. the laboratory's own findings
  const gram = pos("gram"), cay = pos("cay"), pcr = pos("pcrvk"), germ = or(cay, pcr), bug = or(gram, germ), ev = pos("ev"), hsv = pos("hsv"), mtb = pos("mtb"), crag = pos("crag");
  const abx: Tri = v.ks === undefined || v.ks === "" ? undefined : v.ks !== "khong", long: Tri = v.ngay === undefined || v.ngay === "" ? undefined : v.ngay === "6";

  // ---------- 8. the bacterial meningitis score: only where it was made for, and only with all five items known
  const big1000 = least(absT, L("bms")), pro80 = least(mg, L("bms", 1)), ttmHigh = least(ttm === undefined ? undefined : ttm * 1000, L("bms", 2));
  const barred = or(S("soc"), S("tangap"), S("pttk"), S("dongkinh"), S("mdich"), S("nkkhac"), abx), fits = and(many, days >= 2 * DAY.thang, not(barred)), items: Tri[] = [gram, big1000, pro80, ttmHigh, S("cogiat")], score = items.every((x) => x !== undefined) ? (gram ? 2 : 0) + items.slice(1).filter(Boolean).length : undefined;
  set({ bms: nf(score ?? 0, 0) });

  // ---------- 9. the Ministry's points for tuberculous meningitis: a sum of what is known, never less than that
  const clear: Tri = v.mau ? v.mau === "trong" || v.mau === "vang" : undefined, cells10: Tri = bc === undefined ? undefined : bc >= L("lao_bc") && bc <= L("lao_bc", 1), pro1 = over(pro, L("pro_1"));
  const fluid: Tri[] = [clear, cells10, over(P, half), pro1, or(under(R, L("glu_nua") / 100), glu22)], ill: [Tri, number][] = [[long, 4], [S("sutcan"), 2], [S("txlao"), 2], [S("taptrung"), 1], [S("tksso"), 1], [S("tinhtinh"), 1]];
  const inFluid = fluid.filter(Boolean).length, tb = inFluid + ill.reduce((a, [x, n]) => a + (x ? n : 0), 0), most = tb + fluid.filter((x) => x === undefined).length + ill.reduce((a, [x, n]) => a + (x === undefined ? n : 0), 0);
  set({ lao_diem: nf(tb, 0), lao_max: nf(most, 0), lao_dich: nf(inFluid, 0) });
  const tbHigh: Tri = tb > L("lao_nguong") && inFluid >= 2 ? true : most <= L("lao_nguong") ? false : undefined;

  const normal = and(not(many), not(edgeB), pro === undefined ? undefined : proHigh === undefined ? undefined : !proHigh, not(gluLow)), abnormal = or(many, proHigh, gluLow, least(lac, L("lac")));
  const facts: Record<string, Tri> = {
    so_sinh: neo, tre_lon: !neo, nhu_nhi: infant, duoi_2_thang: days < 2 * DAY.thang, non, co_ga: ga !== undefined, tu_2_6_thang: days >= 57 && months < 6, tuoi_co_ap: !!wide,
    tong_sai: wrongShare, co_bc: bc !== undefined, bc_tang: many, bc_bt: not(many), bc_giap_ranh: edgeB, bc_ss_21: neo ? over(bc, L("bc_ss")) : false, tt_it: and(many, not(mostT)), co_tt: tt !== undefined, co_cong_thuc: T !== undefined || P !== undefined, trung_tinh_uu: and(many, mostT), lympho_uu: and(many, mostL), bc_10_200: bc === undefined ? undefined : bc >= L("hsv") && bc <= L("hsv", 1), bc_500: over(bc, L("hsv", 2)), bc_10_500: cells10, toan_tang: eos, tt_1000: big1000,
    co_hc: blood, hc_dang_ke: least(hc, L("hc_bc")), hc_tinh_bc: bcHc !== undefined, hc_tinh_pro: proHc !== undefined, hc_giai_thich: couldBeBlood,
    co_pro: pro !== undefined, pro_tang: proHigh, pro_bt: not(proHigh), pro_1: pro1, pro_80: pro80, pro_khong_moc: pro !== undefined && proTop === undefined, pro_nhe: and(proHigh, not(pro1)),
    co_glu: glu !== undefined, co_glum: glum !== undefined, ti_so_co: ratio !== undefined, ti_so_bo: noRatio && ratio !== undefined, ti_so_cao: over(ratio, t1), glu_thap: gluLow, glu_nua: halfGlu, glu_ranh: between, glu_22: glu22, glu_bt: not(gluLow), co_lac: lac !== undefined, lac_3: least(lac, L("lac")),
    co_mau: !!v.mau, duc: v.mau ? v.mau === "duc" : undefined, trong: v.mau ? v.mau === "trong" : undefined, vang: v.mau ? v.mau === "vang" : undefined, do_mau: v.mau ? v.mau === "do" : undefined, co_ap: ap !== undefined, ap_cao: wide ? over(ap, wide[1]) : undefined, ap_thap: wide ? under(ap, wide[0]) : undefined,
    gram_co: v.gram ? true : false, gram_duong: gram, vk_xac_dinh: germ, vk_duong: bug, vk_du_am: and(not(gram), not(cay), not(pcr)), co_vi_sinh: ["gram", "cay", "pcrvk"].some((x) => !!v[x]), ev_duong: ev, hsv_duong: hsv, hsv_am: not(hsv), lao_duong: mtb, crag_duong: crag, co_crag: !!v.crag, co_hsv: !!v.hsv, co_mtb: !!v.mtb, co_ev: !!v.ev,
    ks_truoc: abx, ks_co: abx === true, ks_ro: abx !== undefined, ks_12: v.ks ? v.ks === "tren" : undefined, ks_4: v.ks ? v.ks === "tren" || v.ks === "d12" : undefined, benh_1: v.ngay ? v.ngay === "1" : undefined, benh_5: long,
    bms_dung: fits, bms_khong_dung: or(not(many), days < 2 * DAY.thang, barred), bms_cam: barred, bms_co: and(fits, score !== undefined), bms_0: and(fits, score === undefined ? undefined : score === 0), bms_cao: and(fits, score === undefined ? undefined : score > 0), bms_thieu: fits === true && score === undefined, bms_chua_ro: and(many, days >= 2 * DAY.thang) === true && barred === undefined,
    lao_tinh: !neo && (long === true || S("sutcan") === true || S("txlao") === true || and(many, mostL, pro1) === true), lao_cao: neo ? false : tbHigh, lao_thieu: tbHigh === undefined,
    dnt_bt: normal, dnt_bat_thuong: abnormal, than_kinh: or(S("trigiac"), S("khutru"), S("cogiat")),
    ...told(CSF_FIELDS, v),
  };
  return { facts, vars, readings, given: given(CSF_FIELDS, v), clash: wrongShare };
};
