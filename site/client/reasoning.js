// Reading a laboratory result beside the child: the form and the nine-part report. The engine is site/tools/reasoning*.ts, the rules stand in the page. Nothing typed here is sent or stored.
import { field, h, note, select, text } from "./form.js";
import { AGE_UNITS, KIND_VI, LEVEL_VI, analyse } from "../tools/reasoning.ts";
import { ABG_FIELDS, abg } from "../tools/reasoning-abg.ts";
import { CSF_FIELDS, csf } from "../tools/reasoning-csf.ts";

const ENGINES = { "khi-mau": [abg, ABG_FIELDS], "dich-nao-tuy": [csf, CSF_FIELDS] };
const STATE = { low: "thấp", high: "cao", in: "trong khoảng", edge: "giáp ranh", none: "" };
const upper = (t) => (/^p[HKC]/.test(t) ? t : t.replace(/^./u, (x) => x.toUpperCase())); // pH stays pH

function mount(el) {
  const [engine, fields] = ENGINES[el.dataset.reasoning], { m, cited, names } = JSON.parse(el.dataset.rules), patientOnly = (g) => fields.filter((f) => f.group === g).every((f) => f.patient);
  let mode = "alone", asked = false;

  // ---------------------------------------------------------------- the form
  /** Yes or no; pressed again, or never pressed, means that nobody said. */
  const tri = (f) => {
    const box = h("input", { type: "hidden", name: f.key }), set = (v) => { box.value = box.value === v ? "" : v; for (const b of pair) b.setAttribute("aria-pressed", String(b.dataset.v === box.value)); form.dispatchEvent(new Event("change")); };
    const pair = [["1", "Có"], ["0", "Không"]].map(([v, l]) => h("button", { type: "button", class: "yn", "data-v": v, "aria-pressed": "false", "aria-label": `${f.label}: ${l.toLowerCase()}`, onclick: () => set(v) }, l));
    return h("div", { class: "tri", role: "group", "aria-label": f.label }, h("span", null, f.label), h("span", { class: "pair" }, box, pair));
  };
  const control = (f) => {
    if (f.type === "tri") return tri(f);
    if (f.type === "select") return field(f.label, select(f.key, f.options), f.help);
    if (f.type === "age") return h("div", { class: "field" }, h("span", { id: "nhan-tuoi" }, f.label), h("span", { class: "withunit" }, h("input", { class: "input", name: "age", inputmode: "decimal", autocomplete: "off", "aria-labelledby": "nhan-tuoi" }), h("select", { class: "input", name: "age_unit", "aria-label": "Đơn vị tuổi" }, h("option", { value: "" }, "đơn vị"), AGE_UNITS.map(([v, l]) => h("option", { value: v }, l)))), f.help ? h("small", null, f.help) : null);
    const units = f.units ?? [], one = units.length === 1 ? ` (${units[0][0]})` : "", box = text(f.key);
    if (units.length < 2) return field(`${f.label}${one}`, box, f.help);
    return h("div", { class: "field" }, h("span", { id: `nhan-${f.key}` }, f.label), h("span", { class: "withunit" }, (box.setAttribute("aria-labelledby", `nhan-${f.key}`), box), h("select", { class: "input", name: `${f.key}_unit`, "aria-label": `Đơn vị của ${f.label}` }, units.map(([u]) => h("option", { value: u }, u)))), f.help ? h("small", null, f.help) : null);
  };
  const rows = new Map(), count = new Map(), groups = [...new Set(fields.map((f) => f.group))].map((g, i) => {
    const fs = fields.filter((f) => f.group === g), first = fs.some((f) => f.need) || (i < 3 && fs.some((f) => f.one)), seen = h("span", { class: "muted small" }), inner = h("div", { class: fs.every((f) => f.type === "tri") ? "tris" : "fields" }, fs.map((f) => { const c = control(f); rows.set(f.key, c); return c; }));
    count.set(g, seen);
    return h("details", { class: "grp", open: first, "data-group": g, "data-patient": patientOnly(g) }, h("summary", null, h("span", { class: "strong" }, g), " ", seen), inner);
  });
  const way = (v, title, words) => h("label", { class: "way" }, h("input", { type: "radio", name: "cach", value: v, checked: v === mode }), h("span", null, h("b", null, title), h("small", null, words)));
  const form = h("form", { class: "panel form reading", novalidate: true, autocomplete: "off" },
    h("fieldset", { class: "modes" }, h("legend", { class: "strong" }, "Cách đọc"), way("alone", "Chỉ đọc kết quả", "Trị số, rối loạn, cơ chế. Chưa có giả thuyết cho trẻ này."), way("patient", "Đọc theo bệnh nhân", "Thêm triệu chứng, bệnh nền để đối chiếu và nêu giả thuyết.")),
    h("p", { class: "small muted" }, "Chỉ nhập phần đang có. Ô bỏ trống được coi là chưa biết. Không nhập họ tên hay mã bệnh án."), groups,
    h("div", { class: "chips actions" }, h("button", { class: "btn btn-main" }, "Đọc kết quả"), h("button", { class: "btn", type: "reset" }, "Xóa số liệu")));
  const out = h("div", { class: "report", "aria-live": "polite", tabindex: "-1", "data-testid": "reading" });
  const values = () => Object.fromEntries([...new FormData(form)].filter(([k, v]) => k !== "cach" && String(v).trim() !== ""));
  const filled = (v, f) => (v[f.key] ?? "") !== "" && (!f.when || f.when(v));
  const refresh = () => {
    const v = values(); mode = form.elements.cach.value;
    for (const f of fields) rows.get(f.key).hidden = (f.when ? !f.when(v) : false) || (!!f.patient && mode === "alone");
    for (const d of groups) { const fs = fields.filter((f) => f.group === d.dataset.group), n = fs.filter((f) => filled(v, f)).length; d.hidden = mode === "alone" && d.hasAttribute("data-patient"); count.get(d.dataset.group).textContent = n ? `đã nhập ${n}` : ""; }
  };

  // ---------------------------------------------------------------- the report
  /** The statement behind a row, opened in place: what it says, where it comes from, the article it stands in. */
  const source = (keys) => {
    if (!keys?.length) return null; const box = h("div", { class: "why", hidden: true }), b = h("button", { type: "button", class: "srcb", "aria-expanded": "false", onclick: () => { if (!box.childElementCount) box.append(...keys.map((k) => { const [t, label, at, title, page] = cited[k]; return h("p", null, t, " ", h("a", { href: at }, label), ". ", h("a", { href: page, class: "muted" }, `Bài: ${title}`)); })); box.hidden = !box.hidden; b.setAttribute("aria-expanded", String(!box.hidden)); } }, "Nguồn");
    return [b, box];
  };
  const about = (x) => (x.topic && names[x.topic] ? h("a", { class: "small more1", href: names[x.topic][1] }, `Mở bài: ${names[x.topic][0]}`) : null);
  const row = (x) => h("li", { class: x.tone ? `r-${x.tone}` : null, "data-id": x.id || null }, x.kind ? h("span", { class: `kind k-${x.kind.toLowerCase()}` }, KIND_VI[x.kind]) : x.tool ? h("span", { class: "kind" }, "Công cụ") : null, h("p", null, upper(x.t)), h("div", { class: "under" }, about(x), source(x.c)));
  const list = (xs, none) => (xs.length ? h("ul", { class: "says" }, xs.map(row)) : h("p", { class: "muted" }, none));
  const part = (n, title, ...kids) => h("section", { class: "part9", id: `phan-${n}` }, h("h3", null, h("span", { class: "n" }, String(n)), title), kids);
  const signs = (title, c, xs) => (xs.length ? h("div", { class: `signs ${c}` }, h("h5", null, title), h("ul", null, xs.map((x) => h("li", null, upper(x.t), " ", source(x.c))))) : null);
  const tally = (x) => [x.pro.length ? `${x.pro.length} dữ kiện ủng hộ` : "chưa có dữ kiện ủng hộ", x.con.length ? `${x.con.length} chưa phù hợp` : "", x.open.length ? `${x.open.length} chưa rõ` : ""].filter(Boolean).join(", ");
  const toPatient = () => h("p", null, "Phần này cần bệnh cảnh của trẻ. ", h("button", { type: "button", class: "btn btn-sm", onclick: () => { form.elements.cach.value = "patient"; refresh(); draw(); groups.filter((d) => d.hasAttribute("data-patient")).forEach((d) => { d.open = true; }); groups.find((d) => d.hasAttribute("data-patient")).scrollIntoView({ block: "start" }); } }, "Thêm bệnh cảnh"));
  const draw = (jump) => {
    const r = analyse(engine, fields, m, values(), mode);
    if (r.problems && !r.readings) { out.replaceChildren(h("h2", null, "Kết quả"), h("div", { class: "note note-watch" }, h("p", { class: "strong" }, "Chưa đọc được"), h("ul", null, r.problems.map((x) => h("li", null, x))))); if (jump) out.scrollIntoView({ block: "start" }); return; }
    const main = r.causes.filter((x) => x.pro.length || x.keep), rest = r.causes.filter((x) => !main.includes(x)), alone = mode === "alone";
    out.replaceChildren(...[
      h("div", { class: "sechead" }, h("h2", null, "Kết quả"), h("button", { type: "button", class: "btn btn-sm noprint", onclick: () => window.print() }, "In")),
      h("p", { class: `level l-${r.level}` }, h("strong", null, `Mức chắc chắn: ${LEVEL_VI[r.level].toLowerCase()}. `), r.why, " Công cụ chưa được thẩm định lâm sàng, không thay cho bác sĩ đang khám trẻ."),
      r.alerts.length ? h("div", { class: "note note-alert alerts", role: "alert" }, h("p", { class: "strong" }, "Cần chú ý ngay"), h("ul", { class: "says" }, r.alerts.map(row))) : null,
      part(1, "Tóm tắt dữ liệu", h("p", { class: "given" }, r.given.map(([k, v], i) => [i ? "; " : "", `${k}: `, h("strong", null, v)]), "."),
        r.readings.length ? h("div", { class: "tablewrap", tabindex: "0", role: "region", "aria-label": "Trị số và khoảng tham chiếu" }, h("table", { class: "table readings" }, h("thead", null, h("tr", null, ["Thông số", "Trị số", "Khoảng đối chiếu", "Mức"].map((x) => h("th", { scope: "col" }, x)))), h("tbody", null, r.readings.map((x) => h("tr", { class: `s-${x.state}` }, h("th", { scope: "row" }, x.label), h("td", null, h("strong", null, x.value)), h("td", null, x.range ?? "–", " ", source(x.c)), h("td", { class: "state" }, STATE[x.state] || "–")))))) : null),
      part(2, "Vấn đề lâm sàng chính", list(r.problems, r.alerts.length ? "Đã nêu ở ô cần chú ý phía trên." : "Chưa thấy vấn đề nổi bật trong các số đã nhập.")),
      part(3, "Phân tích từng bất thường", list(r.findings, "Không có phép tính hay nhận định thêm.")),
      part(4, "Cơ chế bệnh sinh", list(r.mechanisms, "Chưa có rối loạn nào cần giải thích cơ chế.")),
      part(5, "Đối chiếu với bệnh cảnh", alone ? [r.patterns.length ? h("p", { class: "muted small" }, "Chưa có bệnh cảnh của trẻ. Dưới đây là nơi thường gặp kiểu kết quả này, không phải chẩn đoán.") : null, r.patterns.length ? list(r.patterns, "") : null, toPatient()] : list(r.match, "Chưa có dữ kiện bệnh cảnh nào khớp với một nhận định có nguồn.")),
      part(6, "Chẩn đoán phân biệt", alone ? toPatient() : main.length || rest.length ? [h("p", { class: "muted small" }, "Giả thuyết để cân nhắc, không phải kết luận. Thứ tự theo số dữ kiện ủng hộ trừ số chưa phù hợp, bằng nhau thì bệnh không được bỏ sót đứng trước. Đây không phải xác suất."), h("ol", { class: "hyps" }, main.map((x) => h("li", null, h("a", { href: `#gt-${x.id}` }, x.name), x.keep ? h("span", { class: "badge badge-watch" }, "không được bỏ sót") : null, h("small", { class: "muted" }, `${x.group}. ${upper(tally(x))}.`)))), rest.length ? h("p", { class: "small muted" }, `Chưa có dữ kiện ủng hộ: ${rest.map((x) => x.name.replace(/^./u, (y) => y.toLowerCase())).join("; ")}.`) : null] : h("p", { class: "muted" }, "Các số đã nhập chưa gợi ra giả thuyết nào trong bộ quy tắc.")),
      part(7, "Dữ kiện ủng hộ và chưa phù hợp", alone ? toPatient() : main.length ? main.map((x, i) => h("details", { class: "hyp", id: `gt-${x.id}`, open: i < 3 }, h("summary", null, h("span", { class: "strong" }, x.name), " ", h("small", { class: "muted" }, tally(x))), h("div", { class: "three" }, signs("Ủng hộ", "pro", x.pro), signs("Chưa phù hợp", "con", x.con), signs("Chưa rõ", "open", x.open)), h("p", { class: "small" }, names[x.topic] ? h("a", { href: names[x.topic][1] }, `Mở bài: ${names[x.topic][0]}`) : null))) : h("p", { class: "muted" }, "Chưa có giả thuyết để đối chiếu.")),
      part(8, "Đánh giá, xét nghiệm tiếp theo cần cân nhắc", alone ? toPatient() : list(r.next, "Bộ quy tắc không gợi thêm xét nghiệm nào.")),
      part(9, "Giới hạn và mức độ chắc chắn", r.missing.length ? [h("h4", null, "Dữ kiện còn thiếu"), h("ul", { class: "says" }, r.missing.map(row))] : null, r.caveats.length ? [h("h4", null, "Lưu ý khi dùng kết quả này"), list(r.caveats, "")] : null, r.missing.length || r.caveats.length ? null : h("p", { class: "muted" }, "Không có lưu ý riêng cho các số này."))].filter(Boolean));
    if (jump) { out.scrollIntoView({ block: "start" }); out.focus({ preventScroll: true }); }
  };
  out.addEventListener("click", (e) => { const l = e.target.closest?.('a[href^="#gt-"]'); if (l) { const d = document.getElementById(l.getAttribute("href").slice(1)); if (d) d.open = true; } });
  addEventListener("beforeprint", () => { for (const d of out.querySelectorAll("details")) d.open = true; });
  form.addEventListener("change", () => { refresh(); if (asked) draw(); }); form.addEventListener("submit", (e) => { e.preventDefault(); asked = true; refresh(); draw(true); });
  form.addEventListener("reset", () => { asked = false; setTimeout(() => { for (const b of form.querySelectorAll(".yn")) b.setAttribute("aria-pressed", "false"); for (const i of form.querySelectorAll(".tri input")) i.value = ""; refresh(); start(); }); });
  const start = () => out.replaceChildren(note("note-info", "Nhập số liệu rồi bấm “Đọc kết quả”. Kết quả gồm chín phần, từ tóm tắt dữ liệu đến giới hạn và mức chắc chắn; mỗi nhận định mở được nguồn tại chỗ."));
  start(); el.replaceChildren(h("div", { class: "readbox" }, form, out)); refresh();
}
for (const el of document.querySelectorAll("[data-reasoning]")) mount(el);
