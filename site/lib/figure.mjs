// Flowcharts and protocol tables, drawn as plain HTML at build time: no library, readable on a phone, by a screen reader and in print.
// A box says only what the checked statements it names say; the numbers after it lead to the list of references.
import { docPath, isDisease, topicPath } from "./data.mjs";
import { cls, day, esc } from "./html.mjs";
import { drawMechanism } from "./mechanism.mjs";
import { figureKeys, visualType } from "./parts.mjs";
import { drawBars, tag, visualAnchor } from "./visuals.mjs";

export const figureAnchor = (f) => visualAnchor(f.id);
/** A cell in which the source says nothing: a dash without a source, and no line of its own where the table is read as a list on a phone. */
const blank = (cell) => cell.length === 1 && cell[0].t === "–";
export const figureTexts = (f) => { const out = [], walk = (xs) => { for (const s of xs) { if (s.t) out.push(s.t); for (const i of s.list ?? []) out.push(i.t); for (const b of s.if ?? []) { out.push(b.a); walk(b.then); } } }; walk(f.flow ?? []); for (const r of f.rows ?? []) for (const c of r) for (const i of c) out.push(i.t); for (const b of f.bars ?? []) out.push(`${b.t} ${b.v}${f.unit}`); for (const n of f.nodes ?? []) out.push(n.t); return out; };

/** Whose guidance the figure follows, in the order in which it counts for a doctor in Vietnam. A hospital protocol is never called national guidance.
 *  perStatement: the document of every statement in the figure. A source behind fewer than half of them is named as one of several: the figure as a whole is not its guidance. */
export function authority(docs, perStatement = docs) {
  const vn = docs.filter((d) => d.country === "VN");
  const [cls, name] = [["MOH_NATIONAL", () => "hướng dẫn của Bộ Y tế Việt Nam"], ["NATIONAL_CONSENSUS", (d) => `khuyến cáo của ${d.issuer}`], ["HOSPITAL_PROTOCOL", (d) => `phác đồ của ${d.issuer} (không phải hướng dẫn quốc gia)`]].find(([c]) => vn.some((d) => d.class === c)) ?? [];
  if (cls && perStatement.filter((d) => d.country === "VN" && d.class === cls).length * 2 < perStatement.length) return `Tổng hợp từ nhiều nguồn, trong đó có ${name(vn.find((d) => d.class === cls))}; số sau mỗi ô cho biết nguồn của ô đó.`;
  if (vn.some((d) => d.class === "MOH_NATIONAL")) return docs.every((d) => d.class === "MOH_NATIONAL") ? "Theo hướng dẫn của Bộ Y tế Việt Nam." : "Theo hướng dẫn của Bộ Y tế Việt Nam, có bổ sung từ nguồn khác; số sau mỗi ô cho biết nguồn của ô đó.";
  // a society or hospital does not stand behind a cell that rests on someone else: say so
  const more = (c) => docs.every((d) => d.class === c) ? "" : "; có bổ sung từ nguồn khác, số sau mỗi ô cho biết nguồn của ô đó";
  const society = vn.find((d) => d.class === "NATIONAL_CONSENSUS"); if (society) return `Theo khuyến cáo của ${society.issuer}${more("NATIONAL_CONSENSUS")}.`;
  const hospital = vn.find((d) => d.class === "HOSPITAL_PROTOCOL"); if (hospital) return `Theo phác đồ của ${hospital.issuer}, không phải hướng dẫn quốc gia${more("HOSPITAL_PROTOCOL")}.`;
  const local = vn.find((d) => d.type === "GUIDELINE"); if (local) return `Theo văn bản của ${local.issuer}, không phải hướng dẫn quốc gia${docs.some((d) => d.country !== "VN") ? "; có bổ sung từ nguồn khác, số sau mỗi ô cho biết nguồn của ô đó" : ""}.`;
  if (docs.some((d) => ["GUIDELINE", "CONSENSUS"].includes(d.type))) return "Theo hướng dẫn nước ngoài. Thư viện chưa có hướng dẫn trong nước cho nội dung này.";
  if (docs.some((d) => d.type === "DRUG_LABEL")) return `Theo tờ thông tin sản phẩm${docs.every((d) => d.type === "DRUG_LABEL") ? "" : " và tổng quan học thuật"}. Thư viện chưa có hướng dẫn chính thức cho nội dung này.`;
  return "Theo tổng quan học thuật. Thư viện chưa có hướng dẫn chính thức cho nội dung này.";
}

