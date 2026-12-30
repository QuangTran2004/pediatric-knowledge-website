// What runs in the reader's browser: suggestions, search, document records, the image library. No request leaves this site.
import { get, pictures } from "./net.js";
import { CAT_VI, GROUPS, GROUP_OF, createEngine, identifier } from "./engine.js";
import { forget, lastSearch, saved, seen, theme } from "./store.js";
import { fold, norm, words } from "./text.js";
import { setUp } from "./phone.js";

const BASE = document.documentElement.dataset.base ?? "", V = __VERSION__, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const at = (p) => (/^https?:/.test(p) ? p : BASE + p);
/** The table of contents of the index is always asked for anew and names its build; every other part is then fetched from that same build, also by a page opened before an update. */
let stamp = V;
const load = async (p) => { const first = p === "search/meta.json", r = await get(`${BASE}/${p}?v=${stamp}`, first ? { cache: "no-cache" } : undefined); if (!r.ok) throw new Error(`Không tải được ${p}`); const j = await r.json(); if (first && j.version) stamp = j.version; return j; };
const engine = createEngine(load);
const int = (n) => new Intl.NumberFormat("vi-VN").format(n), day = (d) => (!d ? "" : /^\d{4}-\d{2}(-\d{2})?$/.test(d) ? d.split("-").reverse().join("/") : String(d));
/** Builds elements from data; text is always set as text, never as markup. */
function h(tag, attrs, ...kids) { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs ?? {})) { if (v === null || v === undefined || v === false) continue; if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (k === "class") e.className = v; else e.setAttribute(k, v === true ? "" : v); } e.append(...kids.flat(9).filter((x) => x !== null && x !== undefined && x !== false && x !== "")); return e; }
pictures((img) => img.closest(".pic")?.replaceChildren(h("p", { class: "small muted panel" }, "Không tải được hình. Mở trang gốc ở phần nguồn bên dưới.")));
const ext = (href, label, c) => (/^https?:\/\//.test(href ?? "") ? h("a", { href, target: "_blank", rel: "noopener noreferrer", class: c }, label) : null);

// ------------------------------------------------------------------ light and dark
{ const b = $("[data-theme-toggle]"), dark = matchMedia("(prefers-color-scheme: dark)"), is = () => (document.documentElement.dataset.theme ?? (dark.matches ? "toi" : "sang")) === "toi", paint = () => { const l = is() ? "Chuyển sang nền sáng" : "Chuyển sang nền tối"; b.setAttribute("aria-label", l); b.title = l; };
  if (b) { paint(); dark.addEventListener("change", paint); b.addEventListener("click", () => { const to = is() ? "sang" : "toi"; theme.set((to === "toi") === dark.matches ? null : to); paint(); }); } }

// ------------------------------------------------------------------ suggestions
/** Gives a search box its list of suggestions. */
function suggest(form) {
  const input = $("input", form); let box = null, items = [], on = -1, turn = 0;
  input.setAttribute("role", "combobox"); input.setAttribute("aria-expanded", "false"); input.setAttribute("aria-autocomplete", "list");
  const close = () => { box?.remove(); box = null; on = -1; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); };
  const pick = (i) => { on = i; $$("a", box).forEach((a, k) => a.setAttribute("aria-selected", k === i ? "true" : "false")); if (i >= 0) input.setAttribute("aria-activedescendant", `goi-y-${i}`); };
  input.addEventListener("focus", () => engine.names().catch(() => {}), { once: true });
  input.addEventListener("input", async () => {
    const q = input.value.trim(), t = ++turn; if (q.length < 2 || identifier(q)) return close();
    try { items = await engine.suggest(q, 10); } catch { return close(); }
    if (t !== turn || document.activeElement !== input) return; close(); if (!items.length) return;
    // by kind, the kind of the best match first; the order inside a kind is that of the match
    const kinds = [...new Set(items.map((r) => GROUP_OF[r.c]))]; items = kinds.flatMap((k) => items.filter((r) => GROUP_OF[r.c] === k)); let last = null;
    box = h("div", { class: "suggest", role: "listbox", id: "goi-y", "aria-label": "Gợi ý" }, items.flatMap((r, i) => { const k = GROUP_OF[r.c], top = k === last ? null : h("div", { class: "cat", role: "presentation" }, GROUPS.find((g) => g.key === k).vi); last = k; return [top, h("a", { href: at(r.p), role: "option", id: `goi-y-${i}`, "aria-selected": "false", tabindex: "-1" }, h("span", null, r.t, r.via && r.via !== r.t ? h("small", null, ` (${r.via})`) : null), r.o || r.of ? h("small", null, r.of ?? [r.o, r.y].filter(Boolean).join(", ")) : null)]; }));
    form.append(box); input.setAttribute("aria-expanded", "true"); input.setAttribute("aria-controls", "goi-y");
  });
  input.addEventListener("keydown", (e) => {
    if (!box) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); const n = items.length; pick(e.key === "ArrowDown" ? (on + 1) % n : (on - 1 + n) % n); }
    else if (e.key === "Enter" && on >= 0) { e.preventDefault(); location.href = at(items[on].p); } else if (e.key === "Escape") { e.stopPropagation(); close(); }
  });
  input.addEventListener("blur", () => setTimeout(close, 180)); form.addEventListener("submit", () => { turn++; close(); });
}
for (const form of $$("[data-suggest]")) suggest(form);
setUp({ $, $$, h, at, suggest, base: BASE });

