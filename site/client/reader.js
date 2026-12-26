// Reading an article: contents that follow the reader, sections that fold, figures in full size, links to one place, tools of the page.
// Everything here is an addition. Without it the page is complete: contents, figures and references are plain HTML.
import { isSaved, lastSearch, size, toggle, visit } from "./store.js";

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], BASE = document.documentElement.dataset.base ?? "";
function h(tag, attrs, ...kids) { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs ?? {})) { if (v === null || v === undefined || v === false) continue; if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (k === "class") e.className = v; else e.setAttribute(k, v === true ? "" : v); } e.append(...kids.flat(9).filter((x) => x !== null && x !== undefined && x !== false && x !== "")); return e; }
const icon = (name, label, attrs = {}) => h("button", { type: "button", class: `icon i-${name}`, "aria-label": label, title: label, ...attrs });
const layout = $(".layout"), path = location.pathname.slice(BASE.length) || "/", title = layout?.dataset.title ?? $("h1")?.textContent.trim() ?? "";
const calm = matchMedia("(prefers-reduced-motion: reduce)"), wide = matchMedia("(min-width: 64rem)");
let said; /** A short word to the reader, also read aloud. */
const say = (t) => { said ??= document.body.appendChild(h("p", { class: "toast", role: "status" })); said.textContent = t; said.classList.add("on"); clearTimeout(say.t); say.t = setTimeout(() => said.classList.remove("on"), 2200); };
const copy = async (t, done) => { try { await navigator.clipboard.writeText(t); say(done); } catch { say("Trình duyệt không cho chép. Hãy chép từ thanh địa chỉ."); } };

