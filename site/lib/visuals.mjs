// Pictures, charts, flowcharts and tables inside an article: each stands beside the statements it illustrates, is numbered in reading order and is listed.
// Where each one belongs is decided in the source (data/visuals.json); here it is only drawn.
import { closeSync, existsSync, openSync, readSync } from "node:fs";
import path from "node:path";
import { docPath } from "./data.mjs";
import { esc } from "./html.mjs";
import { TYPE_VI } from "./parts.mjs";

export const visualAnchor = (id) => `hinh-${id}`;
/** Width and height of a WebP file, from its first bytes: the page keeps the place of a picture free before it arrives. */
export function webpSize(file) {
  if (!existsSync(file)) return null; const b = Buffer.alloc(32), f = openSync(file, "r"); readSync(f, b, 0, 32, 0); closeSync(f); const kind = b.toString("latin1", 12, 16);
  if (kind === "VP8 ") return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (kind === "VP8L") { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; }
  return kind === "VP8X" ? [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1] : null;
}
/** "Hình 3": the number is filled in when the whole article is put together. */
export const tag = (id) => `{{so:${id}}}`;
export const pointer = (id) => ` <a class="figref" href="#${id}">(${tag(id)})</a>`;
/** Gives every figure its number in the order in which the reader meets it. Returns the finished HTML and the list of figures. */
export function number(html, titles, group = () => null) {
  const count = {}, label = new Map(), list = [];
  for (const m of html.matchAll(/<figure class="[^"]*" id="([^"]+)" data-kind="([A-Z]+)"/g)) { count[m[2]] = (count[m[2]] ?? 0) + 1; label.set(m[1], `${TYPE_VI[m[2]]} ${count[m[2]]}`); list.push({ id: m[1], type: m[2], label: `${TYPE_VI[m[2]]} ${count[m[2]]}`, title: titles.get(m[1]), group: group(m[1]) ?? (m[2] === "TABLE" ? "TABLE" : null) }); }
  return { html: html.replace(/\{\{so:([^}]+)\}\}/g, (_, id) => label.get(id) ?? "Hình"), list };
}

/** A photograph, scan or drawing from an article whose licence allows it to be shown here. */
export function drawPicture(v, { data, S, images }) {
  const id = visualAnchor(v.visual_id.split("/")[1]), l = data.license.get(v.license), d = v.sources?.[0] ? data.doc.get(v.sources[0]) : null, record = data.image.get(v.image), src = S.url(`/hinh/${v.image}.webp`), big = existsSync(path.join(images, `${v.image}.lon.webp`)) ? S.url(`/hinh/${v.image}.lon.webp`) : src, size = webpSize(path.join(images, `${v.image}.webp`)), k = size ? Math.min(1, 432 / size[1]) : 1, dim = size ? ` width="${Math.round(size[0] * k)}" height="${Math.round(size[1] * k)}"` : ""; // the size it is shown at, so that nothing moves when it arrives
  const alt = esc(`${v.title}. ${v.caption}`), shown = record?.sensitive ? `<button type="button" class="btn btn-sm" data-reveal="${src}" data-full="${big}" data-alt="${alt}">Hình nhạy cảm, bấm để xem</button>` : `<a class="zoom" href="${big}" data-view="${id}"><img loading="lazy" decoding="async" src="${src}"${dim} alt="${alt}"></a>`;
  const rights = v.license === "US-PUBLIC-DOMAIN" ? "phạm vi công cộng" : `giấy phép ${v.license_url || l?.url ? S.out(v.license_url ?? l.url, esc(v.license)) : esc(v.license)}`;
  return `<figure class="fig" id="${id}" data-kind="IMAGE"><div class="pic">${shown}</div><figcaption><p><strong>${tag(id)}.</strong> <span class="strong">${esc(v.title)}.</span> ${esc(v.caption)}</p><p class="small muted">Nguồn: ${esc(v.author)}${v.year ? `, ${esc(v.year)}` : ""}${d ? `, ${S.a(docPath(data, d), "tài liệu gốc")}` : ""}, ${rights}. ${S.out(v.source_url, "Trang có hình")}. ${S.a(`/hinh-anh/?id=${v.image}`, "Chú thích gốc")}. Chú thích tiếng Việt chưa có bác sĩ duyệt.</p></figcaption></figure>`;
}
/** Horizontal bars drawn as SVG: one hue, the number at the end of its bar, so the chart reads as a table too. A range shows its lower part solid and the rest light. */
export function drawBars(f, cites) {
  const n = (x) => Number(x.replace(",", ".")), ends = f.bars.map((b) => b.v.split("–").map(n)), top = f.unit === "%" ? (Math.max(...ends.flat()) > 50 ? 100 : Math.max(10, Math.ceil(Math.max(...ends.flat()) / 10) * 10)) : Math.max(...ends.flat()) * 1.05, w = (x) => `${+((x / top) * 100).toFixed(2)}%`;
  return `<ul class="bars">${f.bars.map((b, i) => { const [lo, hi] = ends[i]; return `<li><span class="lab">${esc(b.t)}</span><svg aria-hidden="true" focusable="false" height="14" width="100%"><rect class="track" width="100%" height="14" rx="3"/>${hi ? `<rect class="soft" width="${w(hi)}" height="14" rx="3"/>` : ""}<rect class="fill" width="${w(lo)}" height="14" rx="3"/></svg><span class="val">${esc(b.v)}${f.unit === "%" ? "" : " "}${esc(f.unit)}</span></li>`; }).join("")}</ul>${cites}`;
}