// ------------------------------------------------------------------ results
const L = { DOC: { GUIDELINE: "Hướng dẫn thực hành", CONSENSUS: "Đồng thuận", SYSTEMATIC_REVIEW: "Tổng quan hệ thống", META_ANALYSIS: "Phân tích gộp", NETWORK_META_ANALYSIS: "Phân tích gộp mạng lưới", RCT: "Thử nghiệm ngẫu nhiên (RCT)", NON_RANDOMIZED: "Can thiệp không ngẫu nhiên", COHORT: "Nghiên cứu thuần tập", CASE_CONTROL: "Nghiên cứu bệnh chứng", CROSS_SECTIONAL: "Nghiên cứu cắt ngang", DIAGNOSTIC_ACCURACY: "Độ chính xác chẩn đoán", PROGNOSTIC: "Nghiên cứu tiên lượng", CASE_SERIES: "Loạt ca bệnh", CASE_REPORT: "Báo cáo ca bệnh", MECHANISTIC: "Nghiên cứu cơ chế", REVIEW: "Tổng quan tường thuật", OBSERVATIONAL: "Nghiên cứu quan sát", OTHER_ARTICLE: "Bài báo khác", TEXTBOOK: "Sách, chương sách", DRUG_LABEL: "Nhãn thuốc", DATASET: "Bộ dữ liệu", TRIAL: "Thử nghiệm đăng ký" }, CLASS: { MOH_NATIONAL: "Hướng dẫn quốc gia của Bộ Y tế", NATIONAL_CONSENSUS: "Đồng thuận trong nước", HOSPITAL_PROTOCOL: "Phác đồ bệnh viện", INTL_GUIDELINE: "Hướng dẫn quốc tế" }, VALID: { CURRENT: ["Còn hiệu lực", "badge-ok"], PARTLY_SUPERSEDED: ["Một phần đã bị thay thế", "badge-watch"], SUPERSEDED: ["Đã bị thay thế", "badge-alert"], UNKNOWN: ["Chưa xác định hiệu lực", ""] } };
const badges = (d) => [h("span", { class: `badge${d.class === "MOH_NATIONAL" ? " badge-accent" : ""}` }, L.CLASS[d.class] ?? L.DOC[d.type] ?? d.type), L.VALID[d.validity] ? h("span", { class: `badge ${L.VALID[d.validity][1]}`, title: d.validity_basis }, L.VALID[d.validity][0]) : null, d.retracted ? h("span", { class: "badge badge-alert" }, "Bài đã bị rút") : null];
let plain = false; // true when the question was typed without accents
/** Highlights the words asked for; accents count only when the reader typed them. */
function marked(text, ws, loose = plain) {
  const list = [...new Set(ws.filter((w) => w.length > 1))].sort((a, b) => b.length - a.length).slice(0, 24); if (!list.length || !text) return [text];
  const out = []; let last = 0; const re = /[\p{L}\p{N}]+/gu, lower = new Set(list.flatMap((w) => (w.includes(" ") ? words(w) : [w])).filter((w) => w.length > 1)), flat = new Set(loose ? [...lower].filter((w) => fold(w) === w) : []);
  for (const m of text.matchAll(re)) { const w = norm(m[0]); if (!lower.has(w) && !flat.has(fold(w))) continue; out.push(text.slice(last, m.index), h("mark", null, m[0])); last = m.index + m[0].length; }
  out.push(text.slice(last)); return out;
}
/** The headings a doctor opens first, eight at most. */
const FIRST = ["warning", "clinical", "criteria", "workup", "differential", "admission", "treatment_goals", "pharm", "lieu", "drug_contraindication", "procedure", "prognosis", "prevention", "labs", "imaging", "definition"], jumps = (ps) => FIRST.map((k) => ps.find((x) => x.u.endsWith(`#${k}`))).filter(Boolean).slice(0, 8);
const pages = new Map();
async function excerpt(u, ws) {
  const [p, id] = u.split("#"); if (!pages.has(p)) pages.set(p, get(at(p)).then((r) => r.text()).then((t) => new DOMParser().parseFromString(t, "text/html")));
  const el = (await pages.get(p)).getElementById(id); if (!el) return ""; let t = "", n = el; while (n && t.length < 420) { if (n !== el && n.id?.startsWith("d") === false && /^H\d$/.test(n.tagName)) break; t += `${n.textContent.replace(/\s+/g, " ").trim()} `; n = n.nextElementSibling; }
  const flat = fold(t), hit = Math.min(...ws.filter((w) => w.length > 2).map((w) => flat.indexOf(fold(w))).filter((i) => i >= 0), Infinity), from = Number.isFinite(hit) && hit > 160 ? t.lastIndexOf(" ", hit - 90) + 1 : 0;
  return `${from ? "…" : ""}${t.slice(from, from + 320).trimEnd()}${t.length > from + 320 ? "…" : ""}`;
}
function item(r, ws) {
  if (r.doc) { const d = r.doc; return h("li", { class: "res" }, h("h3", null, h("a", { href: at(r.u) }, marked(d.title_vi ?? d.title, ws))), d.title_vi ? h("p", { class: "small en", lang: "en" }, d.title) : null, h("p", { class: "src" }, h("span", { class: "muted" }, [d.issuer ?? d.journal, d.number, day(d.published) || d.year].filter(Boolean).join(", ")), badges(d))); }
  const x = h("p", { class: "x" }, r.x ? marked(r.x, ws) : "");
  if (r.s2 && !r.x) excerpt(r.u, ws).then((t) => x.replaceChildren(...marked(t, ws))).catch(() => {});
  return h("li", { class: "res" }, r.img ? h("img", { class: "thumb", src: at(`/hinh/${r.img}.webp`), alt: "", loading: "lazy" }) : null, h("h3", null, h("a", { href: at(r.u) }, marked(r.t, ws))), r.s ? h("p", { class: "small en", lang: "en" }, marked(r.s, ws)) : null, h("p", { class: "src" }, h("span", { class: "badge" }, CAT_VI[r.cat]), r.k && r.k !== CAT_VI[r.cat] ? h("span", { class: "muted" }, r.k) : null, r.s2 ? h("span", { class: "muted" }, r.s2) : null, r.h ? h("span", { class: "muted" }, r.h) : null), x);
}
const results = $("[data-results]");
if (results) {
  const form = $("[data-suggest]", $("main")), input = $("input", form), filters = $("[data-filters]"), cats = $("[data-cats]"), f = (n) => filters.elements[n]; let turn = 0;
  const read = () => new URLSearchParams(location.search), write = (p) => { for (const [k, v] of [...p]) if (!v) p.delete(k); history.pushState(null, "", `${location.pathname}${p.size ? `?${p}` : ""}`); run(); };
  const set = (o) => { const p = read(); p.delete("trang"); for (const [k, v] of Object.entries(o)) if (v) p.set(k, v); else p.delete(k); write(p); };
  async function run() {
    const p = read(), t = ++turn, q = (p.get("q") ?? "").trim(), topic = p.get("chu-de") ?? "", year = (k) => { const n = Number(p.get(k)); return n >= 1900 && n < 2200 ? n : undefined; };
    input.value = q; for (const k of ["ck", "tu", "den", "sx"]) f(k).value = p.get(k) ?? "";
    document.title = `${q ? `${q} | ` : ""}Tìm kiếm | PEDIATRIC KNOWLEDGE`;
    try {
      const wait = setTimeout(() => { if (t === turn) results.replaceChildren(h("p", { class: "muted" }, "Đang tìm…")); }, 250);
      const meta = await engine.ready(); if (f("nguon").options.length < 2) f("nguon").append(...meta.sources.map((s) => h("option", { value: s.key }, s.vi))); f("nguon").value = p.get("nguon") ?? "";
      const o = { cat: GROUP_OF[p.get("loai")] ? p.get("loai") : undefined, specialty: p.get("ck") || undefined, source: p.get("nguon") || undefined, from: year("tu"), to: year("den"), sort: p.get("sx") || undefined, topic: topic || undefined, page: Number(p.get("trang")) || 1 };
      if (!q && !topic && !o.cat && !o.specialty && !o.source) { clearTimeout(wait); return; }
      const by = o.page === 1 && !o.cat && !o.sort && (q || topic) ? { ...o, groups: 4 } : o, r = q || topic ? await engine.search(q, by) : await engine.browse(o); clearTimeout(wait); if (t !== turn) return;
      const names = await engine.names(), about = topic ? names.rows.find((x) => x.k === topic) : null, total = Object.values(r.counts).reduce((a, b) => a + b, 0), ws = r.words; plain = r.accented === false;
      const listed = r.groups ? [...(r.best ? [r.best] : []), ...r.groups.flatMap((g) => g.items)] : r.items; lastSearch.set({ u: `/tim-kiem/${location.search}`, q: q || about?.t || "", hit: listed.map((x) => x.u.split("#")[0]) });
      const group = (g) => h("section", { class: "group", "data-nhom": g.key }, h("div", { class: "sechead" }, h("h2", null, g.vi, " ", h("span", { class: "muted small" }, int(g.total))), g.total > g.items.length ? h("a", { href: at(`/tim-kiem/?${new URLSearchParams({ ...Object.fromEntries(p), loai: g.key })}`), onclick: (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); set({ loai: g.key }); scrollTo(0, 0); } }, "Xem tất cả") : null), h("ul", { class: "rows" }, g.items.map((x) => item(x, ws))));
      cats.replaceChildren(h("button", { type: "button", class: "chip", "aria-pressed": String(!o.cat), onclick: () => set({ loai: "" }) }, "Tất cả ", h("span", { class: "muted" }, int(total))), ...GROUPS.map((g) => [g, g.cats.reduce((n, c) => n + (r.counts[c] ?? 0), 0)]).filter(([, n]) => n).map(([g, n]) => h("button", { type: "button", class: "chip", "aria-pressed": String(o.cat === g.key), onclick: () => set({ loai: o.cat === g.key ? "" : g.key }) }, g.vi, " ", h("span", { class: "muted" }, int(n)))));
      const id = q ? identifier(q) : null, away = id?.startsWith("#pmid-") ? ext(`https://pubmed.ncbi.nlm.nih.gov/${id.slice(6)}/`, "Mở trên PubMed") : id?.startsWith("=") ? ext(`https://doi.org/${id.slice(1)}`, "Mở theo DOI") : id?.startsWith("#nct-") ? ext(`https://clinicaltrials.gov/study/${id.slice(5).toUpperCase()}`, "Mở trên ClinicalTrials.gov") : null;
      results.replaceChildren(
        ...[about ? h("p", { class: "note note-info sec" }, "Chỉ tìm trong chủ đề ", h("a", { href: at(about.p) }, about.t), ". ", h("button", { type: "button", class: "btn btn-sm", onclick: () => set({ "chu-de": "" }) }, "Bỏ giới hạn")) : null,
          r.corrected?.length ? h("p", { class: "note sec" }, "Không thấy ", r.corrected.map(([a, b], i) => [i ? ", " : "", `“${a}”`, " nên đã tìm ", h("strong", null, b)]), ".") : null,
          h("p", { class: "small muted sec", "data-total": r.total }, r.total ? `${int(r.total)} kết quả${o.cat ? ` trong mục ${GROUPS.find((g) => g.key === o.cat)?.vi ?? CAT_VI[o.cat]}` : ""}` : id ? "Thư viện chưa có tài liệu này. " : "Không có kết quả. Thử ít từ hơn, tên tiếng Anh, hoặc bỏ bớt bộ lọc. ", !r.total ? away : null),
          ...(r.groups ? [r.best ? h("div", { class: "best" }, h("ul", null, item(r.best, ws)), jumps(r.best.parts).length ? h("p", { class: "chips jumps" }, jumps(r.best.parts).map((x) => h("a", { class: "chip", href: at(x.u) }, x.t[0].toUpperCase() + x.t.slice(1)))) : null) : null, ...r.groups.map(group)] : [h("ul", { class: "rows" }, r.items.map((x) => item(x, ws)))]),
          !r.groups && r.pages > 1 ? h("nav", { class: "pager", "aria-label": "Trang kết quả" }, r.page > 1 ? h("button", { type: "button", class: "btn", onclick: () => go(r.page - 1) }, "Trang trước") : h("span"), h("span", { class: "small muted" }, `Trang ${int(r.page)}/${int(r.pages)}`), r.page < r.pages ? h("button", { type: "button", class: "btn", onclick: () => go(r.page + 1) }, "Trang sau") : h("span")) : null].filter(Boolean));
    } catch (e) { if (t === turn) results.replaceChildren(h("p", { class: "note note-alert" }, "Không tải được chỉ mục tìm kiếm. Kiểm tra kết nối mạng rồi thử lại.")); console.error(e); }
  }
  const go = (n) => { const p = read(); p.set("trang", n); write(p); results.scrollIntoView({ block: "start" }); };
  form.addEventListener("submit", (e) => { e.preventDefault(); set({ q: input.value.trim() }); });
  filters.addEventListener("change", (e) => { if (e.target.name) set({ [e.target.name]: e.target.value.trim() }); }); filters.addEventListener("submit", (e) => e.preventDefault());
  $("[data-clear]").addEventListener("click", () => set({ ck: "", nguon: "", tu: "", den: "", sx: "", loai: "", "chu-de": "" }));
  addEventListener("popstate", run); run();
}

