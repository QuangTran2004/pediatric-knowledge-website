// The card that greets a reader once per visit: a letter for ĐTL. app.js decides when; this file is fetched only then.
// The words are the author's own. Change them here only at the author's request; tests/card.test.mjs keeps a copy to compare with.
export const TOP = "A little something from my heart";
export const LETTER = [
  [
    ["title", "Gửi em yêu,"],
    ["lead", "Có những điều đẹp đẽ bắt đầu từ tình yêu."],
    ["p", "PEDIATRIC KNOWLEDGE được tạo nên từ niềm say mê khoa học, tình yêu dành cho y học và mong muốn mang tri thức đến gần hơn với mọi người. Nhưng có một điều đặc biệt mà có lẽ không phải ai cũng biết: phía sau công trình này còn có hình bóng của em."],
    ["p", "Anh muốn dành tặng em một điều gì đó có thể tồn tại lâu dài. Không chỉ là một món quà cho riêng hôm nay, mà là một công trình có thể tiếp tục phát triển, mang lại giá trị và giúp ích cho nhiều người trong tương lai."],
  ],
  [
    ["p", "Từng kiến thức được tìm kiếm, từng nội dung được hoàn thiện, từng bước nhỏ trên hành trình xây dựng nền tảng này đều mang theo một phần tình cảm anh gửi gắm."],
    ["p", "Anh luôn tin rằng tình yêu không chỉ nằm trong những lời nói, mà còn được thể hiện qua những điều chúng ta cố gắng tạo dựng và trao đi."],
    ["p", "Nếu một ngày nào đó, có một em bé được chăm sóc tốt hơn, một gia đình tìm được thông tin hữu ích hơn, hay một người làm y tế có thêm kiến thức để giúp đỡ bệnh nhi, anh mong rằng em sẽ biết: trong những điều tốt đẹp ấy có một phần tình yêu anh dành cho em."],
    ["wish", "Từ tình yêu dành cho một người, anh mong có thể lan tỏa những điều tốt đẹp đến thật nhiều người."],
    ["love", "Thương em!"],
    ["sign", "Dành tặng em yêu ĐTL. 🖤"],
  ],
];

const HEART = '<svg class="lt-heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C5.5 15.6 2.5 12.3 2.5 8.4c0-3 2.2-5.2 4.9-5.2 1.9 0 3.6 1 4.6 2.8 1-1.8 2.7-2.8 4.6-2.8 2.7 0 4.9 2.2 4.9 5.2 0 3.9-3 7.2-9.5 12.6z"/></svg>';
const CROSS = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg>';
const SPRIG = '<path d="M12 192C6 84 74 16 190 10M71.2 48.7Q76.2 57.7 83.2 61.7M11.7 176.1C4.9 175.2 -0.7 167.9 -1.5 160.6C5.1 163 11.2 169.9 11.7 176.1M10.1 174.2L1.4 164M13.4 152C14.2 144.5 21.9 138.2 29.9 137.1C27.4 144.3 20.1 151.2 13.4 152M15.3 150.2L26.2 140.4M17.8 129.5C10.5 126.4 6.4 116.5 7.7 108C14.3 112.8 19.1 122.3 17.8 129.5M16.6 126.9L9.9 112.7M24.8 108.7C27.7 100.9 37.8 96.3 46.6 97.2C42 104.3 32.3 109.7 24.8 108.7M27.4 107.3L41.8 99.7M34.4 89.7C28 84.3 26.9 73.1 30.9 64.9C36.1 71.7 38 82.8 34.4 89.7M34 86.7L31.6 70.4M82.3 41C88.3 36.6 98.2 38 104.4 43C97.4 46.1 87.4 45.5 82.3 41M84.9 41.3L99.5 42.6M101.8 30.3C100.2 23.7 104.8 15.8 111.3 12.3C111.5 19.3 107.4 27.5 101.8 30.3M103 28.2L109.2 16.3M123.5 21.8C129.1 19.4 136.7 22.4 140.7 27.6C134.6 28.7 126.8 26.3 123.5 21.8M125.6 22.5L136.9 26.3M147.3 15.4C147.2 10.1 152.3 5.1 157.8 3.7C156.6 9 152 14.4 147.3 15.4M148.5 14L155.5 6.3M169.6 11.7C174.7 10.6 180.7 14.3 183.2 19.2C177.9 19.3 171.7 16.1 169.6 11.7M171.3 12.6L180.2 17.6M190 10C192.8 6.4 198.6 6 202.9 8.3C199.3 11.2 193.6 12.1 190 10M191.5 9.8L200.1 8.7"/><path class="bloom" d="M63.4 67.7C69.4 59.9 77.5 64.2 74.3 71.1C73.1 78.6 64 77.6 63.4 67.7M60.3 70C69.6 73.4 68 82.4 60.5 81.4C53 82.6 51 73.6 60.3 70M57.1 67.8C56.9 77.7 47.8 78.9 46.3 71.5C42.9 64.7 50.9 60.1 57.1 67.8M58.3 64.1C48.8 66.9 44.8 58.6 51.4 55C56.8 49.6 63.7 55.8 58.3 64.1M62.2 64.1C56.5 55.9 63.2 49.6 68.7 54.7C75.5 58.2 71.7 66.6 62.2 64.1M47.4 89.5C53.5 88.2 55.6 93.6 51.3 95.6C47.6 98.7 43.6 94.5 47.4 89.5M44.9 89.4C48.1 94.8 43.6 98.5 40.4 95C36.3 92.5 39 87.3 44.9 89.4M44.3 87C40.1 91.7 35.2 88.6 37.6 84.4C38.7 79.7 44.4 80.7 44.3 87M46.4 85.7C40.6 83.1 42.1 77.5 46.8 78.5C51.6 78.1 52.4 83.8 46.4 85.7M48.3 87.2C48.9 81 54.7 80.6 55.3 85.4C57.1 89.8 51.9 92.4 48.3 87.2"/><circle cx="60.2" cy="66.8" r="2"/><circle cx="46.2" cy="87.8" r="1.4"/><circle cx="83.2" cy="63.7" r="2.6"/><circle cx="91.2" cy="57.7" r="1.8"/>';
const sprig = (c) => `<svg class="lt-sprig ${c}" viewBox="0 0 206 200" aria-hidden="true">${SPRIG}</svg>`;

