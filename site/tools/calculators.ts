/** Bedside calculators. Pure functions: they run in the browser, so nothing typed into them leaves the device. */
export type Values = Record<string, string | number | boolean | undefined>;
export interface Field { key: string; label: string; type: "number" | "select" | "check" | "date"; unit?: string; min?: number; max?: number; step?: number; optional?: boolean; options?: { value: string; label: string }[]; help?: string; group?: string }
export interface Outcome { ok: true; value: string; unit?: string; summary: string; tone: "ok" | "watch" | "alert" | "info"; steps: string[]; extra?: { label: string; value: string }[]; warnings?: string[] }
export interface Refusal { ok: false; problems: string[] }
export interface Calculator {
  slug: string; name: string; purpose: string; version: string; population: string; ageRange: string; formula: string[]; limitations: string[]; fields: Field[]; compute: (v: Values) => Outcome | Refusal;
}
const nf = (n: number, d = 1) => new Intl.NumberFormat("vi-VN", { maximumFractionDigits: d }).format(n).replaceAll(".", "\u00a0"); // no dot between thousands, see src/tools/dose.ts
const n = (v: Values, k: string) => (v[k] === undefined || v[k] === "" ? NaN : Number(String(v[k]).replace(",", ".")));
const refuse = (...p: (string | false)[]): Refusal => ({ ok: false, problems: p.filter((x): x is string => !!x) });

/** Shared input check: every number must be present, inside the range the field declares. */
export function validate(c: Calculator, v: Values): string[] {
  const out: string[] = [];
  for (const f of c.fields) {
    if (f.type === "number") {
      const x = n(v, f.key);
      if (Number.isNaN(x)) { if (!f.optional) out.push(`Nhập ${f.label.toLowerCase()}`); }
      else if ((f.min !== undefined && x < f.min) || (f.max !== undefined && x > f.max)) out.push(`${f.label} phải từ ${nf(f.min!, 2)} đến ${nf(f.max!, 2)} ${f.unit ?? ""}`.trim());
    }
    if ((f.type === "select" || f.type === "date") && !f.optional && !v[f.key]) out.push(`Chọn ${f.label.toLowerCase()}`);
  }
  return out;
}
export const run = (c: Calculator, v: Values): Outcome | Refusal => { const p = validate(c, v); return p.length ? refuse(...p) : c.compute(v); };

const DAY = 86_400_000;
const date = (s: unknown) => { const m = String(s ?? "").match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN; };
const showDate = (t: number) => new Date(t).toISOString().slice(0, 10).split("-").reverse().join("/");
const weeksDays = (d: number) => `${Math.floor(d / 7)} tuần ${d % 7} ngày`;
export function monthsBetween(a: number, b: number): { months: number; days: number } {
  const x = new Date(a), y = new Date(b);
  let m = (y.getUTCFullYear() - x.getUTCFullYear()) * 12 + y.getUTCMonth() - x.getUTCMonth();
  const at = (k: number) => { const t = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + k, 1)); const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); return Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), Math.min(x.getUTCDate(), last)); };
  if (at(m) > b) m--;
  return { months: m, days: Math.round((b - at(m)) / DAY) };
}
const ageText = (m: { months: number; days: number }) => (m.months >= 24 ? `${Math.floor(m.months / 12)} tuổi ${m.months % 12} tháng` : `${m.months} tháng ${m.days} ngày`);

export const maintenance = (w: number) => (w <= 10 ? 100 * w : w <= 20 ? 1000 + 50 * (w - 10) : 1500 + 20 * (w - 20));
export const bsa = (h: number, w: number) => Math.sqrt((h * w) / 3600);
export const schwartz = (h: number, crMgDl: number) => (0.413 * h) / crMgDl;
export const CREATININE_UMOL_PER_MGDL = 88.4;

