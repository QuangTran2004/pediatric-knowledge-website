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
  // the immunization section: headings only a vaccine or a question of immunization has
  ["vx-kien-thuc", "Kiến thức cơ bản", ["vax_principle", "vax_term"]],
  ["vx-loai", "Loại vắc xin và thành phần", ["vax_type", "vax_composition", "vax_products"]],
  ["vx-co-che", "Cơ chế và đáp ứng miễn dịch", ["vax_mechanism"]],
  ["vx-hieu-qua", "Hiệu quả bảo vệ", ["vax_efficacy"]],
  ["vx-chi-dinh", "Đối tượng và chỉ định", ["vax_indication"]],
  ["vx-quy-dinh", "Quy định trong nước", ["vax_rule"]],
  ["vx-lich", "Lịch tiêm", ["vax_program", "vax_schedule", "vax_interval", "vax_booster"]],
  ["vx-cach-dung", "Liều và đường dùng", ["vax_dose"]],
  ["vx-tiem-bu", "Tiêm bù", ["vax_catchup"]],
  ["vx-chong-chi-dinh", "Chống chỉ định và thận trọng", ["vax_contraindication", "vax_precaution"]],
  ["vx-phan-ung", "Phản ứng sau tiêm", ["vax_reaction", "vax_serious", "vax_action"]],
  ["vx-phoi-hop", "Phối hợp với vắc xin và chế phẩm khác", ["vax_coadmin"]],
  ["vx-dac-biet", "Nhóm đặc biệt", ["vax_special"]],
  ["vx-thuc-hanh", "Bảo quản, thực hành và tư vấn", ["vax_storage", "vax_practice", "vax_counsel"]],
];
/** Reading order of a page about a vaccine: its own headings first, the general ones after them. */
export const isVaxPart = (id) => id.startsWith("vx-");
/** Warnings and admission have a heading of their own in front of the article. */
export const partOf = (section) => PARTS.find(([, , ks]) => ks.includes(section))?.[0] ?? (["warning", "admission"].includes(section) ? "warning" : null);

/** The heading each kind of drawing belongs to, and whether it opens that heading (a whole approach, read before the details) or stands beside the statements it sums up. */
export const PLACE = { APPROACH: ["chan-doan", "open"], DIAGNOSIS: ["chan-doan", "open"], SEVERITY: ["chan-doan", "beside"], EMERGENCY: ["dieu-tri", "open"], TREATMENT: ["dieu-tri", "open"], PROTOCOL: ["dieu-tri", "beside"], DRUG: ["dieu-tri", "beside"], MONITORING: ["dieu-tri", "beside"], DISCHARGE: ["dieu-tri", "beside"], REFERRAL: ["dieu-tri", "beside"], CHART: [null, "beside"], MECHANISM: ["sinh-ly-benh", "beside"] };

/** The statements a drawing names, in reading order. */
export const figureKeys = (f) => { const out = new Set(), add = (c) => (c ?? []).forEach((k) => out.add(k)), walk = (xs) => { for (const s of xs) { add(s.c); for (const i of s.list ?? []) add(i.c); for (const b of s.if ?? []) { add(b.c); walk(b.then); } } }; walk(f.flow ?? []); for (const r of f.rows ?? []) for (const c of r) for (const i of c) add(i.c); for (const b of f.bars ?? []) add(b.c); for (const n of f.nodes ?? []) add(n.c); return out; };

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
/** What a figure is, for the list in the article and for the audit (directive 15, X and XI): a photograph is never taken for a drawing. */
export const GROUPS = {
  CLINICAL_PHOTO: "Ảnh lâm sàng", DIAGNOSTIC_IMAGE: "Hình ảnh chẩn đoán", MECHANISM: "Cơ chế bệnh sinh", ILLUSTRATION: "Hình minh họa", DIAGNOSTIC_FLOWCHART: "Tiếp cận, chẩn đoán", TREATMENT_FLOWCHART: "Điều trị, xử trí", CHART: "Biểu đồ", TABLE: "Bảng", STEPS: "Các bước", IMMUNE: "Cơ chế miễn dịch",
};
/** kind and modality: how the library files the picture by its caption; type: written in content/visuals where the caption does not say. */
/** @param {{ kind?: string, modality?: string, section?: string, type?: string }} v */
export function pictureGroup({ kind, modality, section, type }) {
  if (type) return type; const part = PARTS.find(([p, , ks]) => p === section || ks.includes(section))?.[0];
  if (kind === "RADIOLOGY" || kind === "PATHOLOGY" || /Nội soi|Nhãn khoa/.test(modality ?? "")) return "DIAGNOSTIC_IMAGE"; if (kind === "CLINICAL") return "CLINICAL_PHOTO";
  if (part === "sinh-ly-benh" || (kind === "DIAGRAM" && ["nguyen-nhan", "dinh-nghia"].includes(part))) return "MECHANISM"; if (kind === "DIAGRAM" || kind === "CHART") return "ILLUSTRATION";
  return part === "chan-doan" ? "DIAGNOSTIC_IMAGE" : "CLINICAL_PHOTO";
}
/** In the articles on vaccines the same drawings are not treatment protocols, and are not called so. */
const VAX_LABEL = { PROTOCOL: "Bảng tổng hợp", APPROACH: "Các bước", TREATMENT: "Các bước xử trí", MECHANISM: "Cơ chế miễn dịch" };
const inVax = (f) => /^(vx-|vax_)/.test(f.section ?? "");
export const figureLabel = (labels, f) => (inVax(f) ? VAX_LABEL[f.kind] : undefined) ?? labels.figure_kind[f.kind];
export const figureGroup = (f) => inVax(f) && ["PROTOCOL", "APPROACH", "MECHANISM"].includes(f.kind) ? (f.rows ? "TABLE" : f.flow ? "STEPS" : "IMMUNE") : (f.kind === "MECHANISM" ? "MECHANISM" : f.kind === "CHART" ? "CHART" : ["APPROACH", "DIAGNOSIS", "SEVERITY"].includes(f.kind) ? "DIAGNOSTIC_FLOWCHART" : "TREATMENT_FLOWCHART");
/** How the right to show a picture was established (directive 15, VIII.1). Whatever is not in this list is not shown. */
export const permission = (license) => (/PUBLIC-DOMAIN|^CC0/.test(license) ? "VERIFIED_PUBLIC_DOMAIN" : /^CC-BY-\d/.test(license) ? "VERIFIED_CC_BY" : /^CC-BY-SA-\d/.test(license) ? "VERIFIED_CC_BY_SA" : /^CC-BY-NC(-SA)?-\d/.test(license) ? "VERIFIED_OTHER_LICENSE" : "UNKNOWN_LICENSE");
/** What the reader calls it. */
export const visualType = (f) => (["CHART", "MECHANISM"].includes(f.kind) ? f.kind : f.flow ? "ALGORITHM" : "TABLE");
export const TYPE_VI = { IMAGE: "Hình", CHART: "Biểu đồ", ALGORITHM: "Lưu đồ", TABLE: "Bảng", MECHANISM: "Sơ đồ" };
