// The gate must stop a release that breaks a rule. Each case copies the data, breaks one thing and expects a refusal that names it.
// Runs where data/ exists: in the public repository, on every push and before every release.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))), DATA = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, "data"), GATE = path.join(ROOT, "scripts", "validate.mjs");
const gate = (data, ...more) => new Promise((done) => execFile(process.execPath, [GATE, "--data", data, "--skip-dist", ...more], { cwd: ROOT, maxBuffer: 1 << 26 }, (e, out, err) => done({ ok: !e, text: `${out}${err}` })));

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

describe("cửa kiểm trước khi đăng", { concurrency: 4 }, () => {
run("dữ liệu nguyên vẹn thì cho đăng", async () => { const r = await gate(DATA); assert.ok(r.ok, r.text.slice(-600)); });
run("một con số trong lưu đồ không có trong phát biểu thì chặn", async () => { const r = await broken(drawn(), edit((s) => { s.t += " 7391 mg/kg"; })); assert.ok(!r.ok); assert.match(r.text, /lưu đồ/); });
run("một ô lưu đồ dựa vào phát biểu không được công bố thì chặn", async () => { const r = await broken(drawn(), edit((s) => { s.c = ["khong-co:x"]; })); assert.ok(!r.ok); assert.match(r.text, /ô lưu đồ dựa vào phát biểu/); });
run("một ô lưu đồ không có nguồn thì chặn", async () => { const r = await broken(drawn(), edit((s) => { s.c = []; })); assert.ok(!r.ok); assert.match(r.text, /ô lưu đồ không có nguồn/); });
run("tệp bị sửa tay sau khi xuất thì chặn", async () => { const r = await broken(drawn(), (t) => `${t} `, { sign: false }); assert.ok(!r.ok); assert.match(r.text, /tệp/); });
run("chuỗi giống khóa bí mật thì chặn", async () => { const r = await broken(drawn(), edit((s) => { s.t += ` ghp_${"a1B2".repeat(9)}`; })); assert.ok(!r.ok); });
// pictures, charts and shortcuts: the register that says what stands where
const register = (fn) => (text) => { const l = JSON.parse(text); fn(l.find((v) => v.type === "IMAGE"), l); return JSON.stringify(l); }, refused = async (fn, re) => { const r = await broken("visuals.json", register(fn)); assert.ok(!r.ok); assert.match(r.text, re); };
run("hình gắn vào bài không có thì chặn", () => refused((v) => { v.article_id = "bai-khong-co"; }, /hình gắn bài không có/));
run("hình gắn vào mục không có trong bài thì chặn", () => refused((v) => { v.section_id = "muc-khong-co"; delete v.after; }, /hình gắn mục không có/));
run("ảnh không rõ giấy phép thì chặn", () => refused((v) => { v.license = "UNKNOWN"; v.permission_status = "UNKNOWN_LICENSE"; }, /quyền dùng hình chưa xác minh/));
run("ảnh ghi quyền không đúng với giấy phép thì chặn", () => refused((v) => { v.permission_status = "OWN_WORK"; }, /quyền dùng hình chưa xác minh/));
run("ảnh thiếu mô tả thay thế thì chặn", () => refused((v) => { v.alt_text = ""; }, /hình thiếu thông tin.*alt_text|alt_text/));
run("hình tự nhận đã được chuyên gia duyệt thì chặn", () => refused((v) => { v.review_status = "EXPERT_REVIEWED"; }, /tự nhận đã được chuyên gia duyệt/));
// drawings of mechanism: every box has a source, no arrow points at nothing
const mechanism = () => readdirSync(path.join(DATA, "topics")).map((f) => `topics/${f}`).find((f) => JSON.parse(readFileSync(path.join(DATA, f), "utf8")).figures?.some((x) => x.nodes)), redraw = (fn) => (text) => { const t = JSON.parse(text); fn(t.figures.find((x) => x.nodes)); return JSON.stringify(t); };
run("ô của sơ đồ cơ chế không có nguồn thì chặn", async () => { const r = await broken(mechanism(), redraw((f) => { f.nodes[0].c = []; })); assert.ok(!r.ok); assert.match(r.text, /không có nguồn/); });
run("mũi tên của sơ đồ cơ chế trỏ vào chỗ trống thì chặn", async () => { const r = await broken(mechanism(), redraw((f) => { f.links[0].to = "khong-co"; })); assert.ok(!r.ok); assert.match(r.text, /mũi tên của sơ đồ cơ chế/); });
run("hình không có nguồn thì chặn", () => refused((v) => { delete v.source_url; delete v.author; }, /hình không có nguồn/));
run("hình chưa rõ giấy phép thì chặn", () => refused((v) => { v.license = "CC-BY-NC-ND-4.0"; }, /chưa rõ quyền đăng lại/));
run("hình thiếu tệp thì chặn", async () => { const dir = mkdtempSync(path.join(os.tmpdir(), "hinh-")); try { const r = await gate(DATA, "--images", dir); assert.ok(!r.ok); assert.match(r.text, /hình trong bài thiếu tệp/); } finally { rmSync(dir, { recursive: true, force: true }); } });
run("lối tắt dẫn tới bài không có thì chặn", async () => { const r = await broken("navigation.json", (t) => { const n = JSON.parse(t); n.common[0] = "bai-khong-co"; return JSON.stringify(n); }); assert.ok(!r.ok); assert.match(r.text, /lối tắt dẫn tới bài không có/); });
run("công cụ tính lệch ví dụ chuẩn thì chặn", async () => { const dir = mkdtempSync(path.join(os.tmpdir(), "vi-du-")), f = path.join(dir, "e.json"); try { const b = JSON.parse(readFileSync(path.join(ROOT, "site/tools/examples.json"), "utf8")); b.tools["natri-thieu"][0].value = "61"; writeFileSync(f, JSON.stringify(b)); const r = await gate(DATA, "--examples", f); assert.ok(!r.ok); assert.match(r.text, /công cụ tính sai ví dụ chuẩn/); } finally { rmSync(dir, { recursive: true, force: true }); } });
// immunization: a schedule with a wrong number, no source, a merged or outdated version does not get out
const vaxed = async (fn, re) => { const r = await broken("immunization.json", (t) => { const d = JSON.parse(t); fn(d, d.schedules.find((s) => s.kind === "EPI" && s.status === "CURRENT")); return JSON.stringify(d); }); assert.ok(!r.ok); assert.match(r.text, re); };
run("tuổi trong lịch tiêm khác với phát biểu thì chặn", () => vaxed((d, s) => { s.rows[2].age = "Đủ 77 tháng tuổi"; }, /số trong bảng tiêm chủng không có trong phát biểu/));
run("dòng lịch không có nguồn thì chặn", () => vaxed((d, s) => { s.rows[0].c = []; }, /dòng tiêm chủng không có phát biểu làm nguồn/));
run("hai lịch mở rộng cùng ghi đang áp dụng thì chặn", () => vaxed((d) => { d.schedules.find((s) => s.status === "REPLACED").status = "CURRENT"; }, /đúng một lịch tiêm chủng mở rộng/));
run("lịch cũ còn dòng để áp dụng thì chặn", () => vaxed((d, s) => { d.schedules.find((x) => x.status === "REPLACED").rows = s.rows; }, /lịch cũ hoặc chưa đọc được nguồn/));
run("xóa lịch cũ khỏi lịch sử thì chặn", () => vaxed((d) => { d.schedules = d.schedules.filter((s) => s.status !== "REPLACED"); }, /không được giữ lại làm lịch sử/));
run("lịch tự nhận đã được chuyên gia duyệt mà không có tên thì chặn", () => vaxed((d, s) => { s.review_state = "EXPERT_REVIEWED"; }, /tự nhận đã được thẩm định/));
run("lịch mở rộng thiếu phạm vi triển khai thì chặn", () => vaxed((d, s) => { delete s.rows[1].rollout; }, /phạm vi triển khai/));
run("quy tắc tiêm bù có số lạ thì chặn", () => vaxed((d) => { d.catchup[0].rule += ", nhắc sau 99 tuần"; }, /số trong bảng tiêm chủng/));
run("bỏ dữ liệu tiêm chủng mà còn bài về vắc xin thì chặn", async () => { const r = await broken("immunization.json", () => JSON.stringify({ labels: { kind: {}, status: {}, rollout: {} }, schedules: [], catchup: [], minimum: [], spacing: [], reactions: [], products: [], catalogue: { vaccines: [], topics: [] } })); assert.ok(!r.ok); assert.match(r.text, /đúng một lịch tiêm chủng mở rộng/); });
// reading a laboratory result: a row without source, with a number of its own, with a dose, or a worked case gone wrong does not get out
const readings = async (fn, re) => { const r = await broken("reasoning.json", (t) => { const d = JSON.parse(t); fn(d.find((m) => m.slug === "khi-mau"), d); return JSON.stringify(d); }); assert.ok(!r.ok); assert.match(r.text, re); };
run("dòng đọc xét nghiệm không có nguồn thì chặn", () => readings((m) => { m.findings.find((x) => !x.tool).c = []; }, /dòng đọc xét nghiệm không có phát biểu làm nguồn/));
run("dòng đọc xét nghiệm có số lạ thì chặn", () => readings((m) => { m.mechanisms.find((x) => !x.tool).t += " Mức 987."; }, /số trong bộ đọc xét nghiệm không có trong phát biểu/));
run("bộ đọc xét nghiệm nêu liều thì chặn", () => readings((m) => { m.next.find((x) => !x.tool).t += " Bù mL/kg."; }, /bộ đọc xét nghiệm nêu liều/));
run("giả thuyết dẫn tới bài không có thì chặn", () => readings((m) => { m.causes[0].topic = "bai-khong-co"; }, /dẫn tới bài không có/));
run("đổi ngưỡng làm ca chuẩn sai thì chặn", () => readings((m, d) => { for (const c of d.flatMap((x) => x.causes)) c.if = "khong_co_that"; }, /trả lời sai ca chuẩn/));
run("mất một bộ đọc xét nghiệm thì chặn", () => readings((m, d) => { d.splice(d.indexOf(m), 1); }, /thiếu bộ đọc xét nghiệm/));
// the pages by syndrome: the same rules, and ten parts or none
const way = async (fn, re) => { const r = await broken("approach.json", (t) => { const d = JSON.parse(t); fn(d.find((p) => p.slug === "co-giat"), d); return JSON.stringify(d); }); assert.ok(!r.ok); assert.match(r.text, re); };
run("dòng của trang hội chứng không có nguồn thì chặn", () => way((p) => { p.now[0].c = ["co-giat:khong-co"]; }, /dòng của trang hội chứng không có phát biểu làm nguồn/));
run("dòng của trang hội chứng có số lạ thì chặn", () => way((p) => { p.now[0].t = "Cơn giật quá 987 phút."; }, /số trong trang hội chứng không có trong phát biểu/));
run("trang hội chứng thiếu một phần thì chặn", () => way((p) => { p.parts.splice(3, 1); }, /không đủ mười phần/));
run("trang hội chứng dẫn tới bài hoặc hình không có thì chặn", () => way((p) => { p.near.push("bai-khong-co"); p.parts[0].blocks.push({ figure: "co-giat/khong-co" }); }, /(?=[\s\S]*dẫn tới bài không có)(?=[\s\S]*hình không có thật)/));
run("mất một trang hội chứng thì chặn", () => way((p, d) => { d.splice(d.indexOf(p), 1); }, /thiếu trang hội chứng/));
});