if (layout) {
  if (layout.dataset.article) visit(path, title);

  // ---------------------------------------------------------------- tools of the page
  const bar = $("[data-tools]"), link = () => location.href.split("#")[0], keep = icon("mark", "Lưu bài", { "aria-pressed": String(isSaved(path)) }), paint = () => { const on = isSaved(path); keep.setAttribute("aria-pressed", String(on)); keep.setAttribute("aria-label", on ? "Bỏ lưu bài" : "Lưu bài"); keep.title = on ? "Bỏ lưu bài" : "Lưu bài"; };
  keep.addEventListener("click", () => { const on = toggle(path, title); say(on === null ? "Trình duyệt không cho lưu trên máy này" : on ? "Đã lưu bài trên máy này" : "Đã bỏ lưu"); paint(); });
  const letters = (d) => { const before = size.get(), now = size.set(before + d); say(now === before ? (d > 0 ? "Đã ở cỡ chữ lớn nhất" : "Đã ở cỡ chữ nhỏ nhất") : `Cỡ chữ ${["nhỏ", "vừa", "lớn", "rất lớn", "lớn nhất"][now]}`); };
  bar?.append(icon("small", "Giảm cỡ chữ", { onclick: () => letters(-1) }), icon("large", "Tăng cỡ chữ", { onclick: () => letters(1) }), keep, icon("share", "Chia sẻ bài", { onclick: async () => { if (navigator.share && !wide.matches) { try { await navigator.share({ title, url: link() }); } catch { /* closed by the reader */ } } else copy(link(), "Đã chép liên kết của bài"); } }), icon("print", "In bài", { onclick: () => print() })); paint();
  const from = lastSearch.get(); if (from?.u && document.referrer.includes(`${location.origin}${BASE}/`) && from.hit?.includes(path)) $(".phead")?.prepend(h("p", { class: "back noprint" }, h("a", { href: BASE + from.u }, `Trở lại kết quả tìm “${from.q}”`)));

  // ---------------------------------------------------------------- sections: fold, link
  const parts = $$(".part"), all = $$(".body > .sec");
  const open = (s, on) => { const b = $(".inner", s), t = $(".fold", s); if (!b || !t) return; if (on) b.removeAttribute("hidden"); else b.setAttribute("hidden", "until-found"); t.setAttribute("aria-expanded", String(on)); };
  for (const s of parts) {
    const head = $(".arthead", s), name = $("h2", s).lastChild.textContent; if (!head) continue; const inner = $(".inner", s); inner.addEventListener("beforematch", () => open(s, true));
    head.append(h("span", { class: "headtools noprint" }, icon("link", `Chép liên kết tới mục ${name}`, { onclick: () => { history.replaceState(null, "", `#${s.id}`); copy(`${link()}#${s.id}`, "Đã chép liên kết tới mục này"); } }), h("button", { type: "button", class: "icon i-fold fold", "aria-expanded": "true", "aria-label": `Thu gọn hoặc mở mục ${name}`, title: "Thu gọn hoặc mở mục", onclick: (e) => open(s, e.currentTarget.getAttribute("aria-expanded") !== "true") })));
  }
  for (const x of $$(".article > div[id] > h3")) x.append(icon("link", `Chép liên kết tới mục ${x.textContent}`, { class: "icon i-link sub noprint", onclick: () => copy(`${link()}#${x.parentElement.id}`, "Đã chép liên kết tới mục này") }));
  /** Opens whatever hides the place a link points to. */
  const reach = (id) => { const el = id && document.getElementById(id); if (!el) return null; const s = el.closest(".part"); if (s && $(".inner", s)?.hasAttribute("hidden")) open(s, true); for (let d = el.closest("details"); d; d = d.parentElement?.closest("details")) d.open = true; return el; };
  const go = (id) => { const el = reach(id); if (!el) return false; history.pushState(null, "", `#${id}`); el.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth", block: "start" }); el.setAttribute("tabindex", "-1"); el.focus({ preventScroll: true }); return true; };
  addEventListener("hashchange", () => reach(decodeURIComponent(location.hash.slice(1)))); if (location.hash) requestAnimationFrame(() => reach(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView());
  document.addEventListener("click", (e) => { const a = e.target.closest?.('a[href^="#"]'); if (a && layout.contains(a)) reach(decodeURIComponent(a.hash.slice(1))); });
  addEventListener("beforeprint", () => { for (const s of parts) open(s, true); });

  // ---------------------------------------------------------------- where the reader is
  const side = $(".toc .side"), links = new Map($$(".toc .side a[href^='#']").map((a) => [a.hash.slice(1), a])), marks = [...links.keys()].map((id) => document.getElementById(id)).filter((x) => x && !x.matches("figure")); let now = null, tick = 0;
  const label = h("span", { class: "here" }), foot = h("div", { class: "readbar noprint", role: "toolbar", "aria-label": "Điều hướng trong bài" });
  /** Back goes first to the start of the section being read, then to the one before it. */
  const step = (d) => { const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0, top = (s) => s.getBoundingClientRect().top, list = all.filter((s) => s.id), i = list.findLastIndex((s) => top(s) < pad + 30), to = list[Math.max(0, Math.min(list.length - 1, d > 0 ? i + 1 : i >= 0 && top(list[i]) < pad - 30 ? i : i - 1))]; if (to) go(to.id); };
  const up = () => { history.pushState(null, "", location.pathname + location.search); scrollTo({ top: 0, behavior: calm.matches ? "auto" : "smooth" }); };
  const follow = () => {
    tick = 0; const line = 130; let cur = null; for (const m of marks) if (m.getBoundingClientRect().top <= line && m.offsetParent) cur = m; if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) cur = marks.filter((m) => m.offsetParent).at(-1) ?? cur;
    if (cur !== now) { now = cur; for (const [id, a] of links) { const on = id === now?.id, part = a.nextElementSibling?.contains(links.get(now?.id)) ?? false; if (on) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current"); a.parentElement.classList.toggle("on", on || part); }
      const a = links.get(now?.id); label.textContent = a?.textContent ?? "Đầu bài"; if (a && side?.offsetParent && side.scrollHeight > side.clientHeight) { const t = a.offsetTop - side.clientHeight / 2; if (Math.abs(side.scrollTop - t) > side.clientHeight / 3) side.scrollTop = t; } }
    foot.classList.toggle("on", scrollY > 500);
  };
  addEventListener("scroll", () => { tick ||= requestAnimationFrame(follow); }, { passive: true }); addEventListener("resize", () => { tick ||= requestAnimationFrame(follow); });
  if (side) {
    const sheet = h("dialog", { class: "sheet", "aria-label": "Mục lục của bài" }), show = () => { if (!sheet.isConnected) document.body.append(sheet); const c = side.cloneNode(true); c.classList.remove("side"); c.classList.add("toc"); sheet.replaceChildren(h("div", { class: "sheethead" }, h("strong", null, title), icon("close", "Đóng mục lục", { onclick: () => sheet.close() })), c); $("p.strong", c)?.remove(); sheet.showModal(); $("[aria-current]", sheet)?.scrollIntoView({ block: "center" }); };
    sheet.addEventListener("click", (e) => { const a = e.target.closest("a[href^='#']"); if (a) { e.preventDefault(); sheet.close(); go(decodeURIComponent(a.hash.slice(1))); } else if (e.target === sheet) sheet.close(); });
    foot.append(h("button", { type: "button", class: "btn btn-sm contents", onclick: show }, h("span", { class: "i-list icon", "aria-hidden": "true" }), "Mục lục"), label, icon("up", "Phần trước", { onclick: () => step(-1) }), icon("down", "Phần tiếp theo", { onclick: () => step(1) }), icon("top", "Về đầu bài", { onclick: up })); document.body.append(foot);
    side.append(h("div", { class: "sidenav" }, icon("up", "Phần trước", { onclick: () => step(-1) }), icon("down", "Phần tiếp theo", { onclick: () => step(1) }), icon("top", "Về đầu bài", { onclick: up })));
  }
  follow();

  // ---------------------------------------------------------------- the source behind a number, without leaving the sentence
  let tip = null; const shut = () => { tip?.remove(); tip = null; };
  document.addEventListener("click", (e) => {
    const a = e.target.closest?.("sup.cite a"); if (!a || !layout.contains(a)) { if (tip && !tip.contains(e.target)) shut(); return; }
    const li = document.getElementById(a.hash.slice(1)); if (!li || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); if (tip?.owner === a) return shut(); shut();
    const first = li.firstElementChild.cloneNode(true), src = $$("a[href^='http']", li).at(0)?.cloneNode(true); tip = h("div", { class: "tip", role: "dialog", "aria-label": `Tài liệu ${a.textContent}` }, h("p", { class: "small muted" }, a.title), first, h("p", { class: "chips small" }, src, h("a", { href: a.hash, onclick: (x) => { x.preventDefault(); shut(); go(a.hash.slice(1)); } }, "Tới danh mục tài liệu"), h("button", { type: "button", class: "linkish", onclick: () => { shut(); a.focus(); } }, "Đóng"))); tip.owner = a;
    const r = a.getBoundingClientRect(), w = Math.min(380, innerWidth - 24); document.body.append(tip); tip.style.width = `${w}px`; tip.style.left = `${Math.max(12, Math.min(innerWidth - w - 12, r.left - 40)) + scrollX}px`; tip.style.top = `${r.bottom + scrollY + 6}px`; if (tip.getBoundingClientRect().bottom > innerHeight - 70) tip.style.top = `${r.top + scrollY - tip.offsetHeight - 6}px`; $("a, button", tip)?.focus({ preventScroll: true });
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && tip) { const o = tip.owner; shut(); o.focus({ preventScroll: true }); } });
}

// ------------------------------------------------------------------ figures in full size
const FULL = "Xem lớn"; let view = null;
function viewer() {
  const stage = h("div", { class: "stage", tabindex: "0" }), cap = h("p", { class: "small" }), pct = h("span", { class: "pct", "aria-live": "polite" }), z = { k: 1, min: 0.25, max: 6 }; let item = null, natural = 1;
  const apply = (k, keep) => { const old = z.k; z.k = Math.max(z.min, Math.min(z.max, k)); if (!item) return; const cx = stage.scrollLeft + stage.clientWidth / 2, cy = stage.scrollTop + stage.clientHeight / 2; if (item.tagName === "IMG") item.style.width = `${natural * z.k}px`; else item.style.zoom = z.k; pct.textContent = `${Math.round(z.k * 100)}%`; if (keep) { stage.scrollLeft = (cx * z.k) / old - stage.clientWidth / 2; stage.scrollTop = (cy * z.k) / old - stage.clientHeight / 2; } };
  const fit = () => { if (item?.tagName === "IMG") { natural = item.naturalWidth || 800; const k = Math.min((stage.clientWidth - 24) / natural, (stage.clientHeight - 26) / (item.naturalHeight || 600)); z.min = Math.min(0.25, k); apply(Math.min(k, 2)); } else apply(1); };
  // the other pictures of this article: one after another, or two side by side
  let list = [], at = 0; const prev = icon("prev", "Hình trước", { onclick: () => list[at - 1]?.() }), next = icon("next", "Hình sau", { onclick: () => list[at + 1]?.() }), pairB = h("button", { type: "button", class: "btn btn-sm", onclick: () => pair() }, "So sánh");
  const pair = () => { const all = pictures(), side = (i) => { const img = h("img", {}), p = h("p"), set = (k) => { const f = all[k]; img.src = $("a.zoom", f).href; img.alt = $("img", f).alt; p.textContent = $("figcaption p", f).textContent; }, sel = h("select", { class: "input", "aria-label": "Chọn hình", onchange: () => set(Number(sel.value)) }, ...all.map((f, k) => h("option", { value: k, selected: k === i || null }, $("figcaption p", f).textContent.slice(0, 80)))); set(i); return h("figure", {}, sel, img, p); }; item = null; pct.textContent = ""; stage.replaceChildren(h("div", { class: "pair" }, side(at), side(at + 1 < all.length ? at + 1 : at - 1))); cap.textContent = "Đặt hai hình của bài cạnh nhau. Hình có thể của những người bệnh khác nhau, chụp bằng cách khác nhau."; pairB.hidden = true; prev.hidden = next.hidden = true; };
  const box = h("dialog", { class: "viewer", "aria-label": "Xem hình lớn" }, h("div", { class: "viewbar" }, icon("minus", "Thu nhỏ", { onclick: () => apply(z.k / 1.35, true) }), pct, icon("plus", "Phóng to", { onclick: () => apply(z.k * 1.35, true) }), h("button", { type: "button", class: "btn btn-sm", onclick: fit }, "Vừa khung"), h("span", { class: "grow" }), prev, next, pairB, icon("close", "Đóng hình", { onclick: () => box.close() })), stage, h("div", { class: "viewcap" }, cap));
  let last = null, y = 0; box.addEventListener("close", () => { stage.replaceChildren(); item = null; scrollTo({ top: y, behavior: "instant" }); last?.focus({ preventScroll: true }); });
  box.addEventListener("keydown", (e) => { if (e.key === "+" || e.key === "=") apply(z.k * 1.35, true); else if (e.key === "-") apply(z.k / 1.35, true); else if (e.key === "0") fit(); else if (e.key === "ArrowLeft" && !prev.hidden) prev.click(); else if (e.key === "ArrowRight" && !next.hidden) next.click(); });
  stage.addEventListener("wheel", (e) => { if (!e.ctrlKey) return; e.preventDefault(); apply(z.k * (e.deltaY < 0 ? 1.12 : 1 / 1.12), true); }, { passive: false });
  let drag = null; stage.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse" && item?.tagName === "IMG") { drag = [e.clientX + stage.scrollLeft, e.clientY + stage.scrollTop]; stage.setPointerCapture(e.pointerId); } }); stage.addEventListener("pointermove", (e) => { if (drag) { stage.scrollLeft = drag[0] - e.clientX; stage.scrollTop = drag[1] - e.clientY; } }); for (const n of ["pointerup", "pointercancel"]) stage.addEventListener(n, () => { drag = null; });
  stage.addEventListener("dblclick", () => (z.k < 1.5 ? apply(z.k * 2, true) : fit())); document.body.append(box);
  return { show(el, text, by, go = [], i = 0) { if (!box.open) { last = by; y = scrollY; } list = go; at = i; prev.hidden = next.hidden = pairB.hidden = go.length < 2; prev.disabled = i < 1; next.disabled = i > go.length - 2; item = el; stage.replaceChildren(el); cap.textContent = text; if (!box.open) box.showModal(); if (el.tagName === "IMG") { if (el.complete) fit(); else { el.addEventListener("load", fit, { once: true }); pct.textContent = ""; } el.addEventListener("error", () => stage.replaceChildren(h("p", { class: "note note-alert" }, "Không tải được hình.")), { once: true }); } else { el.style.zoom = 1; z.min = 0.4; fit(); } stage.focus({ preventScroll: true }); } };
}
const caption = (f) => [$("figcaption strong", f)?.textContent.replace(/\.$/, ""), ($("figcaption h3", f) ?? $("figcaption .strong", f) ?? $("figcaption", f))?.textContent.replace(/\s+/g, " ").trim()].filter(Boolean).join(". ").slice(0, 240);
const pictures = () => $$("figure.fig").filter((f) => $("a.zoom", f));
const enlarge = (f, by) => {
  view ??= viewer(); const a = $("a.zoom", f), full = a?.href ?? $("img[data-full]", f)?.dataset.full, img = $("img", f);
  if (full) { const all = pictures(); return view.show(h("img", { src: full, alt: img?.alt ?? "", draggable: "false" }), $("figcaption p", f)?.textContent ?? "", by, all.map((x) => () => enlarge(x, by)), Math.max(0, all.indexOf(f))); }
  const c = ($(".canvas", f) ?? $(".tablewrap", f)).cloneNode(true); for (const x of $$("[id]", c)) { x.dataset.at = x.id; x.removeAttribute("id"); } const wrap = h("div", { class: `sheetfig ${f.className}` }, c);
  // a jump inside the enlarged chart stays inside it; a number leads back to the list of references
  wrap.addEventListener("click", (e) => { const l = e.target.closest("a[href^='#']"); if (!l) return; e.preventDefault(); const to = $(`[data-at="${CSS.escape(l.hash.slice(1))}"]`, wrap); if (to) { for (const b of $$(".hit", wrap)) b.classList.remove("hit"); to.classList.add("hit"); to.scrollIntoView({ block: "center", behavior: calm.matches ? "auto" : "smooth" }); } }); view.show(wrap, caption(f), by);
};
document.addEventListener("click", (e) => { const a = e.target.closest?.("a.zoom"); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); enlarge(a.closest("figure"), a); });
for (const f of $$("figure.algo, figure.tab")) { const b = h("button", { type: "button", class: "btn btn-sm enlarge noprint", onclick: () => enlarge(f, b) }, h("span", { class: "icon i-full", "aria-hidden": "true" }), FULL); $("figcaption", f)?.append(b); }
for (const i of $$("figure.fig img")) i.addEventListener("error", () => i.closest(".pic").replaceChildren(h("p", { class: "small muted panel" }, "Không tải được hình. Mở trang gốc ở phần nguồn bên dưới.")), { once: true });
