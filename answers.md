# Báo cáo Bài 09 - Tách phần lịch ra file riêng

## 1. Liệt kê các đường API và trường hợp chưa có test (mốc `starter-booking-app`)

| Đường API | Đã có test ở `starter-booking-app` | Trường hợp chưa có test | Đã chọn viết test giữ hành vi? |
|---|---|---|---|
| `GET /api/health` | Gọi gián tiếp trong helper khởi động và `safety.api.test.js` (kiểm `status === 200`) | Chưa assert body `{ok: true}` | Không (quá nhỏ, đã được helper kiểm) |
| `GET /api/rooms` | Có `?date` với 1 slot `booked` | (1) Không có `?date` (trả danh sách phòng không kèm `bookedSlots`); (2) Có `?date` loại trừ lịch `cancelled`, sắp xếp tăng dần theo `startTime`, phòng trống trả `[]` | **Có** (test 1) |
| `GET /api/bookings` | Chỉ dùng phụ trong các test khác để tìm bản ghi vừa tạo | (1) Không có `?owner` trả lịch của nhiều người (`Nam` và `Hà`); (2) Lọc đúng `?owner`, owner không tồn tại trả `[]`; (3) Thứ tự sắp xếp `date ASC, start_time ASC, id ASC` | **Có** (test 2) |
| `POST /api/bookings` | Đặt đơn, trùng giờ, nối tiếp, khác phòng, payload lỗi (JSON hỏng, `null`, `title` rỗng/khoảng trắng, ngày sai/không tồn tại, phòng không tồn tại, giờ bằng/ngược), lặp tuần (`weeks: 1`, trùng một phần có/không `skipConflicts`) | (1) `weeks: 13`, `weeks: 2.5`, thiếu `weeks` -> 400; (2) Trùng **tất cả** các tuần (kể cả khi `skipConflicts: true`) -> 409; (3) `owner` rỗng/khoảng trắng; (4) `roomId` dạng chuỗi không phải số | **Có** (test 3) |
| `PATCH` / `POST /api/bookings/:id/cancel` | `PATCH` với `single`/`following`, JSON hỏng, id không tồn tại (404), quá khứ/đang diễn ra (409), chuỗi giao thời điểm hiện tại | (1) Phương thức `POST` với body rỗng; (2) Hủy lại lịch tương lai đã `cancelled`; (3) `scope` lạ (ví dụ `'all'`); (4) `scope: 'following'` khi mọi buổi còn lại đều đã bắt đầu/qua -> 409 | **Có** (test 4) |
| `PATCH /api/bookings/:id/reschedule` | 404 không tồn tại, 400 giờ sai, 409 đã hủy / quá khứ / đang diễn ra / trùng lịch khác, 200 dời sang giờ trống | (1) JSON hỏng trả 400 `'Dữ liệu không hợp lệ'`; (2) `POST` trả 404 (khác `cancel`); (3) Dời vào khung giờ của lịch đã `cancelled` thành công, trả đúng `{ok, id, startTime, endTime}` và cập nhật `GET /api/rooms?date=...` | **Có** (test 5) |
| `/api/*` không tồn tại / sai method | Chưa có test | `GET /api/does-not-exist` và `DELETE /api/bookings/1` trả 404 JSON `{error: 'Không tìm thấy'}` | **Có** (test 6) |

Tất cả 6 nhóm test trên được viết trong tệp mới [tests/bookings.characterization.test.js](tests/bookings.characterization.test.js) (tái sử dụng `tests/server-helper.js`) và **không sửa bất kỳ tệp test có sẵn nào**.

## 2. Hành vi lạ đã ghi nhận (KHÔNG sửa trong commit refactor)

1. `POST /api/bookings` cho phép tạo lịch trong **quá khứ** (các test có sẵn trong `tests/booking.api.test.js` đang dựa vào hành vi này để tạo lịch quá khứ/đang diễn ra).
2. `POST /api/bookings` không `.trim()` giá trị `owner` và `title` trước khi lưu DB (chỉ kiểm `isFilled`).
3. `PATCH/POST /api/bookings/:id/cancel` khi truyền `scope` lạ (ví dụ `{scope: 'all'}`) sẽ **im lặng rơi về `'single'`** thay vì trả `400`.
4. `PATCH/POST /api/bookings/:id/cancel` chấp nhận cả `PATCH` và `POST`, trong khi `reschedule` chỉ chấp nhận `PATCH` (`POST` trả `404`).
5. Hủy lại một lịch **tương lai** đã `cancelled` trả `200` với `cancelledIds: []` (idempotent), còn hủy lại lịch **đã qua** trả `409`.
6. `PATCH /api/bookings/:id/reschedule` với body `null` trả `'Giờ kết thúc phải sau giờ bắt đầu'` thay vì `'Dữ liệu không hợp lệ'`; ngoài ra chỉ đổi được giờ cho 1 buổi lẻ (chưa hỗ trợ đổi ngày, đổi phòng hoặc đổi cả chuỗi lặp).

