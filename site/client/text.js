// Vietnamese and English text handling shared by the index builder and the browser. No dependency, no DOM.

const TONES = [["oa", "òóỏõọ", "àáảãạ", "òa óa ỏa õa ọa"], ["oe", "òóỏõọ", "èéẻẽẹ", "òe óe ỏe õe ọe"], ["uy", "ùúủũụ", "ỳýỷỹỵ", "ùy úy ủy ũy ụy"]];
const PAIR = new Map();
for (const [base, , second, to] of TONES) { const out = to.split(" "); [...second].forEach((c, i) => PAIR.set(base[0] + c, out[i])); }

/** One way to place the tone mark: "hoà" and "hòa" are the same word. Accents are kept, because "sởi" (measles) is not "sỏi" (stone). */
export function norm(s) {
  const t = s.normalize("NFC").toLowerCase();
  return t.replace(/(^|[^q])([ou][àáảãạèéẻẽẹỳýỷỹỵ])(?!\p{L})/gu, (m, a, b) => (PAIR.has(b) ? a + PAIR.get(b) : m)).replace(/\s+/g, " ").trim();
}
/** Without accents, for readers who type without them. */
export const fold = (s) => s.normalize("NFD").replace(/\p{Mn}/gu, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
export const hasAccents = (s) => /[^\u0000-\u007f]/.test(s.normalize("NFC").replace(/[^\p{L}]/gu, "")) && fold(s) !== s.toLowerCase();
export const words = (s) => norm(s).match(/[\p{L}\p{N}]+/gu) ?? [];

/** Words that carry no meaning in a medical question. Never a word that changes one ("không", "trên", "dưới" are kept out of names only by position). */
export const STOP = new Set(("a an and are as at be by can do does for from has have how in is it of on or that the this to was what when which who why will with should " +
  "bị bé các cần cho có của cũng cùng cứ đã đang để được gì hay hoặc hơn khi là làm lúc mà một mỗi này nào nên nếu như nhưng những ở ra rồi sẽ tại thì thế trong từ và về với vì vào đến theo do sao phải ạ").split(" "));
export const STOP_FOLD = new Set("a an and are as at be by for from has have in is it of on or that the this to was were with bi cac can cho co cua da dang de duoc gi hay hoac hon khi la lam mot nay nao nen neu nhu nhung o ra tai thi trong tu va ve voi vi vao den theo do sao".split(" "));

/** Distance between two words, at most `max`; used only to suggest a correction. */
export function near(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i]; let low = i;
    for (let j = 1; j <= b.length; j++) { row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); low = Math.min(low, row[j]); }
    if (low > max) return max + 1;
    prev = row;
  }
  return prev[b.length];
}
export const slug = (s) => fold(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
