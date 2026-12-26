// The host may fail for one file for a moment: the reader must not notice.
import assert from "node:assert/strict";
import { test } from "node:test";
import { get } from "../site/client/net.js";

const serve = (...answers) => { let n = 0; globalThis.fetch = async () => { const a = answers[Math.min(n++, answers.length - 1)]; if (a instanceof Error) throw a; return { status: a, ok: a < 400 }; }; return () => n; };
test("máy chủ trả 503 thoáng qua thì tải lại và vẫn có dữ liệu", async () => { const asked = serve(503, 503, 200); assert.equal((await get("/x", undefined, [1, 1])).status, 200); assert.equal(asked(), 3); });
test("mất mạng trong chốc lát thì tải lại", async () => { const asked = serve(new TypeError("Failed to fetch"), 200); assert.equal((await get("/x", undefined, [1, 1])).status, 200); assert.equal(asked(), 2); });
test("tệp không có thật thì không hỏi lại; hỏng mãi thì trả đúng lỗi", async () => { let asked = serve(404); assert.equal((await get("/x", undefined, [1, 1])).status, 404); assert.equal(asked(), 1); asked = serve(503); assert.equal((await get("/x", undefined, [1, 1])).status, 503); assert.equal(asked(), 3); serve(new TypeError("mất mạng")); await assert.rejects(get("/x", undefined, [1, 1]), /mất mạng/); });
