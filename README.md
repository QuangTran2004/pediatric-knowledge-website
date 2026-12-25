# PEDIATRIC KNOWLEDGE

**Mở trang: <https://quangtran2004.github.io/pediatric-knowledge-website/>**

Trang tra cứu Nhi khoa tiếng Việt: bệnh, thuốc, hướng dẫn, xét nghiệm, bệnh hiếm và y văn. Mỗi phát biểu dẫn về đúng văn bản và số trang; hình, lưu đồ và bảng đứng ngay trong mục mà nó minh họa.

- Miễn phí, không đăng nhập, không quảng cáo, không thu thập dữ liệu người dùng.
- Trang tĩnh trên GitHub Pages. Tìm kiếm chạy ngay trong trình duyệt; không có máy chủ, không có AI trả lời.
- **Chưa có bác sĩ nào duyệt nội dung.** Trang để học tập và tham khảo, không thay cho đánh giá lâm sàng hay tờ hướng dẫn sử dụng thuốc được phê duyệt.

## Trong kho này có gì

| Thư mục | Nội dung |
|---|---|
| `data/` | Dữ liệu đã qua kiểm quyền công bố, do chương trình xuất ra. **Không sửa tay**: lần cập nhật sau sẽ ghi đè |
| `images/` | Hình có giấy phép cho dùng lại, đã thu nhỏ |
| `site/` | Mã dựng trang và phần chạy trong trình duyệt |
| `data/visuals.json` | Danh mục hình, lưu đồ, bảng, biểu đồ: thuộc bài nào, mục nào, nguồn, năm, giấy phép |
| `scripts/validate.mjs` | Cửa kiểm trước khi đăng: quyền, bí mật, liên kết, chỉ mục, dung lượng, chỗ đứng của hình, ví dụ của công cụ tính |
| `tests/` | Kiểm thử tìm kiếm và nội dung trang |

Mỗi lần có thay đổi trên nhánh `main`, GitHub Actions dựng trang, kiểm lại rồi mới đăng. Một phép kiểm hỏng là không đăng.

## Chạy trên máy

```bash
npm ci
```

```bash
npm run build && npm run validate && npm test
```

```bash
npm run serve
```

## Báo lỗi nội dung

Mở một Issue, ghi địa chỉ trang, câu sai và nguồn đúng. Không gửi thông tin nhận dạng người bệnh.

Nguồn, giấy phép và ghi công: xem [NOTICE.md](NOTICE.md).
