// The gate before publication. Any problem ends with an error, and the deployment does not run.
// Usage: node scripts/validate.mjs [--data dir] [--images dir] [--dist dir] [--examples file] [--skip-dist]
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GROUPS, PARTS, figureKeys, permission, visualType } from "../site/lib/parts.mjs";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))), arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return path.resolve(i > 0 ? process.argv[i + 1] : path.join(ROOT, d)); };
const DATA = arg("data", "data"), IMAGES = arg("images", "images"), DIST = arg("dist", "dist"), DEDICATION = "Dành tặng em yêu ĐTL 🖤", MB = 1024 * 1024, LIMIT = 900 * MB, WISH = 500 * MB;
const problems = [], warnings = [], count = {}; const bad = (rule, what) => { count[rule] = (count[rule] ?? 0) + 1; if (count[rule] <= 5) problems.push(`${rule}: ${what}`); };
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (["node_modules", ".git"].includes(e.name) ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const read = (f) => JSON.parse(readFileSync(path.join(DATA, f), "utf8")), list = (d) => readdirSync(path.join(DATA, d)).filter((f) => f.endsWith(".json")).map((f) => read(`${d}/${f}`));

// ------------------------------------------------------------ 1. the data set is complete and unchanged since the export
const manifest = read("manifest.json"), known = new Set(manifest.files.map((f) => f.path));
for (const f of manifest.files) { const p = path.join(DATA, f.path); if (!existsSync(p)) { bad("tệp thiếu", f.path); continue; } const b = readFileSync(p); if (createHash("sha256").update(b).digest("hex") !== f.sha256) bad("tệp khác bản xuất", f.path); }
for (const p of walk(DATA).map((p) => path.relative(DATA, p))) if (p !== "manifest.json" && !known.has(p)) bad("tệp lạ trong data", p);
if (!/^\d{4}-\d{2}-\d{2}$/.test(manifest.generated)) bad("manifest", "thiếu ngày xuất");

// ------------------------------------------------------------ 2. records, identifiers, rights
const licenses = new Map(read("licenses.json").map((l) => [l.code, l])), docs = list("documents").flat(), doc = new Map(), topics = list("topics"), drugs = list("drugs"), rare = list("rare").flat(), images = read("images.json"), values = read("reference-values.json"), calculators = read("calculators.json"), guides = list("guidelines"), specialties = new Set(read("specialties.json").map((s) => s.slug));
const unique = (what, xs) => { const seen = new Set(); for (const x of xs) { if (!x || seen.has(x)) bad("mã trùng hoặc trống", `${what} ${x}`); seen.add(x); } return seen; };
unique("tài liệu", docs.map((d) => d.id)); const slugs = unique("chủ đề", topics.map((t) => t.slug)); unique("thuốc", drugs.map((d) => d.slug)); unique("bệnh hiếm", rare.map((r) => r.slug)); unique("hình", images.map((i) => i.id)); unique("phát biểu", [...topics, ...drugs].flatMap((t) => (t.claims ?? []).map((c) => c.key))); unique("dòng liều", drugs.flatMap((d) => (d.doses ?? []).map((x) => x.key))); unique("giá trị", values.map((v) => v.key));
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/; for (const x of [...docs.map((d) => d.id), ...slugs, ...drugs.map((d) => d.slug), ...rare.map((r) => r.slug)]) if (!ID.test(x)) bad("mã không hợp lệ", x);
const INTERNAL = ["license_basis", "checksum", "storage_path", "passage_id", "version_id", "created_at", "embedding", "reviewed_by", "current_version_id"];
for (const d of docs) {
  doc.set(d.id, d); const l = licenses.get(d.license);
  if (!l) { bad("tài liệu không có quy tắc quyền", `${d.id} (${d.license})`); continue; }
  if (d.rights !== l.class) bad("sai phân loại quyền", d.id);
  if (d.abstract && !l.abstract) bad("tóm tắt của nguồn giữ bản quyền", d.id);
  if (!d.title || !d.type) bad("tài liệu thiếu tên hoặc loại", d.id);
  if (!/^https?:\/\//.test(d.url ?? "") && !d.pmid && !d.doi) bad("tài liệu không truy được nguồn", d.id);
  if (d.validity === "WITHDRAWN") bad("văn bản đã bị rút", d.id);
  if (d.doi && !/^10\.\d{4,9}\//.test(d.doi)) bad("DOI sai dạng", `${d.id} ${d.doi}`); if (d.pmid && !/^\d{1,9}$/.test(d.pmid)) bad("PMID sai dạng", d.id);
  for (const k of INTERNAL) if (k in d) bad("trường nội bộ", `${d.id}.${k}`);
}
const cited = (what, x) => { const d = doc.get(x.doc); if (!d) return bad("trích dẫn không có tài liệu", `${what} → ${x.doc}`); if (["SUPERSEDED", "WITHDRAWN"].includes(d.validity) || d.retracted) bad("trích dẫn văn bản đã bị thay hoặc rút", `${what} → ${x.doc}`); if (x.quote && !licenses.get(d.license)?.quote) bad("đăng câu gốc của nguồn giữ bản quyền", `${what} → ${x.doc}`); if (x.quote && x.quote.length > 1500) bad("câu trích quá dài", what); if (!x.quote && licenses.get(d.license)?.quote && d.license !== "WHO-GROWTH") bad("mất câu gốc", what); };
for (const t of [...topics, ...drugs]) for (const c of t.claims ?? []) { cited(c.key, c); if (!c.text) bad("phát biểu trống", c.key); if (!c.locator) bad("phát biểu thiếu vị trí trong nguồn", c.key); if (c.status === "REVIEWED" && !c.reviewer) bad("ghi đã duyệt mà không có người duyệt", c.key); }
for (const t of topics) for (const s of t.specialties ?? []) if (!specialties.has(s)) bad("chuyên khoa không có", `${t.slug} → ${s}`);
const BASIS = new Set(["PER_DOSE", "PER_DAY", "FIXED_PER_DOSE", "FIXED_PER_DAY", "PER_MINUTE", "PER_HOUR"]);
for (const d of drugs) for (const x of d.doses ?? []) { cited(x.key, x); if (!BASIS.has(x.basis) || !(x.low > 0) || !(x.high >= x.low) || !x.unit || !x.route || !x.age || !x.max_note) bad("dòng liều thiếu dữ kiện", x.key); }
for (const v of values) { cited(v.key, v); if (v.low === undefined && v.high === undefined && v.median === undefined && !v.comparator) bad("giá trị tham chiếu trống", v.key); if (v.low !== undefined && v.high !== undefined && v.low > v.high) bad("giá trị tham chiếu ngược", v.key); }
for (const g of guides) { const d = doc.get(g.id); if (!d || !licenses.get(d.license)?.text) bad("toàn văn của nguồn giữ bản quyền", g.id); for (const p of g.parts) for (const b of p.blocks) if (b.k === "t" && (!b.rows.length || b.rows.some((r) => !Array.isArray(r)))) bad("bảng hỏng", `${g.id} phần ${p.n}`); }
for (const c of calculators) for (const s of c.sources) if (s.quote && !licenses.get(doc.get(s.doc)?.license)?.quote) bad("đăng câu gốc của nguồn giữ bản quyền", c.slug);
for (const i of images) { const l = licenses.get(i.license); if (!l) bad("hình không có quy tắc quyền", i.id); if (i.hosted && !l?.figure) bad("đăng hình không được phép", i.id); if (!i.page || !(i.author || i.institution || i.source)) bad("hình thiếu ghi công", i.id); for (const t of i.topics ?? []) if (!slugs.has(t)) bad("hình gắn chủ đề không có", i.id); }
for (const [k, n] of Object.entries({ topics: topics.length, drugs: drugs.length, documents: docs.length, rare_diseases: rare.length, images: images.length, reference_values: values.length, statements: [...topics, ...drugs].reduce((a, t) => a + (t.claims?.length ?? 0), 0), doses: drugs.reduce((a, d) => a + (d.doses?.length ?? 0), 0) })) if (manifest.counts[k] !== n) bad("số bản ghi lệch manifest", `${k}: ${n} ≠ ${manifest.counts[k]}`);

// ------------------------------------------------------------ 2b. the articles: an order of statements that exist, references that can be found, one vocabulary
for (const t of topics) { const have = new Map((t.claims ?? []).map((c) => [c.key, c.section])); for (const [s, ps] of Object.entries(t.article ?? {})) for (const k of ps.flat()) if (have.get(k) !== s) bad("bài xếp câu không có hoặc sai mục", `${t.slug} → ${k}`); }
const quoted = new Set([...topics, ...drugs].flatMap((t) => (t.claims ?? []).map((c) => c.doc))); const undated = [...quoted].filter((id) => { const d = doc.get(id); return d && !d.year && !d.updated; }); if (undated.length) warnings.push(`${undated.length} tài liệu được trích dẫn không ghi năm: ${undated.slice(0, 5).join(", ")}`);
const glossary = read("glossary.json"); if (!glossary.length) bad("từ điển thuật ngữ trống", "glossary.json"); unique("thuật ngữ", glossary.map((g) => g.vi)); for (const g of glossary) if (!g.vi || !g.en || !g.field) bad("thuật ngữ thiếu tên Việt, tên Anh hoặc lĩnh vực", g.vi ?? g.en);

// ------------------------------------------------------------ 2c. flowcharts and tables: every box rests on a published statement and says no number that is not in it
const said = new Map([...topics, ...drugs].flatMap((t) => (t.claims ?? []).map((c) => [c.key, c]))), KINDS = read("labels.json").figure_kind ?? {}, flat = (s) => s.normalize("NFC").replace(/(?<![\d.,])(\d{1,3})[ \u00a0\u202f](?=\d{3}(?!\d))/g, "$1"), nums = (s) => (flat(s).match(/\d+(?:[.,]\d+)*/g) ?? []).map((x) => x.replace(",", "."));
let drawings = 0, boxes = 0;
for (const t of topics) { const ids = new Set(); for (const f of t.figures ?? []) {
  const at = `${t.slug}/${f.id}`, targets = new Set(), jumps = []; drawings++; if (ids.has(f.id)) bad("hai lưu đồ cùng tên", at); ids.add(f.id); if (!KINDS[f.kind] || !f.title || !f.for || !/^\d{4}-\d{2}-\d{2}$/.test(f.updated ?? "")) bad("lưu đồ thiếu loại, tên, đối tượng hoặc ngày", at);
  const piece = (text, keys, own = true) => { boxes++; const cs = (keys ?? []).map((k) => said.get(k)); if (own && !cs.length) bad("ô lưu đồ không có nguồn", `${at}: ${text}`); if (cs.some((c) => !c)) return bad("ô lưu đồ dựa vào phát biểu không có", `${at}: ${text}`); const have = new Set(cs.flatMap((c) => nums(c.text))); for (const n of nums(text)) if (!have.has(n)) bad("số trong lưu đồ không có trong phát biểu", `${at}: ${n} (${text})`); };
  const walk = (xs) => xs.forEach((s) => { if (s.go) return void jumps.push(s.go); if (s.id) targets.add(s.id); piece(s.t, s.c); for (const i of s.list ?? []) piece(i.t, i.c); if (s.if && s.if.length < 2) bad("câu hỏi trong lưu đồ chỉ có một nhánh", at); for (const b of s.if ?? []) { piece(b.a, [...(b.c ?? []), ...(s.c ?? [])]); if (!b.then?.length) bad("nhánh lưu đồ trống", `${at}: ${b.a}`); else walk(b.then); } });
  if (f.flow) walk(f.flow); else if (f.rows?.length) for (const r of f.rows) { if (r.length !== f.cols.length) bad("bảng phác đồ lệch cột", at); for (const c of r) for (const i of c) piece(i.t, i.c); } else if (f.bars?.length > 2 && f.unit) for (const b of f.bars) piece(`${b.t}: ${b.v} ${f.unit}`, b.c); else if (f.nodes?.length > 4 && f.links?.length > 3) { const ids = new Set(f.nodes.map((n) => n.id)); for (const n of f.nodes) { piece(n.t, n.c); if (!f.links.some((l) => l.from === n.id || l.to === n.id)) bad("ô của sơ đồ cơ chế đứng rời", `${at}: ${n.t}`); } for (const l of f.links) if (!ids.has(l.from) || !ids.has(l.to)) bad("mũi tên của sơ đồ cơ chế trỏ vào chỗ trống", at); } else bad("lưu đồ trống", at);
  for (const j of jumps) if (!targets.has(j)) bad("lưu đồ chuyển tới ô không có", `${at} → ${j}`);
} }
if ((manifest.counts.figures ?? 0) !== drawings) bad("số bản ghi lệch manifest", `lưu đồ: ${drawings} ≠ ${manifest.counts.figures}`); if (manifest.counts.figures_withheld) warnings.push(`${manifest.counts.figures_withheld} lưu đồ bị giữ lại vì phát biểu mà nó dựa vào không còn được đăng`);

// ------------------------------------------------------------ 2d. what stands beside the text: every figure belongs to an article, to a heading of it, and to a source; every picture may be shown
const visuals = read("visuals.json"), bySlug = new Map(topics.map((t) => [t.slug, t])), byImage = new Map(images.map((i) => [i.id, i])); unique("hình trong bài", visuals.map((v) => v.visual_id));
const seenVisual = new Set(visuals.map((v) => v.visual_id)); for (const t of topics) for (const f of t.figures ?? []) if (!seenVisual.has(`${t.slug}/${f.id}`)) bad("lưu đồ không có trong danh mục hình", `${t.slug}/${f.id}`);
for (const v of visuals) {
  const t = bySlug.get(v.article_id), at = v.visual_id; if (!t) { bad("hình gắn bài không có", `${at} → ${v.article_id}`); continue; } if (!at.startsWith(`${v.article_id}/`)) bad("mã hình không khớp bài", at);
  const have = new Set((t.claims ?? []).map((c) => c.section)), part = PARTS.find(([id]) => id === v.section_id); if (!(part ? v.type !== "IMAGE" || part[2].some((k) => have.has(k)) : have.has(v.section_id) && PARTS.some(([, , ks]) => ks.includes(v.section_id)))) bad("hình gắn mục không có", `${at} → ${v.section_id}`);
  if (v.after && !(t.claims ?? []).some((c) => c.key === v.after && c.section === v.section_id)) bad("hình đứng cạnh câu không có", `${at} → ${v.after}`);
  if (!v.title || !v.type || !/^\d{4}-\d{2}-\d{2}$/.test(v.updated ?? "")) bad("hình thiếu tên, loại hoặc ngày", at); for (const d of v.sources ?? []) if (!doc.has(d)) bad("hình dẫn tài liệu không có", `${at} → ${d}`);
  for (const k of ["figure_id", "specialty_ids", "image_type", "title", "alt_text", "clinical_relevance", "review_status", "permission_status", "attribution_text"]) if (!v[k] || (Array.isArray(v[k]) && !v[k].length)) bad("hình thiếu thông tin", `${at}: ${k}`);
  if (!GROUPS[v.image_type]) bad("loại hình lạ", `${at}: ${v.image_type}`); if (v.review_status !== "CLINICAL_REVIEW_PENDING") bad("hình tự nhận đã được chuyên gia duyệt", at); // no clinician has signed any figure; change this rule together with the record of the review
  if (v.type === "IMAGE") for (const k of ["image_id", "source_name", "source_url", "license", "access_date", "asset"]) if (!v[k]) bad("hình thiếu thông tin", `${at}: ${k}`);
  if (v.permission_status !== (v.type === "IMAGE" ? permission(v.license ?? "") : "OWN_WORK") || v.permission_status === "UNKNOWN_LICENSE") bad("quyền dùng hình chưa xác minh", `${at}: ${v.permission_status}`);
  if (v.type === "IMAGE") { const i = byImage.get(v.image), l = licenses.get(v.license); if (!i) bad("hình không có trong thư viện", `${at} → ${v.image}`); else if (!i.hosted || !l?.figure || i.license !== v.license) bad("hình trong bài chưa rõ quyền đăng lại", `${at} (${v.license ?? "không ghi"})`); if (!v.source_url || !v.author) bad("hình không có nguồn", at); if (!v.caption) bad("hình thiếu chú thích", at); if (existsSync(IMAGES) && !existsSync(path.join(IMAGES, `${v.image}.webp`))) bad("hình trong bài thiếu tệp", `${at} → ${v.image}.webp`); }
  else { const f = (t.figures ?? []).find((x) => `${t.slug}/${x.id}` === at); if (!f) bad("danh mục có lưu đồ mà bài không có", at); else { if (visualType(f) !== v.type) bad("loại hình không khớp", at); if (!figureKeys(f).size || !v.sources?.length) bad("hình không có nguồn", at); } }
}
// ------------------------------------------------------------ 2e. shortcuts lead somewhere; calculators give the results worked out by hand
const nav = read("navigation.json"); for (const x of [...nav.common, ...nav.recent, ...Object.values(nav.tools).flat()]) if (!slugs.has(x)) bad("lối tắt dẫn tới bài không có", x); for (const x of [...nav.guidelines, ...nav.abroad]) if (!doc.has(x)) bad("lối tắt dẫn tới tài liệu không có", x);
let worked = 0; {
  const { build: bundle } = await import("esbuild"), out = await bundle({ entryPoints: [path.join(ROOT, "site/tools/calculators.ts")], bundle: true, format: "esm", write: false, logLevel: "error" }), { CALCULATORS, run } = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString("base64")}`), book = JSON.parse(readFileSync(arg("examples", "site/tools/examples.json"), "utf8")).tools, plain = (x) => x.replace(/[\u00a0\u202f]/g, " "), says = (text, want) => (/^\d/.test(want) ? new RegExp(`(?<![\\d,.])${want.replace(/[,.]/g, "\\$&")}(?![\\d,.]\\d|\\d)`).test(plain(text)) : plain(text).includes(want));
  const open = new Set(calculators.filter((c) => c.open).map((c) => c.slug)); for (const c of CALCULATORS) { if (!open.has(c.slug)) { warnings.push(`công cụ ${c.slug} chưa mở vì nguồn chưa đối chiếu được`); continue; } const ex = book[c.slug] ?? []; if (!ex.some((e) => e.value)) bad("công cụ không có ví dụ kiểm chứng", c.slug); for (const e of ex) { worked++; const r = run(c, e.in), ok = e.refuse ? !r.ok : r.ok && says(`${r.value} ${r.unit ?? ""}`, e.value) && (!e.summary || plain(r.summary).includes(e.summary)); if (!ok) bad("công cụ tính sai ví dụ chuẩn", `${c.slug} ${JSON.stringify(e.in)}: ${r.ok ? r.value : r.problems.join("; ")} ≠ ${e.value ?? "từ chối"}`); } }
}

// ------------------------------------------------------------ 3. nothing secret, nothing of the kind that must stay private
const SECRET = [[/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "khóa riêng"], [/\bgh[pousr]_[A-Za-z0-9]{30,}\b|\bgithub_pat_[A-Za-z0-9_]{40,}/, "mã GitHub"], [/\bsk-(ant-|proj-)?[A-Za-z0-9_-]{24,}/, "khóa AI"], [/\bAKIA[0-9A-Z]{16}\b/, "khóa AWS"], [/postgres(ql)?:\/\/[^\s"'<]+:[^\s"'<]+@/, "địa chỉ cơ sở dữ liệu"], [/\bxox[abpr]-[A-Za-z0-9-]{10,}/, "mã Slack"], [/\beyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\./, "mã phiên"], [/(POSTGRES_PASSWORD|PK_AI_API_KEY|NCBI_API_KEY|SESSION_SECRET)\s*[=:]\s*["']?[A-Za-z0-9]/, "biến bí mật"], [/\/home\/user\/|\/root\//, "đường dẫn máy nội bộ"]];
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}/, FORBID = /\.(pdf|docx?|xlsx?|pptx?|epub|rar|zip|7z|tar|gz|gpg|dump|sql|sqlite|db|env|pem|key|log|onnx|bin)$|(^|\/)\.env/i;
const scan = (files, root) => { for (const p of files) { const rel = path.relative(root, p); if (FORBID.test(rel)) bad("loại tệp không được đăng", rel); if (!/\.(json|html|js|mjs|ts|css|md|ya?ml|txt|svg|xml)$/.test(p)) continue; const t = readFileSync(p, "utf8"); if (rel.endsWith("validate.mjs") || rel === "package-lock.json") continue; for (const [re, name] of SECRET) { const m = t.match(re); if (m) bad(`có dấu hiệu bí mật (${name})`, `${rel}: ${m[0].slice(0, 12)}…`); } if (/^(data|site|topics|drugs|guidelines|documents|images)/.test(rel) || root === DATA) { const m = t.match(EMAIL); if (m) bad("địa chỉ thư điện tử", `${rel}: ${m[0]}`); } } };
scan(walk(DATA), DATA); if (path.dirname(DATA) === ROOT) scan(walk(ROOT).filter((p) => !p.startsWith(DATA) && !p.startsWith(DIST) && !p.startsWith(IMAGES)), ROOT);

// ------------------------------------------------------------ 4. pictures: exactly the permitted ones
if (existsSync(IMAGES)) { const may = new Set(images.filter((i) => i.hosted).map((i) => `${i.id}.webp`)), large = new Set(visuals.filter((v) => v.image && byImage.get(v.image)?.hosted).map((v) => `${v.image}.lon.webp`)), have = new Set(readdirSync(IMAGES)); for (const f of have) if (!may.has(f) && !large.has(f)) bad("tệp hình không được phép", f); const miss = [...may].filter((f) => !have.has(f)); if (miss.length > may.size * 0.02) bad("thiếu quá nhiều tệp hình", `${miss.length}/${may.size}`); else if (miss.length) warnings.push(`${miss.length} hình chưa tải được`); }

// ------------------------------------------------------------ 5. the built site
if (!process.argv.includes("--skip-dist")) {
  const files = walk(DIST), rels = new Set(files.map((f) => `/${path.relative(DIST, f)}`)), base = (JSON.parse(readFileSync(path.join(DIST, "build.json"), "utf8")), (readFileSync(path.join(DIST, "index.html"), "utf8").match(/data-base="([^"]*)"/) ?? [])[1] ?? "");
  const size = files.reduce((n, f) => n + statSync(f).size, 0); count.bytes = size; if (size > LIMIT) bad("vượt dung lượng", `${(size / MB).toFixed(0)} MB`); else if (size > WISH) warnings.push(`trang nặng ${(size / MB).toFixed(0)} MB, nên dưới 500 MB`);
  for (const f of files) if (statSync(f).size > 20 * MB) bad("tệp quá lớn", path.relative(DIST, f)); else if (FORBID.test(path.relative(DIST, f))) bad("loại tệp không được đăng", path.relative(DIST, f));
  const html = files.filter((f) => f.endsWith(".html")), ids = new Map(), links = [];
  for (const f of html) { const t = readFileSync(f, "utf8"), rel = `/${path.relative(DIST, f)}`; if (!t.includes(`>${DEDICATION}</p>`)) bad("thiếu dòng chân trang", rel); if (!/<title>[^<]{3,}<\/title>/.test(t)) bad("thiếu tên trang", rel); if (/<script(?![^>]*\ssrc=)|\son\w+="|<iframe|style="/.test(t)) bad("mã chèn trong trang", rel); for (const m of t.matchAll(/<(?:script|link rel="stylesheet"|img)[^>]*?(?:src|href)="(https?:[^"]+)"/g)) bad("tải tài nguyên từ nơi khác", `${rel}: ${m[1]}`);
    ids.set(rel, new Set([...t.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))); for (const m of t.matchAll(/\s(?:href|src)="([^"]+)"/g)) if (!/^(https?:|mailto:|data:)/.test(m[1])) links.push([rel, m[1].replaceAll("&amp;", "&")]); }
  const docIds = new Set(docs.map((d) => d.id)), pics = new Set(images.map((i) => i.id)), resolve = (from, href) => { const [p0, frag] = href.split("#"), [p, q] = p0.split("?"); let t = p === "" ? from : p.startsWith(base) ? p.slice(base.length) : null; if (t === null) return `ngoài thư mục gốc: ${href}`; if (t.endsWith("/")) t += "index.html"; t = decodeURIComponent(t); if (!rels.has(t)) return `không có ${href}`; const id = new URLSearchParams(q ?? "").get("id"); if (id && t === "/tai-lieu/index.html" && !docIds.has(id)) return `không có tài liệu ${id}`; if (id && t === "/hinh-anh/index.html" && !pics.has(id)) return `không có hình ${id}`; if (frag && t.endsWith(".html") && !ids.get(t).has(decodeURIComponent(frag))) return `không có mục #${frag} trong ${t}`; return null; };
  const done = new Set(); for (const [from, href] of links) { const k = href.startsWith("#") ? from + href : href; if (done.has(k)) continue; done.add(k); const e = resolve(from, href); if (e) bad("liên kết hỏng", `${from}: ${e}`); } count.links = done.size;
  // every statement stands on its page, and every source it rests on is in the list of references there
  const plain = (s) => s.replaceAll("&amp;", "&").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&#39;", "'"); let shown = 0;
  const listing = path.join(DIST, "luu-do/index.html"), listed = existsSync(listing) ? readFileSync(listing, "utf8") : "";
  for (const t of topics) {
    const f = ["benh", "chu-de"].map((k) => path.join(DIST, k, t.slug, "index.html")).find(existsSync); if (!f) { bad("chủ đề không có trang", t.slug); continue; }
    if (!t.claims?.length) continue; const h = readFileSync(f, "utf8"), text = plain(h), refs = (h.match(/<ol class="refs">[\s\S]*?<\/ol>/) ?? [""])[0];
    for (const c of t.claims) if (text.replaceAll("\u00a0", " ").includes(c.text.trim().replaceAll("\u00a0", " "))) shown++; else bad("phát biểu không có trên trang", c.key);
    for (const g of t.figures ?? []) if (!h.includes(`<figure class="algo${g.kind === "MECHANISM" ? " mech" : ""}" id="hinh-${g.id}" data-kind="`) || !listed.includes(`/${t.slug}/#hinh-${g.id}"`)) bad("lưu đồ không có trên trang bài hoặc trong danh mục", `${t.slug}/${g.id}`);
    const n = new Set(t.claims.map((c) => c.doc)).size, m = (refs.match(/<li id="tl-/g) ?? []).length; if (m < n) bad("danh mục tài liệu tham khảo thiếu", `${t.slug}: ${m}/${n}`);
  }
  count.shown = shown;
  // every figure of the register stands on its page, under its heading, numbered, and in the list of figures
  for (const v of visuals) {
    const f = ["benh", "chu-de"].map((k) => path.join(DIST, k, v.article_id, "index.html")).find(existsSync); if (!f) continue; const h = readFileSync(f, "utf8"), id = `hinh-${v.visual_id.split("/")[1]}`, at = h.indexOf(`id="${id}" data-kind="${v.type}"`); if (at < 0) { bad("hình không có trên trang bài", v.visual_id); continue; }
    const heads = [...h.slice(0, at).matchAll(/<(?:section class="sec part"|div) id="([^"]+)"/g)].map((m) => m[1]).filter((x) => x === v.section_id || PARTS.some(([p, , ks]) => p === x || ks.includes(x))); if (heads.at(-1) !== v.section_id) bad("hình đứng sai mục", `${v.visual_id}: ${heads.at(-1)} ≠ ${v.section_id}`);
    if (!h.includes(`<a href="#${id}">`)) bad("hình không có trong mục lục hình", v.visual_id); if (h.includes("{{so:")) bad("hình chưa được đánh số", v.visual_id);
  }
  // every entry of the index leads somewhere, and every record is in the index
  const meta = JSON.parse(readFileSync(path.join(DIST, "search/meta.json"), "utf8")), attrs = JSON.parse(readFileSync(path.join(DIST, "search/attrs.json"), "utf8")); let units = 0; const inIndex = new Set(), entryUrls = new Set();
  for (let b = 0; b * meta.block < meta.units; b++) for (const u of JSON.parse(readFileSync(path.join(DIST, `search/u/${b}.json`), "utf8"))) { units++; if (u.doc) inIndex.add(u.doc.id); const e = resolve("/index.html", base + u.u); if (e) bad("mục tìm kiếm dẫn tới chỗ trống", e); entryUrls.add(u.u.split("#")[0]); }
  if (units !== meta.units || ["cat", "src", "prior", "month", "spec", "part"].some((k) => attrs[k].length !== units)) bad("chỉ mục lệch", `${units} ≠ ${meta.units}`); for (const d of docs) if (!inIndex.has(d.id)) bad("tài liệu không có trong chỉ mục", d.id);
  for (const t of topics) if (![`/benh/${t.slug}/`, `/chu-de/${t.slug}/`].some((u) => entryUrls.has(u))) bad("chủ đề không có trong chỉ mục", t.slug); for (const d of drugs) if (!entryUrls.has(`/thuoc/${d.slug}/`)) bad("thuốc không có trong chỉ mục", d.slug);
  let postings = 0; for (let s = 0; s < meta.shards.length; s++) for (const e of Object.values(JSON.parse(readFileSync(path.join(DIST, `search/t/${s}.json`), "utf8")))) for (const l of Object.values(e)) { let u = -1; for (let i = 0; i < l.length; i += 2) { if (!(l[i] > 0)) bad("chỉ mục hỏng", `mảnh ${s}`); u += l[i]; } if (u >= units) bad("chỉ mục trỏ ra ngoài", `mảnh ${s}`); postings += l.length / 2; }
  console.log(`Trang: ${html.length} trang, ${files.length} tệp, ${(size / MB).toFixed(0)} MB; ${done.size} liên kết nội bộ; ${units} mục tìm kiếm, ${postings} vị trí; ${count.shown} phát biểu có đủ trên trang bài.`);
}
if (drawings) console.log(`Lưu đồ, bảng và biểu đồ: ${drawings}, ${boxes} ô, ô nào cũng có nguồn. Hình trong bài: ${visuals.filter((v) => v.type === "IMAGE").length}, hình nào cũng có mục, nguồn và giấy phép. Công cụ tính: ${worked} ví dụ, đúng cả.`);
console.log(`Dữ liệu ngày ${manifest.generated}: ${docs.length} tài liệu, ${topics.length} chủ đề, ${manifest.counts.statements} phát biểu, ${manifest.counts.doses} dòng liều, ${images.length} hình.`);
for (const w of warnings) console.log(`Lưu ý: ${w}`);
if (problems.length) { console.error(`\nKHÔNG ĐƯỢC ĐĂNG. ${Object.entries(count).filter(([k]) => !["bytes", "links", "shown"].includes(k)).map(([k, n]) => `${k} (${n})`).join("; ")}\n${problems.map((p) => `  - ${p}`).join("\n")}`); process.exit(1); }
console.log("Đạt mọi phép kiểm trước khi đăng.");
