// A drawing of how a disease comes about: what sets it off, which cells and molecules act, which organ suffers, what the doctor sees.
// Drawn as SVG while the page is built, once for a wide screen and once for a phone: sharp at any size, no library, no script. Every box names the checked statements it rests on.
import { esc } from "./html.mjs";
import { textWidth } from "./metrics.mjs";

export const ROLES = { cause: "Nguyên nhân, nguy cơ", cell: "Phân tử, tế bào", organ: "Mô, cơ quan", sign: "Biểu hiện", outcome: "Biến chứng" };
/** A drawing in an article on vaccines shows how protection comes about: its boxes are not causes and complications of a disease. */
const VAX_ROLES = { cause: "Khởi đầu", cell: "Tế bào, phân tử", organ: "Mô, cơ quan", sign: "Diễn biến", outcome: "Kết quả" }, rolesOf = (f) => (/^(vx-|vax_)/.test(f.section ?? "") ? VAX_ROLES : ROLES);
export const HOW = { lead: "dẫn tới", up: "kích hoạt, làm tăng", down: "ức chế, làm giảm", maybe: "có thể, còn là giả thuyết" };
const PAD = 11, TAG = 10.5;

/** Rows of boxes: a box stands below everything that leads to it. A row too long for the screen is broken in two. */
function rowsOf(f, cols) {
  const on = f.links.filter((l) => !l.back), into = new Map(f.nodes.map((n) => [n.id, on.filter((l) => l.to === n.id)])), rank = new Map(), depth = (id, seen = []) => { if (rank.has(id)) return rank.get(id); if (seen.includes(id)) throw new Error(`${f.id}: vòng lặp qua ${id}, dùng mũi tên điều hòa ngược`); const r = Math.max(-1, ...into.get(id).map((l) => depth(l.from, [...seen, id]))) + 1; rank.set(id, r); return r; };
  for (const n of f.nodes) depth(n.id);
  for (const n of f.nodes) if (!into.get(n.id).length) { const next = on.filter((l) => l.from === n.id).map((l) => rank.get(l.to)); if (next.length) rank.set(n.id, Math.min(...next) - 1); }
  const rows = []; for (const n of f.nodes) (rows[rank.get(n.id)] ??= []).push(n.id);
  return rows.filter(Boolean).flatMap((r) => { if (r.length <= cols) return [r]; const k = Math.ceil(r.length / cols), size = Math.ceil(r.length / k); return Array.from({ length: k }, (_, i) => r.slice(i * size, (i + 1) * size)); });
}
const wrap = (words, max, size, tail) => { const lines = [[]]; let w = 0; const gap = textWidth(" ", size); words.forEach((x, i) => { const n = textWidth(x, size) + (i === words.length - 1 ? tail : 0); if (lines.at(-1).length && w + gap + n > max) { lines.push([]); w = 0; } w += (lines.at(-1).length ? gap : 0) + n; lines.at(-1).push(x); }); return lines; };