export const CALCULATORS: Calculator[] = [
  {
    slug: "dich-duy-tri", name: "Nhu cầu dịch duy trì", purpose: "Lượng dịch cơ bản trong 24 giờ theo cân nặng (Holliday-Segar).", version: "1.0",
    population: "Trẻ em không có tình trạng làm thay đổi nhu cầu dịch", ageRange: "Từ 28 ngày tuổi đến 18 tuổi",
    formula: ["≤ 10 kg: 100 ml × cân nặng", "10–20 kg: 1000 ml + 50 ml × (cân nặng − 10)", "> 20 kg: 1500 ml + 20 ml × (cân nặng − 20)"],
    limitations: ["Không dùng cho trẻ sơ sinh, trẻ bệnh tim, gan, thận, thần kinh ngoại khoa, đái tháo nhạt, bỏng nặng: các nhóm này cần tính riêng.", "Trẻ thừa cân: công thức theo cân nặng thực có thể cho thể tích quá cao.", "Chỉ là nhu cầu cơ bản; chưa gồm dịch thiếu hụt và dịch đang mất."],
    fields: [{ key: "w", label: "Cân nặng", type: "number", unit: "kg", min: 2, max: 120, step: 0.1 }, { key: "neo", label: "Trẻ dưới 28 ngày tuổi", type: "check" }],
    compute(v) {
      if (v.neo) return refuse("Công thức này không áp dụng cho trẻ sơ sinh.");
      const w = n(v, "w"), t = maintenance(w);
      const step = w <= 10 ? `100 × ${nf(w)} = ${nf(t, 0)} ml/ngày` : w <= 20 ? `1000 + 50 × (${nf(w)} − 10) = ${nf(t, 0)} ml/ngày` : `1500 + 20 × (${nf(w)} − 20) = ${nf(t, 0)} ml/ngày`;
      return { ok: true, value: nf(t, 0), unit: "ml/ngày", tone: "info", summary: `Khoảng ${nf(t / 24)} ml/giờ khi chia đều 24 giờ.`, steps: [step, `${nf(t, 0)} ÷ 24 = ${nf(t / 24)} ml/giờ`], warnings: ["Dịch truyền tĩnh mạch duy trì cho trẻ 28 ngày–18 tuổi: AAP khuyến cáo dung dịch đẳng trương có kali clorid và dextrose phù hợp.", ...(w > 70 ? ["Cân nặng trên 70 kg: cân nhắc giới hạn thể tích như người lớn theo quy định của khoa."] : [])] };
    },
  },
  {
    slug: "bu-dich-tieu-chay", name: "Bù dịch trong tiêu chảy cấp", purpose: "Tính lượng ORS theo phác đồ B và dịch truyền theo phác đồ C của Bộ Y tế.", version: "1.0",
    population: "Trẻ tiêu chảy cấp có mất nước, không suy dinh dưỡng nặng", ageRange: "Trẻ em",
    formula: ["Phác đồ B (mất nước vừa và nhẹ): ORS trong 4 giờ = cân nặng × 75 ml", "Phác đồ C (mất nước nặng): truyền 100 ml/kg; 30 ml/kg đầu rồi 70 ml/kg sau. Dưới 12 tháng: 1 giờ + 5 giờ. Từ 12 tháng: 30 phút + 2 giờ 30 phút"],
    limitations: ["Trẻ suy dinh dưỡng cấp tính nặng, bệnh tim, bệnh thận cần phác đồ riêng.", "Đánh giá lại lâm sàng thường xuyên; lượng tính ra không thay cho theo dõi.", "Nguồn: hướng dẫn ban hành năm 2015."],
    fields: [{ key: "w", label: "Cân nặng", type: "number", unit: "kg", min: 2, max: 80, step: 0.1 }, { key: "grade", label: "Mức độ mất nước", type: "select", options: [{ value: "B", label: "Có mất nước (vừa và nhẹ)" }, { value: "C", label: "Mất nước nặng" }] }, { key: "infant", label: "Dưới 12 tháng tuổi", type: "check" }, { key: "sam", label: "Suy dinh dưỡng cấp tính nặng", type: "check" }],
    compute(v) {
      if (v.sam) return refuse("Trẻ suy dinh dưỡng cấp tính nặng không bù dịch theo công thức này; xem Quyết định 2989/QĐ-BYT năm 2026.");
      const w = n(v, "w");
      if (v.grade === "B") return { ok: true, value: nf(75 * w, 0), unit: "ml ORS trong 4 giờ", tone: "watch", summary: `Uống từng ít một, khoảng ${nf((75 * w) / 4, 0)} ml mỗi giờ. Đánh giá lại sau 4 giờ.`, steps: [`75 × ${nf(w)} = ${nf(75 * w, 0)} ml`], warnings: ["Dùng ORS áp lực thẩm thấu thấp, pha đúng thể tích ghi trên gói."] };
      const a = 30 * w, b = 70 * w, inf = !!v.infant;
      return { ok: true, value: nf(100 * w, 0), unit: "ml truyền tĩnh mạch", tone: "alert", summary: `${nf(a, 0)} ml trong ${inf ? "1 giờ" : "30 phút"} đầu, rồi ${nf(b, 0)} ml trong ${inf ? "5 giờ" : "2 giờ 30 phút"}.`,
        steps: [`Tổng: 100 × ${nf(w)} = ${nf(100 * w, 0)} ml Ringer lactat hoặc natri clorid 0,9%`, `Lần 1: 30 × ${nf(w)} = ${nf(a, 0)} ml`, `Lần 2: 70 × ${nf(w)} = ${nf(b, 0)} ml`], warnings: ["Mất nước nặng là cấp cứu. Đánh giá lại sau mỗi 1–2 giờ; truyền lại lần 1 nếu mạch quay còn yếu hoặc không bắt được.", "Cho uống ORS 5 ml/kg/giờ ngay khi trẻ uống được."] };
    },
  },
  {
    slug: "phan-do-mat-nuoc", name: "Phân độ mất nước (Bộ Y tế)", purpose: "Phân loại mất nước ở trẻ tiêu chảy bằng dấu hiệu lâm sàng.", version: "1.0", population: "Trẻ tiêu chảy", ageRange: "1 tuần tuổi đến 5 tuổi",
    formula: ["Mất nước nặng: từ 2 dấu hiệu trong nhóm nặng", "Có mất nước: từ 2 dấu hiệu trong nhóm vừa", "Trẻ 1 tuần–2 tháng: không dùng dấu hiệu uống nước"],
    limitations: ["Dấu hiệu khó đánh giá ở trẻ suy dinh dưỡng nặng và trẻ béo phì.", "Một nghiên cứu độc lập cho thấy thang WHO phân biệt mức mất nước ở mức hạn chế; phải kết hợp lâm sàng."],
    fields: [
      { key: "age", label: "Tuổi", type: "select", options: [{ value: "young", label: "1 tuần đến dưới 2 tháng" }, { value: "older", label: "2 tháng đến 5 tuổi" }] },
      { key: "general", label: "Toàn trạng", type: "select", options: [{ value: "0", label: "Tỉnh táo bình thường" }, { value: "1", label: "Vật vã, kích thích" }, { value: "2", label: "Li bì hay khó đánh thức" }] },
      { key: "eyes", label: "Mắt trũng", type: "check" },
      { key: "drink", label: "Uống nước", type: "select", options: [{ value: "0", label: "Bình thường, không khát" }, { value: "1", label: "Khát, uống háo hức" }, { value: "2", label: "Không uống được hoặc uống kém" }] },
      { key: "skin", label: "Nếp véo da", type: "select", options: [{ value: "0", label: "Mất nhanh" }, { value: "1", label: "Mất chậm" }, { value: "2", label: "Mất rất chậm" }] },
    ],
    compute(v) {
      const young = v.age === "young", eyes = v.eyes ? 1 : 0;
      const severe = +(v.general === "2") + eyes + (young ? 0 : +(v.drink === "2")) + +(v.skin === "2");
      const some = +(v.general === "1") + eyes + (young ? 0 : +(v.drink === "1")) + +(v.skin === "1");
      // a sign of the severe column is at least as bad as its counterpart in the other column
      const atLeastSome = +(v.general !== "0") + eyes + (young ? 0 : +(v.drink !== "0")) + +(v.skin !== "0");
      const steps = [`Dấu hiệu mất nước nặng: ${severe}`, `Dấu hiệu có mất nước: ${some}`];
      if (severe >= 2) return { ok: true, value: "Mất nước nặng", tone: "alert", summary: "Áp dụng phác đồ C: bù dịch tĩnh mạch ngay.", steps, warnings: ["Tình trạng cấp cứu."] };
      if (atLeastSome >= 2) return { ok: true, value: "Có mất nước", tone: "watch", summary: "Áp dụng phác đồ B: ORS 75 ml/kg trong 4 giờ, đánh giá lại sau 4 giờ.", steps };
      return { ok: true, value: "Chưa đủ dấu hiệu mất nước", tone: "ok", summary: "Áp dụng phác đồ A: uống nhiều hơn bình thường, theo dõi dấu hiệu phải khám lại.", steps };
    },
  },
  {
    slug: "thang-diem-mat-nuoc", name: "Thang điểm mất nước lâm sàng (CDS)", purpose: "Clinical Dehydration Scale: chấm 4 dấu hiệu, tổng 0–8 điểm.", version: "1.0", population: "Trẻ viêm dạ dày ruột cấp tại khoa cấp cứu", ageRange: "1 đến 36 tháng",
    formula: ["Mỗi dấu hiệu 0–2 điểm: toàn trạng, mắt, niêm mạc, nước mắt", "Tổng điểm 0–8; điểm càng cao mất nước càng nhiều"],
    limitations: ["Nghiên cứu kiểm định độc lập (PLoS One 2014): thang điểm dự báo kém mức độ mất nước.", "Không dùng riêng thang điểm để quyết định truyền dịch."],
    fields: [
      { key: "a", label: "Toàn trạng", type: "select", options: [{ value: "0", label: "0 – Bình thường" }, { value: "1", label: "1 – Khát, bứt rứt hoặc lừ đừ nhưng kích thích khi chạm vào" }, { value: "2", label: "2 – Lơ mơ, mềm nhũn, lạnh, vã mồ hôi hoặc hôn mê" }] },
      { key: "b", label: "Mắt", type: "select", options: [{ value: "0", label: "0 – Bình thường" }, { value: "1", label: "1 – Hơi trũng" }, { value: "2", label: "2 – Rất trũng" }] },
      { key: "c", label: "Niêm mạc", type: "select", options: [{ value: "0", label: "0 – Ẩm" }, { value: "1", label: "1 – Dính" }, { value: "2", label: "2 – Khô" }] },
      { key: "d", label: "Nước mắt", type: "select", options: [{ value: "0", label: "0 – Có" }, { value: "1", label: "1 – Giảm" }, { value: "2", label: "2 – Không có" }] },
    ],
    compute(v) { const s = ["a", "b", "c", "d"].map((k) => n(v, k)), t = s.reduce((x, y) => x + y, 0); return { ok: true, value: `${t}`, unit: "/ 8 điểm", tone: t === 0 ? "ok" : t <= 4 ? "watch" : "alert", summary: t === 0 ? "Không có dấu hiệu nào trong thang điểm." : "Điểm càng cao, mất nước càng nhiều. Đối chiếu với phân độ của Bộ Y tế và diễn biến cân nặng.", steps: [`${s.join(" + ")} = ${t}`] }; },
  },
  {
    slug: "dien-tich-da", name: "Diện tích da (Mosteller)", purpose: "Diện tích bề mặt cơ thể từ chiều cao và cân nặng.", version: "1.0", population: "Trẻ em và người lớn", ageRange: "Mọi lứa tuổi; thận trọng ở trẻ sơ sinh",
    formula: ["BSA (m²) = √(chiều cao (cm) × cân nặng (kg) ÷ 3600)"], limitations: ["Dùng cân nặng và chiều cao đo thực tế.", "Các công thức khác cho kết quả hơi khác; giữ một công thức trong suốt đợt điều trị."],
    fields: [{ key: "h", label: "Chiều cao", type: "number", unit: "cm", min: 35, max: 210, step: 0.1 }, { key: "w", label: "Cân nặng", type: "number", unit: "kg", min: 1, max: 150, step: 0.1 }],
    compute(v) { const h = n(v, "h"), w = n(v, "w"), b = bsa(h, w); return { ok: true, value: nf(b, 2), unit: "m²", tone: "info", summary: "Dùng để tính liều thuốc theo m².", steps: [`√(${nf(h)} × ${nf(w)} ÷ 3600) = √${nf((h * w) / 3600, 4)} = ${nf(b, 3)} m²`] }; },
  },
  {
    slug: "muc-loc-cau-than", name: "Mức lọc cầu thận ước tính (Schwartz tại giường)", purpose: "Ước tính eGFR từ chiều cao và creatinin huyết thanh.", version: "2009 (CKiD)", population: "Xây dựng trên 349 trẻ bệnh thận mạn, creatinin đo bằng phương pháp enzym", ageRange: "1 đến 16 tuổi",
    formula: ["eGFR (ml/phút/1,73 m²) = 0,413 × chiều cao (cm) ÷ creatinin (mg/dl)", "Đổi đơn vị: 1 mg/dl = 88,4 µmol/l"],
    limitations: ["Xây dựng ở trẻ có mức lọc trung vị khoảng 41 ml/phút/1,73 m²; kém tin cậy khi chức năng thận bình thường.", "Không dùng khi creatinin đang thay đổi nhanh (tổn thương thận cấp), khối cơ bất thường.", "Không áp dụng cho trẻ dưới 1 tuổi."],
    fields: [{ key: "age", label: "Tuổi", type: "number", unit: "tuổi", min: 0, max: 19, step: 0.1 }, { key: "h", label: "Chiều cao", type: "number", unit: "cm", min: 40, max: 210, step: 0.1 }, { key: "cr", label: "Creatinin huyết thanh", type: "number", min: 0.05, max: 2000, step: 0.01 }, { key: "u", label: "Đơn vị creatinin", type: "select", options: [{ value: "umol", label: "µmol/l" }, { value: "mg", label: "mg/dl" }] }],
    compute(v) {
      const age = n(v, "age"), h = n(v, "h"), raw = n(v, "cr"), cr = v.u === "umol" ? raw / CREATININE_UMOL_PER_MGDL : raw;
      if (age < 1 || age > 16) return refuse("Công thức chỉ được xây dựng cho trẻ 1 đến 16 tuổi.");
      if (v.u === "umol" && raw < 8) return refuse("Creatinin quá thấp cho đơn vị µmol/l. Kiểm tra lại đơn vị.");
      if (v.u === "mg" && raw > 20) return refuse("Creatinin quá cao cho đơn vị mg/dl. Kiểm tra lại đơn vị.");
      const g = schwartz(h, cr);
      return { ok: true, value: nf(g, 0), unit: "ml/phút/1,73 m²", tone: g < 60 ? "alert" : g < 90 ? "watch" : "info", summary: g > 75 ? "Trên khoảng giá trị mà công thức được xây dựng: chỉ nên hiểu là chưa giảm rõ." : "Đối chiếu với lâm sàng, nước tiểu và diễn biến creatinin.", steps: [...(v.u === "umol" ? [`${nf(raw)} µmol/l ÷ 88,4 = ${nf(cr, 3)} mg/dl`] : []), `0,413 × ${nf(h)} ÷ ${nf(cr, 3)} = ${nf(g, 1)}`] };
    },
  },
  {
    slug: "tuoi-hieu-chinh", name: "Tuổi hiệu chỉnh của trẻ đẻ non", purpose: "Tuổi thực trừ số tuần sinh trước 40 tuần.", version: "1.0", population: "Trẻ sinh trước 37 tuần", ageRange: "Thường dùng đến 2–3 tuổi khi đánh giá tăng trưởng và phát triển",
    formula: ["Tuổi hiệu chỉnh = tuổi thực − (40 tuần − tuổi thai khi sinh)"], limitations: ["Phụ thuộc độ chính xác của tuổi thai.", "Lịch tiêm chủng thường tính theo tuổi thực, không theo tuổi hiệu chỉnh."],
    fields: [{ key: "dob", label: "Ngày sinh", type: "date" }, { key: "on", label: "Ngày đánh giá", type: "date" }, { key: "gw", label: "Tuổi thai khi sinh (tuần)", type: "number", unit: "tuần", min: 22, max: 42, step: 1 }, { key: "gd", label: "Số ngày lẻ", type: "number", unit: "ngày", min: 0, max: 6, step: 1, optional: true }],
    compute(v) {
      const a = date(v.dob), b = date(v.on), gw = n(v, "gw"), gd = Number.isNaN(n(v, "gd")) ? 0 : n(v, "gd");
      if (!(b >= a)) return refuse("Ngày đánh giá phải sau ngày sinh.");
      if (b - a > 19 * 366 * DAY) return refuse("Kiểm tra lại ngày sinh.");
      const early = 280 - (gw * 7 + gd), chrono = Math.round((b - a) / DAY), pma = chrono + gw * 7 + gd;
      if (early <= 0) return { ok: true, value: ageText(monthsBetween(a, b)), tone: "ok", summary: "Trẻ sinh từ 40 tuần: không cần hiệu chỉnh.", steps: [`Tuổi thực: ${chrono} ngày`] };
      const steps = [`Sinh sớm: 40 tuần − ${gw} tuần ${gd} ngày = ${weeksDays(early)} (${early} ngày)`, `Tuổi thực: ${chrono} ngày`, `Tuổi hiệu chỉnh: ${chrono} − ${early} = ${chrono - early} ngày`];
      const extra = [{ label: "Tuổi thực", value: ageText(monthsBetween(a, b)) }, { label: "Ngày sinh hiệu chỉnh", value: showDate(a + early * DAY) }, { label: "Tuổi sau kinh cuối (PMA)", value: weeksDays(pma) }];
      if (chrono < early) return { ok: true, value: "Chưa đủ tháng", tone: "info", summary: `Hiện tương đương ${weeksDays(pma)} tuổi thai.`, steps, extra };
      return { ok: true, value: ageText(monthsBetween(a + early * DAY, b)), tone: "info", summary: gw >= 37 ? "Trẻ sinh từ 37 tuần thường không cần hiệu chỉnh trên thực hành." : "Dùng tuổi này khi đọc biểu đồ tăng trưởng và mốc phát triển.", steps, extra };
    },
  },
  {
    slug: "tuoi-thai", name: "Tuổi thai và ngày dự sinh", purpose: "Tính từ ngày đầu kỳ kinh cuối.", version: "1.0", population: "Thai kỳ tự nhiên, chu kỳ kinh đều, nhớ rõ ngày kinh cuối", ageRange: "Trước sinh",
    formula: ["Ngày dự sinh = ngày đầu kỳ kinh cuối + 280 ngày", "Tuổi thai = số ngày từ ngày đầu kỳ kinh cuối"], limitations: ["Chỉ chính xác khi chu kỳ kinh đều và nhớ đúng ngày.", "Siêu âm quý một chính xác hơn; ưu tiên khi hai cách lệch nhau."],
    fields: [{ key: "lmp", label: "Ngày đầu kỳ kinh cuối", type: "date" }, { key: "on", label: "Tính đến ngày", type: "date" }],
    compute(v) {
      const a = date(v.lmp), b = date(v.on), d = Math.round((b - a) / DAY);
      if (!(d >= 0)) return refuse("Ngày tính phải sau ngày kinh cuối.");
      if (d > 310) return refuse("Quá 44 tuần: kiểm tra lại ngày kinh cuối.");
      return { ok: true, value: weeksDays(d), tone: "info", summary: `Ngày dự sinh: ${showDate(a + 280 * DAY)}.`, steps: [`${d} ngày ÷ 7 = ${weeksDays(d)}`, `Ngày dự sinh: ${showDate(a)} + 280 ngày = ${showDate(a + 280 * DAY)}`] };
    },
  },
  {
    slug: "ha-huyet-ap", name: "Ngưỡng hạ huyết áp theo tuổi", purpose: "So huyết áp tâm thu đo được với ngưỡng tụt huyết áp theo tuổi trong hướng dẫn sốt xuất huyết Dengue của Bộ Y tế năm 2026.", version: "1.1", population: "Trẻ em nghi sốc, tụt huyết áp", ageRange: "1 tháng đến 17 tuổi",
    formula: ["Dưới 10 tuổi: < 70 + 2 × tuổi (năm) mmHg", "Từ 10 tuổi: < 90 mmHg"], limitations: ["Nguồn đưa ngưỡng này để chọn tốc độ truyền dịch trong sốc sốt xuất huyết Dengue. Phản vệ có tiêu chuẩn riêng ở Thông tư 51/2017.", "Huyết áp hạ là dấu hiệu muộn của sốc ở trẻ em; huyết áp bình thường không loại trừ sốc.", "Đo bằng băng quấn đúng cỡ. Không dùng cho trẻ sơ sinh."],
    fields: [{ key: "y", label: "Tuổi (năm)", type: "number", unit: "tuổi", min: 0, max: 18, step: 1, help: "Trẻ dưới 1 tuổi nhập 0" }, { key: "neo", label: "Dưới 1 tháng tuổi", type: "check" }, { key: "sbp", label: "Huyết áp tâm thu", type: "number", unit: "mmHg", min: 20, max: 220, step: 1 }],
    compute(v) {
      if (v.neo) return refuse("Ngưỡng này không áp dụng cho trẻ dưới 1 tháng tuổi.");
      const y = Math.floor(n(v, "y")), s = n(v, "sbp");
      if (y > 17) return refuse("Ngưỡng này áp dụng đến 17 tuổi.");
      const t = y < 10 ? 70 + 2 * y : 90, low = s < t;
      return { ok: true, value: low ? "Hạ huyết áp tâm thu" : "Không dưới ngưỡng", tone: low ? "alert" : "ok", summary: `Ngưỡng cho tuổi này: ${t} mmHg. Đo được: ${nf(s, 0)} mmHg.`, steps: [y < 10 ? `70 + 2 × ${y} = ${t} mmHg` : `Ngưỡng cố định: ${t} mmHg`, `${nf(s, 0)} ${low ? "<" : "≥"} ${t}`], warnings: low ? ["Đánh giá tưới máu và xử trí cấp cứu ngay."] : ["Vẫn cần xét mạch nhanh, thời gian đổ đầy mao mạch, tri giác và nước tiểu."] };
    },
  },
  {
    slug: "chan-thuong-dau-pecarn", name: "Quy tắc PECARN trong chấn thương đầu", purpose: "Nhận diện trẻ có nguy cơ rất thấp bị tổn thương não quan trọng trên lâm sàng, có thể không cần chụp CT.", version: "2009", population: "Trẻ dưới 18 tuổi, chấn thương đầu trong 24 giờ, Glasgow 14–15", ageRange: "0 đến dưới 18 tuổi",
    formula: ["Nguy cơ rất thấp khi KHÔNG có yếu tố nào trong 6 yếu tố của nhóm tuổi"], limitations: ["Không áp dụng khi Glasgow dưới 14, vết thương xuyên, u não, dẫn lưu não thất, rối loạn đông máu.", "Có yếu tố không đồng nghĩa phải chụp CT: cân nhắc theo dõi, số yếu tố và diễn biến.", "Xây dựng tại Bắc Mỹ."],
    fields: [
      { key: "age", label: "Tuổi", type: "select", options: [{ value: "u2", label: "Dưới 2 tuổi" }, { value: "o2", label: "Từ 2 tuổi" }] }, { key: "gcs", label: "Glasgow 14–15, trong 24 giờ sau chấn thương", type: "check" },
      { key: "ams", label: "Tri giác thay đổi", type: "check", group: "both" }, { key: "mech", label: "Cơ chế chấn thương nặng", type: "check", group: "both" }, { key: "loc", label: "Mất ý thức (dưới 2 tuổi: từ 5 giây)", type: "check", group: "both" },
      { key: "hema", label: "Tụ máu da đầu ngoài vùng trán", type: "check", group: "u2" }, { key: "palp", label: "Sờ thấy vỡ xương sọ", type: "check", group: "u2" }, { key: "act", label: "Cha mẹ thấy trẻ cư xử khác thường", type: "check", group: "u2" },
      { key: "vom", label: "Nôn", type: "check", group: "o2" }, { key: "basi", label: "Dấu hiệu vỡ nền sọ", type: "check", group: "o2" }, { key: "head", label: "Đau đầu dữ dội", type: "check", group: "o2" },
    ],
    compute(v) {
      if (!v.gcs) return refuse("Quy tắc chỉ áp dụng khi Glasgow 14–15 và trong 24 giờ sau chấn thương. Đánh dấu xác nhận nếu đúng.");
      const keys = ["ams", "mech", "loc", ...(v.age === "u2" ? ["hema", "palp", "act"] : ["vom", "basi", "head"])], hit = keys.filter((k) => v[k]);
      if (!hit.length) return { ok: true, value: "Nguy cơ rất thấp", tone: "ok", summary: "Không có yếu tố nào: CT thường không cần thiết.", steps: ["0 / 6 yếu tố"], extra: [{ label: "Giá trị dự báo âm khi kiểm định", value: v.age === "u2" ? "1176/1176 (100%)" : "3798/3800 (99,95%)" }], warnings: ["Dặn gia đình các dấu hiệu phải quay lại ngay."] };
      const high = !!v.ams || !!v.palp || !!v.basi;
      return { ok: true, value: "Không thuộc nhóm nguy cơ rất thấp", tone: high ? "alert" : "watch", summary: `${hit.length} yếu tố. Cần bác sĩ quyết định giữa chụp CT và theo dõi.`, steps: [`${hit.length} / 6 yếu tố: ${hit.map((k) => this.fields.find((f) => f.key === k)!.label.toLowerCase()).join("; ")}`] };
    },
  },
  {
    slug: "suy-dinh-duong-cap", name: "Phân loại suy dinh dưỡng cấp tính", purpose: "Theo Quyết định 2989/QĐ-BYT năm 2026: Z-score cân nặng theo chiều cao, chu vi vòng cánh tay, phù.", version: "1.0", population: "Trẻ em dưới 5 tuổi", ageRange: "6 đến 59 tháng (tiêu chí MUAC)",
    formula: ["Nặng (SAM): Z-score < −3 SD, hoặc MUAC < 115 mm, hoặc phù dinh dưỡng hai bên", "Vừa (MAM): Z-score từ −3 đến < −2 SD, hoặc MUAC từ 115 đến < 125 mm, và không phù"], limitations: ["Phải kèm đánh giá lâm sàng, dấu hiệu nguy hiểm và bệnh lý kèm theo.", "Phù phải được phân biệt với phù do tim, thận, gan.", "Tính Z-score ở công cụ Đánh giá tăng trưởng."],
    fields: [{ key: "z", label: "Z-score cân nặng theo chiều cao/chiều dài", type: "number", unit: "SD", min: -8, max: 8, step: 0.01, optional: true }, { key: "muac", label: "Chu vi vòng cánh tay (MUAC)", type: "number", unit: "mm", min: 60, max: 260, step: 1, optional: true }, { key: "edema", label: "Phù dinh dưỡng hai bên", type: "check" }],
    compute(v) {
      const z = n(v, "z"), m = n(v, "muac"), hz = !Number.isNaN(z), hm = !Number.isNaN(m);
      if (!hz && !hm && !v.edema) return refuse("Cần ít nhất Z-score hoặc MUAC.");
      const steps = [hz ? `Z-score: ${nf(z, 2)} SD` : "Chưa có Z-score", hm ? `MUAC: ${nf(m, 0)} mm` : "Chưa có MUAC", `Phù hai bên: ${v.edema ? "có" : "không"}`];
      if (v.edema || (hz && z < -3) || (hm && m < 115)) return { ok: true, value: "Suy dinh dưỡng cấp tính nặng (SAM)", tone: "alert", summary: "Tìm dấu hiệu nguy hiểm và biến chứng để chọn điều trị nội trú hay ngoại trú.", steps };
      if ((hz && z < -2) || (hm && m < 125)) return { ok: true, value: "Suy dinh dưỡng cấp tính vừa (MAM)", tone: "watch", summary: "Đánh giá bệnh kèm theo, tư vấn nuôi dưỡng và hẹn theo dõi.", steps };
      return { ok: true, value: "Không đủ tiêu chuẩn", tone: "ok", summary: hz && hm ? "Cả hai chỉ số trên ngưỡng." : "Mới có một chỉ số; nên đo đủ cả hai.", steps };
    },
  },
  {
    slug: "natri-thieu", name: "Lượng natri thiếu trong hạ natri máu", purpose: "Tính lượng natri cần bù ở trẻ hạ natri máu có mất nước, theo hướng dẫn của Bộ Y tế.", version: "1.0", population: "Trẻ hạ natri máu có mất nước", ageRange: "Trẻ em và trẻ sơ sinh",
    formula: ["Natri thiếu (mmol) = 0,6 × cân nặng (kg) × (135 − natri máu đo được)"], limitations: ["Không dùng khi hạ natri do quá tải dịch hoặc tiết ADH không thích hợp: nguồn hướng dẫn hạn chế dịch, không bù natri.", "Hạ natri nặng dưới 120 mmol/L hoặc có co giật, triệu chứng thần kinh: xử trí cấp cứu bằng natri clorid ưu trương theo phác đồ, không chờ phép tính này.", "Kết quả chưa gồm natri nhu cầu hằng ngày và lượng tiếp tục mất."],
    fields: [{ key: "w", label: "Cân nặng", type: "number", unit: "kg", min: 0.5, max: 100, step: 0.1 }, { key: "na", label: "Natri máu đo được", type: "number", unit: "mmol/L", min: 95, max: 160, step: 0.1 }],
    compute(v) {
      const w = n(v, "w"), na = n(v, "na"); if (na >= 135) return refuse("Natri máu từ 135 mmol/L trở lên: không có lượng natri thiếu để tính.");
      const d = 0.6 * w * (135 - na), severe = na < 120;
      return { ok: true, value: nf(d, 1), unit: "mmol", tone: severe ? "alert" : "info", summary: "Lượng natri thiếu, bù trong 24 giờ cùng với natri nhu cầu hằng ngày.", steps: [`135 − ${nf(na, 1)} = ${nf(135 - na, 1)} mmol/L`, `0,6 × ${nf(w, 1)} × ${nf(135 - na, 1)} = ${nf(d, 1)} mmol`], extra: [{ label: "Trong 8 giờ đầu (một nửa)", value: `${nf(d / 2, 1)} mmol` }, { label: "Trong 16 giờ tiếp theo (một nửa)", value: `${nf(d / 2, 1)} mmol` }],
        warnings: [...(severe ? ["Natri dưới 120 mmol/L: đánh giá co giật, tri giác và xử trí cấp cứu trước."] : []), "Không để natri máu tăng quá 0,5 mmol/L mỗi giờ. Kiểm tra lại điện giải đồ trong khi bù."] };
    },
  },
  {
    slug: "nuoc-thieu", name: "Lượng nước tự do thiếu trong tăng natri máu", purpose: "Ước tính lượng nước tự do cần bù để đưa natri máu về mức mong muốn, theo hướng dẫn của Bộ Y tế.", version: "1.0", population: "Trẻ tăng natri máu đã qua giai đoạn bù thể tích", ageRange: "Trẻ em và trẻ sơ sinh",
    formula: ["Nước tự do thiếu (lít) = 0,6 × cân nặng (kg) × (1 − natri mong muốn ÷ natri máu)"], limitations: ["Trẻ có sốc: bù thể tích tuần hoàn trước, chưa dùng phép tính này.", "Hướng dẫn năm 2015 ghi công thức này hiếm khi được áp dụng trên lâm sàng; phần lớn trẻ mất nước tăng natri đáp ứng tốt với dịch truyền chứa natri ở tốc độ phù hợp.", "Kết quả chưa gồm dịch duy trì và lượng tiếp tục mất."],
    fields: [{ key: "w", label: "Cân nặng", type: "number", unit: "kg", min: 0.5, max: 100, step: 0.1 }, { key: "na", label: "Natri máu đo được", type: "number", unit: "mmol/L", min: 130, max: 200, step: 0.1 }, { key: "goal", label: "Natri máu mong muốn", type: "number", unit: "mmol/L", min: 140, max: 170, step: 1, help: "Nguồn cho trẻ em dùng mốc 145" }],
    compute(v) {
      const w = n(v, "w"), na = n(v, "na"), goal = n(v, "goal"); if (na <= 145) return refuse("Natri máu từ 145 mmol/L trở xuống: không cần tính lượng nước thiếu."); if (goal >= na) return refuse("Natri mong muốn phải thấp hơn natri đo được.");
      const l = 0.6 * w * (1 - goal / na), hours = (na - goal) / 0.5;
      return { ok: true, value: nf(l * 1000, 0), unit: "ml", tone: "watch", summary: `Lượng nước tự do thiếu để đưa natri từ ${nf(na, 1)} về ${nf(goal, 0)} mmol/L.`, steps: [`1 − ${nf(goal, 0)} ÷ ${nf(na, 1)} = ${nf(1 - goal / na, 4)}`, `0,6 × ${nf(w, 1)} × ${nf(1 - goal / na, 4)} = ${nf(l, 3)} lít`], extra: [{ label: "Thời gian ngắn nhất nếu giảm 0,5 mmol/L mỗi giờ", value: `${nf(hours, 0)} giờ` }],
        warnings: ["Không hạ natri quá 0,5 mmol/L mỗi giờ (10–12 mmol/L mỗi ngày): hạ nhanh gây phù não và co giật.", "Xét nghiệm lại điện giải đồ mỗi 2–4 giờ cho đến khi đạt mức mong muốn."] };
    },
  },
  {
    slug: "ap-luc-tham-thau", name: "Áp lực thẩm thấu máu ước tính", purpose: "Ước tính từ natri, ure và glucose máu, đều tính bằng mmol/L.", version: "1.0", population: "Trẻ cần theo dõi áp lực thẩm thấu máu", ageRange: "Mọi lứa tuổi",
    formula: ["Áp lực thẩm thấu máu = 2 × natri + ure + glucose (mmol/L)"], limitations: ["Là số ước tính, không thay cho đo trực tiếp.", "Ure tăng làm tăng kết quả nhưng áp lực thẩm thấu hiệu dụng thấp hơn nhiều."],
    fields: [{ key: "na", label: "Natri", type: "number", unit: "mmol/L", min: 95, max: 200, step: 0.1 }, { key: "u", label: "Ure", type: "number", unit: "mmol/L", min: 0.3, max: 90, step: 0.1 }, { key: "g", label: "Glucose", type: "number", unit: "mmol/L", min: 0.3, max: 120, step: 0.1 }],
    compute(v) {
      const na = n(v, "na"), u = n(v, "u"), g = n(v, "g"), o = 2 * na + u + g;
      return { ok: true, value: nf(o, 0), unit: "mOsm/kg", tone: "info", summary: "Khi dùng manitol để giảm áp lực nội sọ, nguồn khuyên duy trì trong khoảng 300–320 mOsm.", steps: [`2 × ${nf(na, 1)} = ${nf(2 * na, 1)}`, `${nf(2 * na, 1)} + ${nf(u, 1)} + ${nf(g, 1)} = ${nf(o, 1)}`], warnings: ["Kiểm tra đơn vị: ure và glucose phải là mmol/L, không phải mg/dL."] };
    },
  },
  {
    slug: "khoang-trong-anion", name: "Khoảng trống anion", purpose: "Phân biệt toan chuyển hóa tăng khoảng trống anion với toan chuyển hóa khoảng trống anion bình thường.", version: "1.0", population: "Trẻ toan chuyển hóa", ageRange: "Trẻ em và trẻ sơ sinh",
    formula: ["Khoảng trống anion = natri − (clo + HCO₃⁻)", "Bình thường 8–16 mmol/L; trẻ sơ sinh dưới 1 000 g có thể tới 18 mmol/L"], limitations: ["Công thức này không có kali. Hướng dẫn năm 2015 ghi khoảng bình thường 12 ± 4 mEq/L, tức cũng là 8–16.", "Albumin máu thấp làm khoảng trống anion thấp hơn thực tế.", "Cần đọc cùng pH, PaCO₂ và lâm sàng."],
    fields: [{ key: "na", label: "Natri", type: "number", unit: "mmol/L", min: 95, max: 200, step: 0.1 }, { key: "cl", label: "Clo", type: "number", unit: "mmol/L", min: 60, max: 160, step: 0.1 }, { key: "b", label: "HCO₃⁻", type: "number", unit: "mmol/L", min: 1, max: 60, step: 0.1 }, { key: "elbw", label: "Trẻ sơ sinh cân nặng dưới 1 000 g", type: "check" }],
    compute(v) {
      const na = n(v, "na"), cl = n(v, "cl"), b = n(v, "b"), top = v.elbw ? 18 : 16, ag = na - (cl + b); if (ag < -10) return refuse("Kết quả âm nhiều: kiểm tra lại số liệu natri, clo và HCO₃⁻.");
      const high = ag > top; return { ok: true, value: nf(ag, 1), unit: "mmol/L", tone: high ? "watch" : ag < 8 ? "info" : "ok", summary: high ? `Tăng (trên ${top} mmol/L).` : ag < 8 ? "Thấp hơn khoảng bình thường 8 mmol/L: kiểm tra lại xét nghiệm và albumin máu." : `Trong khoảng bình thường 8–${top} mmol/L.`, steps: [`${nf(cl, 1)} + ${nf(b, 1)} = ${nf(cl + b, 1)}`, `${nf(na, 1)} − ${nf(cl + b, 1)} = ${nf(ag, 1)} mmol/L`] };
    },
  },
];
export const calculator = (slug: string) => CALCULATORS.find((c) => c.slug === slug) ?? null;
