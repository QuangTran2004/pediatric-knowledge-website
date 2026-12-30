// data/ + images/ -> dist/. Usage: node site/build.mjs [--data dir] [--images dir] [--out dir] [--only /benh/viem-phoi/,/thuoc/] (redraws those pages in a dist/ built before, for work on the design); BASE_PATH and SITE_ORIGIN come from GitHub Pages.
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build as bundle } from "esbuild";
import { loadData } from "./lib/data.mjs";
import { buildIndex } from "./lib/index-build.mjs";
import { buildPages } from "./lib/pages.mjs";
import { VAX_TOOLS } from "./lib/immunization.mjs";
import { READINGS } from "./lib/reasoning.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.dirname(HERE), arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return path.resolve(i > 0 ? process.argv[i + 1] : d); };
const DATA = arg("data", path.join(ROOT, "data")), IMAGES = arg("images", path.join(ROOT, "images")), OUT = arg("out", path.join(ROOT, "dist"));
const t0 = Date.now(), step = (m) => console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(5)}s  ${m}`), sha = (b) => createHash("sha256").update(b).digest("hex").slice(0, 10);
/** "3 000 µg" must never break after the 3 at the end of a line: inside the text of a page, the space between thousands does not break. */
const whole = (html) => html.replace(/<(script|style)\b[\s\S]*?<\/\1>|>[^<]+/g, (m) => (m[0] === ">" ? m.replace(/(\d) (?=\d{3}(?!\d))/g, "$1\u00a0") : m));
const write = (p, body) => { const f = path.join(OUT, p); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, p.endsWith(".html") ? whole(body) : body); };
const some = process.argv.includes("--only") ? new Set(process.argv[process.argv.indexOf("--only") + 1].split(",")) : null;
if (!some) rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });

const data = loadData(DATA); step(`đọc ${data.documents.length} tài liệu, ${data.topics.length} chủ đề`);
// the calculators describe themselves; their list becomes pages and search entries
const tmp = path.join(OUT, ".tools.mjs"); await bundle({ entryPoints: [path.join(HERE, "tools/calculators.ts")], bundle: true, format: "esm", outfile: tmp, logLevel: "error" });
const { CALCULATORS } = await import(pathToFileURL(tmp).href); rmSync(tmp);
const openTools = new Set(data.calculators.filter((c) => c.open).map((c) => c.slug)); // a formula without a checked source stays closed
const tools = [{ slug: "lieu-thuoc", name: "Tính liều thuốc theo cân nặng và tuổi", purpose: "Chọn thuốc, nhập cân nặng và tuổi; chỉ tính dòng liều trẻ em có nguồn, đúng nhóm tuổi.", words: "liều thuốc trẻ em mg/kg dose calculator tính liều" }, { slug: "tang-truong", name: "Đánh giá tăng trưởng theo WHO", purpose: "Z-score và bách phân vị cân nặng, chiều cao, BMI, vòng đầu, 0–19 tuổi.", words: "biểu đồ tăng trưởng suy dinh dưỡng béo phì z-score growth chart percentile BMI" }, ...CALCULATORS.filter((c) => openTools.has(c.slug)).map(({ slug, name, purpose, version, population, ageRange, formula, limitations }) => ({ slug, name, purpose, version, population, ageRange, formula, limitations })), ...(data.immunization ? VAX_TOOLS.map((t) => ({ ...t, vax: true })) : []), ...READINGS.filter((r) => data.reasoning.some((m) => m.slug === r.slug)).map((r) => ({ ...r, reading: true }))].map((t) => ({ ...t, path: `/cong-cu/${t.slug}/`, topics: t.reading ? t.topics.filter((k) => data.topic.has(k)) : data.navigation.tools[t.slug] }));

const { files, stats } = some ? { files: new Map(), stats: {} } : buildIndex(data, tools); if (!some) step(`chỉ mục: ${stats.units} mục, ${stats.terms} từ khóa, ${stats.shards} tệp`);
const texts = [...files].map(([p, v]) => [p, JSON.stringify(v)]), version = some ? JSON.parse(readFileSync(path.join(OUT, "build.json"), "utf8")).version : sha(texts.map(([, s]) => s).join("") + readFileSync(path.join(HERE, "client/app.js")));
// the index says which build it belongs to: a page still open, or kept by a cache, from before an update then asks for parts that fit together
for (const [p, s] of texts) write(p, p === "search/meta.json" ? JSON.stringify({ ...JSON.parse(s), version }) : s);

// fixed names with the fingerprint in the query: an older page that a cache still holds finds the current file instead of nothing
const js = async (entry, define = {}) => { const r = await bundle({ entryPoints: [path.join(HERE, `client/${entry}.js`)], bundle: true, minify: true, format: "esm", target: ["es2022", "safari16"], write: false, define: { __VERSION__: JSON.stringify(version), ...define }, legalComments: "none", logLevel: "error" }); write(`assets/${entry}.js`, r.outputFiles[0].text); return `${entry}.js?v=${sha(r.outputFiles[0].text)}`; };
const css = readFileSync(path.join(HERE, "styles.css"), "utf8"), cssFile = `site.css?v=${sha(css)}`; write("assets/site.css", css); cpSync(path.join(HERE, "assets"), path.join(OUT, "assets"), { recursive: true });
// runs before the first paint: the colours and letter size this reader chose last time. It stands last in the head, because what follows a blocking script is asked for only after it
const pre = readFileSync(path.join(HERE, "client/theme.js"), "utf8"); write("assets/theme.js", pre);
const card = readFileSync(path.join(HERE, "card.css"), "utf8"), cardCss = `card.css?v=${sha(card)}`; write("assets/card.css", card); // the welcome card: its own files, fetched only when it opens
const cardJs = await js("card");
const o = { base: process.env.BASE_PATH ?? "", origin: process.env.SITE_ORIGIN ?? "", repo: process.env.REPO_URL ?? "", css: cssFile, js: await js("app", { __CARD_JS__: JSON.stringify(`/assets/${cardJs}`), __CARD_CSS__: JSON.stringify(`/assets/${cardCss}`) }), tools: await js("tools"), reasoning: await js("reasoning"), reader: await js("reader"), pre: `theme.js?v=${sha(pre)}`, images: IMAGES };

let pages = 0; const urls = []; for (const p of buildPages(data, o, tools)) { if (some && !some.has(p.path)) continue; write(p.path.endsWith("/") ? `${p.path}index.html` : p.path, p.html); pages++; if (!/^\/(404|tim-kiem|chu-de\/(tiem-chung|vac-xin-hpv)\/)/.test(p.path)) urls.push(p.path); } step(`${pages} trang`);
if (some) process.exit(0);

for (const f of readdirSync(path.join(DATA, "growth"))) write(`du-lieu/tang-truong/${f}`, JSON.stringify(JSON.parse(readFileSync(path.join(DATA, "growth", f), "utf8"))));
const cut = (s, n) => (s && s.length > n ? `${s.slice(0, n).trimEnd()}…` : s), pics = data.images.map((i) => ({ ...i, original: undefined, license_url: i.license_url ?? data.license.get(i.license)?.url }));
write("du-lieu/hinh.json", JSON.stringify(pics.map((i) => ({ id: i.id, hosted: i.hosted, kind: i.kind, title: i.caption_vi ? undefined : cut(i.title, 140), caption_vi: cut(i.caption_vi, 160), license: i.license, author: cut(i.author ?? i.institution ?? i.source, 70), published: i.published, sensitive: i.sensitive, topics: i.topics, page: i.hosted ? undefined : i.page }))));
for (let k = 0; k < pics.length; k += 64) write(`du-lieu/hinh/${k / 64}.json`, JSON.stringify(pics.slice(k, k + 64)));
if (existsSync(IMAGES)) cpSync(IMAGES, path.join(OUT, "hinh"), { recursive: true }); step("hình");
write(".nojekyll", ""); write("robots.txt", `User-agent: *\nAllow: /\n${o.origin ? `Sitemap: ${o.origin}${o.base}/sitemap.xml\n` : ""}`);
if (o.origin) { const day = data.manifest.generated; write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${o.origin}${o.base}${u}</loc><lastmod>${day}</lastmod></url>`).join("\n")}\n</urlset>\n`); }
write("build.json", JSON.stringify({ generated: data.manifest.generated, version, counts: data.manifest.counts, search: stats, pages }, null, 1)); step(`xong: ${OUT}`);
