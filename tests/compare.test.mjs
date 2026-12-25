// The comparison with what is published now: nothing may go missing without being named, and a number that changed is always shown.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const SCRIPT = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), "scripts/compare.mjs");
const base = () => ({ specialties: [{ slug: "than-nhi" }], values: [{ key: "v1" }], topics: [{ slug: "soi", claims: [{ key: "soi:a1", text: "SpO2 dưới 90%; bạch cầu trên 16.000/mm3; tiểu cầu dưới 50 × 10⁹/L.", doc: "d1" }, { key: "soi:a2", text: "Ủ bệnh 10 ngày.", doc: "d1" }] }], drugs: [{ slug: "thuoc-a", claims: [], doses: [{ key: "thuoc-a:1", low: 10, high: 15, unit: "mg/kg" }] }] });
const write = (d) => { const dir = mkdtempSync(path.join(tmpdir(), "so-sanh-")), save = (f, x) => writeFileSync(path.join(dir, f), JSON.stringify(x)); for (const k of ["topics", "drugs"]) { mkdirSync(path.join(dir, k)); for (const x of d[k]) save(`${k}/${x.slug}.json`, x); } save("specialties.json", d.specialties); save("reference-values.json", d.values); save("manifest.json", { counts: { topics: d.topics.length, statements: d.topics.flatMap((t) => t.claims).length } }); return dir; };
const run = (a, b) => { const report = path.join(b, "..", `${path.basename(b)}.txt`), r = spawnSync(process.execPath, [SCRIPT, a, b, "--report", report], { encoding: "utf8" }); return { code: r.status, out: r.stdout + r.stderr, report: readFileSync(report, "utf8") }; };

test("cách viết số khác nhau không phải là đổi số", () => { const b = base(); b.topics[0].claims[0].text = "SpO₂ dưới 90%; bạch cầu trên 16 000/mm³; tiểu cầu dưới 50 G/L."; const r = run(write(base()), write(b)); assert.equal(r.code, 0); assert.match(r.out, /viết lại câu chữ: 1; trong đó con số khác trước: 0/); });
test("con số đổi thật thì nêu cả câu trước và câu sau", () => { const b = base(); b.topics[0].claims[1].text = "Ủ bệnh 12 ngày."; const r = run(write(base()), write(b)); assert.match(r.out, /con số khác trước: 1/); assert.match(r.report, /số {2}soi:a2\n +trước: Ủ bệnh 10 ngày\.\n +sau {2}: Ủ bệnh 12 ngày\./); });
test("một câu bị bỏ được nêu tên; quá 2% thì dừng", () => { const b = base(); b.topics[0].claims.pop(); const r = run(write(base()), write(b)); assert.match(r.report, /bỏ {2}soi:a2: Ủ bệnh 10 ngày\./); assert.equal(r.code, 1); });
test("mất chuyên khoa, chủ đề, thuốc hay dòng liều thì luôn dừng", () => { for (const cut of [(d) => { d.specialties = []; }, (d) => { d.topics[0].slug = "khac"; }, (d) => { d.drugs[0].doses = []; }, (d) => { d.drugs = []; }, (d) => { d.values = []; }]) { const b = base(); cut(b); assert.equal(run(write(base()), write(b)).code, 1); } });
test("liều đổi được ghi ra", () => { const b = base(); b.drugs[0].doses[0].high = 20; assert.match(run(write(base()), write(b)).report, /liều thuoc-a:1\.high: 15 → 20/); });
