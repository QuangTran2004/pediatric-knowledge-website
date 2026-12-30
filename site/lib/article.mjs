// A disease page as a clinical review: continuous text, a number after every statement, the list of references at the end.
// The words are the checked statements themselves, so nothing can be said here that has no source, and none of them can go missing.
import { fold } from "../client/text.js";
import { docPath, drugPath, isVaccine } from "./data.mjs";
import { drawFigure } from "./figure.mjs";
import { cls, day, esc, int } from "./html.mjs";
import { PARTS as ALL, figureKeys, figureLabel, isVaxPart } from "./parts.mjs";
import { drawPicture, number, pointer, tag, visualAnchor } from "./visuals.mjs";

export { ALL as PARTS };

/** Where several authorities speak, each keeps its own paragraph or list; their advice is never run together. */
const BY_SOURCE = new Set(["classification", "criteria", "workup", "labs", "imaging", "admission", "treatment_goals", "nonpharm", "pharm", "procedure", "monitoring", "discharge", "followup", "prevention", "warning"]);
const GUIDE = (d) => ["MOH_NATIONAL", "NATIONAL_CONSENSUS", "INTL_GUIDELINE", "HOSPITAL_PROTOCOL"].includes(d.class) || ["GUIDELINE", "CONSENSUS"].includes(d.type);
/** Six groups of sources, in the order in which they count for a doctor in Vietnam (directive 13, III.1): 1 Ministry, 2 societies in Vietnam, 3 hospitals in Vietnam, 4 guidance from abroad, 5 research, 6 textbooks and reviews. */
export const tier = (d) => (d.class === "MOH_NATIONAL" ? 1 : d.country === "VN" && ["NATIONAL_CONSENSUS", "EXPERT_OPINION"].includes(d.class) ? 2 : d.country === "VN" && GUIDE(d) ? 3 : GUIDE(d) ? 4 : d.type === "TEXTBOOK" || d.type === "REVIEW" ? 6 : 5);
export const SOURCE_KIND = (d) => d.kind_vi ?? (d.class === "MOH_NATIONAL" ? "Hướng dẫn của Bộ Y tế" : d.class === "HOSPITAL_PROTOCOL" ? (d.country === "VN" ? "Phác đồ bệnh viện trong nước" : "Phác đồ bệnh viện nước ngoài") : GUIDE(d) ? (d.country === "VN" ? "Khuyến cáo của hội chuyên ngành trong nước" : "Hướng dẫn quốc tế") : d.class === "DRUG_LABEL" ? "Nhãn thuốc" : d.class === "EXPERT_OPINION" ? "Ý kiến chuyên gia" : d.type === "TEXTBOOK" ? "Tài liệu giáo dục" : ["SYSTEMATIC_REVIEW", "META_ANALYSIS", "NETWORK_META_ANALYSIS", "REVIEW"].includes(d.type) ? "Tổng quan học thuật" : ["CASE_REPORT", "CASE_SERIES"].includes(d.type) ? "Báo cáo ca bệnh" : d.type === "TRIAL" ? "Thử nghiệm đăng ký" : "Nghiên cứu gốc");
/** Under these headings guidance from Vietnam is read first, whatever the order in which the paragraphs were written. */
const VN_FIRST = new Set(["admission", "treatment_goals", "nonpharm", "pharm", "procedure", "monitoring", "discharge", "followup", "prevention"]);
const stop = (s) => (/[.!?…:]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);
const chunk = (xs, n) => { const out = []; let w = 0; for (const x of xs) { if (!out.length || w > n) { out.push([]); w = 0; } out.at(-1).push(x); w += x.text.split(" ").length; } return out; };