// ------------------------------------------------------------------ one document
const holder = $("[data-document]"), wanted = new URLSearchParams(location.search).get("id");
if (holder && wanted) (async () => {
  holder.replaceChildren(h("p", { class: "muted" }, "Đang mở…"));
  try {
    const r = /^[a-z0-9-]{3,120}$/.test(wanted) ? await engine.document(wanted) : null; if (!r?.doc) return holder.replaceChildren(h("h1", null, "Không có tài liệu này"), h("p", { class: "lead" }, "Mã tài liệu không đúng hoặc đã bị gỡ."));
    const d = r.doc, names = (await engine.names()).rows, tops = [...(d.topics ?? []), ...(d.near ?? [])].map((k) => names.find((n) => n.k === k)).filter(Boolean).slice(0, 16), title = d.title_vi ?? d.title, who = `${(d.authors ?? []).join(", ")}${d.more_authors ? `, và ${d.more_authors} tác giả khác` : ""}`;
    document.title = `${title} | PEDIATRIC KNOWLEDGE`;
    const cite = [d.authors?.length ? `${d.authors.join(", ")}${d.more_authors ? ", et al" : ""}` : d.issuer, d.title.replace(/\.$/, ""), d.number ? `Số ${d.number}` : "", [d.journal, d.year].filter(Boolean).join(". "), d.doi ? `doi:${d.doi}` : "", d.pmid ? `PMID: ${d.pmid}` : ""].filter(Boolean).join(". ") + `. ${d.doi || d.pmid ? "" : d.url}`;
    const row = (k, v) => (v ? h("div", null, h("dt", null, k), h("dd", null, v)) : null), rep = d.replaced_by ? await engine.document(d.replaced_by) : null;
    holder.replaceChildren(h("header", { class: "phead" }, h("nav", { class: "crumbs", "aria-label": "Vị trí" }, h("a", { href: at("/tai-lieu/") }, "Tài liệu tham khảo"), h("span", { "aria-hidden": "true" }, "/")), h("h1", { lang: d.title_vi ? "vi" : d.country === "VN" ? "vi" : "en" }, title), d.title_vi ? h("p", { class: "en", lang: "en" }, d.title) : null, h("div", { class: "chips small", "data-badges": true }, badges(d))),
      ...[d.retracted ? h("p", { class: "note note-alert sec" }, "Bài này đã bị rút. Không dùng làm căn cứ.") : null, d.validity === "SUPERSEDED" ? h("p", { class: "note note-alert sec" }, "Văn bản này đã được thay bằng bản mới hơn. ", rep ? h("a", { href: at(rep.u) }, "Xem bản mới") : null) : null,
        h("div", { class: "chips sec" }, ext(d.url, "Mở nguồn gốc", "btn btn-main"), d.pmid && !/pubmed/.test(d.url ?? "") ? ext(`https://pubmed.ncbi.nlm.nih.gov/${d.pmid}/`, "PubMed", "btn") : null, d.pmcid ? ext(`https://pmc.ncbi.nlm.nih.gov/articles/${d.pmcid}/`, "Toàn văn trên PMC", "btn") : null, d.doi ? ext(`https://doi.org/${d.doi}`, "DOI", "btn") : null, h("button", { type: "button", class: "btn", onclick: async (e) => { try { await navigator.clipboard.writeText(cite); e.target.textContent = "Đã chép"; } catch { e.target.textContent = "Không chép được"; } } }, "Chép trích dẫn")),
        h("dl", { class: "dl sec" }, row("Tác giả", who), row("Nơi công bố", d.journal ?? d.issuer), row("Số văn bản", d.number), row("Ngày công bố", day(d.published) || d.year), row("PMID", d.pmid), row("DOI", d.doi), row("Mã đăng ký", d.registry), row("Tình trạng", [d.trial_status, d.phase].filter(Boolean).join(", ")), row("Đối tượng", d.population), row("Hiệu lực", d.validity_basis), row("Kiểm tra nguồn", day(d.checked))),
        d.abstract ? h("section", { class: "sec prose" }, h("h2", null, "Tóm tắt"), h("p", { class: "quote", lang: d.country === "VN" ? "vi" : "en" }, d.abstract), h("p", { class: "small muted" }, `Đăng theo giấy phép ${d.license}.`)) : h("p", { class: "note sec" }, d.rights === "RESTRICTED" ? "Tóm tắt và toàn văn thuộc bản quyền của nơi công bố nên không đăng ở đây. Bấm “Mở nguồn gốc” để đọc." : "Đọc nội dung tại nơi công bố."),
        tops.length ? h("section", { class: "sec" }, h("h2", null, "Chủ đề liên quan"), h("div", { class: "chips" }, tops.map((n) => h("a", { class: "chip", href: at(n.p) }, n.t)))) : null].filter(Boolean));
  } catch (e) { console.error(e); holder.replaceChildren(h("p", { class: "note note-alert" }, "Không tải được bản ghi. Kiểm tra kết nối mạng rồi thử lại.")); }
})();

