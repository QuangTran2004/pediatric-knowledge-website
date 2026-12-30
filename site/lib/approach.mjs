// The pages that approach a child by syndrome (directive 18, II.1): what to do at once, then ten fixed parts. Every line is a statement of an article, or a shorter wording of ours beside the statements it rests on.
// The words come from data/approach.json, which the export refuses to write when one statement behind them is no longer published.
import { articleHeading, referenceList } from "./article.mjs";
import { topicPath } from "./data.mjs";
import { drawFigure, figureAnchor } from "./figure.mjs";
import { esc } from "./html.mjs";
import { figureLabel } from "./parts.mjs";
import { number } from "./visuals.mjs";

export const approachPath = (p) => `/tiep-can/${p.slug}/`;
/** The articles a page speaks of: its own, its neighbours, and every cause it names. */
export const approachTopics = (p) => [...new Set([p.topic, ...p.near, ...p.parts.flatMap((x) => x.blocks.flatMap((b) => (b.causes ?? []).flatMap((g) => g.rows.map((r) => r.topic).filter(Boolean))))])];
/** A hospital is named as one: an acronym would hide that its protocol is its own. */
const HOSPITAL = { NHP: "BV Nhi Trung ương", RCH: "BV Nhi Melbourne" };
/** A handbook of one WHO region is not guidance of WHO for every country. */
const REGION = { "who-pocketbook-phc-2022": "WHO châu Âu" };
/** In a row that already carries the name, the statement does not say it again: "Hen: khò khè…" beside "Hen". */
export const unnamed = (t, name) => { const i = t.indexOf(": "); if (i < 1 || t.slice(0, i).toLowerCase() !== name.toLowerCase()) return t; const r = t.slice(i + 2); return r[0].toUpperCase() + r.slice(1); };
const stop = (s) => { const t = s.trim(); return /[.!?…:]$/.test(t) ? t : /[,;]$/.test(t) ? `${t.slice(0, -1)}.` : `${t}.`; };

