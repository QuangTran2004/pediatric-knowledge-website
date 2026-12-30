// Builds the search index from the same records that become pages, so the two cannot disagree.
import { figureLabel } from "./parts.mjs";
import { fold, norm, STOP, STOP_FOLD, words } from "../client/text.js";
import { CATS } from "../client/engine.js";
import { figureAnchor, figureTexts } from "./figure.mjs";
import { docPath, drugPath, isDisease, isVaccine, rarePath, signPath, sourceOf, sources, topicPath } from "./data.mjs";

const DRUG_EN = { drug_contraindication: ["contraindication", "contraindications"], drug_renal: ["renal impairment", "renal adjustment"], drug_hepatic: ["hepatic impairment"], drug_adverse: ["adverse effects", "side effects"], drug_interaction: ["interactions", "drug interactions"], drug_monitoring: ["drug monitoring"], drug_mechanism: ["mechanism of action"], drug_pharmacokinetics: ["pharmacokinetics", "half-life"] };
const YEAR0 = 1950, BLOCK = 64, SHARD = 90_000;
const code = (n) => String.fromCharCode(n + 40);
const cat = (k) => CATS.indexOf(k);
const cut = (s, n) => { if (!s || s.length <= n) return s; const c = s.slice(0, n); return `${c.slice(0, Math.max(c.lastIndexOf(" "), n * 0.6)).trimEnd()}…`; };
const month = (d) => { const s = d.published ?? (d.year ? String(d.year) : ""); const y = Number(s.slice(0, 4)), m = Number(s.slice(5, 7)) || 1; return y >= YEAR0 && y < YEAR0 + 120 ? (y - YEAR0) * 12 + m : 0; };