// ------------------------------------------------------------------ images
const IMG = { CLINICAL: "Ảnh lâm sàng", RADIOLOGY: "Chẩn đoán hình ảnh", PATHOLOGY: "Giải phẫu bệnh, vi sinh", CHART: "Biểu đồ, lưu đồ", ILLUSTRATION: "Hình minh họa", DIAGRAM: "Sơ đồ", FIGURE: "Hình khác" };
const reveal = (b) => { const img = h("img", { src: b.dataset.reveal, alt: b.dataset.alt, decoding: "async" }); b.replaceWith(b.dataset.full ? h("a", { class: "zoom", href: b.dataset.full }, img) : img); };
document.addEventListener("click", (e) => { const b = e.target.closest?.("[data-reveal]"); if (b) reveal(b); });
const credit = (i) => [[i.author ?? i.institution ?? i.source, i.published].filter(Boolean).join(", "), ". ", i.license === "US-PUBLIC-DOMAIN" ? "Phạm vi công cộng" : (ext(i.license_url, i.license) ?? i.license), ". ", ext(i.page, "Trang gốc")];
const picture = (i) => h("div", { class: "pic" }, !i.hosted ? h("p", { class: "small muted panel" }, "Giấy phép không cho đăng lại bản thu nhỏ. ", ext(i.page, "Xem tại trang gốc")) : i.sensitive ? h("button", { type: "button", class: "btn btn-sm", "data-reveal": at(`/hinh/${i.id}.webp`), "data-alt": i.caption_vi ?? i.title }, "Hình nhạy cảm, bấm để xem") : h("img", { loading: "lazy", decoding: "async", src: at(`/hinh/${i.id}.webp`), alt: i.caption_vi ?? i.title }));
const gallery = $("[data-images]");
if (gallery) (async () => {
  const p = new URLSearchParams(location.search), id = p.get("id"), topic = p.get("chu-de"), slot = $("p.muted:last-child", gallery);
  try {
    const rows = await load("du-lieu/hinh.json"), names = (await engine.names()).rows;
    if (id) { const n = rows.findIndex((x) => x.id === id); if (n < 0) return slot.replaceWith(h("p", { class: "panel muted" }, "Không có hình này.")); const i = (await load(`du-lieu/hinh/${Math.floor(n / 64)}.json`))[n % 64], tops = (i.topics ?? []).map((k) => names.find((x) => x.k === k)).filter(Boolean); document.title = `${i.caption_vi ?? i.title} | PEDIATRIC KNOWLEDGE`;
      return gallery.replaceChildren(h("nav", { class: "crumbs" }, h("a", { href: at("/hinh-anh/") }, "Thư viện hình ảnh"), h("span", { "aria-hidden": "true" }, "/")), h("h1", { lang: i.caption_vi ? "vi" : "en" }, i.caption_vi ?? i.title), h("figure", { class: "figure sec" }, picture(i), h("figcaption", { class: "stack" }, h("p", { class: "muted" }, IMG[i.kind], i.modality ? `, ${i.modality}` : "", ". ", credit(i)), i.caption ? h("p", { lang: "en", class: "quote" }, i.caption) : null, i.doc ? h("p", null, h("a", { href: at(`/tai-lieu/?id=${i.doc}`) }, "Bài báo chứa hình")) : null)), tops.length ? h("div", { class: "chips" }, tops.map((n) => h("a", { class: "chip", href: at(n.p) }, n.t))) : ""); }
    const about = names.find((x) => x.k === topic); let kind = "", shown = 24; const chips = h("div", { class: "chips sec", role: "group", "aria-label": "Loại hình" }), grid = h("div", { class: "cards" }), more = h("button", { type: "button", class: "btn" }, "Xem thêm");
    const draw = () => { const base = topic ? rows.filter((r) => r.topics?.includes(topic)) : rows, list = base.filter((r) => !kind || r.kind === kind), n = (k) => base.filter((r) => r.kind === k).length; chips.replaceChildren(h("button", { type: "button", class: "chip", "aria-pressed": String(!kind), onclick: () => { kind = ""; shown = 24; draw(); } }, "Tất cả ", h("span", { class: "muted" }, int(base.length))), ...Object.keys(IMG).filter(n).map((k) => h("button", { type: "button", class: "chip", "aria-pressed": String(kind === k), onclick: () => { kind = k; shown = 24; draw(); } }, IMG[k], " ", h("span", { class: "muted" }, int(n(k))))));
      grid.replaceChildren(...list.slice(0, shown).map((i) => h("figure", { class: "figure" }, picture(i), h("figcaption", null, h("p", { class: "clamp" }, h("a", { href: at(`/hinh-anh/?id=${i.id}`) }, i.caption_vi ?? i.title)), h("p", { class: "muted" }, IMG[i.kind], ". ", [i.author, i.published].filter(Boolean).join(", "), ". ", i.license === "US-PUBLIC-DOMAIN" ? "Phạm vi công cộng" : i.license))))); more.hidden = list.length <= shown; };
    more.addEventListener("click", () => { shown += 24; draw(); }); slot.replaceWith(...[about ? h("p", { class: "note note-info sec" }, "Hình của chủ đề ", h("a", { href: at(about.p) }, about.t), ". ", h("a", { href: at("/hinh-anh/") }, "Xem tất cả")) : null, chips, grid, h("p", { class: "pager" }, more)].filter(Boolean)); draw();
  } catch (e) { console.error(e); slot.replaceWith(h("p", { class: "note note-alert" }, "Không tải được thư viện hình.")); }
})();

