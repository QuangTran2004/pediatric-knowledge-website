// On a phone: a bar at the thumb with the ways in, the menu as a sheet, search from any place of a page, long lists that fold.
// All of it is an addition. Without it the menu of the header, the search page and the full lists still work.
import { seen } from "./store.js";

export const phone = matchMedia("(max-width: 47.99rem)");

export function setUp({ $, $$, h, at, suggest, base }) {
  const root = document.documentElement, path = location.pathname.slice(base.length) || "/", menu = $(".menu");
  const close = (label, onclick) => h("button", { type: "button", class: "icon i-close", "aria-label": label, title: label, onclick });

  // ---------------------------------------------------------------- the menu: its own heading and a way to close it
  const shut = () => { if (menu) menu.open = false; };
  if (menu) $("nav", menu).prepend(h("div", { class: "sheethead" }, h("strong", null, "Danh mục"), close("Đóng danh mục", () => { shut(); $("summary", menu).focus({ preventScroll: true }); })));

  // ---------------------------------------------------------------- search from any place of a page; the place is kept
  let sheet = null;
  const find = () => {
    if (!sheet) {
      const form = h("form", { class: "search", role: "search", action: at("/tim-kiem/") }, h("input", { class: "input", type: "search", name: "q", autocomplete: "off", spellcheck: "false", enterkeyhint: "search", "aria-label": "Tìm bệnh, thuốc, triệu chứng, hướng dẫn, PMID hoặc DOI", placeholder: "Tìm bệnh, thuốc, triệu chứng…" }), h("button", { class: "btn btn-main" }, "Tìm"));
      const last = seen().filter((x) => x.p !== path).slice(0, 5);
      sheet = h("dialog", { class: "sheet top", "aria-label": "Tìm nhanh" }, h("div", { class: "sheethead" }, h("strong", null, "Tìm kiếm"), close("Đóng ô tìm", () => sheet.close())), form, last.length ? h("div", { class: "lately" }, h("p", { class: "small muted" }, "Đã xem gần đây"), h("ul", null, last.map((x) => h("li", null, h("a", { href: at(x.p) }, x.t))))) : null);
      sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); }); document.body.append(sheet); suggest(form);
    }
    shut(); sheet.showModal(); $("input", sheet).focus();
  };

  // ---------------------------------------------------------------- the bar. An article puts its contents and its figures in the last two places
  const way = (i, label, attrs) => h(attrs.href ? "a" : "button", { ...(attrs.href ? {} : { type: "button" }), ...attrs }, h("span", { class: `icon i-${i}`, "aria-hidden": "true" }), h("span", null, label)), here = (p) => (path === p ? "page" : null);
  const list = way("grid", "Danh mục", { "aria-expanded": "false", onclick: (e) => { e.stopPropagation(); menu.open = !menu.open; } });
  const bar = h("nav", { class: "tabbar noprint", "aria-label": "Điều hướng nhanh" }, way("home", "Trang chủ", { href: at("/"), "aria-current": here("/") }), menu ? list : null, way("find", "Tìm", { onclick: find }), way("flow", "Phác đồ", { href: at("/luu-do/"), "aria-current": here("/luu-do/"), "data-slot": "1" }), way("pill", "Thuốc", { href: at("/thuoc/"), "aria-current": here("/thuoc/"), "data-slot": "2" }));
  document.body.append(bar); menu?.addEventListener("toggle", () => list.setAttribute("aria-expanded", String(menu.open)));

  // ---------------------------------------------------------------- long lists: the headings first, one tap opens a group. A word in the filter opens them all (app.js)
  if (phone.matches) {
    for (const g of $$("[data-fold]")) {
      const head = $("h2", g), n = $$("[data-item]", g).length, b = h("button", { type: "button", class: "foldhead", "aria-expanded": "false", onclick: () => { const on = !g.classList.contains("open"); g.classList.toggle("open", on); b.setAttribute("aria-expanded", String(on)); } }, h("span", null, ...head.childNodes), h("span", { class: "muted small" }, String(n)));
      head.replaceChildren(b);
    }
    for (const l of $$("ul.index")) { const n = l.children.length; if (n <= 30 || l.closest("[data-fold]")) continue; l.classList.add("cut"); const more = h("button", { type: "button", class: "btn cutmore", onclick: () => { l.classList.remove("cut"); more.remove(); } }, `Xem đủ ${n} mục`); l.after(more); }
  }
  root.dataset.app = "1"; // theme.js shows the lists in full when this line is never reached
}
