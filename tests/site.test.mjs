// Runs on the built site in dist/ (or DIST_DIR): the search a reader gets, without a server, a key or a network.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { createEngine } from "../site/client/engine.js";

const DIST = path.resolve(process.env.DIST_DIR ?? "dist"), DATA = path.resolve(process.env.DATA_DIR ?? "data"), html = (p) => readFileSync(path.join(DIST, p, p.endsWith(".html") ? "" : "index.html"), "utf8").toString();
let bytes = 0; const engine = createEngine(async (p) => { const s = readFileSync(path.join(DIST, p), "utf8"); bytes += gzipSync(s).length; return JSON.parse(s); });
const find = (q, o) => engine.search(q, { size: 20, ...o }), urls = async (q, n = 3, o) => (await find(q, o)).items.slice(0, n).map((i) => i.u), title = (i) => i.t ?? i.doc.title_vi ?? i.doc.title;
const placeOf = (id) => id === "tiem-chung" ? "tiem-chung/tong-quan/" : `${["tiem-chung", "benh", "chu-de"].find((k) => existsSync(path.join(DIST, k, id)))}/${id}/`;
const first = async (q, u) => assert.equal((await urls(q, 1))[0], u, q), among = async (q, u, n = 5, o) => { const l = await urls(q, n, o); assert.ok(l.some((x) => x.startsWith(u)), `${q}: ${l.join(" | ")}`); };