function draw(f, { W, cols, size, gapY, numbers, order, title, uid }) {
  const byId = new Map(f.nodes.map((n) => [n.id, n])), LH = size * 1.36, tagOf = (n) => `${order.get(n.id)} · ${n.guess ? "Giả thuyết" : rolesOf(f)[n.role]}`;
  // rows of items: boxes, and the empty places through which a line passes on its way to a lower row
  const rows = rowsOf(f, cols).map((r) => r.map((id) => ({ id, box: byId.get(id) }))), at = new Map(rows.flatMap((r, i) => r.map((x) => [x.id, i]))), back = f.links.filter((l) => l.back), paths = [];
  for (const [k, l] of f.links.filter((x) => !x.back).entries()) { const via = []; for (let r = at.get(l.from) + 1; r < at.get(l.to); r++) { const d = { id: `~${k}-${r}`, w: 8, h: 0 }; rows[r].push(d); via.push(d); } paths.push({ l, stops: [l.from, ...via.map((d) => d.id), l.to] }); }
  const near = new Map(rows.flat().map((x) => [x.id, { up: [], down: [] }])); for (const p of paths) for (let i = 1; i < p.stops.length; i++) { near.get(p.stops[i]).up.push(p.stops[i - 1]); near.get(p.stops[i - 1]).down.push(p.stops[i]); }
  const room = W - (back.length ? 16 * back.length + 6 : 0);
  // order inside a row: each item near the middle of what it is joined to; the order with the fewest crossings is kept
  const spot = () => new Map(rows.flatMap((r) => r.map((x, i) => [x.id, (i + 0.5) / r.length]))), crossings = () => { const p = spot(); let n = 0; for (let r = 1; r < rows.length; r++) { const es = rows[r].flatMap((x) => near.get(x.id).up.map((u) => [p.get(u), p.get(x.id)])); for (let i = 0; i < es.length; i++) for (let j = 0; j < i; j++) if ((es[i][0] - es[j][0]) * (es[i][1] - es[j][1]) < 0) n++; } return n; };
  let best = rows.map((r) => [...r]), least = crossings();
  for (let k = 0; k < 14 && least; k++) { const down = k % 2 === 0, seq = down ? rows.keys() : [...rows.keys()].reverse(); for (const r of seq) { const p = spot(), mean = (x) => { const ns = near.get(x.id)[down ? "up" : "down"]; return ns.length ? ns.reduce((s, y) => s + p.get(y), 0) / ns.length : p.get(x.id); }; rows[r] = rows[r].map((x) => [mean(x), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); } const n = crossings(); if (n < least) { least = n; best = rows.map((r) => [...r]); } }
  best.forEach((r, i) => { rows[i] = r; });
  // size of every box: as wide as its words ask for, so that the lines come out even; a full row leaves one point on either side for the border
  const sep = (a, b) => (a.box && b.box ? 14 : 7);
  for (const r of rows) {
    const boxes = r.filter((x) => x.box), spare = room - 2 - r.slice(1).reduce((s, x, i) => s + sep(r[i], x), 0) - 8 * (r.length - boxes.length), cap = Math.min(spare / boxes.length, W > 500 ? 330 : 290);
    for (const x of boxes) {
      const nums = numbers(x.box).join(", "), tail = nums ? textWidth(nums, size * 0.72) + 3 : 0, words = x.box.t.split(/\s+/), one = words.reduce((s, w) => s + textWidth(w, size) + textWidth(" ", size), 0) + tail, inner = cap - 2 * PAD, tag = textWidth(tagOf(x.box), TAG, 600) + 2;
      const lines = Math.ceil(one / inner), want = Math.min(inner, Math.max(tag, lines > 1 ? (one / lines) * 1.14 : one + 2, 92)); x.lines = wrap(words, want, size, tail); x.nums = nums; x.w = want + 2 * PAD; x.h = PAD * 1.7 + TAG + 5 + x.lines.length * LH;
    }
  }
  // across: every item is drawn towards the middle of its neighbours without touching the next one
  const c = (x) => x.x + x.w / 2, item = new Map(rows.flat().map((x) => [x.id, x]));
  for (const r of rows) { let x0 = (room - r.reduce((s, x, i) => s + x.w + (i ? sep(r[i - 1], x) : 0), 0)) / 2; r.forEach((x, i) => { x0 += i ? sep(r[i - 1], x) : 0; x.x = x0; x0 += x.w; }); }
  for (let k = 0; k < 40; k++) for (const r of k % 2 ? [...rows].reverse() : rows) {
    const want = r.map((x) => { const ns = [...near.get(x.id).up, ...near.get(x.id).down].map((y) => c(item.get(y))); return (ns.length ? ns.reduce((s, y) => s + y, 0) / ns.length : room / 2) - x.w / 2; }), n = r.length, L = [], R = [], after = Array(n).fill(0), before = Array(n).fill(0);
    for (let i = n - 2; i >= 0; i--) after[i] = after[i + 1] + r[i + 1].w + sep(r[i], r[i + 1]); for (let i = 1; i < n; i++) before[i] = before[i - 1] + r[i - 1].w + sep(r[i - 1], r[i]);
    for (let i = 0; i < n; i++) L[i] = Math.min(Math.max(want[i], 1, i ? L[i - 1] + r[i - 1].w + sep(r[i - 1], r[i]) : 1), room - 1 - r[i].w - after[i]);
    for (let i = n - 1; i >= 0; i--) R[i] = Math.max(Math.min(want[i], i < n - 1 ? R[i + 1] - r[i].w - sep(r[i], r[i + 1]) : room - 1 - r[i].w), 1 + before[i]);
    r.forEach((x, i) => { x.x = (L[i] + R[i]) / 2; });
  }
  const lo = Math.min(...rows.flat().map((x) => x.x)), hi = Math.max(...rows.flat().map((x) => x.x + x.w)); for (const x of rows.flat()) x.x += (room - hi - lo) / 2;
  let y = back.some((l) => !at.get(l.to) && rows[0].filter((x) => x.box).length > 1) ? 18 : 1; for (const r of rows) { const h = Math.max(...r.map((x) => x.h)); for (const x of r) { x.y = y + (x.box ? (h - x.h) / 2 : 0); if (!x.box) x.h = h; } r.top = y; r.bottom = y + h; y += h + gapY; } const H = y - gapY + 1;
  // lines leave below a box and arrive above the next, side by side in the order of where they go
  const ports = (side) => { const m = new Map(); for (const x of rows.flat()) { const ps = paths.flatMap((p) => p.stops.flatMap((s, i) => { const o = side === "out" ? p.stops[i + 1] : p.stops[i - 1]; return s === x.id && o ? [[p, item.get(o)]] : []; })).sort((a, b) => c(a[1]) - c(b[1])), step = Math.min(20, (x.w * 0.62) / Math.max(1, ps.length)); ps.forEach(([p, o], i) => { let px = c(x) + (i - (ps.length - 1) / 2) * step; if (ps.length === 1 && x.box) px = Math.min(Math.max(c(o), x.x + x.w * 0.25), x.x + x.w * 0.75); m.set(`${p.stops.join()}|${x.id}`, px); }); } return m; }, outs = ports("out"), ins = ports("in"), F = (n) => +n.toFixed(1);
  const line = ({ l, stops }) => {
    let d = "", mid = null; for (let i = 1; i < stops.length; i++) { const a = item.get(stops[i - 1]), b = item.get(stops[i]), k = stops.join(), x1 = a.box ? outs.get(`${k}|${a.id}`) : c(a), y1 = a.box ? a.y + a.h : a.y + a.h, x2 = b.box ? ins.get(`${k}|${b.id}`) : c(b), y2 = b.box ? b.y - (l.how === "down" ? 3 : 7) : b.y, m = (y1 + y2) / 2; d += `${i === 1 ? `M${F(x1)} ${F(y1)}` : `L${F(x1)} ${F(y1)}`}C${F(x1)} ${F(m)} ${F(x2)} ${F(m)} ${F(x2)} ${F(y2)}`; if (i === stops.length - 1) mid = [(x1 + x2) / 2, (y1 + y2) / 2]; }
    return [d, mid];
  };
  // a line of feedback leaves below its box, climbs in the margin on the right and comes in from the side; where another box stands in the way it comes in from above
  const loop = (l, i) => { const a = item.get(l.from), b = item.get(l.to), X = room + 8 + 16 * i, y1 = rows[at.get(l.from)].bottom + 7 + 3 * i, x1 = a.x + a.w * 0.86, end = l.how === "down" ? 3 : 7, row = rows[at.get(l.to)], hidden = row.some((x) => x.box && x.x > b.x), top = Math.max(1, row.top - gapY * 0.42 - 3 * i), x2 = b.x + b.w * 0.86 - 9 * i, from = `M${F(x1)} ${F(a.y + a.h)}V${F(y1)}H${F(X)}`; return hidden ? [`${from}V${F(top)}H${F(x2)}V${F(b.y - end)}`, [X, (y1 + top) / 2]] : [`${from}V${F(b.y + b.h * 0.5 + 5 * i)}H${F(b.x + b.w + end)}`, [X, (y1 + b.y + b.h / 2) / 2]]; };
  const sign = { up: "+", down: "−", maybe: "?" }, one = (l, [d, mid]) => `<path class="l ${l.how}${l.back ? " back" : ""}" d="${d}" marker-end="url(#${uid}-${l.how === "down" ? "t" : "a"})"/>${sign[l.how] ? `<g class="k ${l.how}"><circle cx="${F(mid[0])}" cy="${F(mid[1])}" r="7"/><text x="${F(mid[0])}" y="${F(mid[1] + 4)}">${sign[l.how]}</text></g>` : ""}`;
  const extra = back.length ? 9 : 0, box = (x) => { const n = x.box; let ty = x.y + PAD * 0.85 + TAG; const tx = F(x.x + PAD); return `<g class="b ${n.role}${n.guess ? " guess" : ""}"><rect x="${F(x.x)}" y="${F(x.y)}" width="${F(x.w)}" height="${F(x.h)}" rx="7"/><text class="tag" x="${tx}" y="${F(ty)}">${esc(tagOf(n))}</text><text>${x.lines.map((ws, i) => `<tspan x="${tx}" y="${F(ty + 5 + LH * (i + 0.82))}">${esc(ws.join(" "))}</tspan>${i === x.lines.length - 1 && x.nums ? x.nums.split(", ").map((k, j) => `<tspan class="c" dx="${j ? 0 : 2}" dy="${j ? 0 : F(-size * 0.32)}">${j ? ", " : ""}<a href="#tl-${k}">${k}</a></tspan>`).join("") : ""}`).join("")}</text></g>`; };
  return `<svg class="${W > 500 ? "wide" : "slim"}" viewBox="0 0 ${F(W + extra)} ${F(H + (back.length ? 10 + 3 * back.length : 0))}" width="${F(W + extra)}" role="img" aria-label="${esc(title)}"><defs><marker id="${uid}-a" viewBox="0 0 10 10" refX="2" refY="5" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto"><path class="m" d="M0 0L10 5L0 10z"/></marker><marker id="${uid}-t" viewBox="0 0 4 14" refX="2" refY="7" markerWidth="4" markerHeight="14" markerUnits="userSpaceOnUse" orient="auto"><path class="m d" d="M0 0h3v14H0z"/></marker></defs>${paths.map((p) => one(p.l, line(p))).join("")}${back.map((l, i) => one(l, loop(l, i))).join("")}${rows.flat().filter((x) => x.box).map(box).join("")}</svg>`;
}

/** The order in which the boxes are read: row by row. */
export const readingOrder = (f) => new Map(rowsOf(f, 4).flat().map((id, i) => [id, i + 1]));
/** numbers: the reference numbers of a box; cites: the same as links for the text version. */
export function drawMechanism(f, { id, numbers, cites }) {
  const order = readingOrder(f), nodes = [...f.nodes].sort((a, b) => order.get(a.id) - order.get(b.id)), o = { numbers, order, title: `${f.title}. Nội dung bằng chữ ở ngay dưới sơ đồ.` };
  const goes = (n) => { const by = new Map(); for (const l of f.links.filter((x) => x.from === n.id)) { const k = `${l.back ? "tác động ngược, " : ""}${HOW[l.how]}`; by.set(k, [...(by.get(k) ?? []), order.get(l.to)]); } return [...by].map(([k, xs]) => `${k} ô ${xs.sort((a, b) => a - b).join(", ")}`).join("; "); };
  const used = Object.entries(rolesOf(f)).filter(([k]) => f.nodes.some((n) => n.role === k && !n.guess)), hows = ["up", "down", "maybe"].filter((k) => f.links.some((l) => l.how === k));
  return `${draw(f, { ...o, W: 700, cols: 3, size: 13.5, gapY: 34, uid: `${id}-w` })}${draw(f, { ...o, W: 334, cols: 2, size: 13, gapY: 32, uid: `${id}-s` })}<ul class="legend small">${used.map(([k, v]) => `<li class="${k}"><span class="sw" aria-hidden="true"></span>${v}</li>`).join("")}${f.nodes.some((n) => n.guess) ? '<li class="guess"><span class="sw" aria-hidden="true"></span>Giả thuyết</li>' : ""}${hows.map((k) => `<li class="h ${k}"><span class="sg" aria-hidden="true">${{ up: "+", down: "−", maybe: "?" }[k]}</span>${HOW[k]}</li>`).join("")}</ul><details class="more"><summary>Đọc sơ đồ bằng chữ</summary><ol class="said">${nodes.map((n) => { const g = goes(n); return `<li>${n.guess ? "Giả thuyết: " : ""}${esc(n.t)}${/[.!?]$/.test(n.t) ? "" : "."}${cites(n)}${g ? ` <span class="muted">(${g})</span>` : ""}</li>`; }).join("")}</ol></details>`;
}