/** beside: ready pieces for the head of a part, by its id (the schedule table of a vaccine). */
export function composeArticle(t, data, S, { doseText, images, atHead = {} }) {
  const vaccine = isVaccine(t), PARTS = vaccine ? [...ALL.filter(([id]) => isVaxPart(id)), ...ALL.filter(([id]) => !isVaxPart(id))] : ALL;
  const { a, out } = S, claims = t.claims ?? [], byKey = new Map(claims.map((c) => [c.key, c])), by = new Map(); for (const c of claims) by.set(c.section, [...(by.get(c.section) ?? []), c]);
  const refs = new Map(), used = new Map();
  const ref = (id, part) => { if (!refs.has(id)) { refs.set(id, refs.size + 1); used.set(id, new Set()); } if (part) used.get(id).add(part); return refs.get(id); };
  const who = (d) => (d.class === "MOH_NATIONAL" ? "Bộ Y tế Việt Nam" : d.acronym ?? S.issuer(d)), when = (d) => d.updated?.slice(0, 4) ?? d.year ?? "";
  const cite = (c, part) => { const d = data.doc.get(c.doc); return `<sup class="cite"><a href="#tl-${ref(c.doc, part)}" title="${esc(`${who(d)}${when(d) ? `, ${when(d)}` : ""}${c.page ? `, trang ${c.page}` : ""}`)}">${ref(c.doc, part)}</a></sup>`; };
  /** Statements in a row. Neighbours from one source share one number. */
  const mark = (cs, part) => { const seen = new Set(); return cs.filter((c) => !seen.has(c.doc) && seen.add(c.doc)).map((c) => cite(c, part)).join(""); };
  const rank = (c) => tier(data.doc.get(c.doc));
  const run = (cs, part) => cs.map((c, i) => `${c.warning ? `<strong class="w">${esc(stop(c.text))}</strong>` : esc(stop(c.text))}${cs[i + 1]?.doc === c.doc && cs[i + 1]?.page === c.page ? "" : cite(c, part)}`).join(" ");
  const from = (id) => { const d = data.doc.get(id); return `<span class="by">${a(docPath(data, d), esc(who(d)))}${when(d) ? ` (${when(d)})` : ""}</span>`; };

  // pictures, charts, flowcharts and tables, each by the place the source gives it: the opening of a heading, or beside a statement
  const titles = new Map(), drawn = new Map((t.figures ?? []).map((f) => [f.id, f])), opening = new Map(), beside = new Map(), refsAt = new Map();
  // the words of a box of a mechanism are read there, not a second time as loose sentences of the text
  const inBox = new Set((t.figures ?? []).flatMap((f) => (f.nodes ?? []).flatMap((n) => n.c.filter((k) => byKey.get(k)?.text === n.t))));
  const markFig = (cs) => mark(cs, "Lưu đồ, bảng, biểu đồ"), put = (m, k, x) => m.set(k, [...(m.get(k) ?? []), x]);
  for (const v of data.visualsOf.get(t.slug) ?? []) {
    const id = v.visual_id.slice(t.slug.length + 1), anchor = visualAnchor(id), f = drawn.get(id); titles.set(anchor, v.title);
    const draw = () => (v.type === "IMAGE" ? drawPicture(v, { data, S, images }) : drawFigure(f, { data, S, byKey: (k) => data.claim.get(k), mark: markFig, label: figureLabel(data.labels, f), own: t.slug }));
    if (PARTS.some(([p]) => p === v.section_id)) put(opening, v.section_id, { type: v.type, draw }); else put(beside, v.section_id, { after: v.after, draw, anchor });
    // the paragraph that rests on the same statement points to the figure
    const own = v.after ?? (f ? [...figureKeys(f)].find((k) => byKey.has(k) && PARTS.some(([p, , ks]) => p === v.section_id && ks.includes(byKey.get(k).section))) : null); if (own) put(refsAt, own, anchor);
  }
  const point = (cs) => [...new Set(cs.flatMap((c) => refsAt.get(c.key) ?? []))].map(pointer).join("");
  const section = (key, part) => {
    const all = by.get(key) ?? []; if (!all.length) return "";
    const placed = (t.article?.[key] ?? []).map((p) => p.map((k) => byKey.get(k)).filter((c) => c && c.section === key)).filter((p) => p.length), taken = new Set(placed.flat().map((c) => c.key)), rest = all.filter((c) => !taken.has(c.key) && !inBox.has(c.key));
    const figs = [...(beside.get(key) ?? [])]; beside.delete(key);
    /** What stands next to these statements, straight after them. */
    const next = (cs) => { const ks = new Set(cs.map((c) => c.key)), here = figs.filter((f) => f.after && ks.has(f.after)); for (const f of here) figs.splice(figs.indexOf(f), 1); return here.map((f) => f.draw()).join(""); };
    if (VN_FIRST.has(key)) placed.sort((x, y) => rank(x[0]) - rank(y[0]));
    // guidance names its author where it begins, so that a hospital protocol or foreign advice is never read as national policy
    let said = null; const html = placed.map((p) => { const one = VN_FIRST.has(key) && p.every((c) => c.doc === p[0].doc) && rank(p[0]) <= 4 ? p[0].doc : null, by = one && one !== said ? `${from(one)}. ` : ""; said = one; return `<p>${by}${run(p, part)}${point(p)}</p>${next(p)}`; });
    const groups = new Map(); for (const c of rest) groups.set(c.doc, [...(groups.get(c.doc) ?? []), c]);
    if (rest.length && BY_SOURCE.has(key) && (groups.size > 1 || placed.length || rest.length > 3)) for (const [id, cs] of groups) html.push((cs.length > 2 ? `<p class="lead-in">${from(id)}</p><ul>${cs.map((c) => `<li>${run([c], part)}${point([c])}</li>`).join("")}</ul>` : `<p>${from(id)}. ${run(cs, part)}${point(cs)}</p>`) + next(cs));
    else for (const p of chunk(rest, 85)) html.push(`<p>${run(p, part)}${point(p)}</p>${next(p)}`);
    return html.join("") + figs.map((f) => f.draw()).join("");
  };

  const parts = [], add = (id, title, html, subs = []) => { if (html) parts.push({ id, title, html, subs }); };
  /** Every statement of a heading again, short, with its exact place and, where the licence allows, the original sentence. */
  const trace = (cs) => `<details class="more trace noprint"><summary>Câu gốc và vị trí trong nguồn (${int(cs.length)})</summary><ul>${cs.map((c) => { const d = data.doc.get(c.doc), grade = [c.strength ? `Độ mạnh khuyến cáo: ${data.labels.strength[c.strength]}${c.strength_original ? ` (“${esc(c.strength_original)}”)` : ""}` : "", c.certainty ? `Độ chắc chắn của bằng chứng: ${data.labels.certainty[c.certainty]}${c.certainty_basis ? ` (${esc(c.certainty_basis)})` : ""}` : ""].filter(Boolean).join(". "); return `<li><p>${esc(c.text.length > 110 ? `${c.text.slice(0, 104).trimEnd()}…` : c.text)} <a href="#tl-${ref(c.doc)}">[${ref(c.doc)}]</a></p>${c.quote ? `<blockquote class="quote" lang="${c.quote_lang ?? "vi"}">${esc(c.quote)}</blockquote>` : ""}<p class="small muted">${esc(c.locator)}${c.page ? ` · ${a(docPath(data, d, c.page), `trang ${c.page}`)}` : ""}${c.quote ? "" : ". Nguồn giữ bản quyền nên không đăng lại câu gốc"}${c.scanned ? ". Chữ nhận dạng từ bản quét, có thể sai chính tả" : ""}${grade ? `. ${grade}` : ""}${c.reviewer ? `. Bác sĩ đã duyệt: ${esc(c.reviewer)}` : ""}</p></li>`; }).join("")}</ul></details>`;

  const open = (id) => { const fs = opening.get(id) ?? []; opening.delete(id); return fs.sort((x, y) => (x.type === "IMAGE") - (y.type === "IMAGE")).map((f) => f.draw()).join(""); };
  const lead = (...ks) => { for (const k of ks) { const c = t.article?.[k]?.[0]?.map((x) => byKey.get(x)).find(Boolean) ?? by.get(k)?.[0]; if (c) return c; } };
  /** The first advice of the highest-ranking source; what holds for the newborn only does not speak for a disease of all ages. */
  const newborn = /sơ sinh|đẻ non/i, best = (...ks) => ks.flatMap((k) => { const placed = (t.article?.[k] ?? []).flat().map((x) => byKey.get(x)).filter(Boolean); return [...placed, ...(by.get(k) ?? []).filter((c) => !placed.includes(c))]; }).map((c, i) => [c, rank(c) + (newborn.test(c.text) && !newborn.test(t.name_vi ?? "") && t.specialties?.[0] !== "so-sinh" ? 4 : 0), i]).sort((x, y) => x[1] - y[1] || x[2] - y[2])[0]?.[0];
  const caution = by.get("warning")?.[0] ?? claims.find((c) => c.warning), brief = [["Bản chất", lead("definition", "classification")], ["Nhận diện", lead("clinical", "symptoms", "signs", "age_presentation")], ["Chẩn đoán", lead("criteria", "workup", "labs", "imaging")], ["Điều trị", best("treatment_goals", "pharm", "procedure", "nonpharm")], ["Cần nhớ", caution]].filter(([, c]) => c);
  if (vaccine) brief.splice(0, 9, ...[["Loại vắc xin", lead("vax_type")], ["Tiêm chủng mở rộng", lead("vax_program")], ["Khuyến cáo khác", lead("vax_schedule")], ["Chống chỉ định", lead("vax_contraindication")], ["Hay gặp sau tiêm", lead("vax_reaction")], ["Cần nhớ", caution && !["vax_contraindication", "vax_program"].includes(caution.section) ? caution : null]].filter(([, c]) => c));
  // the schedule of the national programme never stands without how far it is rolled out: being in it does not mean that every child gets it free
  const epi = vaccine ? (data.immunization?.schedules.find((s) => s.kind === "EPI" && s.status === "CURRENT")?.rows ?? []).filter((r) => r.vaccine === t.slug || r.covers?.includes(t.slug)) : [], reach = [...new Set(epi.map((r) => r.rollout))].map((k) => `<span class="badge ${k === "NATIONAL" ? "badge-ok" : "badge-watch"}">${esc(data.immunization.labels.rollout[k])}</span>`).join(" ");
  if (claims.length >= 8 && brief.length > 2) add("tom-tat", vaccine ? "Tóm tắt" : "Tóm tắt lâm sàng", `<dl class="panel brief">${brief.map(([k, c]) => `<div><dt>${k}</dt><dd>${esc(stop(c.text))}${cite(c, "Tóm tắt")}${reach && k === "Tiêm chủng mở rộng" ? `<br>${reach}` : ""}</dd></div>`).join("")}</dl>`);
  // an English definition stands on its own only while the article has none in Vietnamese; otherwise it is kept, folded, under the definition
  const orphanet = t.definition && t.definition_lang === "en" && by.has("definition") ? `<details class="more noprint"><summary>Định nghĩa của Orphanet (tiếng Anh)</summary><p lang="en" class="quote">${esc(t.definition)}</p><p class="small muted">Nguyên văn của Orphanet, CC BY 4.0.</p></details>` : "";
  if (t.definition && !orphanet) add("tong-quan", "Tổng quan", `<div class="prose"><p${t.definition_lang === "en" ? ' lang="en" class="quote"' : ""}>${esc(t.definition)}</p>${t.definition_lang === "en" ? '<p class="small muted">Định nghĩa gốc tiếng Anh của Orphanet, CC BY 4.0. Chưa có bản dịch được duyệt.</p>' : ""}</div>`);
  // red flags and who must be admitted or sent on: together, before anything else is read
  const warn = by.get("warning"), adm = by.get("admission");
  if (warn || adm) { const T = warn && adm ? "Dấu hiệu nguy hiểm, chỉ định nhập viện" : warn ? "Dấu hiệu nguy hiểm" : "Chỉ định nhập viện, chuyển tuyến", items = (cs) => (cs.length > 1 ? `<ul>${cs.map((c) => `<li>${esc(stop(c.text))}${cite(c, T)}</li>`).join("")}</ul>` : `<p>${run(cs, T)}</p>`);
    add(warn ? "warning" : "nhap-vien", T, `<div class="redflag article">${warn ? `<div>${adm ? "<h3>Dấu hiệu nguy hiểm</h3>" : ""}${items(warn)}</div>` : ""}${adm ? `<div id="admission">${warn ? "<h3>Chỉ định nhập viện, chuyển tuyến</h3>" : ""}${section("admission", T)}</div>` : ""}</div>${trace([...(warn ?? []), ...(adm ?? [])])}`); }
  add("phac-do", vaccine ? "Văn bản và khuyến cáo được dùng" : "Hướng dẫn và phác đồ áp dụng", guidance());
  for (const [id, title, keys] of PARTS) {
    const have = keys.filter((k) => by.has(k)), top = `${atHead[id] ?? ""}${open(id)}`; if (atHead[id]) for (const m of atHead[id].matchAll(/<figure class="tab" id="([^"]+)"/g)) titles.set(m[1], "Vắc xin này trong từng lịch");
    if (!have.length) { if (top) add(id, title, top); continue; }
    // a subheading that only repeats the heading above it is left out
    const subs = have.map((k, i) => [k, (data.section.get(k)?.vi ?? k) === title && !i ? null : have.length > 1 || !(id === "dinh-nghia" && k === "definition") ? (data.section.get(k)?.vi ?? k) : null]);
    add(id, title, `<div class="prose article">${top}${subs.map(([k, h]) => `<div id="${k}">${h ? `<h3>${esc(h)}</h3>` : ""}${section(k, title)}</div>`).join("")}${id === "dieu-tri" ? doses() : ""}</div>${id === "dinh-nghia" ? orphanet : ""}${trace(have.flatMap((k) => by.get(k)))}`, subs.filter(([, h]) => h));
  }
  /** Which guidance exists for this disease: from Vietnam first, each with its issuer, year and validity, and a plain word when there is none. */
  function guidance() {
    const pages = new Map(); for (const c of t.chapters ?? []) pages.set(c.doc, [...(pages.get(c.doc) ?? []), c]);
    const ids = [...new Set([...pages.keys(), ...claims.map((c) => c.doc)])].map((id) => data.doc.get(id)).filter((d) => d && tier(d) <= 4).sort((x, y) => tier(x) - tier(y) || Number(y.year ?? y.updated?.slice(0, 4) ?? 0) - Number(x.year ?? x.updated?.slice(0, 4) ?? 0)), vn = ids.filter((d) => tier(d) < 4), abroad = ids.filter((d) => tier(d) === 4);
    if (!ids.length && !(claims.length && ["DISEASE", "SYNDROME"].includes(t.kind))) return "";
    const row = (d) => { const g = data.guide.get(d.id), ps = (pages.get(d.id) ?? []).map((c) => (g ? a(docPath(data, d, c.from), `Đọc trang ${c.from}–${c.to}`) : `trang ${c.from}–${c.to}`)); return `<li><p>${a(docPath(data, d), esc(d.title_vi ?? d.title), ' class="strong"')}</p><p class="src"><span class="badge${tier(d) === 1 ? " badge-accent" : ""}">${SOURCE_KIND(d)}</span><span class="muted">${esc([S.issuer(d), d.number, when(d)].filter(Boolean).join(", "))}</span>${S.validity(d)}${ps.join("")}${out(d.url, /\.pdf($|\?)/i.test(d.url ?? "") ? "Bản gốc (PDF)" : "Văn bản gốc")}</p></li>`; };
    const newest = Math.max(0, ...vn.map((d) => d.year ?? 0)), later = abroad.filter((d) => Number(when(d)) > newest), notes = [];
    if (!vn.length) notes.push(`Thư viện chưa có hướng dẫn của Bộ Y tế, hội chuyên ngành hay bệnh viện trong nước về ${["DISEASE", "SYNDROME"].includes(t.kind) ? "bệnh" : "chủ đề"} này. ${vaccine ? "Nội dung" : "Nội dung điều trị"} dưới đây dựa vào ${abroad.length ? "hướng dẫn nước ngoài" : "tổng quan học thuật và sách mở"}, cần đối chiếu với điều kiện trong nước.`);
    else { if (vn.every((d) => tier(d) === 3)) notes.push("Nguồn trong nước ở đây là phác đồ của bệnh viện, không phải hướng dẫn quốc gia."); if (newest && Number(data.manifest.generated.slice(0, 4)) - newest >= 8) notes.push(`Văn bản trong nước mới nhất ban hành năm ${newest}.${later.length ? ` Có hướng dẫn nước ngoài mới hơn (${[...new Set(later.map((d) => `${d.acronym ?? S.issuer(d)} ${when(d)}`))].slice(0, 3).join("; ")}); chỗ khác nhau được nêu riêng, không gộp làm một.` : ""}`); }
    return `${vn.length ? `<ul class="rows">${vn.map(row).join("")}</ul>` : ""}${notes.map((x) => `<p class="note small">${esc(x)}</p>`).join("")}${abroad.length ? `<details class="more"${vn.length ? "" : " open"}><summary>Hướng dẫn nước ngoài được dùng (${int(abroad.length)})</summary><ul class="rows">${abroad.map(row).join("")}</ul></details>` : ""}`;
  }
  /** Checked dose rows whose indication names this disease. */
  function doses() {
    const names = [t.name_vi, ...(t.synonyms_vi ?? [])].filter((x) => x && x.length > 3).map((x) => ` ${fold(x)} `), rows = [];
    for (const d of data.drugs) for (const x of d.doses ?? []) if (names.some((n) => ` ${fold(x.indication).replace(/[^a-z0-9]+/g, " ")} `.includes(n))) rows.push([d, x]);
    if (!rows.length) return "";
    titles.set("bang-lieu-thuoc", "Liều thuốc đã đối chiếu");
    return `<div id="lieu-thuoc"><h3>Liều thuốc đã đối chiếu</h3><figure class="tab" id="bang-lieu-thuoc" data-kind="TABLE"><figcaption><strong>${tag("bang-lieu-thuoc")}.</strong> Liều thuốc có dẫn nguồn cho ${esc((t.name_vi ?? t.name_en).toLowerCase())}</figcaption><div class="tablewrap" tabindex="0" role="region" aria-label="Liều thuốc"><table class="table"><thead><tr><th>Thuốc</th><th>Chỉ định, tuổi</th><th>Liều</th><th>Tối đa</th></tr></thead><tbody>${rows.slice(0, 14).map(([d, x]) => `<tr><th scope="row">${a(drugPath(d), esc(d.name_vi))}</th><td>${esc(x.indication)}. <span class="muted">${esc(x.age)}</span></td><td><strong>${esc(doseText(x))}</strong>, ${esc(x.route)}${x.per_day_min !== undefined ? `, ${x.per_day_min}${x.per_day_max && x.per_day_max !== x.per_day_min ? `–${x.per_day_max}` : ""} lần/ngày` : ""}${cite(x, "Điều trị")}</td><td>${esc(x.max_note)}</td></tr>`).join("")}</tbody></table></div></figure>${rows.length > 14 ? `<p class="small">${a(`/tim-kiem/?q=${encodeURIComponent(t.name_vi)}&loai=thuoc`, `Xem cả ${int(rows.length)} dòng liều`)}</p>` : ""}</div>`;
  }
  const key = claims.filter((c) => c.warning && !["warning", "admission"].includes(c.section)); if (key.length > 1) add("diem-thuc-hanh", "Điểm thực hành quan trọng", `<div class="prose article"><ul>${key.slice(0, 10).map((c) => `<li>${esc(stop(c.text))}${cite(c, "Điểm thực hành")}</li>`).join("")}</ul></div>`);

  const references = () => referenceList(refs, used, data, S);
  const missing = ALL.slice(0, 10).filter(([, , ks]) => !ks.some((k) => by.has(k))).map(([, title]) => title.toLowerCase());
  const lost = [...opening.keys(), ...beside.keys()]; if (lost.length) throw new Error(`${t.slug}: hình không có chỗ trong bài (${lost.join(", ")})`);
  return { parts, titles, number, references, refs, missing, words: claims.reduce((n, c) => n + c.text.split(" ").length, 0) };
}
/** The numbered list at the end: refs gives each document its number, used the headings that lean on it. */
export function referenceList(refs, used, data, S) {
  const { a, out } = S;
  if (!refs.size) return "";
  return `<ol class="refs">${[...refs].map(([id, n]) => {
    const d = data.doc.get(id), l = data.license.get(d.license), names = d.authors?.length ? `${d.authors.slice(0, 3).join(", ")}${d.authors.length > 3 || d.more_authors ? " và cộng sự" : ""}` : S.issuer(d);
    const line = [d.journal && d.authors?.length ? d.journal : d.authors?.length ? S.issuer(d) : "", d.number, d.year].filter(Boolean).join(", ");
    return `<li id="tl-${n}"><p>${esc(names)}. ${a(docPath(data, d), `<span${d.title_vi || d.id.startsWith("qd-") ? "" : ' lang="en"'}>${esc(d.title_vi ?? d.title)}</span>`)}.${line ? ` ${esc(line)}.` : ""}${d.updated ? ` Cập nhật ${day(d.updated)}.` : ""}</p><p class="small muted"><span class="badge">${SOURCE_KIND(d)}</span> ${S.validity(d)} ${[d.pmid ? out(`https://pubmed.ncbi.nlm.nih.gov/${d.pmid}/`, `PMID ${d.pmid}`) : "", d.doi ? out(`https://doi.org/${d.doi}`, `DOI ${esc(d.doi)}`) : "", out(d.url, "Mở nguồn gốc"), d.checked ? `Truy cập ${day(d.checked)}` : "", l ? `Giấy phép: ${esc(l.name)}` : "", used.get(id).size ? `Dùng cho: ${esc([...used.get(id)].map((x) => x.toLowerCase()).join(", "))}` : ""].filter(Boolean).join(" · ")}</p></li>`;
  }).join("")}</ol>`;
}
export const articleHeading = (n, title, more = "") => `<div class="${cls("arthead", more && "sechead")}"><h2><span class="num" aria-hidden="true">${n}</span>${title}</h2>${more}</div>`;
