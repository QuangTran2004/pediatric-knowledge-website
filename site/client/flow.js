// Flowcharts on a phone. A chart is a tall column there: the second answer to a question stands several screens below the first.
// "Từng bước" shows all answers to a question side by side as buttons, and under them only the branch that was tapped, in full width.
// "Toàn bộ" is the chart as it stands in the page. Nothing is added to the chart and nothing is taken out: print and wide screens always have all of it.
const KEY = "pk-luu-do", stored = () => { try { return localStorage.getItem(KEY); } catch { return null; } }, keep = (v) => { try { localStorage.setItem(KEY, v); } catch { /* for this page only */ } };
export const small = matchMedia("(max-width: 40rem)");
/** A short chart is seen whole at once: it needs no steps. */
const LONG = 420;

export function stepped(figs, { $, $$, h, calm }) {
  const all = [];
  const branch = (li) => { const fork = li.parentElement, pick = fork.previousElementSibling; return { fork, pick, i: [...fork.children].indexOf(li) }; };
  /** Opens one answer and closes the others with everything chosen further down; null closes all. */
  const choose = (fork, i) => {
    const pick = fork.previousElementSibling; [...fork.children].forEach((li, k) => { li.classList.toggle("on", k === i); if (k !== i) for (const f of $$(".fork", li)) if (f.parentElement.closest(".fork > li") === li) choose(f, null); });
    [...pick.children].forEach((b, k) => b.setAttribute("aria-pressed", String(k === i))); pick.classList.toggle("done", i !== null);
    const f = fork.closest("figure"), again = $(".again", f); if (again) again.hidden = !$(".fork > .on", f);
  };
  const show = (f, v) => { f.dataset.view = v; for (const b of $$(".seg [data-to]", f)) b.setAttribute("aria-pressed", String(b.dataset.to === v)); };
  for (const f of figs) {
    const forks = $$(".fork", f); if (!forks.length) continue; all.push(f);
    for (const fork of forks) {
      const pick = h("div", { class: "pick noprint", role: "group", "aria-label": "Chọn một nhánh để xem bước tiếp theo" }, [...fork.children].map((li, i) => h("button", { type: "button", "aria-pressed": "false", onclick: (e) => {
        const on = e.currentTarget.getAttribute("aria-pressed") === "true"; choose(fork, on ? null : i); if (on) return;
        // the first box of the branch comes into sight, the question stays above it as long as both fit
        const box = $(".box", li), bar = 78, r = box.getBoundingClientRect(), top = pick.getBoundingClientRect().top, need = Math.min(r.bottom - (innerHeight - bar), top - 90); if (need > 0) scrollBy({ top: need, behavior: calm.matches ? "auto" : "smooth" });
      } }, $(".when", li).textContent)));
      fork.before(pick);
    }
    const seg = h("div", { class: "seg noprint" }, h("div", { class: "segs", role: "group", "aria-label": "Cách xem lưu đồ" }, [["buoc", "Từng bước"], ["het", "Toàn bộ"]].map(([to, label]) => h("button", { type: "button", "data-to": to, "aria-pressed": "false", onclick: () => { keep(to); for (const x of all) show(x, to); } }, label))), h("button", { type: "button", class: "again linkish", hidden: true, onclick: () => { for (const x of forks) choose(x, null); } }, "Chọn lại"));
    $("figcaption", f).append(seg); show(f, stored() ?? ($(".canvas", f).textContent.length > LONG ? "buoc" : "het"));
  }
  /** Opens the way to a box that a link points to. */
  return (el) => { for (let li = el?.closest(".fork > li"); li; li = li.parentElement.closest(".fork > li")) { const { fork, i } = branch(li); if (fork.previousElementSibling?.classList.contains("pick") && !li.classList.contains("on")) choose(fork, i); } };
}
