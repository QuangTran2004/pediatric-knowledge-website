// The welcome card. The letter is the author's own text: it must stay word for word, and must cost nothing to a reader who has already seen it.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { LETTER, TOP } from "../site/client/card.js";

const DIST = process.env.DIST_DIR ?? fileURLToPath(new URL("../dist/", import.meta.url)), at = (p) => path.join(DIST, p), read = (p) => readFileSync(at(p), "utf8");
const WORDS = [
  "Gửi em yêu,",
  "Có những điều đẹp đẽ bắt đầu từ tình yêu.",
  "PEDIATRIC KNOWLEDGE được tạo nên từ niềm say mê khoa học, tình yêu dành cho y học và mong muốn mang tri thức đến gần hơn với mọi người. Nhưng có một điều đặc biệt mà có lẽ không phải ai cũng biết: phía sau công trình này còn có hình bóng của em.",
  "Anh muốn dành tặng em một điều gì đó có thể tồn tại lâu dài. Không chỉ là một món quà cho riêng hôm nay, mà là một công trình có thể tiếp tục phát triển, mang lại giá trị và giúp ích cho nhiều người trong tương lai.",
  "Từng kiến thức được tìm kiếm, từng nội dung được hoàn thiện, từng bước nhỏ trên hành trình xây dựng nền tảng này đều mang theo một phần tình cảm anh gửi gắm.",
  "Anh luôn tin rằng tình yêu không chỉ nằm trong những lời nói, mà còn được thể hiện qua những điều chúng ta cố gắng tạo dựng và trao đi.",
  "Nếu một ngày nào đó, có một em bé được chăm sóc tốt hơn, một gia đình tìm được thông tin hữu ích hơn, hay một người làm y tế có thêm kiến thức để giúp đỡ bệnh nhi, anh mong rằng em sẽ biết: trong những điều tốt đẹp ấy có một phần tình yêu anh dành cho em.",
  "Từ tình yêu dành cho một người, anh mong có thể lan tỏa những điều tốt đẹp đến thật nhiều người.",
  "Thương em!",
  "Dành tặng em yêu ĐTL. 🖤"
];

test("lời thư đúng nguyên văn, đủ đoạn, đúng thứ tự", () => {
  assert.deepEqual(LETTER.flat().map(([, text]) => text), WORDS); assert.equal(TOP, "A little something from my heart");
});
test("thiệp nằm ở tệp riêng, trang chỉ tải khi thiệp hiện", () => {
  const files = readdirSync(at("assets")), one = (re) => { const f = files.filter((x) => re.test(x)); assert.equal(f.length, 1, String(re)); return f[0]; };
  const js = one(/^card\.js$/), css = one(/^card\.css$/), app = read(`assets/${one(/^app\.js$/)}`);
  assert.match(app, /\/assets\/card\.js\?v=[0-9a-f]{10}/); assert.match(app, /\/assets\/card\.css\?v=[0-9a-f]{10}/); assert.ok(js && css); assert.ok(!app.includes("Ephesis"));
  for (const p of ["index.html", "benh/viem-phoi/index.html", "tim-kiem/index.html"]) { const t = read(p); assert.ok(!t.includes("assets/card.") && !t.includes("Thương em!"), p); }
  const sheet = read(`assets/${css}`); for (const [, f] of sheet.matchAll(/url\("(fonts\/[^"]+)"\)/g)) assert.ok(existsSync(at(`assets/${f}`)), f);
  assert.match(sheet, /prefers-reduced-motion/); assert.doesNotMatch(sheet.replaceAll("http://www.w3.org/2000/svg", ""), /https?:/); assert.ok(existsSync(at("assets/fonts/LICENSE-ephesis.txt")));
});