test("tên bệnh, có dấu và không dấu", async () => { for (const q of ["viêm phổi", "viem phoi", "VIÊM PHỔI", "viêm  phổi "]) await first(q, "/benh/viem-phoi/"); await first("tay chân miệng", "/benh/tay-chan-mieng/"); await first("sot xuat huyet dengue", "/benh/sot-xuat-huyet-dengue/"); });
test("sởi và sỏi không lẫn nhau", async () => { await first("sởi", "/benh/benh-soi/"); const r = await find("sỏi thận"); assert.ok(r.items.slice(0, 8).every((i) => !/sởi/i.test(title(i))), "không có bệnh sởi khi tìm sỏi thận"); await first("sỏi thận", "/benh/soi-tiet-nieu/"); });
test("cặp trái nghĩa hoặc gần giống không đổi chỗ cho nhau", async () => {
  for (const [q, u] of [["hạ đường huyết sơ sinh", "/benh/ha-duong-huyet/"], ["tăng đường huyết sơ sinh", "/benh/tang-duong-huyet-so-sinh/"], ["hạ natri máu", "/benh/ha-natri-mau/"], ["ha natri mau", "/benh/ha-natri-mau/"], ["tăng kali máu", "/benh/tang-kali-mau/"], ["suy giáp bẩm sinh", "/benh/suy-giap-bam-sinh/"], ["cường giáp", "/benh/cuong-giap/"]]) await among(q, u, 1);
});
test("tiếng Anh, tên khác và chữ viết tắt", async () => { await among("pneumonia", "/benh/viem-phoi/", 1); await first("Kawasaki disease", "/benh/benh-kawasaki/"); await among("CAP", "/benh/viem-phoi/", 1); await among("ITP", "/benh/giam-tieu-cau-mien-dich/", 1); await among("hand foot and mouth disease", "/benh/tay-chan-mieng/", 1); });
test("thuốc theo tên Việt, tên quốc tế và tên khác", async () => { await first("paracetamol", "/thuoc/paracetamol/"); await among("acetaminophen", "/thuoc/paracetamol/", 1); await among("liều paracetamol", "/thuoc/paracetamol/#lieu", 1); await among("ceftriaxone chống chỉ định", "/thuoc/ceftriaxon/", 3); });
test("câu hỏi có ý định đi tới đúng mục", async () => { await first("viêm phổi điều trị", "/benh/viem-phoi/#pharm"); await first("sốt xuất huyết dấu hiệu cảnh báo", "/benh/sot-xuat-huyet-dengue/#warning"); await first("bệnh kawasaki tiêu chuẩn chẩn đoán", "/benh/benh-kawasaki/#criteria"); });
test("triệu chứng, dấu hiệu và giá trị xét nghiệm", async () => { await among("co giật", "/chu-de/co-giat/", 2); await among("ferritin", "/xet-nghiem/#ferritin", 2); await among("nhịp thở", "/xet-nghiem/#nhip-tho", 2); });
test("lưu đồ và phác đồ tìm được theo tên bệnh", async () => { await among("lưu đồ phản vệ", "/benh/phan-ve/#hinh-", 1); await among("phác đồ viêm phổi", "/benh/viem-phoi/#hinh-", 3); const r = await find("sốc nhiễm khuẩn", { cat: "luu-do" }); assert.ok(r.total > 0 && r.items.every((i) => i.u.includes("#hinh-"))); });
test("sơ đồ cơ chế tìm được bằng câu hỏi về cơ chế, không lẫn vào nhóm phác đồ", async () => { await among("cơ chế bệnh sinh u wilms", "/benh/u-wilms/#hinh-co-che", 4); const r = await find("u wilms", { cat: "luu-do" }); assert.ok(r.items.every((i) => !i.u.endsWith("#hinh-co-che"))); });
test("bệnh hiếm theo tên, gen và mã", async () => { await among("Marfan", "/benh/hoi-chung-marfan/", 1); const r = await find("FBN1"); assert.ok(r.counts["benh-hiem"] >= 5); await among("geleophysic dysplasia", "/benh-hiem/orpha-2623/", 1); });
test("hướng dẫn theo tên và số quyết định", async () => { await among("hướng dẫn tay chân miệng", "/huong-dan/qd-byt-292-2024/", 5); await among("3312/QĐ-BYT", "/huong-dan/qd-byt-3312-2015/", 5); });
test("PMID và DOI mở đúng một tài liệu", async () => { for (const q of ["31232459", "PMID 31232459", "10.1002/14651858.CD013106.pub2"]) { const r = await find(q); assert.equal(r.total, 1, q); assert.equal(r.items[0].doc.pmid, "31232459"); } assert.equal((await find("PMID 999999999")).total, 0); });
test("gõ sai chính tả vẫn ra kết quả và nói rõ đã sửa gì", async () => { const r = await find("kawsaki"); assert.deepEqual(r.corrected, [["kawsaki", "kawasaki"]]); assert.equal(r.items[0].u, "/benh/benh-kawasaki/"); });
test("bộ lọc: loại, chuyên khoa, nguồn, năm, chủ đề", async () => {
  const all = await find("viêm phổi"), drugs = await find("viêm phổi", { cat: "thuoc" }); assert.ok(drugs.total > 0 && drugs.total < all.total && drugs.items.every((i) => i.cat === "thuoc")); assert.equal(drugs.total, all.counts.thuoc);
  const y = await find("asthma", { cat: "nghien-cuu", from: 2024, to: 2025 }); assert.ok(y.total > 0 && y.items.every((i) => i.doc.year >= 2024 && i.doc.year <= 2025)); const moh = await find("hen", { source: "bo-y-te" }); assert.ok(moh.total > 0 && moh.items.every((i) => /huong-dan\/|tai-lieu/.test(i.u)));
  const t = await find("corticosteroid", { topic: "benh-kawasaki" }); assert.ok(t.total > 0 && t.total < (await find("corticosteroid")).total); const s = await find("sốc", { specialty: "cap-cuu-nhi" }); assert.ok(s.total > 0 && s.total < (await find("sốc")).total);
});
test("sắp xếp theo ngày", async () => { const r = await find("bronchiolitis", { cat: "nghien-cuu", sort: "moi" }), d = r.items.map((i) => (i.doc.published ?? `${i.doc.year}-01`).slice(0, 7)); assert.deepEqual(d, d.toSorted().reverse()); });
test("duyệt không cần từ khóa", async () => { const r = await engine.browse({ cat: "huong-dan", source: "rch", size: 5 }); assert.ok(r.total > 100 && r.items.every((i) => i.doc.id.startsWith("rch-"))); });
test("từ vô nghĩa không ra kết quả", async () => { assert.equal((await find("zxqwvbn")).total, 0); assert.equal((await find("")).total, 0); });
test("gợi ý khi đang gõ", async () => { assert.equal((await engine.suggest("parac"))[0].t, "Paracetamol"); assert.ok((await engine.suggest("viem tieu ph")).some((x) => x.t === "Viêm tiểu phế quản")); assert.ok(!/sởi/i.test((await engine.suggest("sỏi"))[0].t)); });
test("mỗi trang kết quả không quá bốn mục của cùng một chủ đề", async () => { const n = new Map(); for (const i of (await find("viêm phổi điều trị")).items) { const k = i.u.split("#")[0]; n.set(k, (n.get(k) ?? 0) + 1); } assert.ok(Math.max(...n.values()) <= 4); });
test("tải ít dữ liệu và trả lời nhanh", async () => {
  bytes = 0; const e = createEngine(async (p) => { const s = readFileSync(path.join(DIST, p), "utf8"); bytes += gzipSync(s).length; return JSON.parse(s); }); await e.ready(); assert.ok(bytes < 400_000, `lần đầu ${bytes}`);
  let worst = 0, slow = 0; for (const q of ["viêm phổi", "sốt cao co giật ở trẻ nhỏ", "nephrotic syndrome steroid resistant", "liều gentamicin sơ sinh", "đau bụng cấp"]) { bytes = 0; const t = performance.now(); await e.search(q, { size: 20 }); slow = Math.max(slow, performance.now() - t); worst = Math.max(worst, bytes); } assert.ok(worst < 900_000, `một lần tìm ${worst}`); assert.ok(slow < 1500, `chậm nhất ${slow} ms`);
});
test("trang bệnh, thuốc và văn bản giữ nguồn và con số", () => {
  const p = html("/thuoc/paracetamol/"); for (const s of ["10–15 mg/kg/lần", "3848/QĐ-BYT", "Liều tối đa:", "Chưa có bác sĩ duyệt"]) assert.ok(p.includes(s), s); const b = html("/benh/viem-phoi/"); for (const s of ["So sánh hướng dẫn", "3312/QĐ-BYT", "Mở nguồn gốc"]) assert.ok(b.includes(s), s); assert.ok(html("/huong-dan/qd-byt-2323-2025/").includes("Mục lục"));
});
test("hỏi bệnh và tiền sử nằm trong phần đánh giá và chẩn đoán", () => {
  const h = readFileSync(path.join(DIST, "benh/ho-keo-dai/index.html"), "utf8"), ask = h.indexOf("Hỏi thời gian ho"), from = h.indexOf('id="chan-doan"'), to = h.indexOf('id="phan-biet"');
  assert.ok(from > 0 && from < ask && ask < to, `${from} ${ask} ${to}`); assert.ok(h.includes("Hỏi bệnh và tiền sử")); assert.ok(!h.includes("<h3>Lịch sử"));
});
test("mọi con số liều trên trang giống dữ liệu", () => {
  const fmt = (n) => new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 3 }).format(n).replaceAll(".", "\u00a0"), T = { PER_DOSE: "lần", FIXED_PER_DOSE: "lần", FIXED_PER_DAY: "ngày", PER_DAY: "ngày", PER_MINUTE: "phút", PER_HOUR: "giờ" }; let n = 0;
  for (const f of readdirSync(path.join(DATA, "drugs"))) { const d = JSON.parse(readFileSync(path.join(DATA, "drugs", f), "utf8")), p = html(`/thuoc/${d.slug}/`); for (const x of d.doses ?? []) { const s = `<strong>${x.low === x.high ? fmt(x.low) : `${fmt(x.low)}–${fmt(x.high)}`} ${x.unit}/${T[x.basis]}</strong>`; assert.ok(p.includes(s), `${x.key}: ${s}`); n++; } } assert.ok(n > 1000);
});
test("không đăng nhập, không máy chủ, không khóa, không gọi ra ngoài", () => {
  for (const f of ["/", "/tim-kiem/", "/tai-lieu/", "/gioi-thieu/", "/404.html"]) { const t = html(f); assert.ok(!/type="password"|\/dang-nhap|\/api\//.test(t), f); assert.match(t, /connect-src 'self'/); }
  for (const f of readdirSync(path.join(DIST, "assets")).filter((f) => f.endsWith(".js"))) { const t = readFileSync(path.join(DIST, "assets", f), "utf8"); assert.ok(!/api\.anthropic|openai|x-api-key|Authorization/i.test(t), f); }
});
test("dòng chân trang có trên mọi loại trang", () => { for (const f of ["/", "/tim-kiem/", "/benh/viem-phoi/", "/thuoc/paracetamol/", "/tai-lieu/", "/hinh-anh/", "/cong-cu/tang-truong/", "/404.html"]) assert.ok(html(f).includes(">Dành tặng em yêu ĐTL 🖤</p>"), f); });
test("có đủ 40 chuyên khoa", () => { assert.equal(readdirSync(path.join(DIST, "chuyen-khoa")).filter((d) => existsSync(path.join(DIST, "chuyen-khoa", d, "index.html"))).length, 40); });
test("trang cũ còn trong bộ đệm vẫn dùng được sau khi cập nhật: tên tệp cố định, chỉ mục ghi rõ bản dựng", () => {
  const meta = JSON.parse(readFileSync(path.join(DIST, "search/meta.json"), "utf8")), build = JSON.parse(readFileSync(path.join(DIST, "build.json"), "utf8")); assert.equal(meta.version, build.version); assert.match(build.version, /^[0-9a-f]{10}$/);
  const page = html("benh/viem-phoi/"); assert.match(page, /assets\/app\.js\?v=[0-9a-f]{10}"/); assert.match(page, /assets\/site\.css\?v=[0-9a-f]{10}"/); assert.ok(readFileSync(path.join(DIST, "assets/app.js"), "utf8").includes(build.version));
});

// ------------------------------------------------------------ what a reader meets beside the text, and the pages that gather
const DATASET = (f) => JSON.parse(readFileSync(path.join(DATA, f), "utf8"));
test("kết quả chia nhóm: bài đúng tên đứng riêng, mỗi nhóm tối đa bốn mục, số đếm khớp", async () => {
  const r = await engine.search("viêm phổi", { groups: 4 }), all = await find("viêm phổi"); assert.equal(r.best.u, "/benh/viem-phoi/"); assert.ok(r.best.parts.some((x) => x.u.endsWith("#pharm")));
  assert.deepEqual(r.groups.map((g) => g.key).slice(0, 5), ["benh", "dau-hieu", "thuoc", "luu-do", "huong-dan"]); assert.ok(r.groups.every((g) => g.items.length && g.items.length <= 4 && g.items.length <= g.total && g.items.every((i) => g.cats.includes(i.cat)))); assert.equal(r.groups.reduce((n, g) => n + g.total, 0), all.total); assert.ok(!r.groups.find((g) => g.key === "benh").items.some((i) => i.u.startsWith("/benh/viem-phoi/#")));
});
test("nhóm tiếp cận gồm triệu chứng và lưu đồ chẩn đoán; lọc theo nhóm giữ cả hai", async () => { const r = await find("ho", { cat: "dau-hieu" }); assert.ok(r.items.every((i) => ["dau-hieu", "tiep-can"].includes(i.cat))); const s = await find("tiếp cận trẻ ho sốt", { cat: "dau-hieu" }); assert.ok(s.items.some((i) => i.cat === "tiep-can")); });
test("tìm được phác đồ, hướng dẫn, thuốc, công cụ theo tên trong gợi ý", async () => { const has = async (q, cat) => assert.ok((await engine.suggest(q, 10)).some((x) => x.c === cat), `${q} → ${cat}`); await has("cắt cơn co giật", "luu-do"); await has("parac", "thuoc"); await has("khoảng trống anion", "cong-cu"); await has("hen ph", "benh"); });
test("mọi hình, lưu đồ, bảng của danh mục đứng trong bài, được đánh số và có trong mục lục", () => {
  const v = DATASET("visuals.json"), pics = v.filter((x) => x.type === "IMAGE"); assert.ok(pics.length > 150 && v.length > 400);
  const seen = new Map(), at = (s) => seen.get(s) ?? (seen.set(s, html(placeOf(s))), seen.get(s)); for (const x of v) { const h = at(x.article_id), id = `hinh-${x.visual_id.split("/")[1]}`; assert.ok(h.includes(`id="${id}" data-kind="${x.type}"`), x.visual_id); assert.match(h, new RegExp(`<a href="#${id}"><span class="muted">(Hình|Lưu đồ|Bảng|Biểu đồ|Sơ đồ) \\d+</span>`)); }
  const k = html("benh/benh-kawasaki/"), fig = k.slice(k.indexOf('id="hinh-da-niem-mac"'), k.indexOf("</figure>", k.indexOf('id="hinh-da-niem-mac"'))); for (const s of ["Hình 1.", "Nguồn:", "CC-BY-4.0", "chưa có bác sĩ duyệt", "width=", "loading=\"lazy\""]) assert.ok(fig.includes(s), s); assert.ok(k.indexOf('id="lam-sang"') < k.indexOf('id="hinh-da-niem-mac"') && k.indexOf('id="hinh-da-niem-mac"') < k.indexOf('id="chan-doan"'));
  const near = pics.filter((x) => x.after); assert.ok(near.length > 80); for (const x of near) assert.match(html(placeOf(x.article_id)), new RegExp(`href="#hinh-${x.visual_id.split("/")[1]}">\\(Hình \\d+\\)</a>`), x.visual_id);
});
test("sơ đồ cơ chế: hai khổ vẽ, đọc được bằng chữ, nói rõ là hình tự vẽ, giả thuyết có dấu riêng", () => {
  const v = DATASET("visuals.json").filter((x) => x.image_type === "MECHANISM" && x.type !== "IMAGE"); assert.ok(v.length > 200, String(v.length));
  for (const x of v.filter((_, i) => i % 9 === 0)) { const h = html(placeOf(x.article_id)), i = h.indexOf(`id="hinh-${x.visual_id.split("/")[1]}"`), f = h.slice(i, h.indexOf("</figure>", i)); assert.equal((f.match(/<svg/g) ?? []).length, 2, x.visual_id); assert.ok(f.includes("Đọc sơ đồ bằng chữ"), x.visual_id); assert.match(f, /class="cite"/, x.visual_id); }
  const w = html("benh/u-wilms/"); assert.ok(w.includes("còn là giả thuyết"));
});
test("danh mục hình của bài chia nhóm theo loại; ô dẫn sang bài khác có liên kết", () => {
  const g = html("benh/ghe/"), i = g.indexOf('id="ds-hinh"'); assert.ok(i > 0); for (const s of ["Ảnh lâm sàng", "Cơ chế bệnh sinh"]) assert.ok(g.slice(i).includes(s), s); assert.match(html("chu-de/dau-bung/"), /<p class="to small"><a href="[^"]*benh\/long-ruot\/">Xem bài Lồng ruột<\/a>/);
});
test("ảnh trong bài: loại, quyền dùng, mô tả thay thế có đủ ở danh mục", () => { for (const x of DATASET("visuals.json").filter((x) => x.type === "IMAGE")) { assert.match(x.license, /^(CC|US-PUBLIC-DOMAIN|PD|PUBLIC)/i, x.visual_id); assert.match(x.permission_status, /^VERIFIED/, x.visual_id); assert.ok(x.alt_text.length > 15 && x.attribution_text.length > 10, x.visual_id); } });
test("biểu đồ tự dựng đúng con số của phát biểu và có nguồn", () => { const h = html("benh/truot-chom-xuong-dui/"), i = h.indexOf('id="hinh-vi-tri-dau"'), f = h.slice(i, h.indexOf("</figure>", i)); for (const s of ["52%", "13,9%", 'width="52%"', 'class="cite"', "Nguồn: <a"]) assert.ok(f.includes(s), s); });
test("mỗi chuyên khoa có đủ các phần mà dữ liệu cho phép, không có liên kết trống", () => {
  for (const s of DATASET("specialties.json")) { const h = html(`chuyen-khoa/${s.slug}/`); assert.ok(h.includes('id="tong-quan"'), s.slug); assert.ok(h.includes('id="huong-dan"') || h.includes('id="nghien-cuu"'), s.slug); }
  const h = html("chuyen-khoa/ho-hap-nhi/"); for (const k of ["tong-quan", "benh", "trieu-chung", "chan-doan", "xet-nghiem", "dieu-tri", "thuoc", "huong-dan", "nghien-cuu"]) assert.ok(h.includes(`<section class="sec" id="${k}">`), k); const n = DATASET("report.json").specialties.length; assert.equal(n, 40);
});
test("trang chủ gọn, không tự nhận là được xem nhiều; các trang gom có nội dung thật", () => {
  const h = html("/"); assert.ok(h.length < 30_000, String(h.length)); assert.ok(!/xem nhiều|phổ biến nhất/i.test(h)); for (const p of ["cap-cuu", "trieu-chung", "tieu-chuan", "so-sanh", "cong-cu"]) assert.ok(html(`${p}/`).length > 8_000, p); assert.ok(html("tieu-chuan/").includes("Phân loại, mức độ nặng")); assert.ok(html("cong-cu/khoang-trong-anion/").includes("Anion gap (AG) = Na+"));
});
test("số trên trang chủ đúng với dữ liệu: bài tổng quan, thuốc, lưu đồ và bảng", () => {
  const h = html("").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "), topics = readdirSync(path.join(DATA, "topics")).map((f) => JSON.parse(readFileSync(path.join(DATA, "topics", f), "utf8")));
  const shown = (w) => Number(new RegExp(`([\\d .]+) ${w}`).exec(h)?.[1].replace(/\D/g, "")); assert.equal(shown("bài tổng quan"), topics.filter((t) => t.article).length); assert.equal(shown("thuốc, liều có nguồn"), readdirSync(path.join(DATA, "drugs")).length);
  assert.equal(shown("lưu đồ và bảng"), topics.flatMap((t) => t.figures ?? []).filter((f) => !["CHART", "MECHANISM"].includes(f.kind)).length);
});
test("số hàng nghìn không bị ngắt giữa hai dòng: trong mọi bài, dấu cách giữa các hàng là dấu cách không ngắt", () => {
  let seen = 0; for (const s of readdirSync(path.join(DIST, "benh"))) { const f = path.join(DIST, "benh", s, "index.html"); if (!existsSync(f)) continue; const t = readFileSync(f, "utf8").replace(/<(script|style)\b[\s\S]*?<\/\1>/g, "").replace(/<[^>]+>/g, "\n"); assert.ok(!/\d \d{3}(?!\d)/.test(t), `${s}: ${/.{0,20}\d \d{3}(?!\d).{0,10}/.exec(t)?.[0]}`); seen += (t.match(/\d\u00a0\d{3}(?!\d)/g) ?? []).length; }
  assert.ok(seen > 100);
});
// ------------------------------------------------------------------ immunization (directive 16)
test("tiêm chủng: câu hỏi thường gặp ra đúng trang", async () => {
  await first("lịch tiêm chủng mở rộng", "/tiem-chung/lich/vn-epi-2026/"); await first("tiêm chủng", "/tiem-chung/tong-quan/"); await first("vắc xin phế cầu", "/tiem-chung/vac-xin-phe-cau/"); await first("BCG", "/tiem-chung/vac-xin-bcg/"); await first("MMR", "/tiem-chung/vac-xin-soi-quai-bi-rubella/"); await first("vắc xin 6 trong 1", "/tiem-chung/vac-xin-phoi-hop/"); await first("trẻ 2 tháng tiêm gì", "/tiem-chung/lich/theo-tuoi/");
  await among("vaccine sởi", "/tiem-chung/vac-xin-soi/", 2); await among("catch-up vaccination", "/tiem-chung/tiem-chung-bu/", 1); await among("tiêm phòng dại", "/tiem-chung/vac-xin-dai/", 1); await among("Hexaxim", "/cong-cu/so-sanh-vac-xin/#hexaxim", 5); await among("chống chỉ định vắc xin rota", "/tiem-chung/vac-xin-rota/", 1); await among("sốt sau tiêm", "/cong-cu/phan-ung-sau-tiem/", 3); await among("sốt sau khi tiêm", "/cong-cu/phan-ung-sau-tiem/", 3); await first("thủy đậu", "/benh/thuy-dau/");
  for (const [q, s] of [["tiêm phòng sau hóa trị", "tre-ung-thu"], ["gây mê tiêm chủng", "truoc-phau-thuat"], ["trẻ động kinh có tiêm được không", "benh-than-kinh"], ["ghép tế bào gốc tiêm lại", "sau-ghep"], ["đi nước ngoài cần tiêm gì", "du-lich-chong-dich"]]) await among(q, `/tiem-chung/tiem-chung-${s}/`, 3);
  await among("do dự vắc xin", "/tiem-chung/tu-van-tiem-chung/", 3); await among("dị ứng trứng tiêm cúm", "/tiem-chung/tiem-chung-tre-di-ung/", 3); await among("tiêm bù trẻ nhập học", "/tiem-chung/tiem-chung-bu/", 2);
  assert.equal((await engine.search("vắc xin phế cầu", { groups: 4 })).groups[0].key, "tiem-chung"); assert.ok((await engine.suggest("vac xin ph")).some((x) => x.t === "Vắc xin phế cầu"));
});
test("tiêm chủng: lịch mở rộng, dịch vụ và quốc tế đứng riêng, có phiên bản và nguồn", () => {
  const I = DATASET("immunization.json"), now = I.schedules.filter((s) => s.kind === "EPI" && s.status === "CURRENT"); assert.equal(now.length, 1); assert.ok(I.schedules.some((s) => s.kind === "EPI" && s.status === "REPLACED")); assert.ok(I.schedules.some((s) => s.kind === "SERVICE")); assert.ok(I.schedules.filter((s) => s.kind === "INTERNATIONAL").length >= 2);
  const h = html(`tiem-chung/lich/${now[0].id}/`); for (const r of now[0].rows) assert.ok(h.includes(`id="${r.id}"`), r.id); for (const s of ["Đang áp dụng", "Cơ quan ban hành", "Rà soát nguồn", "chưa có bác sĩ duyệt", "Chỉ ở địa phương đang triển khai", "Tiêm miễn phí trên cả nước", `data-review-by="${now[0].review_by}"`]) assert.ok(h.includes(s), s);
  const old = I.schedules.find((s) => s.status === "REPLACED"), o = html(`tiem-chung/lich/${old.id}/`); assert.ok(o.includes(`/tiem-chung/lich/${now[0].id}/`)); assert.ok(!o.includes("Đang áp dụng</span>"));
  const all = html("tiem-chung/lich/"); for (const s of I.schedules) assert.ok(all.includes(`/tiem-chung/lich/${s.id}/`), s.id);
});
test("tiêm chủng: mỗi bệnh phòng được dẫn sang vắc xin và ngược lại", () => {
  const I = DATASET("immunization.json"); let n = 0; for (const g of I.catalogue.vaccines.flatMap((x) => x.items)) for (const d of g.prevents) { const at = placeOf(d); assert.ok(html(at).includes(`/tiem-chung/${g.slug}/"`), `${d} → ${g.slug}`); assert.ok(html(`tiem-chung/${g.slug}/`).includes(`/${at}"`), `${g.slug} → ${d}`); n++; } assert.ok(n >= 25, String(n));
  for (const p of ["chu-de/tiem-chung", "chu-de/vac-xin-hpv"]) assert.match(html(`${p}/`), /http-equiv="refresh"/); for (const p of ["", "benh/benh-soi/", "thuoc/"]) assert.match(html(p), /<a href="[^"]*\/tiem-chung\/"/);
});
test("tiêm chủng: tóm tắt của vắc xin nói ngay phạm vi triển khai, không để hiểu là miễn phí cả nước", () => { const brief = (s) => { const h = html(`tiem-chung/${s}/`), i = h.indexOf('id="tom-tat"'); return h.slice(i, h.indexOf("</dl>", i)); }; for (const s of ["vac-xin-hpv", "vac-xin-phe-cau"]) { assert.ok(brief(s).includes("Chỉ ở địa phương đang triển khai"), s); assert.ok(!brief(s).includes("trên cả nước"), s); } assert.ok(brief("vac-xin-bcg").includes("Tiêm miễn phí trên cả nước")); assert.ok(!brief("vac-xin-thuy-dau").includes("Tiêm miễn phí")); });
test("tiêm chủng: công cụ nói rõ không kết luận đủ điều kiện tiêm, không gửi dữ liệu đi", () => { for (const p of ["lich-tiem-theo-tuoi", "tra-tiem-bu", "khoang-cach-tiem"]) { const h = html(`cong-cu/${p}/`); assert.ok(h.includes("không kết luận trẻ đủ điều kiện tiêm") && h.includes("không gửi đi"), p); assert.match(h, /data-vax-(plan|catch|gap)=/); } });
// ------------------------------------------------------------------ clinical reasoning (directive 18)
test("đọc xét nghiệm: tìm được công cụ, và không che bài bệnh", async () => {
  await among("đọc khí máu", "/cong-cu/khi-mau/", 2); await among("ABG", "/cong-cu/khi-mau/", 5); await among("khí máu động mạch", "/chu-de/khi-mau-dong-mach/", 3); await among("đọc dịch não tủy", "/cong-cu/dich-nao-tuy/", 2); await among("dịch não tủy", "/chu-de/dich-nao-tuy/", 3); await among("tiếp cận bệnh nhân", "/tiep-can/", 1);
  for (const [q, u] of [["viêm màng não", "/benh/viem-mang-nao/"], ["nhiễm toan ceton", "/benh/nhiem-toan-ceton/"], ["lao màng não", "/benh/lao-mang-nao/"]]) if (existsSync(path.join(DIST, u))) await among(q, u, 2);
});
test("đọc xét nghiệm: trang có đủ quy tắc, nguồn, giới hạn, và dẫn hai chiều với bài", () => {
  const R = DATASET("reasoning.json"); assert.equal(R.length, 2); const hub = html("tiep-can/"); let links = 0;
  for (const m of R) {
    const h = html(`cong-cu/${m.slug}/`), { cited, names } = JSON.parse(h.match(/ data-rules="([^"]*)"/)[1].replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'").replace(/&amp;/g, "&")); assert.ok(hub.includes(`/cong-cu/${m.slug}/"`)); assert.match(h, /assets\/reasoning\.js\?v=/);
    for (const s of ["Chưa có bác sĩ duyệt và chưa có nghiên cứu thẩm định trên bệnh nhân", "không lưu và không gửi đi", "không kết luận chẩn đoán và không chỉ định thuốc hay liều"]) assert.ok(h.includes(s), `${m.slug}: ${s}`);
    for (const c of m.causes) { assert.ok(html(placeOf(c.topic)).includes(`/cong-cu/${m.slug}/"`), `${c.topic} → ${m.slug}`); assert.ok(names[c.topic][1].endsWith(`/${placeOf(c.topic)}`), c.topic); links++; } for (const [k, [text, label, at, , page]] of Object.entries(cited)) assert.ok(text && label && at && page, k);
    const own = { "khi-mau": "chu-de/khi-mau-dong-mach", "dich-nao-tuy": "chu-de/dich-nao-tuy" }[m.slug]; assert.ok(html(`${own}/`).includes(`/cong-cu/${m.slug}/"`), `${own} → công cụ`);
  }
  // an article that calls for the test leads to the tool, also when no rule names the article
  for (const [k, tool] of [["ngung-tuan-hoan", "khi-mau"], ["viem-ruot-hoai-tu", "khi-mau"], ["trang-thai-dong-kinh", "dich-nao-tuy"]]) assert.ok(html(placeOf(k)).includes(`/cong-cu/${tool}/"`), `${k} → ${tool}`);
  assert.ok(links >= 30, String(links)); for (const p of ["", "cap-cuu/", "trieu-chung/", "benh/viem-phoi/"]) assert.match(html(p), /href="[^"]*\/tiep-can\/"/, p);
});
test("tiếp cận theo hội chứng: tìm được trang, và bài bệnh vẫn đứng đầu khi tìm tên bệnh", async () => {
  await among("tiếp cận co giật", "/tiep-can/co-giat/", 2); await among("tiếp cận trẻ khó thở", "/tiep-can/kho-tho/", 2); await first("lưu đồ khó thở", "/chu-de/kho-tho/#hinh-tiep-can"); await among("nghi nhiễm khuẩn huyết", "/tiep-can/nhiem-khuan-huyet/", 3); await among("nghi viêm màng não", "/tiep-can/viem-mang-nao/", 3); await among("approach to seizure", "/tiep-can/co-giat/", 3);
  await among("tiếp cận trẻ sốt", "/tiep-can/sot/", 2); await among("tiếp cận hôn mê", "/tiep-can/roi-loan-y-thuc/", 2); await among("trẻ rối loạn ý thức", "/tiep-can/roi-loan-y-thuc/", 3); await among("tiếp cận mất nước", "/tiep-can/mat-nuoc/", 2); await among("approach to dehydration", "/tiep-can/mat-nuoc/", 3);
  await among("tiếp cận trẻ nôn", "/tiep-can/non-tieu-chay/", 2); await among("tiếp cận tiêu chảy", "/tiep-can/non-tieu-chay/", 3); await among("tiếp cận đau bụng cấp", "/tiep-can/dau-bung-cap/", 2); await among("tiếp cận vàng da", "/tiep-can/vang-da/", 2); await among("approach to jaundice", "/tiep-can/vang-da/", 3); await among("approach to abdominal pain", "/tiep-can/dau-bung-cap/", 3);
  for (const [q, u] of [["co giật", "/co-giat/"], ["khó thở", "/kho-tho/"], ["nhiễm khuẩn huyết", "/nhiem-khuan-huyet/"], ["viêm màng não", "/viem-mang-nao/"], ["sốt", "/sot/"], ["hôn mê", "/hon-me/"], ["mất nước", "/mat-nuoc/"], ["nôn", "/non/"], ["tiêu chảy cấp", "/tieu-chay-cap/"], ["đau bụng cấp", "/dau-bung-cap/"], ["vàng da", "/vang-da/"]]) { const at = placeOf(u.split("/")[1]); await among(q, `/${at}`, 2); }
});
test("tiếp cận theo hội chứng: đủ mười phần, dòng nào cũng nêu nguồn, dẫn hai chiều với bài", () => {
  const A = DATASET("approach.json"), hub = html("tiep-can/"); assert.equal(A.length, 10);
  for (const p of A) {
    const h = html(`tiep-can/${p.slug}/`), at = placeOf(p.topic); assert.equal((h.match(/<section class="sec part"/g) ?? []).length, 11, p.slug); assert.ok(hub.includes(`/tiep-can/${p.slug}/"`), p.slug); assert.ok(html(at).includes(`/tiep-can/${p.slug}/"`), `${at} → ${p.slug}`); assert.ok(h.includes(`/${at}"`), `${p.slug} → ${at}`);
    for (const s of ["Chưa có bác sĩ duyệt", "không phải quy định chung của cả nước", "không thay cho đánh giá tại giường bệnh"]) assert.ok(h.includes(s), `${p.slug}: ${s}`);
    // a number in the text leads to an entry of the list, and no line of the ten parts stands without one
    const list = new Set([...h.matchAll(/ id="(tl-\d+)"/g)].map((m) => m[1])), marks = [...h.matchAll(/href="#(tl-\d+)"/g)].map((m) => m[1]); assert.ok(list.size >= 10 && marks.length > 80, p.slug); for (const m of marks) assert.ok(list.has(m), `${p.slug}: ${m}`);
    for (const m of h.matchAll(/<dd>(.*?)<\/dd>/gs)) assert.ok(m[1].includes('class="cite"'), `${p.slug}: ${m[1].slice(0, 90)}`); for (const c of p.parts[4].blocks.flatMap((b) => b.causes ?? []).flatMap((g) => g.rows)) if (c.topic) assert.ok(h.includes(`/${placeOf(c.topic)}"`), `${p.slug} → ${c.topic}`);
  }
  // a hospital is named as a hospital, never by an acronym that a reader may take for a national body
  for (const p of A) assert.doesNotMatch(html(`tiep-can/${p.slug}/`), /class="from">(?:RCH|NHP)/);
});
