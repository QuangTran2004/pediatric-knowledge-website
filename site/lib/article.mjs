// A disease page as a clinical review: continuous text, a number after every statement, the list of references at the end.
// The words are the checked statements themselves, so nothing can be said here that has no source, and none of them can go missing.
import { fold } from "../client/text.js";
import { docPath, drugPath } from "./data.mjs";
import { cls, day, esc, int } from "./html.mjs";

/** The headings of the article and the kinds of statement under each. */
export const PARTS = [
  ["dinh-nghia", "Định nghĩa và phân loại", ["definition", "history", "classification"]],
  ["dich-te", "Dịch tễ học", ["epidemiology"]],
  ["nguyen-nhan", "Nguyên nhân và yếu tố nguy cơ", ["etiology", "risk", "genetics"]],
  ["sinh-ly-benh", "Sinh lý bệnh", ["anatomy", "physiology", "development", "pathogenesis", "pathophysiology", "molecular"]],
  ["lam-sang", "Biểu hiện lâm sàng", ["clinical", "symptoms", "signs", "age_presentation"]],
  ["chan-doan", "Đánh giá và chẩn đoán", ["workup", "criteria", "labs", "imaging", "histology"]],
  ["phan-biet", "Chẩn đoán phân biệt", ["differential"]],
  ["dieu-tri", "Điều trị", ["admission", "treatment_goals", "nonpharm", "pharm", "procedure", "monitoring", "discharge"]],
  ["tien-luong", "Biến chứng và tiên lượng", ["complications", "prognosis", "recurrence", "longterm"]],
  ["du-phong", "Theo dõi và dự phòng", ["followup", "prevention"]],
  ["cap-nhat", "Cập nhật và vấn đề còn tranh luận", ["latest", "controversies", "gaps"]],
];
/** Where several authorities speak, each keeps its own paragraph or list; their advice is never run together. */
const BY_SOURCE = new Set(["classification", "criteria", "workup", "labs", "imaging", "admission", "treatment_goals", "nonpharm", "pharm", "procedure", "monitoring", "discharge", "followup", "prevention", "warning"]);
const SOURCE_KIND = (d) => (d.class === "HOSPITAL_PROTOCOL" ? "Phác đồ bệnh viện" : ["MOH_NATIONAL", "INTL_GUIDELINE", "NATIONAL_CONSENSUS"].includes(d.class) || ["GUIDELINE", "CONSENSUS"].includes(d.type) ? "Hướng dẫn chính thức" : d.class === "DRUG_LABEL" ? "Nhãn thuốc" : d.class === "EXPERT_OPINION" ? "Ý kiến chuyên gia" : d.type === "TEXTBOOK" ? "Tài liệu giáo dục" : ["SYSTEMATIC_REVIEW", "META_ANALYSIS", "NETWORK_META_ANALYSIS", "REVIEW"].includes(d.type) ? "Tổng quan học thuật" : ["CASE_REPORT", "CASE_SERIES"].includes(d.type) ? "Báo cáo ca bệnh" : d.type === "TRIAL" ? "Thử nghiệm đăng ký" : "Nghiên cứu gốc");
const stop = (s) => (/[.!?…:]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);
const chunk = (xs, n) => { const out = []; let w = 0; for (const x of xs) { if (!out.length || w > n) { out.push([]); w = 0; } out.at(-1).push(x); w += x.text.split(" ").length; } return out; };

