// Full-text search over a prebuilt index that is cut into small files. A query downloads only the pieces that hold its words.
// Pure logic: the caller supplies `load(path) -> Promise<object>`, so the same code runs in the browser and in the tests.
import MiniSearch from "minisearch";
import { fold, hasAccents, near, STOP, STOP_FOLD, words } from "./text.js";

export const CATS = ["benh", "benh-hiem", "thuoc", "huong-dan", "nghien-cuu", "xet-nghiem", "dau-hieu", "chu-de", "cong-cu", "hinh-anh", "luu-do", "tiep-can", "tiem-chung"];
export const CAT_VI = { benh: "Bệnh", "benh-hiem": "Bệnh hiếm", thuoc: "Thuốc", "huong-dan": "Hướng dẫn", "nghien-cuu": "Nghiên cứu", "xet-nghiem": "Xét nghiệm, thăm dò", "dau-hieu": "Triệu chứng, dấu hiệu", "chu-de": "Chủ đề khác", "cong-cu": "Công cụ", "hinh-anh": "Hình ảnh", "luu-do": "Phác đồ, lưu đồ", "tiep-can": "Tiếp cận chẩn đoán", "tiem-chung": "Tiêm chủng" };
/** How results are laid out for the reader: what a doctor asks for, in the order in which it is usually wanted. A group may hold several kinds. */
export const GROUPS = [
  { key: "benh", vi: "Bệnh học", cats: ["benh"] }, { key: "dau-hieu", vi: "Triệu chứng và tiếp cận lâm sàng", cats: ["dau-hieu", "tiep-can"] }, { key: "thuoc", vi: "Thuốc", cats: ["thuoc"] }, { key: "luu-do", vi: "Phác đồ, lưu đồ", cats: ["luu-do"] }, { key: "huong-dan", vi: "Hướng dẫn chuyên môn", cats: ["huong-dan"] }, { key: "tiem-chung", vi: "Tiêm chủng", cats: ["tiem-chung"] }, { key: "xet-nghiem", vi: "Xét nghiệm, thăm dò", cats: ["xet-nghiem"] },
  { key: "nghien-cuu", vi: "Tài liệu nghiên cứu", cats: ["nghien-cuu"] }, { key: "benh-hiem", vi: "Bệnh hiếm", cats: ["benh-hiem"] }, { key: "cong-cu", vi: "Công cụ", cats: ["cong-cu"] }, { key: "chu-de", vi: "Chủ đề khác, thuật ngữ", cats: ["chu-de"] }, { key: "hinh-anh", vi: "Hình ảnh", cats: ["hinh-anh"] },
];
export const GROUP_OF = Object.fromEntries(GROUPS.flatMap((g) => g.cats.map((c) => [c, g.key])));
const inGroup = (want, cat) => !want || want === cat || GROUP_OF[cat] === want;
const at = (s, i) => s.charCodeAt(i) - 40;
const NAME_OPTIONS = { fields: ["n"], storeFields: ["i"], tokenize: (s) => s.split(" "), processTerm: (t) => t };