// ------------------------------------------------------------------ lists: filter by name, specialty and flag; order
{
  const boxes = $$("[data-filter]"), ck = $("[data-filter-ck]"), flags = $$("[data-only]"), none = $("[data-none]");
  const all = $$("[data-item]"); /* words typed next to each other are looked for together first: "phan ve" is anaphylaxis, not every name with both syllables */
  const apply = () => { const ws = words(boxes[0]?.value ?? "").map(fold), said = ws.join(" "), near = ws.length > 1 && all.some((i) => i.dataset.item.includes(said)), has = (t) => (near ? t.includes(said) : ws.every((w) => t.includes(w))), need = flags.filter((f) => f.checked).map((f) => f.dataset.only), sp = ck?.value; let any = false;
    for (const g of $$("[data-group]")) { let here = false; for (const i of $$("[data-item]", g)) { const ok = has(i.dataset.item) && (!sp || (i.dataset.ck ?? "").split(" ").includes(sp)) && need.every((k) => (i.dataset.has ?? "").split(" ").includes(k)); i.hidden = !ok; here ||= ok; } g.hidden = !here; any ||= here; } if (none) none.hidden = any; document.documentElement.classList.toggle("asked", ws.length > 0 || need.length > 0 || Boolean(sp)); };
  for (const b of boxes) b.addEventListener("input", apply); for (const f of flags) f.addEventListener("change", apply);
  if (ck) { const want = new URLSearchParams(location.search).get("ck"); if (want && [...ck.options].some((o) => o.value === want)) { ck.value = want; apply(); } ck.addEventListener("change", () => { history.replaceState(null, "", ck.value ? `?ck=${ck.value}` : location.pathname); apply(); }); }
  for (const s of $$("[data-sort]")) s.addEventListener("change", () => { const l = $(".sortable"), v = (e) => [e.dataset.u, Number(e.dataset.n), Number(e.dataset.i)]; l.append(...$$("li", l).sort((a, b) => { const [au, an, ai] = v(a), [bu, bn, bi] = v(b); return (s.value === "moi" ? bu.localeCompare(au) : s.value === "nhieu" ? bn - an : 0) || ai - bi; })); });
}

