# Thiết kế ngắn: Nâng cấp Thuật toán `dixon_coles_v2` (xG + Shots + L2 Shrinkage)

- **Ngày tạo:** 2026-12-25
- **Quy mô:** Thay đổi nhỏ trong mảng `engine/` (không sửa `web/`, không sửa `supabase/schema.sql`)
- **Trạng thái:** Chờ duyệt để lập kế hoạch triển khai

---

## 1. Mục tiêu & Lý do (Intent & Why)
Mô hình hiện tại (`dixon_coles_v1`) đang có hai điểm yếu đã đo được bằng backtest cuốn chiếu trên **2.409 trận thực tế** (mùa `2526`: 1.752 trận + mùa `2627`: 657 trận):
1. Hệ số phạt `l2_reg = 0.001` quá nhỏ → mô hình quá tự tin với các đội ít trận / mới lên hạng.
2. Chỉ học từ bàn thắng thật (nhiễu cao) trong khi `football-data.co.uk` đã cung cấp miễn phí `HxG / AxG` (mùa `2627`) và số cú sút `HS / AS / HST / AST` (tất cả các mùa).

Nâng cấp lên `dixon_coles_v2` nhằm giảm mạnh sai số xác suất (Brier Score & Log Loss) trên cả 3 kèo **1X2, Tài/Xỉu 2.5, BTTS** và tiến sát mốc thị trường nhà cái, vẫn giữ nguyên chi phí **0đ/tháng** và chạy hoàn toàn tự động.

## 2. Phạm vi: Mục tiêu, Ngoài phạm vi & Điều cần tránh
- **Mục tiêu (Goals):**
  - Đọc thêm `HxG`, `AxG`, `HS`, `AS`, `HST`, `AST` từ `football-data.co.uk` cho cả **2 mùa trước + mùa hiện tại** (mùa `2627` có sẵn `HxG/AxG` đủ 5 giải).
  - Huấn luyện `DixonColesModel` (`model_version = "dixon_coles_v2"`) bằng mục tiêu pha trộn **50% bàn thắng thật + 50% xG** (khi trận chưa có `HxG/AxG` thì dùng proxy từ `HST/HS` chuẩn hóa theo trung bình giải; nếu trận vừa đá mới chỉ có trên `football-data.org` chưa lên CSV thì tự fallback về 100% bàn thắng thật).
  - Cập nhật siêu tham số đã kiểm chứng qua backtest: `l2_reg = 1.5`, `half_life_days = 300.0`, kèm đạo hàm giải tích (`jac=True`) để tối ưu nhanh hơn ~15 lần.
  - Khi nâng cấp sang `dixon_coles_v2`, tự động xoay `is_current = false` cho các trận *chưa đá* của `dixon_coles_v1`, giữ nguyên 100% lịch sử đã chấm điểm của `dixon_coles_v1`.
  - Vá lỗi dữ liệu thực tế: không chấm điểm (và không để sót trạng thái đánh giá) cho trận có `status != 'FINISHED'` hoặc thiếu tỉ số thật (như trường hợp `Auxerre vs Toulouse` từng quay về `TIMED`).
- **Ngoài phạm vi (Non-Goals):**
  - Không thay đổi cấu trúc bảng Supabase (`leagues`, `matches`, `predictions`) hay code trong thư mục `web/`.
  - Không bổ sung các môn mới (NBA, Tennis, Esports) trong bản này — tách riêng thành dự án/giai đoạn sau.
  - Không dùng kèo nhà cái bên ngoài làm đầu vào dự đoán.
- **Điều cần tránh (Anti-Goals):**
  - Rò rỉ tương lai (trận `>= now_utc` không được nằm trong tập huấn luyện hay tập chuẩn hóa hệ số cú sút).
  - Xác suất tự mâu thuẫn (mọi kèo vẫn bắt buộc suy ra từ 1 ma trận tỉ số `9×9` duy nhất).
  - Sập pipeline nếu CSV mùa hiện tại chậm cập nhật hoặc lỗi mạng (phải fallback mượt về bàn thắng từ `football-data.org`).

## 3. Ràng buộc (Constraints)
- Ngân sách **0đ/tháng**, không thêm thư viện nặng mới ngoài `engine/requirements.txt` hiện có.
- Chỉ sửa trên nhánh mới `engine/dixon-coles-v2`, chỉ chạm vào `engine/` và `docs/`, giữ toàn bộ 15 test cũ + thêm test mới PASS 100%.

## 4. Các phương án đã cân nhắc (Approaches)
1. **Phương án 1 — Chỉ tinh chỉnh `l2_reg = 3.0, half_life = 300` trên bàn thắng thuần:** Đơn giản nhất, giảm Brier 1X2 tốt (`0.5889 → 0.5804` mùa 26/27), nhưng bỏ phí `HxG/HST` nên Tài/Xỉu 2.5 và BTTS chưa tối ưu.
2. **Phương án 2 (Đã chọn) — `dixon_coles_v2` pha 50% Goals + 50% xG/Shots, `l2 = 1.5, half_life = 300`:** Cải thiện mạnh và đồng đều nhất trên cả 2.409 trận thực tế (mùa 26/27: Brier 1X2 `0.5889 → 0.5794`, Log Loss `1.0063 → 0.9766`, Đúng 1X2 `52.2% → 53.7%`, Brier O/U 2.5 `0.2457 → 0.2368`, Đúng BTTS `54.6% → 57.4%`), thu hẹp 53%–72% khoảng cách tới nhà cái mà vẫn giữ trọn kiến trúc 1 ma trận tỉ số & 0đ.
3. **Phương án 3 — Ensemble thêm Gradient Boosting / Elo:** Phức tạp hơn nhiều, khó giữ nhất quán giữa 1X2 / O/U / BTTS / Top 6 và dễ overfit — để dành bản v3 sau.

## 5. Các điểm kỹ thuật đã chốt & Để lại cho bước lập kế hoạch
- Mở rộng `MatchRecord` thêm các trường tùy chọn (mặc định `None` để tương thích ngược 100%): `home_xg`, `away_xg`, `home_shots`, `away_shots`, `home_sot`, `away_sot`.
- Trong `run.py`, tải CSV cho `[2 mùa trước, mùa hiện tại]` để làm giàu `HxG/HST` cho các trận đã đá trong mùa hiện tại; khi gộp dữ liệu từ `football-data.org` và CSV cùng 1 trận `(match_date, home_team, away_team)`, ưu tiên giữ lại các trường `xG/shots` của CSV trong khi giữ tỉ số mới nhất từ API.
- Chi tiết hàm tính proxy cú sút chuẩn hóa theo tập huấn luyện, bộ test TDD cho `dixon_coles_v2`, và kiểm chứng trên dữ liệu thật để lại cho bước lập kế hoạch (`writing-plans`).
