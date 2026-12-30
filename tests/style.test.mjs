import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const css = readFileSync(new URL("../site/styles.css", import.meta.url), "utf8"), card = readFileSync(new URL("../site/card.css", import.meta.url), "utf8");
test("kiểu chữ và màu không dựa vào lệnh mà điện thoại vài năm tuổi không hiểu", () => {
  // Safari before 17.5 and Chrome before 123 drop every line that uses light-dark(): the flowcharts lost their frames, the drawings turned black
  for (const [name, t] of [["styles.css", css], ["card.css", card]]) {
    assert.doesNotMatch(t, /light-dark\(/, name); assert.doesNotMatch(t, /(^|[;{}]\s*)&/m, `${name}: luật lồng nhau`);
    for (const m of t.matchAll(/([a-z-]+): [^;{}]*\d[dsl]vh[^;{}]*;/g)) assert.match(t.slice(Math.max(0, m.index - 120), m.index), new RegExp(`${m[1]}: [^;{}]*\\dvh[^;{}]*;\\s*$`), `${name}: ${m[0]} cần một dòng vh đứng trước`);
    for (const m of t.matchAll(/([a-z-]+): [^;{}]*color-mix\([^;{}]*;?/g)) assert.match(t.slice(Math.max(0, m.index - 120), m.index), new RegExp(`${m[1]}: [^;{}]*;\\s*$`), `${name}: ${m[0]} cần màu dự phòng đứng trước`);
  }
});
test("bộ màu tối theo máy và theo người đọc chọn là một, đủ mọi màu của bộ sáng", () => {
  const vars = (s) => Object.fromEntries([...s.matchAll(/(--[a-z-]+): ([^;]+);/g)].map((m) => [m[1], m[2]])), light = vars(css.slice(css.indexOf(":root {"), css.indexOf("}", css.indexOf(":root {")))), dark = [...css.matchAll(/color-scheme: dark; ([^}]+)\}/g)].map((m) => vars(m[1]));
  assert.equal(dark.length, 2); assert.deepEqual(dark[0], dark[1]); assert.deepEqual(Object.keys(dark[0]).sort(), Object.keys(light).filter((k) => !["--sans", "--serif"].includes(k)).sort());
});
