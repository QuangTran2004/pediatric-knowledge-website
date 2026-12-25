// What a new export adds, changes and takes away, statement by statement. Usage: node scripts/compare.mjs OLD_DATA NEW_DATA [--report file]
// Ends with an error when a specialty, a topic, a drug or a dose row is gone, or when more than 2 % of any kind of record is.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const [before, after] = process.argv.slice(2), at = process.argv.indexOf("--report"), report = at > 0 ? process.argv[at + 1] : null;
const read = (d, f) => JSON.parse(readFileSync(path.join(d, f), "utf8")), list = (d, k) => (existsSync(path.join(d, k)) ? readdirSync(path.join(d, k)).filter((f) => f.endsWith(".json")).map((f) => read(d, `${k}/${f}`)) : []);
const load = (d) => {
  const topics = list(d, "topics"), drugs = list(d, "drugs"), of = (xs, k) => xs.flatMap((t) => (t[k] ?? []).map((x) => [x.key, x]));
  return { "chuyên khoa": new Map(read(d, "specialties.json").map((s) => [s.slug, s])), "chủ đề": new Map(topics.map((t) => [t.slug, t])), thuốc: new Map(drugs.map((x) => [x.slug, x])), "dòng liều": new Map(of(drugs, "doses")), "phát biểu": new Map([...of(topics, "claims"), ...of(drugs, "claims")]), "giá trị tham chiếu": new Map(read(d, "reference-values.json").map((v) => [v.key, v])), "lưu đồ": new Map(topics.flatMap((t) => (t.figures ?? []).map((f) => [`${t.slug}/${f.id}`, f]))), "hình trong bài": new Map((existsSync(path.join(d, "visuals.json")) ? read(d, "visuals.json") : []).filter((v) => v.type === "IMAGE").map((v) => [v.visual_id, v])), counts: read(d, "manifest.json").counts };
};
const a = load(before), b = load(after), lines = [], stop = [], say = (s) => lines.push(s);
/** The same number in another dress is the same number: SpO₂ and SpO2, 16.000 and 16 000, × 10⁹/L and G/L. */
const digits = (t) => (String(t).replace(/ ?[x×] ?10(?:⁹|9|\^9) ?\/[lL]/g, " G/L").normalize("NFKC").replace(/(?<=\d)[ .](?=\d{3}(?!\d))/g, "").match(/\d+(?:[.,]\d+)*/g) ?? []).sort().join(" ");
for (const kind of ["chuyên khoa", "chủ đề", "thuốc", "dòng liều", "giá trị tham chiếu", "lưu đồ", "hình trong bài", "phát biểu"]) {
  const gone = [...a[kind].keys()].filter((k) => !b[kind].has(k)), fresh = [...b[kind].keys()].filter((k) => !a[kind].has(k));
  say(`${kind}: ${a[kind].size} → ${b[kind].size}, thêm ${fresh.length}, bỏ ${gone.length}`);
  if (["lưu đồ", "hình trong bài"].includes(kind)) for (const k of gone) say(`  bỏ  ${k}: ${a[kind].get(k).title}`);
  if (gone.length && !["phát biểu", "lưu đồ", "hình trong bài"].includes(kind)) stop.push(`mất ${gone.length} ${kind}: ${gone.slice(0, 5).join(", ")}`);
  if (kind === "phát biểu") for (const k of gone) say(`  bỏ  ${k}: ${a[kind].get(k).text}`);
}
const same = [...a["phát biểu"]].filter(([k]) => b["phát biểu"].has(k)).map(([k, x]) => [k, x, b["phát biểu"].get(k)]), moved = same.filter(([, x, y]) => x.doc !== y.doc), reworded = same.filter(([, x, y]) => x.text !== y.text), numbers = reworded.filter(([, x, y]) => digits(x.text) !== digits(y.text));
say(`phát biểu giữ nguyên mã: ${same.length}; viết lại câu chữ: ${reworded.length}; trong đó con số khác trước: ${numbers.length}; đổi nguồn: ${moved.length}`);
for (const [k, x, y] of numbers) say(`  số  ${k}\n        trước: ${x.text}\n        sau  : ${y.text}`);
for (const [k, x] of a["dòng liều"]) { const y = b["dòng liều"].get(k); if (y) for (const f of ["low", "high", "unit", "basis", "route", "max_note"]) if (JSON.stringify(x[f]) !== JSON.stringify(y[f])) say(`  liều ${k}.${f}: ${JSON.stringify(x[f])} → ${JSON.stringify(y[f])}`); }
for (const [k, n] of Object.entries(a.counts)) if (typeof n === "number" && (b.counts[k] ?? 0) < n * 0.98) stop.push(`${k}: ${n} còn ${b.counts[k] ?? 0}`);
if (report) writeFileSync(report, `${lines.join("\n")}\n`);
console.log(lines.filter((l) => !l.startsWith("  ")).join("\n"));
if (stop.length) { console.error(`Dữ liệu hụt so với lần đăng trước: ${stop.join("; ")}`); process.exit(1); }