export function createEngine(load) {
  let meta, attrs, names, mini;
  const cache = new Map();
  const get = (path) => { if (!cache.has(path)) cache.set(path, load(path).catch((e) => { cache.delete(path); throw e; })); return cache.get(path); };
  const ready = async () => {
    if (!meta) { const m = await get("search/meta.json"); attrs = await get("search/attrs.json"); await nameList(); meta = m; }
    return meta;
  };
  /** Names of topics, drugs, guidelines and tools: small enough to keep whole, and used for suggestions as you type. */
  async function nameList() {
    if (names) return names;
    const rows = await get("search/names.json"), byNorm = new Map(), byFold = new Map();
    rows.forEach((r, i) => { for (const [k, t] of [r.t, ...(r.s ?? [])].entries()) { const n = words(t).join(" "), f = fold(n); const e = { i, main: k === 0, abbr: (r.a ?? []).includes(t) };
      for (const [m, key] of [[byNorm, n], [byFold, f]]) { const l = m.get(key); if (!l) m.set(key, [e]); else if (!l.some((x) => x.i === i)) l.push(e); } } });
    mini = new MiniSearch(NAME_OPTIONS);
    mini.addAll(rows.flatMap((r, i) => [r.t, ...(r.s ?? [])].map((t, k) => ({ id: `${i}:${k}`, i, n: fold(words(t).join(" ")) }))));
    return (names = { rows, byNorm, byFold });
  }

  const shardOf = (term) => { let lo = 0, hi = meta.shards.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (meta.shards[mid] <= term) lo = mid; else hi = mid - 1; } return lo; };
  const shard = (n) => get(`search/t/${n}.json`);
  const entry = async (key) => (await shard(shardOf(key)))[key];
  const prefixKeys = async (p, limit) => {
    const out = []; for (let s = shardOf(p); s < meta.shards.length && out.length < limit; s++) { const keys = Object.keys(await shard(s)); for (const k of keys) if (k.startsWith(p) && !k.includes(" ")) { out.push(k); if (out.length >= limit) break; } if (keys.length && keys.at(-1) > `${p}\uffff`) break; if (meta.shards[s + 1] && !meta.shards[s + 1].startsWith(p)) break; }
    return out;
  };
  /** Adds one list of hits to the scores of a group; a unit keeps its best hit within the group. */
  const spread = (into, list, factor) => { let u = -1; for (let i = 0; i < list.length; i += 2) { u += list[i]; const v = list[i + 1] * factor; if (v > into[u]) into[u] = v; } };
  const idf = (n) => Math.log(1 + (meta.units - n + 0.5) / (n + 0.5));
  /** accented: true when the reader typed tone marks somewhere; "only" keeps the word exactly as typed. */
  const variantsOf = (e, word, accented) => {
    if (!e) return [];
    if (accented === "only") return e[""] ? [[e[""], 1]] : [];
    const plain = fold(word), own = word === plain ? "" : word;
    if (own) return e[own] ? [[e[own], 1]] : [];
    return Object.entries(e).map(([v, list]) => [list, accented ? (v === "" ? 1 : 0.35) : 1]);
  };
  const size = (vs) => vs.reduce((n, [l]) => n + l.length / 2, 0);

  /** Finds known names inside the question, longest first. */
  function recognise(q, ws, accented) {
    const used = ws.map(() => false), found = [], raw = q.normalize("NFC").match(/[\p{L}\p{N}]+/gu) ?? [];
    for (let n = Math.min(9, ws.length); n >= 1; n--) for (let i = 0; i + n <= ws.length; i++) {
      if (used.slice(i, i + n).some(Boolean)) continue;
      const g = ws.slice(i, i + n), key = g.join(" ");
      let hit = names.byNorm.get(key) ?? (accented && g.some((w) => fold(w) !== w) ? undefined : names.byFold.get(fold(key)));
      if (!hit) continue;
      // "CAP" or "ITP" is a name; "can" or "ho" inside a sentence is an ordinary word
      hit = hit.filter((h) => !h.abbr || n > 1 || ws.length === 1 || raw[i] === raw[i]?.toUpperCase());
      if (n === 1 && ws.length > 1 && (STOP.has(key) || key.length < 3)) hit = hit.filter((h) => h.abbr && raw[i] === raw[i]?.toUpperCase());
      if (!hit.length) continue;
      for (let k = i; k < i + n; k++) used[k] = true;
      found.push({ from: i, n, rows: hit.map((h) => names.rows[h.i]), abbr: hit.every((h) => h.abbr) });
    }
    return { found, rest: ws.filter((_, i) => !used[i]), used };
  }

  /** Intent words such as "điều trị" or "chống chỉ định" point at sections of a page. */
  function intents(ws, used, accented) {
    const text = ws.map((w, i) => (used[i] ? "\u0001" : w)).join(" "), flat = fold(text), pad = (s) => ` ${s} `, out = [], taken = new Set();
    for (const f of meta.facets) for (const [cue, vi] of [...f.vi.map((x) => [x, true]), ...f.en.map((x) => [x, false])]) {
      const key = words(cue).join(" "), hit = pad(text).includes(pad(key)) || (vi && !accented && pad(flat).includes(pad(fold(key))));
      if (hit) out.push({ key, sections: f.sections });
    }
    out.sort((a, b) => b.key.length - a.key.length);
    const picked = []; for (const x of out) { const ks = x.key.split(" "); if (ks.every((k) => taken.has(fold(k)))) continue; ks.forEach((k) => taken.add(fold(k))); picked.push(x); if (picked.length === 2) break; }
    return { picked, taken };
  }

  async function search(q, o = {}) {
    await ready();
    const text = q.normalize("NFC").replace(/\s+/g, " ").trim().slice(0, 300), N = meta.units, t0 = Date.now();
    const id = identifier(text);
    if (id) { const e = await entry(id); const u = e ? e[""][0] - 1 : -1; if (u >= 0) return result([u], { q: text, words: [], took: Date.now() - t0, topics: [], counts: { [CATS[at(attrs.cat, u)]]: 1 }, exactId: true }, o); if (id[0] !== "=") return result([], { q: text, words: [], took: Date.now() - t0, topics: [], counts: {} }, o); }
    const ws = words(text), accented = hasAccents(text), scores = new Float32Array(N), hits = new Uint8Array(N), groups = [], marks = new Set();
    let must = null;
    const rec = recognise(text, ws, accented);
    for (const f of rec.found) {
      const g = new Float32Array(N), part = new Float32Array(N), topics = f.rows.filter((r) => r.k);
      for (const r of topics) { const e = await entry(`~${r.k}`); if (e) { spread(g, e[""], 6); let u = -1; for (let i = 0; i < e[""].length; i += 2) { u += e[""][i]; part[u] = 1; } } }
      const own = ws.slice(f.from, f.from + f.n);
      await phrase(g, part, own, f.abbr ? "only" : accented, topics.length ? 0.8 : 1.2, topics.length ? 0.75 : 1); own.forEach((w) => marks.add(w));
      for (const r of topics) for (const s of (r.s ?? []).slice(0, 6)) for (const w of words(s)) if (w.length > 2 && !STOP.has(w)) marks.add(w);
      groups.push({ g, part, weight: 2.4 });
    }
    const it = intents(ws, rec.used, accented);
    for (const x of it.picked) { const g = new Float32Array(N), part = new Float32Array(N); for (const s of x.sections) { const e = await entry(`§${s}`); if (e) { spread(g, e[""], 5); let u = -1; for (let i = 0; i < e[""].length; i += 2) { u += e[""][i]; part[u] = 1; } } } await phrase(g, part, x.key.split(" "), true, 0.6, 0.6); groups.push({ g, part, weight: 1.1 }); x.key.split(" ").forEach((w) => marks.add(w)); }
    const loose = rec.rest.filter((w) => !it.taken.has(fold(w)) && !(accented ? STOP.has(w) : STOP_FOLD.has(w))), corrected = [];
    for (const [i, w] of loose.entries()) {
      const g = new Float32Array(N), key = fold(w), found = variantsOf(await entry(key), w, accented); let n = size(found);
      for (const [l, f] of found) spread(g, l, idf(n) * f);
      if (w.length >= 3 && (n < 40 || i === loose.length - 1)) for (const k of await prefixKeys(key, 24)) { if (k === key) continue; const vs = variantsOf(await entry(k), k, accented).filter(() => !accented || fold(w) === w); const m = size(vs); n += m; for (const [l, f] of vs) spread(g, l, idf(Math.max(m, 20)) * f * 0.55); }
      if (!n && key.length >= 4) { const best = await closest(key); if (best) { corrected.push([w, best]); const vs = variantsOf(await entry(best), best, false); for (const [l, f] of vs) spread(g, l, idf(size(vs)) * f * 0.7); marks.add(best); } }
      groups.push({ g, weight: 1 }); marks.add(w);
    }
    // neighbouring words that stand next to each other in the text count more than the same words far apart
    const pairs = new Float32Array(N); let paired = false; const near2 = rec.found.length ? 0.2 : 0.8; // a known name already says what the question is about
    for (let i = 0; i + 1 < ws.length; i++) { if (rec.used[i] && rec.used[i + 1]) continue; const e = await entry(`${fold(ws[i])} ${fold(ws[i + 1])}`); for (const [l, f] of variantsOf(e, `${ws[i]} ${ws[i + 1]}`, accented)) { const add = new Float32Array(N); spread(add, l, idf(l.length / 2) * f); for (let u = 0; u < N; u++) pairs[u] += add[u]; paired = true; } }
    if (o.topic) { const e = await entry(`~${o.topic}`); must = new Uint8Array(N); if (e) { let u = -1; for (let i = 0; i < e[""].length; i += 2) { u += e[""][i]; must[u] = 1; } } }

    const all = groups.reduce((n, g) => n + g.weight, 0), cover = new Float32Array(N);
    for (const { g, part, weight } of groups) for (let u = 0; u < N; u++) if (g[u] > 0) { scores[u] += g[u] * weight; cover[u] += weight * (part ? part[u] : 1); hits[u]++; }
    const wantTitle = fold(ws.join(" ")), list = [], counts = {}, spec = o.specialty ? meta.specialties.indexOf(o.specialty) : -1, src = o.source ? meta.sources.findIndex((s) => s.key === o.source) : -1;
    for (let u = 0; u < N; u++) {
      if (groups.length ? !hits[u] : !must) continue;
      if (must && !must[u]) continue;
      const c = groups.length ? cover[u] / all : 1; if (c < 0.34) continue;
      if (spec >= 0 && !attrs.sets[at(attrs.spec, u)].includes(spec)) continue;
      if (src >= 0 && at(attrs.src, u) !== src) continue;
      const m = at(attrs.month, u), y = m ? meta.year0 + Math.floor((m - 1) / 12) : 0;
      if ((o.from && (!y || y < o.from)) || (o.to && (!y || y > o.to))) continue;
      const cat = CATS[at(attrs.cat, u)]; counts[cat] = (counts[cat] ?? 0) + 1;
      if (!inGroup(o.cat, cat)) continue;
      scores[u] = (scores[u] + (paired ? pairs[u] * near2 : 0)) * c * c * (at(attrs.prior, u) / 10); list.push(u);
    }
    if (o.sort === "moi") list.sort((a, b) => at(attrs.month, b) - at(attrs.month, a) || scores[b] - scores[a]); else list.sort((a, b) => scores[b] - scores[a] || a - b);
    const topics = rec.found.flatMap((f) => f.rows).filter((r, i, l) => l.indexOf(r) === i);
    // the page whose name is the question comes first, whatever the arithmetic says
    if (o.sort !== "moi") { const lead = topics.filter((r) => [r.t, ...(r.s ?? [])].some((t) => fold(words(t).join(" ")) === wantTitle)).map((r) => r.u).filter((u) => u >= 0 && list.includes(u)); for (const u of lead.reverse()) { list.splice(list.indexOf(u), 1); list.unshift(u); } }
    return result(o.sort === "moi" ? list : spreadPages(list), { q: text, words: [...marks], accented, took: Date.now() - t0, topics, counts, corrected }, o);
  }
  /** No more than four entries of one page among the first results; the others follow after the first forty. */
  function spreadPages(list) {
    const seen = new Map(), first = [], later = []; let i = 0;
    for (; i < list.length && first.length < 40; i++) { let g = list[i]; while (attrs.part[g] === "1") g--; const n = seen.get(g) ?? 0; seen.set(g, n + 1); (n < 4 ? first : later).push(list[i]); }
    return [...first, ...later, ...list.slice(i)];
  }
  /** Everything that passes the filters, newest first: used when no word is typed. */
  async function browse(o = {}) {
    await ready(); const list = [], counts = {}, spec = o.specialty ? meta.specialties.indexOf(o.specialty) : -1, src = o.source ? meta.sources.findIndex((s) => s.key === o.source) : -1;
    for (let u = 0; u < meta.units; u++) { if (at(attrs.prior, u) <= 4 || (spec >= 0 && !attrs.sets[at(attrs.spec, u)].includes(spec)) || (src >= 0 && at(attrs.src, u) !== src)) continue; const m = at(attrs.month, u), y = m ? meta.year0 + Math.floor((m - 1) / 12) : 0; if ((o.from && (!y || y < o.from)) || (o.to && (!y || y > o.to))) continue; const cat = CATS[at(attrs.cat, u)]; counts[cat] = (counts[cat] ?? 0) + 1; if (inGroup(o.cat, cat)) list.push(u); }
    list.sort((a, b) => (o.sort === "moi" ? 0 : at(attrs.prior, b) - at(attrs.prior, a)) || at(attrs.month, b) - at(attrs.month, a) || a - b);
    return result(list, { q: "", words: [], took: 0, topics: [], counts }, o);
  }
  /** Scores a name of several words. A page that lacks one of them is about something else ("tăng đường huyết" is not "hạ đường huyết"), so it earns little and counts little: `part` is the share it covers. */
  const phrase = async (g, part, ws, accented, factor, most = 1) => {
    const N = meta.units, sum = new Float32Array(N), cnt = new Uint8Array(N), pair = new Float32Array(N);
    for (const w of new Set(ws)) { const one = new Float32Array(N), vs = variantsOf(await entry(fold(w)), w, accented), n = size(vs); for (const [l, f] of vs) spread(one, l, idf(n) * f); for (let u = 0; u < N; u++) if (one[u]) { sum[u] += one[u]; cnt[u]++; } }
    for (let i = 0; i + 1 < ws.length; i++) for (const [l, f] of variantsOf(await entry(`${fold(ws[i])} ${fold(ws[i + 1])}`), `${ws[i]} ${ws[i + 1]}`, accented)) spread(pair, l, idf(l.length / 2) * f * 1.1);
    const all = new Set(ws).size; for (let u = 0; u < N; u++) { if (!cnt[u]) continue; const share = cnt[u] / all, whole = share === 1, s = (Math.max(pair[u], (sum[u] / all) * (all > 1 ? 0.75 : 1)) * factor) * (whole ? 1 : 0.25 * share); if (s > g[u]) g[u] = s; const p = whole ? most : 0.3 * share; if (p > part[u]) part[u] = p; }
  };
  const closest = async (key) => {
    const max = key.length >= 8 ? 2 : 1; let best = null, d = max + 1, n = 0;
    for (const k of Object.keys(await shard(shardOf(key)))) { if (k.includes(" ") || /^[~§#=\d]/.test(k) || k[0] !== key[0]) continue; const x = near(key, k, max); if (x > max) continue; const e = size(variantsOf(await entry(k), k, false)); if (x < d || (x === d && e > n)) { best = k; d = x; n = e; } }
    return best;
  };
  async function result(list, info, o) {
    if (o.groups) {
      // the page that is the answer stands alone; then each kind with its best entries, so that a guideline is not buried under forty studies
      const lead = info.topics?.find((r) => r.u === list[0]) ? list[0] : -1, by = new Map(), per = o.groups; const own = new Set(); if (lead >= 0) for (let u = lead + 1; attrs.part[u] === "1"; u++) own.add(u); for (const u of list) { if (u === lead || (own.has(u) && CATS[at(attrs.cat, u)] === CATS[at(attrs.cat, lead)])) continue; const k = GROUP_OF[CATS[at(attrs.cat, u)]]; if (!by.has(k)) by.set(k, []); const l = by.get(k); if (l.length < per) l.push(u); }
      const total = (g) => g.cats.reduce((n, c) => n + (info.counts[c] ?? 0), 0), vax = (g) => g.key === "tiem-chung", laid = CATS[at(attrs.cat, list[0])] === "tiem-chung" ? [...GROUPS.filter(vax), ...GROUPS.filter((g) => !vax(g))] : GROUPS; // a question about vaccines is answered by that section first
      const groups = await Promise.all(laid.filter((g) => by.has(g.key)).map(async (g) => ({ ...g, total: total(g), items: await Promise.all(by.get(g.key).map(unit)) })));
      return { ...info, total: list.length, page: 1, pages: 1, best: lead >= 0 ? { ...(await unit(lead)), parts: (await Promise.all([...own].filter((u) => CATS[at(attrs.cat, u)] === CATS[at(attrs.cat, lead)]).map(unit))).map((x) => ({ u: x.u, t: x.t.split(": ").at(-1) })) } : null, groups, items: [] };
    }
    const size = o.size ?? 20, page = Math.max(1, o.page ?? 1), part = list.slice((page - 1) * size, page * size);
    return { ...info, total: list.length, page, pages: Math.max(1, Math.ceil(list.length / size)), items: await Promise.all(part.map(unit)) };
  }
  const unit = async (u) => ({ u, cat: CATS[at(attrs.cat, u)], ...(await get(`search/u/${Math.floor(u / meta.block)}.json`))[u % meta.block] });

  async function suggest(q, limit = 8) {
    const ns = await nameList(), ws = words(q); if (!ws.length) return [];
    const typed = ws.join(" "), flat = fold(typed), accented = hasAccents(q), best = new Map();
    for (const r of mini.search(flat, { prefix: true, combineWith: "AND", fuzzy: (t) => (t.length > 5 ? 0.18 : false), maxFuzzy: 1 })) {
      const row = ns.rows[r.i], all = [row.t, ...(row.s ?? [])], k = Number(r.id.split(":")[1]), n = words(all[k]).join(" "); let s = r.score;
      if (fold(n) === flat) s += 60; else if (fold(n).startsWith(flat)) s += 25; if (k === 0) s += 6; s += row.w ?? 0;
      if (accented && !n.startsWith(typed)) s *= n.includes(typed) ? 0.8 : fold(n) === n ? 0.7 : 0.08; // typed "sỏi": measles ("sởi") must not lead
      if (s > (best.get(r.i)?.s ?? -1)) best.set(r.i, { s, via: k === 0 ? null : all[k] });
    }
    return [...best].sort((a, b) => b[1].s - a[1].s).slice(0, limit).map(([i, b]) => ({ ...ns.rows[i], via: b.via }));
  }
  /** The record of one document, by its public identifier. */
  async function document(id) { await ready(); const e = await entry(`#${id}`); return e ? unit(e[""][0] - 1) : null; }
  return { search, browse, suggest, document, ready, names: nameList, meta: () => meta };
}

/** PMID, DOI and trial numbers are looked up, not searched. */
export function identifier(q) {
  const s = q.trim(); let m;
  if ((m = s.match(/^(?:pmid:?\s*)(\d{1,9})$/i) ?? s.match(/^(\d{6,9})$/) ?? s.match(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d+)/i))) return `#pmid-${m[1]}`;
  if ((m = s.match(/\bNCT\d{8}\b/i))) return `#nct-${m[0].toLowerCase()}`;
  if ((m = s.match(/\b10\.\d{4,9}\/[^\s"<>]+/))) return `=${m[0].replace(/[.,;)]+$/, "").toLowerCase()}`;
  return null;
}
