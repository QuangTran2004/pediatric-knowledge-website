import assert from "node:assert/strict";
import { test } from "node:test";
import { identifier } from "../site/client/engine.js";
import { fold, hasAccents, near, norm, words } from "../site/client/text.js";

test("dấu thanh đặt kiểu cũ hay mới là một chữ, nhưng chữ khác nghĩa không bị gộp", () => {
  assert.equal(norm("Hoà"), norm("hòa")); assert.equal(norm("thuỷ đậu"), norm("thủy đậu")); assert.equal(norm("KHOẺ"), norm("khỏe"));
  assert.equal(norm("quý"), "quý"); assert.notEqual(norm("sởi"), norm("sỏi")); assert.notEqual(norm("quả"), norm("quà"));
});
test("bỏ dấu để tìm khi gõ không dấu", () => { assert.equal(fold("Đái tháo đường"), "dai thao duong"); assert.equal(hasAccents("viem phoi"), false); assert.equal(hasAccents("viêm phổi"), true); assert.deepEqual(words("IL-6, vitamin D3; 0,5 mg/kg"), ["il", "6", "vitamin", "d3", "0", "5", "mg", "kg"]); });
test("nhận ra PMID, DOI và mã thử nghiệm", () => { assert.equal(identifier("PMID: 31232459"), "#pmid-31232459"); assert.equal(identifier("31232459"), "#pmid-31232459"); assert.equal(identifier("https://doi.org/10.1002/14651858.CD013106.pub2."), "=10.1002/14651858.cd013106.pub2"); assert.equal(identifier("NCT01234567"), "#nct-nct01234567"); assert.equal(identifier("viêm phổi 2024"), null); assert.equal(identifier("2024"), null); });
test("khoảng cách chữ để gợi ý chính tả", () => { assert.equal(near("kawsaki", "kawasaki", 1), 1); assert.equal(near("ho", "hen", 1), 2); });
