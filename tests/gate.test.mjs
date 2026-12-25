// The gate must stop a release that breaks a rule. Each case copies the data, breaks one thing and expects a refusal that names it.
// Runs where data/ exists: in the public repository, on every push and before every release.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))), DATA = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, "data"), GATE = path.join(ROOT, "scripts", "validate.mjs");
const gate = (data) => new Promise((done) => execFile(process.execPath, [GATE, "--data", data, "--skip-dist"], { cwd: ROOT, maxBuffer: 1 << 26 }, (e, out, err) => done({ ok: !e, text: `${out}${err}` })));

/** A copy of the data with one file rewritten; unless told not to, the list of checksums follows, as it would after a faulty export. */
async function broken(file, change, { sign = true } = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "gate-"));
  try {
    cpSync(DATA, dir, { recursive: true });
    const at = path.join(dir, file), next = change(readFileSync(at, "utf8")); unlinkSync(at); writeFileSync(at, next);
    if (sign) { const m = path.join(dir, "manifest.json"), manifest = JSON.parse(readFileSync(m, "utf8")), entry = manifest.files.find((f) => f.path === file); entry.sha256 = createHash("sha256").update(next).digest("hex"); entry.bytes = Buffer.byteLength(next); writeFileSync(m, JSON.stringify(manifest)); }
    return await gate(dir);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
const run = existsSync(DATA) ? test : test.skip;
const drawn = () => readdirSync(path.join(DATA, "topics")).map((f) => `topics/${f}`).find((f) => JSON.parse(readFileSync(path.join(DATA, f), "utf8")).figures?.some((x) => x.flow?.[0]?.t));
const edit = (fn) => (text) => { const t = JSON.parse(text); fn(t.figures.find((x) => x.flow?.[0]?.t).flow[0]); return JSON.stringify(t); };

run("dữ liệu nguyên vẹn thì cho đăng", async () => { const r = await gate(DATA); assert.ok(r.ok, r.text.slice(-600)); });
run("một con số trong lưu đồ không có trong phát biểu thì chặn", async () => { const r = await broken(drawn(), edit((s) => { s.t += " 7391 mg/kg"; })); assert.ok(!r.ok); assert.match(r.text, /lưu đồ/); });
run("một ô lưu đồ dựa vào phát biểu không được công bố thì chặn", async () => { const r = await broken(drawn(), edit((s) => { s.c = ["khong-co:x"]; })); assert.ok(!r.ok); assert.match(r.text, /ô lưu đồ dựa vào phát biểu/); });
run("một ô lưu đồ không có nguồn thì chặn", async () => { const r = await broken(drawn(), edit((s) => { s.c = []; })); assert.ok(!r.ok); assert.match(r.text, /ô lưu đồ không có nguồn/); });
run("tệp bị sửa tay sau khi xuất thì chặn", async () => { const r = await broken(drawn(), (t) => `${t} `, { sign: false }); assert.ok(!r.ok); assert.match(r.text, /tệp/); });
run("chuỗi giống khóa bí mật thì chặn", async () => { const r = await broken(drawn(), edit((s) => { s.t += ` ghp_${"a1B2".repeat(9)}`; })); assert.ok(!r.ok); });