## 3. So sánh số test trước và sau refactor

| Mốc | Tệp test | Suites | Tổng test | Pass | Fail | Skipped |
|---|---|---:|---:|---:|---:|---:|
| Gốc `starter-booking-app` | `booking.api.test.js`, `date.test.js`, `safety.api.test.js` | 3 | 27 | 27 | 0 | 0 |
| Trước refactor (sau khi thêm test giữ hành vi) | + `bookings.characterization.test.js` | 4 | 33 | 33 | 0 | 0 |
| Sau refactor tách `server/bookings.js` | Không sửa tệp test nào | 4 | 33 | 33 | 0 | 0 |

Bằng chứng chi tiết:
- [evidence/tests-before-refactor.txt](evidence/tests-before-refactor.txt)
- [evidence/tests-after-refactor.txt](evidence/tests-after-refactor.txt)

## 4. Danh sách file thay đổi

Xem chi tiết ở [evidence/changed-files.txt](evidence/changed-files.txt):

- **Nhóm test (commit trước refactor):**
  - Thêm `tests/bookings.characterization.test.js` (+6 test giữ hành vi hiện tại).
- **Nhóm refactor (commit sau, không đụng file test):**
  - Thêm `server/bookings.js` (chứa `handleBookingRoute` gồm 4 đường: `GET /api/bookings`, `POST /api/bookings`, `PATCH/POST /api/bookings/:id/cancel`, `PATCH /api/bookings/:id/reschedule`).
  - Sửa `server/index.js` (giảm từ 301 dòng xuống 101 dòng, `+3/-203`; giữ lại `/api/health`, `/api/rooms`, xử lý 404 `/api/*` và phục vụ giao diện `dist/`).
- **Nhóm tài liệu & bằng chứng:**
  - `answers.md`, `ai-log.md`, `evidence/tests-before-refactor.txt`, `evidence/tests-after-refactor.txt`, `evidence/smoke-test.txt`, `evidence/changed-files.txt`, `evidence/ui-huy-lich-don.jpg`.

## 5. Kiểm tra luồng web (đặt, hủy 1 lịch, hủy chuỗi lặp)

- Đã chạy web thật bằng `npm run server` (cổng `5191`) + `npm run dev` (cổng `5190`) và build frontend bằng `npm run build` thành công.
- **Kiểm tra trên trình duyệt (`http://localhost:5190`):** đã mở tab `Lịch của tôi`, hủy lịch đơn `Họp nhóm tuần` (`15/03/2027 · 09:00–10:00`) đổi trạng thái sang `Đã hủy` trong khi `Demo cho khách` giữ nguyên `Đã đặt` — ảnh màn hình lưu tại [evidence/ui-huy-lich-don.jpg](evidence/ui-huy-lich-don.jpg).
- **Kiểm tra đầy đủ cả 4 luồng qua HTTP thật trên server sau refactor** (kết quả ở [evidence/smoke-test.txt](evidence/smoke-test.txt)):
  - `GET /` -> `200` (trả HTML giao diện đã build).
  - Đặt 1 lịch đơn (`Hop don test`, `2027-04-20`, `09:00–10:00`) -> `{"ok":true}`.
  - Đặt 1 chuỗi lặp 3 tuần (`Hop chuoi test`, `2027-04-21`, `2027-04-28`, `2027-05-05`) -> `createdCount: 3`.
  - Hủy 1 lịch đơn (`scope: 'single'`) -> `status: 'cancelled'`, `cancelledIds: [4]`.
  - Hủy chuỗi lặp (`scope: 'following'`) -> `status: 'cancelled'`, `cancelledIds: [5, 6, 7]`.
  - Đọc lại `GET /api/bookings?owner=Nam` xác nhận cả 4 bản ghi đều giữ trạng thái `cancelled`.
