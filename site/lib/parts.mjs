// The headings of an article, and the rule that says where a picture, a flowchart or a table stands in it.
// Shared by the page builder, the gate and the export (src/publish/export.ts), so that the three cannot disagree.

/** The headings of the article and the kinds of statement under each. */
export const PARTS = [
  ["dinh-nghia", "Định nghĩa và phân loại", ["definition", "classification"]],
  ["dich-te", "Dịch tễ học", ["epidemiology"]],
  ["nguyen-nhan", "Nguyên nhân và yếu tố nguy cơ", ["etiology", "risk", "genetics"]],
  ["sinh-ly-benh", "Sinh lý bệnh", ["anatomy", "physiology", "development", "pathogenesis", "pathophysiology", "molecular"]],
  ["lam-sang", "Biểu hiện lâm sàng", ["clinical", "symptoms", "signs", "age_presentation"]],
  ["chan-doan", "Đánh giá và chẩn đoán", ["history", "workup", "criteria", "labs", "imaging", "histology"]],
  ["phan-biet", "Chẩn đoán phân biệt", ["differential"]],
  ["dieu-tri", "Điều trị", ["treatment_goals", "nonpharm", "pharm", "procedure", "monitoring", "discharge"]],
  ["tien-luong", "Biến chứng và tiên lượng", ["complications", "prognosis", "recurrence", "longterm"]],
  ["du-phong", "Theo dõi và dự phòng", ["followup", "prevention"]],
  ["cap-nhat", "Cập nhật và vấn đề còn tranh luận", ["latest", "controversies", "gaps"]],
];
/** Warnings and admission have a heading of their own in front of the article. */
export const partOf = (section) => PARTS.find(([, , ks]) => ks.includes(section))?.[0] ?? (["warning", "admission"].includes(section) ? "warning" : null);

/** The heading each kind of drawing belongs to, and whether it opens that heading (a whole approach, read before the details) or stands beside the statements it sums up. */
export const PLACE = { APPROACH: ["chan-doan", "open"], DIAGNOSIS: ["chan-doan", "open"], SEVERITY: ["chan-doan", "beside"], EMERGENCY: ["dieu-tri", "open"], TREATMENT: ["dieu-tri", "open"], PROTOCOL: ["dieu-tri", "beside"], DRUG: ["dieu-tri", "beside"], MONITORING: ["dieu-tri", "beside"], DISCHARGE: ["dieu-tri", "beside"], REFERRAL: ["dieu-tri", "beside"], CHART: [null, "beside"] };

/** The statements a drawing names, in reading order. */
export const figureKeys = (f) => { const out = new Set(), add = (c) => (c ?? []).forEach((k) => out.add(k)), walk = (xs) => { for (const s of xs) { add(s.c); for (const i of s.list ?? []) add(i.c); for (const b of s.if ?? []) { add(b.c); walk(b.then); } } }; walk(f.flow ?? []); for (const r of f.rows ?? []) for (const c of r) for (const i of c) add(i.c); for (const b of f.bars ?? []) add(b.c); return out; };

/** Where a drawing stands: `section` is a heading id (it opens that heading) or a kind of statement (it follows those statements); `after` the statement it stands next to.
 *  `own` maps the keys of the statements of this article to their section. A section written in the source file goes first. */
export function placeFigure(f, own) {
  const cited = [...figureKeys(f)].filter((k) => own.has(k)), [part, how] = PLACE[f.kind];
  if (f.section) { const after = cited.filter((k) => own.get(k) === f.section).at(-1); return { section: f.section, after }; }
  if (how === "open") return { section: part };
  const inPart = part ? PARTS.find(([id]) => id === part)[2] : [], most = (ok) => { const n = new Map(); for (const k of cited) { const s = own.get(k); if (ok(s)) n.set(s, (n.get(s) ?? 0) + 1); } return [...n].sort((a, b) => b[1] - a[1])[0]?.[0]; };
  const best = most((s) => inPart.includes(s)) ?? most((s) => PARTS.some(([, , ks]) => ks.includes(s))); if (!best) return { section: part ?? "dinh-nghia" };
  return { section: best, after: cited.filter((k) => own.get(k) === best).at(-1) };
}
/** What the reader calls it. */
export const visualType = (f) => (f.kind === "CHART" ? "CHART" : f.flow ? "ALGORITHM" : "TABLE");
export const TYPE_VI = { IMAGE: "Hình", CHART: "Biểu đồ", ALGORITHM: "Lưu đồ", TABLE: "Bảng" };