// a schedule past its date of review says so on the reader's own calendar, even when nobody rebuilt the site
for (const e of $$("[data-review-by]")) if (e.dataset.reviewBy < new Date().toISOString().slice(0, 10)) e.hidden = false;

// ------------------------------------------------------------------ what this browser remembers
{
  const links = (xs) => h("ul", { class: "two-up" }, xs.map((x) => h("li", null, h("a", { href: at(x.p) }, x.t)))), mine = $("[data-mine]"), shelf = $("[data-shelf]");
  if (mine) { const s = saved().slice(0, 8), v = seen().slice(0, 8); if (s.length || v.length) { mine.className = "cols"; mine.hidden = false; mine.append(...[[s, "Bài đã lưu"], [v, "Đã xem gần đây"]].filter(([xs]) => xs.length).map(([xs, t]) => h("section", { class: "sec" }, h("div", { class: "sechead" }, h("h2", null, t), h("a", { href: at("/da-luu/") }, "Xem tất cả")), links(xs)))); } }
  if (shelf) { const draw = () => shelf.replaceChildren(...[[saved(), "Bài đã lưu", "luu", "Chưa lưu bài nào. Trong một bài, bấm biểu tượng dấu trang ở góc trên để lưu."], [seen(), "Đã xem gần đây", "xem", "Chưa có bài nào."]].map(([xs, t, k, empty]) => h("section", { class: "sec", "data-ke": k }, h("div", { class: "sechead" }, h("h2", null, t, " ", h("span", { class: "muted small" }, int(xs.length))), xs.length ? h("button", { type: "button", class: "btn btn-sm", onclick: () => { forget(k); draw(); } }, "Xóa danh sách") : null), xs.length ? links(xs) : h("p", { class: "muted" }, empty)))); draw(); }
}
document.addEventListener("click", (e) => { const m = $(".menu[open]"); if (m && !m.contains(e.target)) m.open = false; });
document.addEventListener("keydown", (e) => { const m = $(".menu[open]"); if (e.key === "Escape" && m) { m.open = false; $("summary", m).focus(); } });

// ------------------------------------------------------------------ the welcome card
// Once per visit. A visit is this tab, and the tabs opened from it; nothing is kept after the tab is closed and nothing is sent anywhere.
const visit = (v) => { try { if (v) sessionStorage.setItem("thiep", v); return sessionStorage.getItem("thiep"); } catch { return "xong"; } };
(async () => {
  const state = visit(); if (state === "xong") return;
  if (!state && document.referrer.startsWith(`${location.origin}${BASE}/`)) return visit("xong");
  visit("cho"); let typing = false; document.addEventListener("input", () => { typing = true; }, { once: true, capture: true });
  const begun = () => { const a = document.activeElement; return a?.tagName === "INPUT" && a.value !== a.defaultValue; }; // typed before this file had arrived
  if (document.readyState !== "complete") await new Promise((ok) => addEventListener("load", ok, { once: true })); // the page itself comes first
  const { openCard } = await import(at(__CARD_JS__)); await openCard(at(__CARD_CSS__), { busy: () => typing || begun(), closed: () => visit("xong") });
})().catch(() => {}); // a gift must never stand in the way of the page