export function composeArticle(t, data, S, { doseText }) {
  const { a, out } = S, claims = t.claims ?? [], byKey = new Map(claims.map((c) => [c.key, c])), by = new Map(); for (const c of claims) by.set(c.section, [...(by.get(c.section) ?? []), c]);
  const refs = new Map(), used = new Map();
  const ref = (id, part) => { if (!refs.has(id)) { refs.set(id, refs.size + 1); used.set(id, new Set()); } if (part) used.get(id).add(part); return refs.get(id); };
  const who = (d) => (d.class === "MOH_NATIONAL" ? "Bộ Y tế Việt Nam" : d.acronym ?? S.issuer(d)), when = (d) => d.updated?.slice(0, 4) ?? d.year ?? "";
  const cite = (c, part) => { const d = data.doc.get(c.doc); return `<sup class="cite"><a href="#tl-${ref(c.doc, part)}" title="${esc(`${who(d)}${when(d) ? `, ${when(d)}` : ""}${c.page ? `, trang ${c.page}` : ""}`)}">${ref(c.doc, part)}</a></sup>`; };
  /** Statements in a row. Neighbours from one source share one number. */
  const run = (cs, part) => cs.map((c, i) => `${c.warning ? `<strong class="w">${esc(stop(c.text))}</strong>` : esc(stop(c.text))}${cs[i + 1]?.doc === c.doc && cs[i + 1]?.page === c.page ? "" : cite(c, part)}`).join(" ");
  const from = (id) => { const d = data.doc.get(id); return `<span class="by">${a(docPath(data, d), esc(who(d)))}${when(d) ? ` (${when(d)})` : ""}</span>`; };

  const section = (key, part) => {
    const all = by.get(key) ?? []; if (!all.length) return "";
    const placed = (t.article?.[key] ?? []).map((p) => p.map((k) => byKey.get(k)).filter((c) => c && c.section === key)).filter((p) => p.length), taken = new Set(placed.flat().map((c) => c.key)), rest = all.filter((c) => !taken.has(c.key));
    const html = placed.map((p) => `<p>${run(p, part)}</p>`);
    const groups = new Map(); for (const c of rest) groups.set(c.doc, [...(groups.get(c.doc) ?? []), c]);
    if (rest.length && BY_SOURCE.has(key) && (groups.size > 1 || placed.length || rest.length > 3)) for (const [id, cs] of groups) html.push(cs.length > 2 ? `<p class="lead-in">${from(id)}</p><ul>${cs.map((c) => `<li>${run([c], part)}</li>`).join("")}</ul>` : `<p>${from(id)}. ${run(cs, part)}</p>`);
    else for (const p of chunk(rest, 85)) html.push(`<p>${run(p, part)}</p>`);
    return html.join("");
  };

  const parts = [], toc = [], add = (id, title, html) => { if (!html) return; toc.push([id, title]); parts.push({ id, title, html }); };
  /** Every statement of a heading again, short, with its exact place and, where the licence allows, the original sentence. */
  const trace = (cs) => `<details class="more trace noprint"><summary>Câu gốc và vị trí trong nguồn (${int(cs.length)})</summary><ul>${cs.map((c) => { const d = data.doc.get(c.doc), grade = [c.strength ? `Độ mạnh khuyến cáo: ${data.labels.strength[c.strength]}${c.strength_original ? ` (“${esc(c.strength_original)}”)` : ""}` : "", c.certainty ? `Độ chắc chắn của bằng chứng: ${data.labels.certainty[c.certainty]}${c.certainty_basis ? ` (${esc(c.certainty_basis)})` : ""}` : ""].filter(Boolean).join(". "); return `<li><p>${esc(c.text.length > 110 ? `${c.text.slice(0, 104).trimEnd()}…` : c.text)} <a href="#tl-${ref(c.doc)}">[${ref(c.doc)}]</a></p>${c.quote ? `<blockquote class="quote" lang="${c.quote_lang ?? "vi"}">${esc(c.quote)}</blockquote>` : ""}<p class="small muted">${esc(c.locator)}${c.page ? ` · ${a(docPath(data, d, c.page), `trang ${c.page}`)}` : ""}${c.quote ? "" : ". Nguồn giữ bản quyền nên không đăng lại câu gốc"}${c.scanned ? ". Chữ nhận dạng từ bản quét, có thể sai chính tả" : ""}${grade ? `. ${grade}` : ""}${c.reviewer ? `. Bác sĩ đã duyệt: ${esc(c.reviewer)}` : ""}</p></li>`; }).join("")}</ul></details>`;

  const first = (...ks) => ks.map((k) => (t.article?.[k]?.[0]?.map((x) => byKey.get(x)).filter(Boolean)[0]) ?? by.get(k)?.[0]).find(Boolean);
  const brief = [first("definition"), first("clinical", "symptoms", "signs", "criteria"), first("treatment_goals", "pharm", "procedure", "nonpharm")].filter(Boolean);
  if (claims.length >= 8 && brief.length > 1) add("tom-tat", "Tóm tắt", `<div class="panel brief"><p>${brief.map((c) => esc(stop(c.text))).join(" ")}</p></div>`);
  // an English definition stands on its own only while the article has none in Vietnamese; otherwise it is kept, folded, under the definition
  const orphanet = t.definition && t.definition_lang === "en" && by.has("definition") ? `<details class="more noprint"><summary>Định nghĩa của Orphanet (tiếng Anh)</summary><p lang="en" class="quote">${esc(t.definition)}</p><p class="small muted">Nguyên văn của Orphanet, CC BY 4.0.</p></details>` : "";
  if (t.definition && !orphanet) add("tong-quan", "Tổng quan", `<div class="prose"><p${t.definition_lang === "en" ? ' lang="en" class="quote"' : ""}>${esc(t.definition)}</p>${t.definition_lang === "en" ? '<p class="small muted">Định nghĩa gốc tiếng Anh của Orphanet, CC BY 4.0. Chưa có bản dịch được duyệt.</p>' : ""}</div>`);
  const warn = by.get("warning"); if (warn) add("warning", "Dấu hiệu cảnh báo", `<div class="note note-alert prose article">${section("warning", "Dấu hiệu cảnh báo")}</div>${trace(warn)}`);
  for (const [id, title, keys] of PARTS) {
    const have = keys.filter((k) => by.has(k)); if (!have.length) continue;
    add(id, title, `<div class="prose article">${have.map((k) => `<div id="${k}">${have.length > 1 || (title !== data.section.get(k)?.vi && !(id === "dinh-nghia" && k === "definition")) ? `<h3>${esc(data.section.get(k)?.vi ?? k)}</h3>` : ""}${section(k, title)}</div>`).join("")}${id === "dieu-tri" ? doses() : ""}</div>${id === "dinh-nghia" ? orphanet : ""}${trace(have.flatMap((k) => by.get(k)))}`);
  }
  /** Checked dose rows whose indication names this disease. */
  function doses() {
    const names = [t.name_vi, ...(t.synonyms_vi ?? [])].filter((x) => x && x.length > 3).map((x) => ` ${fold(x)} `), rows = [];
    for (const d of data.drugs) for (const x of d.doses ?? []) if (names.some((n) => ` ${fold(x.indication).replace(/[^a-z0-9]+/g, " ")} `.includes(n))) rows.push([d, x]);
    if (!rows.length) return "";
    return `<div id="lieu-thuoc"><h3>Liều thuốc đã đối chiếu</h3><div class="tablewrap" tabindex="0" role="region" aria-label="Liều thuốc"><table class="table"><thead><tr><th>Thuốc</th><th>Chỉ định, tuổi</th><th>Liều</th><th>Tối đa</th></tr></thead><tbody>${rows.slice(0, 14).map(([d, x]) => `<tr><th scope="row">${a(drugPath(d), esc(d.name_vi))}</th><td>${esc(x.indication)}. <span class="muted">${esc(x.age)}</span></td><td><strong>${esc(doseText(x))}</strong>, ${esc(x.route)}${x.per_day_min !== undefined ? `, ${x.per_day_min}${x.per_day_max && x.per_day_max !== x.per_day_min ? `–${x.per_day_max}` : ""} lần/ngày` : ""}${cite(x, "Điều trị")}</td><td>${esc(x.max_note)}</td></tr>`).join("")}</tbody></table></div>${rows.length > 14 ? `<p class="small">${a(`/tim-kiem/?q=${encodeURIComponent(t.name_vi)}&loai=thuoc`, `Xem cả ${int(rows.length)} dòng liều`)}</p>` : ""}</div>`;
  }
  const key = claims.filter((c) => c.warning && c.section !== "warning"); if (key.length > 1) add("diem-thuc-hanh", "Những điểm thực hành lâm sàng quan trọng", `<div class="prose article"><ul>${key.slice(0, 10).map((c) => `<li>${esc(stop(c.text))}${cite(c, "Điểm thực hành")}</li>`).join("")}</ul></div>`);

  const references = () => {
    if (!refs.size) return "";
    return `<ol class="refs">${[...refs].map(([id, n]) => {
      const d = data.doc.get(id), l = data.license.get(d.license), names = d.authors?.length ? `${d.authors.slice(0, 3).join(", ")}${d.authors.length > 3 || d.more_authors ? " và cộng sự" : ""}` : S.issuer(d);
      const line = [d.journal && d.authors?.length ? d.journal : d.authors?.length ? S.issuer(d) : "", d.number, d.year].filter(Boolean).join(", ");
      return `<li id="tl-${n}"><p>${esc(names)}. ${a(docPath(data, d), `<span${d.title_vi || d.id.startsWith("qd-") ? "" : ' lang="en"'}>${esc(d.title_vi ?? d.title)}</span>`)}.${line ? ` ${esc(line)}.` : ""}${d.updated ? ` Cập nhật ${day(d.updated)}.` : ""}</p><p class="small muted"><span class="badge">${SOURCE_KIND(d)}</span> ${S.validity(d)} ${[d.pmid ? out(`https://pubmed.ncbi.nlm.nih.gov/${d.pmid}/`, `PMID ${d.pmid}`) : "", d.doi ? out(`https://doi.org/${d.doi}`, `DOI ${esc(d.doi)}`) : "", out(d.url, "Mở nguồn gốc"), d.checked ? `Truy cập ${day(d.checked)}` : "", l ? `Giấy phép: ${esc(l.name)}` : "", used.get(id).size ? `Dùng cho: ${esc([...used.get(id)].map((x) => x.toLowerCase()).join(", "))}` : ""].filter(Boolean).join(" · ")}</p></li>`;
    }).join("")}</ol>`;
  };
  const missing = PARTS.slice(0, 10).filter(([, , ks]) => !ks.some((k) => by.has(k))).map(([, title]) => title.toLowerCase());
  return { parts, toc, references, missing, words: claims.reduce((n, c) => n + c.text.split(" ").length, 0) };
}
export const articleHeading = (n, title, more = "") => `<div class="${cls("arthead", more && "sechead")}"><h2><span class="num" aria-hidden="true">${n}</span>${title}</h2>${more}</div>`;
