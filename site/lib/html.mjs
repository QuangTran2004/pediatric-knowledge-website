// Page frame and the small pieces every page uses. Everything that comes from data goes through esc().
import { docPath } from "./data.mjs";

export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const cls = (...c) => c.filter(Boolean).join(" ");
/** Exact words of the Owner. Never changed, translated, shortened or removed. */
export const DEDICATION = "Dành tặng em yêu ĐTL 🖤";
/** The seven ways in, always in sight; the rest one click away. */
export const NAV = [["/chuyen-khoa/", "Chuyên khoa"], ["/benh/", "Bệnh học"], ["/thuoc/", "Thuốc"], ["/luu-do/", "Phác đồ"], ["/tiem-chung/", "Tiêm chủng"], ["/huong-dan/", "Hướng dẫn"], ["/cong-cu/", "Công cụ"]];
export const MORE = [["/tiep-can/", "Tiếp cận bệnh nhân"], ["/cap-cuu/", "Cấp cứu"], ["/trieu-chung/", "Triệu chứng"], ["/tieu-chuan/", "Tiêu chuẩn chẩn đoán"], ["/so-sanh/", "So sánh hướng dẫn"], ["/xet-nghiem/", "Xét nghiệm"], ["/hinh-anh/", "Hình ảnh"], ["/benh-hiem/", "Bệnh hiếm"], ["/tai-lieu/", "Tài liệu tham khảo"], ["/thuat-ngu/", "Từ điển thuật ngữ"], ["/da-luu/", "Đã lưu, đã xem"], ["/gioi-thieu/", "Giới thiệu"]];
export const day = (d) => (!d ? "" : /^\d{4}-\d{2}(-\d{2})?$/.test(d) ? d.split("-").reverse().join("/") : d);
export const int = (n) => new Intl.NumberFormat("vi-VN").format(n);
/** Clinical values: thousands set apart by a space, because "1.500" reads as one and a half next to sources that write decimals with a dot. */
export const val = (n, d = 3) => new Intl.NumberFormat("vi-VN", { maximumFractionDigits: d }).format(n).replaceAll(".", "\u00a0");
const LOGO = `<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#0b5768"/><path d="M9 25V8h7.2a5.4 5.4 0 0 1 0 10.8H13" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="22.5" cy="23.5" r="2.6" fill="#fff"/></svg>`;

