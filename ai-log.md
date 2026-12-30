# Nhật ký giao việc

## 1. Lời giao đã dùng

| Lần | Lời giao (chép nguyên văn) | Agent trả về gì | Bạn kiểm thế nào |
|---|---|---|---|
| 1 | `Liệt kê các đường API và trường hợp chưa có test trong ex09, chọn ít nhất 3 trường hợp và kiểm tra file test giữ hành vi hiện tại (không sửa file test gốc, ghi lại hành vi lạ).` | Liệt kê 7 nhóm đường API và các trường hợp chưa có test; chọn 6 nhóm viết trong `tests/bookings.characterization.test.js`; xác nhận bằng hash 4 tệp gốc trong `tests/` không đổi (`booking.api.test.js`, `date.test.js`, `safety.api.test.js`, `server-helper.js`); ghi lại 6 hành vi lạ trong `answers.md`. | Kiểm lại bảng ở `answers.md`, mở `tests/bookings.characterization.test.js` và đối chiếu hash file test gốc. |
| 2 | `Kiểm tra lại việc tách 4 đường API lịch đặt sang server/bookings.js, đảm bảo server/index.js chỉ gọi lại và không chạm vào bất kỳ file test nào.` | Xác nhận `server/bookings.js` (239 dòng) chứa đủ 4 đường (`GET /api/bookings`, `POST /api/bookings`, `PATCH/POST /api/bookings/:id/cancel`, `PATCH /api/bookings/:id/reschedule`); `server/index.js` còn 101 dòng, không còn chuỗi `/api/bookings`, chỉ import và gọi `handleBookingRoute(request, response, url, send)`; không đụng vào file test nào. | Đọc lại `server/index.js`, `server/bookings.js` và kiểm tra kết quả đếm dòng/route. |
| 3 | `Chạy npm test, so sánh số test trước và sau refactor, liệt kê toàn bộ file đổi và cập nhật ai-log.md.` | Chạy `npm test` đạt **33/33 pass** (4 suites, 0 fail, 585ms) — khớp mốc trước refactor (33/33) và tăng 6 test so với gốc `starter-booking-app` (27/27). Liệt kê đủ 9 file đổi (8 thêm mới, 1 sửa: `server/index.js`) và cập nhật `ai-log.md`. | Đối chiếu output `npm test`, `evidence/tests-before-refactor.txt`, `evidence/tests-after-refactor.txt` và `evidence/changed-files.txt`. |

## 2. Một chỗ agent làm lệch hoặc làm thiếu

- Lệch gì: Browser subagent không tự kết nối được trình duyệt để bấm giao diện trên `http://localhost:5190` vì máy dùng Edge và không có tệp `DevToolsActivePort` của Google Chrome.
- Phát hiện bằng cách nào: Browser subagent trả về lỗi `Could not find DevToolsActivePort for chrome ... ENOENT` và agent báo lại ngay thay vì bỏ qua.
- Đã xử lý và kiểm lại ra sao: Chạy `npm run server` (5191) và `npm run dev` (5190), kiểm tra trực tiếp trên trình duyệt tại `http://localhost:5190` (chụp ảnh lưu tại `evidence/ui-huy-lich-don.jpg`) kết hợp kiểm thử HTTP thật đủ 4 luồng đặt đơn, đặt chuỗi lặp 3 tuần, hủy đơn, hủy chuỗi lặp (`evidence/smoke-test.txt`) và `npm test` đạt 33/33 pass.