export function* approachPages(data, S, { tools, tocBox, tocList, STATUS }) {
  const { a, head, page, url } = S, name = (slug) => { const t = data.topic.get(slug); return t.name_vi ?? t.name_en; }, to = (slug, label) => a(topicPath(data.topic.get(slug)), esc(label ?? name(slug)));
  for (const p of data.approach) {
    const refs = new Map(), used = new Map(), titles = new Map();
    const ref = (id, part) => { if (!refs.has(id)) { refs.set(id, refs.size + 1); used.set(id, new Set()); } used.get(id).add(part); return refs.get(id); };
    const who = (d) => (d.class === "MOH_NATIONAL" ? "Bộ Y tế" : REGION[d.id] ?? HOSPITAL[d.acronym] ?? d.acronym ?? S.issuer(d)), when = (d) => d.updated?.slice(0, 4) ?? d.year ?? "";
    /** The number that leads to the list, and beside it who says so: a hospital protocol or foreign guidance is never read as national policy. */
    const cites = (keys, part, named = true) => {
      const by = new Map(); for (const k of keys) { const c = data.claim.get(k); if (!c) throw new Error(`Trang ${p.slug}: không có phát biểu ${k}`); if (!by.has(c.doc)) by.set(c.doc, c); }
      return [...by.values()].map((c) => { const d = data.doc.get(c.doc), n = ref(c.doc, part), label = `${who(d)}${when(d) ? ` ${when(d)}` : ""}`; return `${named ? ` <span class="from${d.class === "MOH_NATIONAL" ? " moh" : ""}">${esc(label)}</span>` : ""}<sup class="cite"><a href="#tl-${n}" title="${esc(`${label}${c.page ? `, trang ${c.page}` : ""}`)}">${n}</a></sup>`; }).join("");
    };
    const line = (x, part, name = "") => `${esc(stop(unnamed(x.t ?? data.claim.get(x.c[0]).text, name)))}${cites(x.c, part)}`;
    const list = (xs, part, el = "ul") => `<${el}>${xs.map((x) => `<li>${line(x, part)}</li>`).join("")}</${el}>`;
    const pairs = (rows, part) => `<dl class="pairs">${rows.map((r) => `<div><dt>${r.topic ? to(r.topic, r.name) : esc(r.name)}</dt><dd>${(r.say ?? r.why).map((x) => `<p>${line(x, part, r.name)}</p>`).join("")}</dd></div>`).join("")}</dl>`;
    const draw = (at, part) => { const [slug, id] = at.split("/"), f = data.topic.get(slug)?.figures?.find((x) => x.id === id); if (!f) throw new Error(`Trang ${p.slug}: không có hình ${at}`); titles.set(figureAnchor(f), f.title); return drawFigure(f, { data, S, byKey: (k) => data.claim.get(k), mark: (cs) => cites(cs.map((c) => c.key), part, false), label: figureLabel(data.labels, f), own: slug }); };
    const block = (b, part) => {
      const h = b.h ? `<h3>${esc(b.h)}</h3>` : "";
      if (b.say) return b.tone ? `<div class="tone ${b.tone}">${h}${list(b.say, part)}</div>` : `<div>${h}${list(b.say, part)}</div>`;
      if (b.causes) return `<div>${h}${b.causes.map((g) => `<h3>${esc(g.group)}</h3>${pairs(g.rows, part)}`).join("")}</div>`;
      if (b.tests) return `<div>${h}${pairs(b.tests, part)}</div>`;
      if (b.errors) return `<div><p class="small muted">Các điểm dễ sai rút từ lời cảnh báo trong nguồn, không phải thống kê sai sót trong thực hành.</p>${pairs(b.errors.map((r) => ({ name: r.wrong, say: r.say })), part)}</div>`;
      if (b.figure) return draw(b.figure, part);
      if (b.tool) { const t = tools.find((x) => x.slug === b.tool); return `<div class="ways"><a href="${url(t.path)}"><b>${esc(t.name)}</b><span>${esc(b.why)}</span></a></div>`; }
      return `<p class="note small"><span class="strong">Chưa có nguồn.</span> ${esc(b.gap)}</p>`;
    };
    const items = [["lam-ngay", "Làm ngay"]], parts = [`<section class="sec" id="lam-ngay"><h2>Làm ngay</h2><div class="redflag article">${list(p.now, "Làm ngay", "ol")}</div></section>`];
    const add = (id, title, inner, subs = []) => { items.push([id, title, subs]); parts.push(`<section class="sec part" id="${id}">${articleHeading(items.length - 1, esc(title))}<div class="inner">${inner}</div></section>`); };
    for (const x of p.parts) add(x.id, x.title, `<div class="prose article tenpart">${x.blocks.map((b) => block(b, x.title)).join("")}</div>`);
    const list1 = referenceList(refs, used, data, S); add("tai-lieu-tham-khao", "Tài liệu tham khảo", list1);
    const docs = [...refs.keys()].map((id) => data.doc.get(id)), checked = docs.map((d) => d.checked).filter(Boolean).sort()[0], day = (s) => s?.split("-").reverse().join("/"), near = [p.topic, ...p.near], done = number(parts.join(""), titles);
    const calc = tools.filter((t) => p.parts.some((x) => x.blocks.some((b) => b.tool === t.slug))), others = data.approach.filter((x) => x !== p), links = (h, xs) => (xs.length ? `<section><h2>${h}</h2><ul>${xs.map((x) => `<li>${x}</li>`).join("")}</ul></section>` : "");
    const facts = `<aside class="facts" aria-label="Liên kết của trang">${links("Bài đầy đủ", near.map((k) => to(k)))}${links("Công cụ đọc xét nghiệm", calc.map((t) => a(t.path, esc(t.name))))}${links("Hội chứng khác", others.map((x) => a(approachPath(x), esc(x.name))))}</aside>`;
    yield { path: approachPath(p), html: page({ path: approachPath(p), title: p.name, wide: true, reader: true, description: `${p.name}: làm ngay, bệnh sử, khám, dấu hiệu cảnh báo, chẩn đoán phân biệt, xét nghiệm, xử trí, nhập viện. Mỗi dòng có dẫn nguồn.`, body: `<div class="layout" data-approach="${p.slug}" data-title="${esc(p.name)}">${tocBox(tocList(items, "ol").replace("<ol>", '<ol class="from0">'))}${head({ title: p.name, en: p.en, crumbs: [["/tiep-can/", "Tiếp cận bệnh nhân"]], actions: "<span data-tools></span>", badges: `${STATUS}<span class="muted">Cập nhật ${day(p.updated)}</span>${checked ? `<span class="muted">Rà soát nguồn ${day(checked)}</span>` : ""}`, lead: `Trang tóm lại cách tiếp cận theo mười phần, từ các câu đã đối chiếu của bài ${to(p.topic)} và các bài liên quan. Tên nguồn đứng sau mỗi dòng: “BV” là phác đồ của một bệnh viện; phác đồ bệnh viện và hướng dẫn nước ngoài không phải quy định chung của cả nước.` })}<div class="body">${done.html}<p class="small muted">Trang dùng để học và tra cứu, không thay cho đánh giá tại giường bệnh. Chưa có bác sĩ duyệt.</p></div>${facts}</div>` }) };
  }
}