export function makeSite(data, o) {
  const base = o.base.replace(/\/$/, ""), url = (p) => (/^(https?:|#|mailto:)/.test(p) ? p : base + p);
  const a = (p, label, attrs = "") => `<a href="${esc(url(p))}"${attrs}>${label}</a>`;
  const out = (href, label, c = "") => (/^https?:\/\//.test(href ?? "") ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer"${c ? ` class="${c}"` : ""}>${label}</a>` : "");
  const searchBox = (big) => `<form class="search" role="search" action="${url("/tim-kiem/")}" data-suggest><input class="input" type="search" name="q" autocomplete="off" spellcheck="false" aria-label="Tìm bệnh, thuốc, triệu chứng, hướng dẫn, PMID hoặc DOI" placeholder="${big ? "Tìm bệnh, thuốc, triệu chứng, phác đồ…" : "Tìm bệnh, thuốc, triệu chứng…"}"${big ? " autofocus" : ""}><button class="btn btn-main">Tìm</button></form>`;
  /** body is ready HTML; title and description are text. */
  function page({ path, title, description, body, script, wide, hero, noindex, refresh, reader }) {
    const here = [...NAV, ...MORE].filter(([h]) => path.startsWith(h)).map(([h]) => h)[0] ?? (/^\/chu-de\//.test(path) ? "/benh/" : /^\/dau-hieu\//.test(path) ? "/trieu-chung/" : null), list = (xs) => xs.map(([h, l]) => a(h, l, h === here ? ' aria-current="page"' : "")).join("");
    const full = path === "/" ? "PEDIATRIC KNOWLEDGE: tra cứu Nhi khoa có nguồn" : `${title} | PEDIATRIC KNOWLEDGE`;
    return `<!doctype html>
<html lang="vi" data-base="${esc(base)}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; object-src 'none'">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>${esc(full)}</title><meta name="description" content="${esc(description ?? title)}">${noindex ? '<meta name="robots" content="noindex">' : ""}${refresh ? `<meta http-equiv="refresh" content="0; url=${esc(url(refresh))}">` : ""}
${o.origin ? `<link rel="canonical" href="${esc(o.origin + url(path))}">` : ""}<link rel="icon" href="${url("/assets/icon.svg")}" type="image/svg+xml">
<link rel="stylesheet" href="${url(`/assets/${o.css}`)}"><script type="module" src="${url(`/assets/${o.js}`)}"></script>${reader ? `<script type="module" src="${url(`/assets/${o.reader}`)}"></script>` : ""}${script ? `<script type="module" src="${url(`/assets/${script === "reasoning" ? o.reasoning : o.tools}`)}"></script>` : ""}<script src="${url(`/assets/${o.pre}`)}"></script>
</head>
<body>
<a class="skip" href="#noi-dung">Tới nội dung chính</a>
<header class="head"><div class="wrap"><a class="brand" href="${url("/")}">${LOGO}<span>PEDIATRIC KNOWLEDGE</span></a>${hero || path === "/tim-kiem/" ? "" : searchBox(false)}<nav class="nav" aria-label="Danh mục chính">${list(NAV)}</nav><details class="menu"><summary class="btn btn-sm"><span class="few">Danh mục</span><span class="many">Thêm</span></summary><nav aria-label="Danh mục"><div class="first">${list(NAV)}</div>${list(MORE)}</nav></details><button type="button" class="icon i-theme" data-theme-toggle aria-label="Đổi nền sáng, tối" title="Đổi nền sáng, tối"></button></div></header>
${hero ?? ""}
<main id="noi-dung"><div class="${cls("wrap", wide && "wide")}">
${body}
</div></main>
<footer class="foot"><p class="small muted">Tài liệu tra cứu dành cho học tập và tham khảo. Không thay thế khám bệnh, đánh giá lâm sàng, tờ hướng dẫn sử dụng thuốc được phê duyệt và chỉ định của bác sĩ. Chưa có bác sĩ nào duyệt nội dung.</p><nav aria-label="Chân trang">${a("/gioi-thieu/", "Phương pháp và giới hạn")}${a("/gioi-thieu/#ban-quyen", "Nguồn và bản quyền")}${a("/thuat-ngu/", "Từ điển thuật ngữ")}${a("/hinh-anh/", "Thư viện hình ảnh")}${o.repo ? out(`${o.repo}/issues`, "Báo lỗi nội dung") : ""}</nav>
<p lang="vi" translate="no" class="dedication notranslate" data-testid="dedication">${DEDICATION}</p></footer>
</body>
</html>
`;
  }
  const head = ({ title, en, lead, crumbs, actions, badges }) => `<header class="phead">${crumbs ? `<nav class="crumbs" aria-label="Vị trí">${crumbs.map(([p, l]) => `${a(p, esc(l))}<span aria-hidden="true">/</span>`).join("")}</nav>` : ""}<div class="row"><div><h1>${esc(title)}</h1>${en ? `<p class="en" lang="en">${esc(en)}</p>` : ""}</div>${actions ? `<div class="chips noprint">${actions}</div>` : ""}</div>${badges ? `<div class="chips small" data-badges>${badges}</div>` : ""}${lead ? `<div class="lead">${lead}</div>` : ""}</header>`;

  const L = data.labels;
  const validity = (d) => (!d.validity || !L.validity[d.validity] ? "" : `<span class="badge ${d.validity === "CURRENT" ? "badge-ok" : d.validity === "PARTLY_SUPERSEDED" ? "badge-watch" : d.validity === "UNKNOWN" ? "" : "badge-alert"}"${d.validity_basis ? ` title="${esc(d.validity_basis)}"` : ""}>${L.validity[d.validity]}</span>`);
  const kindOf = (d) => `<span class="badge ${d.class === "MOH_NATIONAL" ? "badge-accent" : ""}">${esc(d.kind_vi ?? (["MOH_NATIONAL", "NATIONAL_CONSENSUS", "HOSPITAL_PROTOCOL", "UNIVERSITY_TEACHING", "INTL_GUIDELINE", "EXPERT_OPINION", "TRIAL_REGISTRY"].includes(d.class) ? L.source_class[d.class] : (L.doc_type[d.type] ?? d.type)))}</span>`;
  const issuer = (d) => d.issuer ?? d.journal ?? "Nguồn";
  /** Where a statement comes from: issuer, number, year, page, validity. */
  const source = (id, page) => { const d = data.doc.get(id); if (!d) return ""; return `<span class="src">${a(docPath(data, d, page), `${esc(issuer(d))}${d.number ? ` ${esc(d.number)}` : ""}${d.year ? `, ${d.year}` : ""}`)}${page ? `<span class="muted">trang ${page}</span>` : ""}${d.country ? `<span class="muted">${esc(L.country[d.country] ?? d.country)}</span>` : ""}${kindOf(d)}${validity(d)}</span>`; };
  const evidence = (x) => { const d = data.doc.get(x.doc); return `<details class="more"><summary>${x.quote ? (x.quote_lang === "vi" ? "Câu gốc" : "Câu gốc tiếng Anh") : "Vị trí trong nguồn"}</summary>${x.quote ? `<blockquote class="quote" lang="${x.quote_lang ?? "vi"}">${esc(x.quote)}</blockquote>` : `<p class="small muted">Nguồn giữ bản quyền nên trang này không đăng lại câu gốc.</p>`}${x.scanned ? `<p class="small muted">Chữ do máy nhận dạng từ bản quét nên có thể sai chính tả. Xem bản gốc khi cần số liệu.</p>` : ""}<p class="small"><span class="muted">${esc(x.locator)}</span> ${out(d?.url, "Mở nguồn gốc")}</p></details>`; };
  const statement = (c) => `<li class="${c.warning ? "warn" : ""}"><p>${esc(c.text)}</p>${source(c.doc, c.page)}${c.strength || c.certainty ? `<p class="small muted">${c.strength ? `Độ mạnh khuyến cáo: ${L.strength[c.strength]}${c.strength_original ? ` (“${esc(c.strength_original)}”)` : ""}. ` : ""}${c.certainty ? `Độ chắc chắn của bằng chứng: ${L.certainty[c.certainty]}${c.certainty_basis ? ` (${esc(c.certainty_basis)})` : ""}.` : ""}</p>` : ""}${c.reviewer ? `<p class="small"><span class="badge badge-ok">Bác sĩ đã duyệt: ${esc(c.reviewer)}</span></p>` : ""}${evidence(c)}</li>`;
  const statements = (xs) => `<ul class="rows">${xs.map(statement).join("")}</ul>`;
  const docRow = (d) => `<li><h3>${a(docPath(data, d), esc(d.title_vi ?? d.title))}</h3>${d.title_vi ? `<p class="small en" lang="en">${esc(d.title)}</p>` : ""}<p class="src"><span class="muted">${esc([issuer(d), d.number, day(d.published) || d.year || (d.updated && `cập nhật ${day(d.updated)}`)].filter(Boolean).join(", "))}</span>${kindOf(d)}${validity(d)}${d.retracted ? '<span class="badge badge-alert">Bài đã bị rút</span>' : ""}</p></li>`;
  const table = (b) => `<figure>${b.label || b.caption ? `<figcaption class="small strong">${esc([b.label, b.caption].filter(Boolean).join(". "))}</figcaption>` : ""}<div class="tablewrap" tabindex="0" role="region" aria-label="${esc(b.label ?? b.caption ?? "Bảng")}"><table class="table"><tbody>${b.rows.map((r) => `<tr>${r.map((c) => { const t = c.h ? "th" : "td"; return `<${t}${c.rs ? ` rowspan="${c.rs}"` : ""}${c.cs ? ` colspan="${c.cs}"` : ""}>${esc(c.t)}</${t}>`; }).join("")}</tr>`).join("")}</tbody></table></div>${b.foot ? `<p class="small muted">${esc(b.foot)}</p>` : ""}</figure>`;
  const licenseLine = (i) => { const l = data.license.get(i.license); return `${esc([i.author ?? i.institution ?? i.source, i.published].filter(Boolean).join(", "))}. ${i.license === "US-PUBLIC-DOMAIN" ? "Phạm vi công cộng" : l?.url ? out(i.license_url ?? l.url, esc(i.license)) : esc(i.license)}. ${out(i.page, "Trang gốc")}`; };
  const figure = (i) => { const alt = i.caption_vi ?? i.title ?? "Hình y khoa"; return `<figure class="figure"><div class="pic">${i.hosted ? (i.sensitive ? `<button type="button" class="btn btn-sm" data-reveal="${url(`/hinh/${i.id}.webp`)}" data-alt="${esc(alt)}">Hình nhạy cảm, bấm để xem</button>` : `<img loading="lazy" decoding="async" src="${url(`/hinh/${i.id}.webp`)}" alt="${esc(alt)}">`) : `<p class="small muted panel">Giấy phép không cho đăng lại bản thu nhỏ. ${out(i.page, "Xem tại trang gốc")}</p>`}</div><figcaption><p class="clamp"${i.caption_vi ? "" : ' lang="en"'}>${a(`/hinh-anh/?id=${i.id}`, esc(alt))}</p><p class="muted">${esc(L.image_kind[i.kind] ?? "")}. ${licenseLine(i)}</p></figcaption></figure>`; };
  return { page, head, a, out, url, source, evidence, statement, statements, docRow, table, figure, licenseLine, validity, kindOf, issuer, searchBox, data, o };
}
