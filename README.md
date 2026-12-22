# Kindle dashboard

Vẽ dashboard 600x800 (PNG xám 8-bit) bằng GitHub Actions, host trên GitHub Pages, Kindle tải về định kỳ.

## Cấu trúc

| File | Việc |
|---|---|
| `config.json` | Giao diện và nội dung mặc định (xuất từ trang config) |
| `render/template.html` | Khung vẽ dashboard (cùng code với preview) |
| `render/render.mjs` | Lấy dữ liệu, chụp màn hình, đổi sang ảnh xám |
| `apps-script/Code.gs` | Đọc Google Sheet, trả JSON (có khoá bí mật) |
| `.github/workflows/kindle.yml` | Chạy mỗi 15 phút, deploy lên Pages |
| `data/usage.json`, `data/status.json` | Tuỳ chọn, ghi đè số mẫu của khối usage và status |

## Dữ liệu từ đâu

| Khối | Nguồn |
|---|---|
| Ngày, thời tiết | Giờ Melbourne + Open-Meteo (tự động) |
| Todo, Deadline, Goal | Google Sheet qua Apps Script (nếu chưa cài thì dùng giá trị trong `config.json`) |
| Claude usage, Status | Số mẫu trong `config.json` cho tới khi có `data/usage.json` và `data/status.json` |

Lưu ý: nếu chưa có dữ liệu thật cho usage và status, hãy đặt `"on": false` cho hai khối đó trong `config.json` để Kindle không hiện số giả.

## Cài đặt (làm 1 lần)

1. **Google Sheet:** tạo 3 tab `todo` (cột A), `deadline` (A tên, B ngày), `goal` (A tên, B hiện tại, C mục tiêu). Dòng 1 là tiêu đề.
2. **Apps Script:** Extensions > Apps Script, dán `apps-script/Code.gs`. Project Settings > Script properties, thêm `KEY` = chuỗi ngẫu nhiên dài. Deploy > Web app, Execute as: Me, Who has access: Anyone. Copy URL (kết thúc bằng `/exec`).
3. **GitHub:** tạo repo public, đẩy toàn bộ thư mục này lên nhánh `main`.
4. **Secrets** (Settings > Secrets and variables > Actions):
   - `SHEET_URL`: URL `/exec` ở bước 2
   - `SHEET_KEY`: đúng giá trị `KEY`
   - `IMAGE_NAME`: tên file khó đoán, ví dụ `k-7f3a9c2e41b8d6.png`
5. **Pages:** Settings > Pages > Source: GitHub Actions.
6. Vào tab Actions, chạy workflow "Kindle dashboard" (Run workflow). Xong, ảnh nằm ở `https://<user>.github.io/<repo>/<IMAGE_NAME>`.

## Kindle

1. Jailbreak bằng WinterBreak, cài KUAL và extension Online Screensaver (xem kindlemodding.org).
2. Trong cấu hình Online Screensaver: URL ảnh như trên, chu kỳ khớp với `refresh` (mặc định 15 phút).
3. Giữ Kindle ở airplane mode khi không dùng Wi-Fi để tránh tự cập nhật firmware.

## Bảo mật

- Ảnh trên Pages free là public. Tên file ngẫu nhiên chỉ giúp khó đoán, không phải mật khẩu. Đừng đưa IP, tên máy hay thông tin riêng tư vào ảnh.
- Không commit URL Apps Script hay `KEY` vào repo. Chỉ để trong Secrets.
- GitHub tắt workflow định kỳ của repo public sau 60 ngày không có hoạt động. Hãy commit nhỏ hoặc bật lại thủ công khi cần.

## Chạy thử trên máy

```
npm install
npx playwright install chromium
node render/render.mjs     # tạo dist/kindle.png
```
