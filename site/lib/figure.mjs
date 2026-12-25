// Flowcharts and protocol tables, drawn as plain HTML at build time: no library, readable on a phone, by a screen reader and in print.
// A box says only what the checked statements it names say; the numbers after it lead to the list of references.
import { docPath } from "./data.mjs";
import { cls, day, esc } from "./html.mjs";

/** Where in the article each kind stands: the heading, and whether it opens or closes it. */
export const PLACE = { APPROACH: ["chan-doan", 0], DIAGNOSIS: ["chan-doan", 0], SEVERITY: ["chan-doan", 1], EMERGENCY: ["dieu-tri", 0], TREATMENT: ["dieu-tri", 0], PROTOCOL: ["dieu-tri", 0], DRUG: ["dieu-tri", 0], MONITORING: ["dieu-tri", 1], DISCHARGE: ["dieu-tri", 1], REFERRAL: ["dieu-tri", 1] };
export const figureAnchor = (f) => `hinh-${f.id}`;
export const figureTexts = (f) => { const out = [], walk = (xs) => { for (const s of xs) { if (s.t) out.push(s.t); for (const i of s.list ?? []) out.push(i.t); for (const b of s.if ?? []) { out.push(b.a); walk(b.then); } } }; walk(f.flow ?? []); for (const r of f.rows ?? []) for (const c of r) for (const i of c) out.push(i.t); return out; };
const figureKeys = (f) => { const out = new Set(), add = (c) => (c ?? []).forEach((k) => out.add(k)), walk = (xs) => { for (const s of xs) { add(s.c); for (const i of s.list ?? []) add(i.c); for (const b of s.if ?? []) { add(b.c); walk(b.then); } } }; walk(f.flow ?? []); for (const r of f.rows ?? []) for (const c of r) for (const i of c) add(i.c); return out; };

/** Whose guidance the figure follows, in the order in which it counts for a doctor in Vietnam. A hospital protocol is never called national guidance. */
export function authority(docs) {
  const vn = docs.filter((d) => d.country === "VN");
  if (vn.some((d) => d.class === "MOH_NATIONAL")) return docs.every((d) => d.class === "MOH_NATIONAL") ? "Theo hướng dẫn của Bộ Y tế Việt Nam." : "Theo hướng dẫn của Bộ Y tế Việt Nam, có bổ sung từ nguồn khác; số sau mỗi ô cho biết nguồn của ô đó.";
  const society = vn.find((d) => d.class === "NATIONAL_CONSENSUS"); if (society) return `Theo khuyến cáo của ${society.issuer}.`;
  const hospital = vn.find((d) => d.class === "HOSPITAL_PROTOCOL"); if (hospital) return `Theo phác đồ của ${hospital.issuer}, không phải hướng dẫn quốc gia.`;
  if (docs.some((d) => ["GUIDELINE", "CONSENSUS"].includes(d.type))) return "Theo hướng dẫn nước ngoài. Thư viện chưa có hướng dẫn trong nước cho nội dung này.";
  return "Theo tổng quan học thuật. Thư viện chưa có hướng dẫn chính thức cho nội dung này.";
}

export function drawFigure(f, { data, S, byKey, mark, label }) {
  const id = figureAnchor(f), numbers = new Map(); let n = 0;
  const cites = (keys) => mark([...new Set((keys ?? []).map((k) => byKey(k)).filter(Boolean))]);
  // boxes are numbered in reading order, so that a jump can name its target and two doctors can speak of "box 5"
  const count = (xs) => { for (const s of xs) { if (s.go) continue; numbers.set(s, ++n); for (const b of s.if ?? []) count(b.then); } }; count(f.flow ?? []);
  const named = new Map([...numbers.keys()].filter((s) => s.id).map((s) => [s.id, s]));
  const step = (s, after) => {
    if (s.go) { const to = named.get(s.go), k = numbers.get(to); return `<li><a class="box go" href="#${id}-${k}">Chuyển tới ô ${k}</a></li>`; }
    const k = numbers.get(s), box = `<div class="${cls("box", s.if && "ask", s.tone)}" id="${id}-${k}"><span class="no" aria-hidden="true">${k}</span><p>${esc(s.t)}${cites(s.c)}</p>${s.list ? `<ul>${s.list.map((i) => `<li>${esc(i.t)}${i.c.join() === (s.c ?? []).join() ? "" : cites(i.c)}</li>`).join("")}</ul>` : ""}</div>`;
    return `<li${after ? ' class="join"' : ""}>${box}${s.if ? `<ul class="fork n${Math.min(s.if.length, 5)}">${s.if.map((b) => `<li><p class="when">${esc(b.a)}</p>${flow(b.then)}</li>`).join("")}</ul>` : ""}</li>`;
  };
  const flow = (xs) => `<ol class="flow">${xs.map((s, i) => step(s, i > 0 && !!xs[i - 1].if)).join("")}</ol>`;
  const table = () => `<div class="tablewrap"><table class="table proto"><thead><tr>${f.cols.map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead><tbody>${f.rows.map((r) => `<tr>${r.map((c, i) => { const inner = c.length > 1 ? `<ul>${c.map((x) => `<li>${esc(x.t)}${cites(x.c)}</li>`).join("")}</ul>` : `${esc(c[0].t)}${cites(c[0].c)}`; return i ? `<td data-l="${esc(f.cols[i])}"><div>${inner}</div></td>` : `<th scope="row"><div>${inner}</div></th>`; }).join("")}</tr>`).join("")}</tbody></table></div>`;
  const docs = [...new Set([...figureKeys(f)].map((k) => byKey(k)?.doc).filter(Boolean))].map((x) => data.doc.get(x));
  const src = docs.map((d) => `${S.a(docPath(data, d), esc([d.class === "MOH_NATIONAL" ? "Bộ Y tế" : (d.acronym ?? S.issuer(d)), d.number].filter(Boolean).join(" ")))}${d.year || d.updated ? ` (${d.year ?? d.updated.slice(0, 4)})` : ""}`).join("; ");
  return `<figure class="algo" id="${id}"><figcaption><p class="small"><span class="badge badge-accent">${esc(label)}</span></p><h3>${esc(f.title)}</h3><p class="small muted">Áp dụng: ${esc(f.for)}</p></figcaption><div class="canvas">${f.flow ? flow(f.flow) : table()}</div><div class="algofoot small muted">${f.note ? `<p>${esc(f.note)}</p>` : ""}<p>${authority(docs)} Nguồn: ${src}.</p><p>Sơ đồ do trang này dựng từ các phát biểu đã đối chiếu, chưa có bác sĩ duyệt. Cập nhật ${day(f.updated)}.</p></div></figure>`;
}