export function drawFigure(f, { data, S, byKey, mark, label, own }) {
  const id = figureAnchor(f), numbers = new Map(); let n = 0;
  const cites = (keys) => mark([...new Set((keys ?? []).map((k) => byKey(k)).filter(Boolean))]);
  // boxes are numbered in reading order, so that a jump can name its target and two doctors can speak of "box 5"
  const count = (xs) => { for (const s of xs) { if (s.go) continue; numbers.set(s, ++n); for (const b of s.if ?? []) count(b.then); } }; count(f.flow ?? []);
  const named = new Map([...numbers.keys()].filter((s) => s.id).map((s) => [s.id, s]));
  // a box of an approach to a symptom that rests on the article of one disease leads there
  const leads = (s) => { const at = [...new Set((s.c ?? []).map((k) => k.split(":")[0]))].filter((x) => x !== own).map((x) => data.topic.get(x)).filter(Boolean), t = !s.if && own && (at.find(isDisease) ?? (at.length === 1 ? at[0] : null)); return t ? `<p class="to small">${S.a(topicPath(t), `Xem bài ${esc(t.name_vi)}`)}</p>` : ""; };
  const step = (s, after) => {
    if (s.go) { const to = named.get(s.go), k = numbers.get(to); return `<li><a class="box go" href="#${id}-${k}">Chuyển tới ô ${k}</a></li>`; }
    const k = numbers.get(s), box = `<div class="${cls("box", s.if && "ask", s.tone)}" id="${id}-${k}"><span class="no" aria-hidden="true">${k}</span><p>${esc(s.t)}${cites(s.c)}</p>${s.list ? `<ul>${s.list.map((i) => `<li>${esc(i.t)}${i.c.join() === (s.c ?? []).join() ? "" : cites(i.c)}</li>`).join("")}</ul>` : ""}${leads(s)}</div>`;
    return `<li${after ? ' class="join"' : ""}>${box}${s.if ? `<ul class="fork n${Math.min(s.if.length, 5)}">${s.if.map((b) => `<li><p class="when">${esc(b.a)}</p>${flow(b.then)}</li>`).join("")}</ul>` : ""}</li>`;
  };
  const flow = (xs) => `<ol class="flow">${xs.map((s, i) => step(s, i > 0 && !!xs[i - 1].if)).join("")}</ol>`;
  const table = () => `<div class="tablewrap"><table class="table proto"><thead><tr>${f.cols.map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead><tbody>${f.rows.map((r) => `<tr>${r.map((c, i) => { const inner = c.length > 1 ? `<ul>${c.map((x) => `<li>${esc(x.t)}${cites(x.c)}</li>`).join("")}</ul>` : `${esc(c[0].t)}${cites(c[0].c)}`; return i ? (blank(c) ? `<td class="blank"><div>–</div></td>` : `<td data-l="${esc(f.cols[i])}"><div>${inner}</div></td>`) : `<th scope="row"><div>${inner}</div></th>`; }).join("")}</tr>`).join("")}</tbody></table></div>`;
  const perStatement = [...figureKeys(f)].map((k) => byKey(k)?.doc).filter(Boolean).map((x) => data.doc.get(x)), docs = [...new Set(perStatement)];
  if (!docs.length) throw new Error(`${f.title}: hình không có nguồn`);
  const src = docs.map((d) => `${S.a(docPath(data, d), esc([d.class === "MOH_NATIONAL" ? "Bộ Y tế" : (d.acronym ?? S.issuer(d)), d.number].filter(Boolean).join(" ")))}${d.year || d.updated ? ` (${d.year ?? d.updated.slice(0, 4)})` : ""}`).join("; ");
  const chart = () => drawBars(f, `<p class="small muted">Số liệu${cites([...figureKeys(f)])}</p>`);
  const mechanism = () => drawMechanism(f, { id, numbers: (x) => [...cites(x.c).matchAll(/#tl-(\d+)/g)].map((m) => m[1]), cites: (x) => cites(x.c) });
  return `<figure class="algo${f.nodes ? " mech" : ""}" id="${id}" data-kind="${visualType(f)}"><figcaption><p class="small muted"><strong class="n">${tag(id)}</strong>${f.bars ? "" : ` ${esc(label)}`}</p><h3>${esc(f.title)}</h3><p class="small muted">Áp dụng: ${esc(f.for)}</p></figcaption><div class="canvas">${f.flow ? flow(f.flow) : f.bars ? chart() : f.nodes ? mechanism() : table()}</div><div class="algofoot small muted">${f.note ? `<p>${esc(f.note)}</p>` : ""}<p>${f.nodes ? "" : `${authority(docs, perStatement)} `}Nguồn: ${src}.</p><p>${f.nodes ? "Hình minh họa cơ chế, không phải ảnh thật. Sơ đồ" : f.bars ? "Biểu đồ" : f.flow ? "Sơ đồ" : "Bảng"} do trang này dựng từ các phát biểu đã đối chiếu, chưa có bác sĩ duyệt. Cập nhật ${day(f.updated)}.</p></div></figure>`;
}
