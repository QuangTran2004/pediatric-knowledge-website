import assert from "node:assert/strict";
import { test } from "node:test";
import { authority } from "../site/lib/figure.mjs";
import { identifier } from "../site/client/engine.js";
import { fold, hasAccents, near, norm, words } from "../site/client/text.js";

test("dấu thanh đặt kiểu cũ hay mới là một chữ, nhưng chữ khác nghĩa không bị gộp", () => {
  assert.equal(norm("Hoà"), norm("hòa")); assert.equal(norm("thuỷ đậu"), norm("thủy đậu")); assert.equal(norm("KHOẺ"), norm("khỏe"));
  assert.equal(norm("quý"), "quý"); assert.notEqual(norm("sởi"), norm("sỏi")); assert.notEqual(norm("quả"), norm("quà"));
});
test("bỏ dấu để tìm khi gõ không dấu", () => { assert.equal(fold("Đái tháo đường"), "dai thao duong"); assert.equal(hasAccents("viem phoi"), false); assert.equal(hasAccents("viêm phổi"), true); assert.deepEqual(words("IL-6, vitamin D3; 0,5 mg/kg"), ["il", "6", "vitamin", "d3", "0", "5", "mg", "kg"]); });
test("nhận ra PMID, DOI và mã thử nghiệm", () => { assert.equal(identifier("PMID: 31232459"), "#pmid-31232459"); assert.equal(identifier("31232459"), "#pmid-31232459"); assert.equal(identifier("https://doi.org/10.1002/14651858.CD013106.pub2."), "=10.1002/14651858.cd013106.pub2"); assert.equal(identifier("NCT01234567"), "#nct-nct01234567"); assert.equal(identifier("viêm phổi 2024"), null); assert.equal(identifier("2024"), null); });
test("khoảng cách chữ để gợi ý chính tả", () => { assert.equal(near("kawsaki", "kawasaki", 1), 1); assert.equal(near("ho", "hen", 1), 2); });

test("chú thích dưới hình gọi đúng cấp của nguồn: Bộ Y tế, bệnh viện, tỉnh, nước ngoài", () => {
  const moh = { country: "VN", class: "MOH_NATIONAL", type: "GUIDELINE", issuer: "Bộ Y tế" }, province = { country: "VN", class: "EXPERT_OPINION", type: "GUIDELINE", issuer: "Sở Y tế Quảng Ngãi" }, cdc = { country: "US", class: "INTL_GUIDELINE", type: "GUIDELINE", issuer: "CDC" }, study = { country: "VN", class: "PUBLICATION", type: "COHORT", issuer: "Tạp chí" };
  assert.equal(authority([moh]), "Theo hướng dẫn của Bộ Y tế Việt Nam.");
  assert.equal(authority([province]), "Theo văn bản của Sở Y tế Quảng Ngãi, không phải hướng dẫn quốc gia.");
  assert.match(authority([cdc, province]), /^Theo văn bản của Sở Y tế Quảng Ngãi, không phải hướng dẫn quốc gia; có bổ sung/);
  assert.match(authority([cdc, study]), /^Theo hướng dẫn nước ngoài/);
  // the leaflet of a product is not an academic review
  const leaflet = { country: "EU", class: "PUBLICATION", type: "DRUG_LABEL", issuer: "EMA" };
  assert.match(authority([leaflet]), /^Theo tờ thông tin sản phẩm\. Thư viện chưa có hướng dẫn chính thức/);
  assert.match(authority([leaflet, study]), /^Theo tờ thông tin sản phẩm và tổng quan học thuật\./);
  // one box out of three from the Ministry does not make the figure the Ministry's guidance
  assert.match(authority([moh, cdc], [moh, cdc]), /^Theo hướng dẫn của Bộ Y tế Việt Nam, có bổ sung/);
  assert.match(authority([moh, cdc], [moh, cdc, cdc]), /^Tổng hợp từ nhiều nguồn, trong đó có hướng dẫn của Bộ Y tế Việt Nam; số sau mỗi ô/);
  const hospital = { country: "VN", class: "HOSPITAL_PROTOCOL", type: "GUIDELINE", issuer: "Bệnh viện Nhi đồng 1" };
  assert.equal(authority([hospital]), "Theo phác đồ của Bệnh viện Nhi đồng 1, không phải hướng dẫn quốc gia.");
  assert.match(authority([hospital, cdc]), /^Theo phác đồ của Bệnh viện Nhi đồng 1, không phải hướng dẫn quốc gia; có bổ sung từ nguồn khác/);
  assert.match(authority([hospital, cdc], [hospital, cdc, cdc]), /^Tổng hợp từ nhiều nguồn, trong đó có phác đồ của Bệnh viện Nhi đồng 1 \(không phải hướng dẫn quốc gia\)/);
});