/** Words of a question and the parts of a page they ask for. On the site "phác đồ" asks for the drawn flowcharts first; "cơ chế" also for the drawing of the mechanism. */
// a blank form annexed to a plan is part of the document, not a passage worth finding
const FORM = /^(danh sách (thông tin )?trẻ|báo cáo kết quả|kết quả tiêm chủng bù)/i;
const DRAWN = ["phác đồ", "lưu đồ", "thuật toán"], siteFacet = ({ key, vi, en, sections }) => ({ vi: vi.filter((x) => !DRAWN.includes(x)), en, sections: key === "dose" ? ["dose"] : key === "mechanism" ? [...sections, "co-che"] : sections });
export function buildIndex(data, tools) {
  const units = [], index = new Map(), specIds = data.specialties.map((s) => s.slug), SELF = sources.findIndex((s) => s.key === "tong-hop"), ORPHA = sources.findIndex((s) => s.key === "orphanet");
  const setIds = new Map(), sets = [], setOf = (slugs) => { const ids = [...new Set((slugs ?? []).map((s) => specIds.indexOf(s)).filter((i) => i >= 0))].sort((a, b) => a - b), k = ids.join(","); if (!setIds.has(k)) { setIds.set(k, sets.length); sets.push(ids); } return setIds.get(k); };
  let now = null; // term -> variant -> weight, for the unit being written
  const put = (key, variant, w) => { let e = now.get(key); if (!e) now.set(key, (e = new Map())); e.set(variant, Math.max(e.get(variant) ?? 0, w)); };
  const add = (text, w, o = {}) => {
    if (!text) return; const ws = words(text), count = new Map(); for (const x of ws) count.set(x, (count.get(x) ?? 0) + 1);
    for (const [x, n] of count) { if (x.length > 40 || (o.body && (STOP.has(x) || STOP_FOLD.has(x)))) continue; const f = fold(x); put(f, x === f ? "" : x, w + (o.body && n > 2 ? 1 : 0)); }
    if (o.pairs) for (let i = 0; i + 1 < ws.length; i++) { const a = ws[i], b = ws[i + 1]; if (a.length > 24 || b.length > 24 || (/^\d+$/.test(a) && /^\d+$/.test(b))) continue; const f = `${fold(a)} ${fold(b)}`; put(f, `${a} ${b}` === f ? "" : `${a} ${b}`, w); }
  };
  const tag = (key, w) => put(key, "", w);
  // a unit marked `part` belongs to the page of the unit before it; the results use this to avoid ten entries from one page
  const unit = (u, write) => {
    now = new Map(); write(); const id = units.push(u) - 1;
    for (const [k, vs] of now) { let e = index.get(k); if (!e) index.set(k, (e = new Map())); for (const [v, w] of vs) { const l = e.get(v); if (l) l.push(id, w); else e.set(v, [id, w]); } }
    return id;
  };
  const names = [], P = { pairs: true }, B = { body: true, pairs: true };

  // topics and their sections
  for (const t of data.topics) {
    const d = isDisease(t), c = d ? "benh" : isVaccine(t) ? "tiem-chung" : ["LAB", "IMAGING", "BIOMARKER", "PROCEDURE"].includes(t.kind) ? "xet-nghiem" : ["SIGN", "SYMPTOM"].includes(t.kind) ? "dau-hieu" : "chu-de", url = topicPath(t), title = t.name_vi ?? t.name_en, set = setOf(t.specialties), all = [...(t.synonyms_vi ?? []), ...(t.lay_vi ?? []), ...(t.synonyms_en ?? []), ...(t.abbreviations ?? [])];
    const by = new Map(); for (const x of t.claims ?? []) by.set(x.section, [...(by.get(x.section) ?? []), x]);
    const first = t.claims?.find((x) => x.section === "definition") ?? t.claims?.[0];
    const id = unit({ cat: cat(c), src: SELF, set, prior: 24, month: 0, view: { t: title, s: t.name_vi ? t.name_en : undefined, u: url, x: cut(first?.text ?? t.definition, 260), k: data.labels.kind[t.kind] } }, () => {
      add(t.name_vi, 9, P); add(t.name_en, 9, P); for (const s of all) add(s, 8, P); tag(`~${t.slug}`, 12); if (t.definition) add(t.definition, 2, { body: true });
      for (const x of [t.codes?.icd10, t.codes?.omim, t.codes?.orpha].flat().filter(Boolean)) add(String(x), 7);
    });
    names.push({ t: title, s: [...new Set([t.name_en, ...all].filter((x) => x && x !== title))].slice(0, 14), a: t.abbreviations, k: t.slug, c, p: url, u: id, w: d ? 4 : 2 });
    for (const [k, xs] of [...by].sort((a, b) => (data.section.get(a[0])?.i ?? 99) - (data.section.get(b[0])?.i ?? 99))) {
      const label = data.section.get(k)?.vi ?? k;
      unit({ part: 1, cat: cat(c), src: SELF, set, prior: k === "pharm" ? 17 : 15, /* "điều trị" asks for the drugs before the other parts of treatment */ month: 0, view: { t: `${title}: ${label.toLowerCase()}`, u: `${url}#${k}`, x: cut(xs.map((x) => x.text).join(" "), 320), k: `${xs.length} phát biểu có nguồn` } }, () => { add(title, 6, P); add(t.name_en, 5); for (const s of (t.synonyms_vi ?? [])) add(s, 5, P); add(label, 5, P); tag(`~${t.slug}`, 9); tag(`§${k}`, 6); for (const x of xs) add(x.text, 3, B); });
    }
    // flowcharts and protocol tables: found by the name of the disease, by what they show, and by what stands in their boxes
    for (const f of t.figures ?? []) { const label = figureLabel(data.labels, f), drawn = ["MECHANISM", "CHART"].includes(f.kind), where = drawn ? "hinh-anh" : ["APPROACH", "DIAGNOSIS"].includes(f.kind) ? "tiep-can" : "luu-do"; const id2 = unit({ part: 1, cat: cat(where), src: SELF, set, prior: drawn ? 12 : 14, month: 0, view: { t: f.title, s2: title, u: `${topicPath(t)}#${figureAnchor(f)}`, x: cut(figureTexts(f).join(". "), 320), k: label } }, () => { add(f.title, 8, P); add(title, 7, P); add(t.name_en, 6, P); for (const s of [...(t.synonyms_vi ?? []), ...(t.abbreviations ?? [])]) add(s, 5, P); add(drawn ? `${label} sơ đồ cơ chế bệnh sinh hình minh họa mechanism pathogenesis` : `${label} lưu đồ sơ đồ thuật toán phác đồ xử trí flowchart algorithm protocol`, 7, P); tag(`~${t.slug}`, 8); tag(`§${f.kind === "MECHANISM" ? "co-che" : "luu-do"}`, 6); for (const x of figureTexts(f)) add(x, 2, B); }); if (!drawn) names.push({ t: f.title, c: where, p: `${topicPath(t)}#${figureAnchor(f)}`, u: id2, w: 0, of: title }); }
  }
  // drugs: the whole page, its doses, and each heading
  for (const d of data.drugs) {
    const url = drugPath(d), all = [...(d.synonyms_vi ?? []), ...(d.synonyms_en ?? []), ...(d.abbreviations ?? [])], set = setOf(["duoc-lam-sang-nhi"]), brief = (x) => `${x.indication}: ${x.route}, ${x.age}`;
    const id = unit({ cat: cat("thuoc"), src: SELF, set, prior: 24, month: 0, view: { t: d.name_vi, s: d.name_en.toLowerCase() === d.name_vi.toLowerCase() ? undefined : d.name_en, u: url, x: cut([d.class_vi, ...(d.doses ?? []).slice(0, 3).map(brief)].filter(Boolean).join(". "), 260), k: d.doses?.length ? `${d.doses.length} dòng liều` : "Chưa có liều trẻ em" } }, () => { add(d.name_vi, 9, P); add(d.name_en, 9, P); for (const s of all) add(s, 8, P); add(d.class_vi, 4, P); add(d.group, 4, P); tag(`~${d.slug}`, 12); });
    names.push({ t: d.name_vi, s: [...new Set([d.name_en, ...all].filter((x) => x && x !== d.name_vi))].slice(0, 10), a: d.abbreviations, k: d.slug, c: "thuoc", p: url, u: id, w: 3 });
    if (d.doses?.length) unit({ part: 1, cat: cat("thuoc"), src: SELF, set, prior: 17, month: 0, view: { t: `${d.name_vi}: liều dùng`, u: `${url}#lieu`, x: cut(d.doses.map(brief).join("; "), 320), k: `${d.doses.length} dòng liều` } }, () => { add(d.name_vi, 6, P); add(d.name_en, 6, P); add("liều dùng dose dosage", 5, P); tag(`~${d.slug}`, 9); tag("§pharm", 6); tag("§dose", 6); for (const x of d.doses) { add(x.indication, 3, B); add(x.route, 2, B); add(x.age, 2, B); if (x.neonatal) add("sơ sinh neonatal", 3, P); } });
    const by = new Map(); for (const x of d.claims ?? []) by.set(x.section, [...(by.get(x.section) ?? []), x]);
    for (const [k, xs] of by) { const label = data.labels.drug_sections[k] ?? k; unit({ part: 1, cat: cat("thuoc"), src: SELF, set, prior: 15, month: 0, view: { t: `${d.name_vi}: ${label.toLowerCase()}`, u: `${url}#${k}`, x: cut(xs.map((x) => x.text).join(" "), 320), k: `${xs.length} phát biểu có nguồn` } }, () => { add(d.name_vi, 6, P); add(d.name_en, 6, P); add(label, 5, P); tag(`~${d.slug}`, 9); tag(`§${k}`, 6); for (const x of xs) add(x.text, 3, B); }); }
  }
  // reference values, one unit for each quantity
  const quantity = new Map(); for (const v of data.values) quantity.set(v.name_vi, [...(quantity.get(v.name_vi) ?? []), v]);
  for (const [name, vs] of quantity) { const url = `/xet-nghiem/#${fold(name).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`; const id = unit({ cat: cat("xet-nghiem"), src: SELF, set: setOf(["xet-nghiem-giai-phau-benh"]), prior: 16, month: 0, view: { t: name, s: vs[0].name_en, u: url, x: cut([...new Set(vs.map((v) => v.age).filter(Boolean))].join("; "), 220), k: `${vs.length} giá trị theo tuổi` } }, () => { add(name, 9, P); add(vs[0].name_en, 8, P); add("giá trị tham chiếu bình thường reference value normal", 3, P); for (const v of vs) { add(v.age, 2, B); add(v.population, 2, B); } }); names.push({ t: name, s: vs[0].name_en ? [vs[0].name_en] : [], c: "xet-nghiem", p: url, u: id, w: 1 }); }
  for (const t of tools) { const id = unit({ cat: cat("cong-cu"), src: SELF, set: setOf([]), prior: 17, month: 0, view: { t: t.name, u: t.path, x: t.purpose, k: "Công cụ tính" } }, () => { add(t.name, 9, P); add(t.purpose, 4, B); add(t.words, 6, P); }); names.push({ t: t.name, s: t.alias ?? [], c: "cong-cu", p: t.path, u: id, w: 1 }); }

  if (data.reasoning.length) { const x = "Tiếp cận theo hội chứng và đọc xét nghiệm trong bối cảnh từng trẻ: tóm tắt dữ liệu, vấn đề, cơ chế, đối chiếu, chẩn đoán phân biệt, bước tiếp theo, giới hạn", t = "Tiếp cận bệnh nhân và lập luận lâm sàng", ws = ["tiếp cận bệnh nhân", "lập luận lâm sàng", "biện luận lâm sàng", "clinical reasoning", "patient assessment"], id = unit({ cat: cat("cong-cu"), src: SELF, set: setOf([]), prior: 17, month: 0, view: { t, u: "/tiep-can/", x, k: "Tiếp cận bệnh nhân" } }, () => { add(t, 9, P); add(x, 2, B); for (const w of ws) add(w, 7, P); }); names.push({ t, s: ws, c: "cong-cu", p: "/tiep-can/", u: id, w: 1 }); }

  // the pages by syndrome, found by the syndrome, by "tiếp cận" and by the words of each part
  for (const p of data.approach) {
    const said = (xs) => xs.map((x) => x.t ?? data.claim.get(x.c[0]).text), all = p.parts.flatMap((x) => x.blocks.flatMap((b) => [b.h, ...said(b.say ?? []), ...(b.causes ?? []).flatMap((g) => [g.group, ...g.rows.flatMap((r) => [r.name, ...said(r.say)])]), ...(b.tests ?? []).flatMap((r) => [r.name, ...said(r.why)]), ...(b.errors ?? []).flatMap((r) => [r.wrong, ...said(r.say)])])).filter(Boolean), u = `/tiep-can/${p.slug}/`, ws = p.words.split(", ");
    const id = unit({ cat: cat("tiep-can"), src: SELF, set: setOf(data.topic.get(p.topic).specialties ?? []), prior: 16, month: 0, view: { t: p.name, s: p.en, u, x: cut(said(p.now).join(" "), 260), k: "Tiếp cận theo hội chứng, mười phần" } }, () => { add(p.name, 12, P); add(p.en, 8, P); for (const w of ws) add(w, 7, P); add("tiếp cận hội chứng chẩn đoán phân biệt xử trí", 5, P); tag(`~${p.topic}`, 8); for (const x of all) add(x, 1, B); });
    names.push({ t: p.name, s: [p.en, ...ws.slice(0, 5)], c: "tiep-can", p: u, u: id, w: 2 });
  }

  // the pages of the immunization section, and each product by its trade name
  if (data.immunization) {
    const I = data.immunization, set = setOf(["du-phong-tiem-chung"]), put1 = (u, t, x, k, ws, prior = 18) => { const id = unit({ cat: cat("tiem-chung"), src: SELF, set, prior, month: 0, view: { t, u, x: cut(x, 260), k } }, () => { add(t, 9, P); add(x, 3, B); for (const w of ws) add(w, 7, P); }); names.push({ t, s: ws.slice(0, 6), c: "tiem-chung", p: u, u: id, w: 2 }); };
    for (const s of I.schedules) put1(`/tiem-chung/lich/${s.id}/`, s.title, `${s.issuer}. ${s.scope}. ${s.status_note}`, `${I.labels.kind[s.kind]}, ${I.labels.status[s.status].toLowerCase()}`, [s.short, s.number, ...(s.kind === "EPI" && s.status === "CURRENT" ? ["lịch tiêm chủng", "lịch tiêm chủng mở rộng", "lịch tiêm phòng cho bé", "TCMR"] : s.kind === "SERVICE" ? ["lịch tiêm chủng dịch vụ", "tiêm dịch vụ"] : [])].filter(Boolean), s.status === "REPLACED" ? 5 : 19);
    put1("/tiem-chung/lich/theo-tuoi/", "Lịch tiêm theo nhóm tuổi", "Sơ sinh, 1–2 tháng, 3–5 tháng, 6–11 tháng, 12–23 tháng, 2–5 tuổi, 6–11 tuổi, vị thành niên", "Tiêm chủng", ["lịch tiêm theo tuổi", "trẻ 2 tháng tiêm gì", "lịch tiêm chủng theo tháng tuổi"]);
    put1("/tiem-chung/vac-xin/", "Danh mục vắc xin", "Vắc xin dùng trong Nhi khoa, bệnh phòng được, vị trí trong lịch tiêm chủng mở rộng", "Tiêm chủng", ["các loại vắc xin", "vaccine list"]);
    put1("/tiem-chung/bang-tiem-bu/", "Bảng quy tắc tiêm bù", "Quy tắc tiêm bù theo từng vắc xin, tuổi và khoảng cách tối thiểu", "Tiêm chủng", ["tiêm bù", "tiêm vét", "catch-up schedule"]);
    put1("/tiem-chung/khoang-cach/", "Phối hợp và khoảng cách giữa các vắc xin", I.spacing.map((r) => `${r.a}, ${r.b}: ${r.rule}`).join("; "), "Tiêm chủng", ["khoảng cách giữa hai vắc xin", "tiêm vắc xin sau truyền máu"]);
    for (const p of I.products) { const t = data.topic.get(p.vaccine); put1(`/cong-cu/so-sanh-vac-xin/#${p.slug}`, p.name, `${p.group}. ${p.covers}. ${p.age}. ${p.doses}`, "Chế phẩm vắc xin", [t?.name_vi, t?.name_en].filter(Boolean), 13); }
  }

  // the shared vocabulary: an English term leads to the Vietnamese one used here
  for (const g of data.glossary) unit({ cat: cat("chu-de"), src: SELF, set: setOf([]), prior: 5, month: 0, view: { t: g.vi, s: g.en, u: `/thuat-ngu/#${fold(g.vi).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`, x: g.note ?? `Thuật ngữ ${g.field.toLowerCase()}.`, k: "Thuật ngữ" } }, () => { add(g.vi, 6, P); add(g.en, 7, P); for (const x of g.other ?? []) add(x, 3, P); });
  // official texts, in pieces of a few paragraphs
  const chapterTopics = (g, page) => (g.chapters ?? []).filter((c) => c.from <= page && page <= c.to).map((c) => c.topic);
  for (const g of data.guidelines) {
    const d = data.doc.get(g.id), src = sourceOf(d), m = month(d), label = `${d.issuer ?? "Bộ Y tế"} ${d.number ?? ""}`.trim();
    for (const p of g.parts) {
      let head = "", piece = null, later = 0;
      const flush = () => {
        if (!piece || piece.text.length < 40 || FORM.test(piece.h ?? "")) { piece = null; return; }
        const { text, i, page, h } = piece, ts = page ? chapterTopics(g, page) : []; piece = null;
        unit({ part: later++ ? 1 : 0, cat: cat("huong-dan"), src, set: setOf(ts.flatMap((s) => data.topic.get(s)?.specialties ?? [])), prior: p.n === 1 && /^Quyết định ban hành/.test(p.title) ? 4 : 10, month: m, view: { t: p.title, s2: [label, d.year, page ? `trang ${page}` : null].filter(Boolean).join(", "), u: `/huong-dan/${g.id}/${p.n}/#d${i}`, h: h || undefined, k: "Nguyên văn" } }, () => { add(p.title, 5, P); if (h) add(h, 4, P); add(text, 2, B); for (const s of new Set(ts)) tag(`~${s}`, 6); });
      };
      p.blocks.forEach((b, i) => {
        if (b.k === "h") { flush(); head = b.t === p.title ? "" : b.t; return; }
        if (b.k === "gap" || /^tai lieu tham khao/.test(fold(norm(head)))) return;
        const t = b.k === "t" ? [b.label, b.caption, ...b.rows.flat().map((c) => c.t)].filter(Boolean).join(" ") : b.t;
        if (piece && piece.text.length + t.length > 900) flush();
        if (piece) piece.text += ` ${t}`; else piece = { text: t, i, page: b.p, h: head };
      });
      flush();
    }
  }
  // rare diseases and signs
  for (const r of data.rare) { const url = rarePath(r); unit({ cat: cat("benh-hiem"), src: ORPHA, set: setOf(["benh-hiem"]), prior: 13, month: 0, view: { t: r.name_vi ?? r.name_en, s: r.name_vi ? r.name_en : undefined, u: url, x: cut(r.definition, 200), k: `ORPHA ${r.codes?.orpha ?? ""}`.trim() } }, () => { add(r.name_vi, 9, P); add(r.name_en, 9, P); for (const s of [...(r.synonyms_vi ?? []), ...(r.synonyms_en ?? []), ...(r.abbreviations ?? [])]) add(s, 8, P); for (const x of [r.codes?.icd10, r.codes?.omim, r.codes?.orpha].flat().filter(Boolean)) add(String(x), 7); for (const x of r.related ?? []) if (x.type === "CAUSED_BY_GENE") add(x.en, 6); add(r.definition, 2, { body: true }); }); }
  const used = new Map(); for (const r of data.rare) for (const [h] of r.signs ?? []) used.set(h, (used.get(h) ?? 0) + 1);
  for (const s of data.signs) if (used.has(s.hpo)) unit({ cat: cat("dau-hieu"), src: ORPHA, set: setOf(["benh-hiem"]), prior: 11, month: 0, view: { t: s.vi ?? s.en, s: s.vi ? s.en : undefined, u: signPath(s.hpo), x: `Gặp trong ${used.get(s.hpo)} bệnh hiếm theo Orphanet`, k: s.hpo } }, () => { add(s.vi, 9, P); add(s.en, 9, P); for (const x of s.synonyms ?? []) add(x, 7, P); add(s.hpo.slice(3), 7); });
  // images
  for (const i of data.images) unit({ cat: cat("hinh-anh"), src: SELF, set: setOf((i.topics ?? []).flatMap((t) => data.topic.get(t)?.specialties ?? [])), prior: 7, month: 0, view: { t: cut(i.caption_vi ?? i.title, 140), u: `/hinh-anh/?id=${i.id}`, x: cut(i.caption, 220), k: data.labels.image_kind[i.kind], img: i.hosted && !i.sensitive ? i.id : undefined } }, () => { add(i.caption_vi, 6, P); add(i.title, 4); add(cut(i.caption, 500), 2, { body: true }); add(i.modality, 4, P); for (const t of i.topics ?? []) tag(`~${t}`, 5); });
  // documents: the record itself is what the results and the document page show
  const TYPE = { SYSTEMATIC_REVIEW: 9, META_ANALYSIS: 9, NETWORK_META_ANALYSIS: 9, RCT: 8, COHORT: 7, TRIAL: 5, CASE_REPORT: 6, CASE_SERIES: 6, TEXTBOOK: 7, DRUG_LABEL: 8 }, CLASS = { MOH_NATIONAL: 20, NATIONAL_CONSENSUS: 18, HOSPITAL_PROTOCOL: 14, INTL_GUIDELINE: 11 };
  for (const d of data.documents) {
    const guide = ["GUIDELINE", "CONSENSUS"].includes(d.type), c = guide ? "huong-dan" : d.type === "DRUG_LABEL" ? "thuoc" : "nghien-cuu", dead = d.retracted || ["SUPERSEDED"].includes(d.validity), prior = Math.round((guide ? (CLASS[d.class] ?? 11) : (TYPE[d.type] ?? 7)) * (dead ? 0.4 : 1));
    const main = d.topics ?? [], near = d.near ?? [], id = unit({ cat: cat(c), src: sourceOf(d), set: setOf([...main, ...(main.length ? [] : near)].flatMap((t) => (data.topic.get(t)?.specialties ?? []).slice(0, 2))), prior, month: month(d), view: { doc: d, u: docPath(data, d) } }, () => {
      add(d.title, 8, guide && d.country === "VN" ? P : {}); add(d.title_vi, 8, P); add(d.journal, 1); add(d.issuer, 2, P); add(d.acronym, 5); add(d.number, 6); if (d.abstract) add(cut(d.abstract, 3000), 1, { body: true });
      for (const a of d.authors ?? []) add(a.replace(/\s+[A-Z]{1,3}$/, ""), 2);
      tag(`#${d.id}`, 9); if (d.pmid && d.id !== `pmid-${d.pmid}`) tag(`#pmid-${d.pmid}`, 9); if (d.doi) tag(`=${d.doi.toLowerCase()}`, 9); for (const t of main) tag(`~${t}`, 6); for (const t of near) tag(`~${t}`, 3);
    });
    if (guide && ["MOH_NATIONAL", "HOSPITAL_PROTOCOL", "NATIONAL_CONSENSUS"].includes(d.class) && !dead) names.push({ t: d.title_vi ?? d.title, s: [d.number, d.title_vi ? d.title : null].filter(Boolean), c, p: docPath(data, d), u: id, w: d.class === "MOH_NATIONAL" ? 2 : 0, y: d.year, o: d.acronym ?? d.issuer });
  }

  // cut the sorted terms into files of about the same size
  const keys = [...index.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)), files = new Map(), first = []; let cur = null, bytes = 0, postings = 0;
  const encode = (l) => { const out = []; let last = -1; for (let i = 0; i < l.length; i += 2) { out.push(l[i] - last, l[i + 1]); last = l[i]; } postings += l.length / 2; return out; };
  const close = () => { if (cur) files.set(`search/t/${first.length - 1}.json`, cur); };
  for (const k of keys) { const e = Object.fromEntries([...index.get(k)].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([v, l]) => [v, encode(l)])), n = Object.values(e).reduce((x, l) => x + l.length * 2.6 + 8, k.length + 6); if (!cur || bytes + n > SHARD) { close(); cur = {}; bytes = 0; first.push(k); } cur[k] = e; bytes += n; }
  close();
  for (let i = 0; i < units.length; i += BLOCK) files.set(`search/u/${i / BLOCK}.json`, units.slice(i, i + BLOCK).map((u) => u.view));
  files.set("search/attrs.json", { cat: units.map((u) => code(u.cat)).join(""), src: units.map((u) => code(u.src)).join(""), prior: units.map((u) => code(u.prior)).join(""), month: units.map((u) => code(u.month)).join(""), spec: units.map((u) => code(u.set)).join(""), part: units.map((u) => (u.part ? "1" : "0")).join(""), sets });
  files.set("search/names.json", names.map((n) => Object.fromEntries(Object.entries(n).filter(([, v]) => v !== undefined && v !== null && !(Array.isArray(v) && !v.length)))));
  files.set("search/meta.json", { units: units.length, block: BLOCK, year0: YEAR0, specialties: specIds, sources, facets: [...data.facets.map(siteFacet), { vi: DRAWN, en: ["flowchart", "algorithm", "protocol"], sections: ["luu-do"] }, ...Object.entries(data.labels.drug_sections).map(([k, vi]) => ({ vi: [vi.toLowerCase()], en: DRUG_EN[k] ?? [], sections: [k] }))], shards: first });
  return { files, stats: { units: units.length, terms: keys.length, postings, shards: first.length, names: names.length }, units };
}