function build() {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const card = el("dialog", "letter notranslate"); card.lang = "vi"; card.translate = false; card.setAttribute("aria-labelledby", "thiep-tieu-de"); card.dataset.testid = "thiep";
  const page = el("div", "lt-page"); page.tabIndex = 0; page.setAttribute("role", "document"); page.setAttribute("aria-labelledby", "thiep-tieu-de");
  const sheet = el("div", "lt-sheet"); sheet.innerHTML = sprig("lt-one") + sprig("lt-two");
  for (const [i, part] of LETTER.entries()) {
    const leaf = el("div", "lt-leaf");
    if (i === 0) { leaf.innerHTML = HEART; const top = el("p", "lt-top", TOP); top.lang = "en"; leaf.append(top); }
    for (const [role, text] of part) {
      if (role === "love") leaf.append(el("hr", "lt-rule"));
      const e = el(role === "title" ? "h2" : "p", `lt-${role}`, text); if (role === "title") e.id = "thiep-tieu-de"; leaf.append(e);
    }
    sheet.append(leaf);
  }
  page.append(sheet);
  const x = el("button", "lt-close"); x.type = "button"; x.setAttribute("aria-label", "Đóng thiệp"); x.innerHTML = CROSS;
  card.append(page, x); return { card, page, x };
}

const style = (href) => new Promise((ok, no) => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = href; l.onload = ok; l.onerror = no; document.head.append(l); });
const late = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** Opens the card once its style and handwriting are here. `busy()` true: the reader has already begun to type, so the card stays away. */
export async function openCard(css, { busy, closed }) {
  await style(css); await Promise.race([Promise.all([document.fonts.load('1em "Ephesis"', "Gửi"), document.fonts.load('1em "Ephesis"', "em")]), late(1500)]).catch(() => {});
  if (busy()) return;
  const { card, page, x } = build(), calm = matchMedia("(prefers-reduced-motion: reduce)").matches; let leaving = false; const open = new AbortController(); // everything set on the window ends with the card
  const close = async () => { if (leaving) return; leaving = true; closed(); open.abort(); if (!calm) { card.classList.add("lt-leaving"); await late(220); } card.close(); card.remove(); };
  const outside = (e) => { const r = card.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
  let from = false; card.addEventListener("pointerdown", (e) => { from = e.target === card && outside(e); }); // a selection dragged out of the letter does not close it
  card.addEventListener("click", (e) => { if (from && e.target === card && outside(e)) close(); });
  card.addEventListener("cancel", (e) => { e.preventDefault(); close(); }); card.addEventListener("close", () => { if (!leaving) { leaving = true; closed(); open.abort(); card.remove(); } }); x.addEventListener("click", close);
  // the page behind stays where it was: wheel, finger and keys move the letter only
  const still = () => page.scrollHeight <= page.clientHeight, hold = (e) => { if (e.cancelable && (still() || !page.contains(e.target))) e.preventDefault(); };
  for (const kind of ["wheel", "touchmove"]) addEventListener(kind, hold, { passive: false, signal: open.signal }); // on the window: a browser may not let the backdrop stop them
  card.addEventListener("keydown", (e) => { if (e.target === page && still() && [" ", "PageDown", "PageUp", "Home", "End", "ArrowDown", "ArrowUp"].includes(e.key)) e.preventDefault(); });
  if (matchMedia("(pointer: coarse)").matches) document.activeElement?.blur(); // otherwise the phone's keyboard opens when focus returns to the search box
  document.body.append(card); card.showModal(); page.focus({ preventScroll: true });
}
