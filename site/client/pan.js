// A drawing larger than the screen: two fingers make it larger or smaller around the place they touch, one finger moves it, a double tap goes in and out.
// It is scaled, not laid out again, so that boxes and wires keep their places at every size.
export function pan(stage, item, width, h) {
  const inner = h("div", { class: "paned" }, item), space = h("div", { class: "space" }, inner), s = { k: 1, min: 0.2, max: 4 }; inner.style.width = `${width}px`;
  const size = () => ({ w: width, h: inner.offsetHeight }), told = [];
  const to = (k, x = stage.clientWidth / 2, y = stage.clientHeight / 2) => {
    const old = s.k; s.k = Math.max(s.min, Math.min(s.max, k)); const d = size(); space.style.width = `${d.w * s.k}px`; space.style.height = `${d.h * s.k}px`; inner.style.transform = `scale(${s.k})`;
    // the place under the fingers stays under them
    const ox = space.offsetLeft, oy = space.offsetTop; stage.scrollLeft = ((stage.scrollLeft + x - ox) / old) * s.k - x + ox; stage.scrollTop = ((stage.scrollTop + y - oy) / old) * s.k - y + oy; for (const f of told) f(s.k);
  };
  const across = () => Math.max(0.2, Math.min(1.5, (stage.clientWidth - 16) / width));
  const fit = () => { s.min = Math.min(across(), 0.9 * Math.min(across(), (stage.clientHeight - 16) / Math.max(1, inner.offsetHeight))); to(across()); stage.scrollLeft = 0; stage.scrollTop = 0; };
  let two = null, tapped = null; const mid = (a, b) => { const r = stage.getBoundingClientRect(); return [(a.clientX + b.clientX) / 2 - r.left, (a.clientY + b.clientY) / 2 - r.top]; }, far = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  const start = (e) => { if (e.touches.length === 2) { two = { d: far(...e.touches), k: s.k }; tapped = null; } };
  const move = (e) => { if (e.touches.length !== 2 || !two) return; e.preventDefault(); to((two.k * far(...e.touches)) / two.d, ...mid(...e.touches)); };
  const end = (e) => {
    if (two) { if (e.touches.length < 2) two = null; return; } const t = e.changedTouches[0]; if (!t || e.target.closest?.("a, button")) return;
    const last = tapped; tapped = { at: e.timeStamp, x: t.clientX, y: t.clientY }; if (!last || tapped.at - last.at > 420 || Math.hypot(t.clientX - last.x, t.clientY - last.y) > 28) return;
    tapped = null; e.preventDefault(); const [x, y] = mid(t, t); if (s.k < 0.95) to(1, x, y); else fit();
  };
  stage.classList.add("panning"); stage.addEventListener("touchstart", start, { passive: true }); stage.addEventListener("touchmove", move, { passive: false }); stage.addEventListener("touchend", end); stage.replaceChildren(space);
  return { get k() { return s.k; }, to, fit, on: (f) => told.push(f), stop() { stage.classList.remove("panning"); stage.removeEventListener("touchstart", start); stage.removeEventListener("touchmove", move); stage.removeEventListener("touchend", end); } };
}
