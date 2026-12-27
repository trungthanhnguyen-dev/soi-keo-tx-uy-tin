# Premium Sports cho Soi Kèo TX Uy Tín

**Lựa chọn của chủ dự án ngày 26/12/2026** — Mẫu 2 (B) nguyên bản, ưu tiên điện thoại. Màu xanh navy và xanh ngọc, ảnh sân vận động cho trận tâm điểm, thanh ngang ba phần cho xác suất. Bộ lọc của cả năm giải và các thông số bóng đá phải luôn dễ tìm.

Gemini phụ trách triển khai trong `web/`. Codex kiểm tra giao diện và đối chiếu số liệu. Quy tắc chọn trận tâm điểm và cách khởi tạo chế độ sáng tối bên dưới là đề xuất của Codex.

[Ảnh mẫu điện thoại 390 px](premium-sports/mobile.png) · [Ảnh mẫu máy tính 1366 px](premium-sports/desktop.png) · [Ảnh sân vận động gốc](premium-sports/stadium.png)

Hai ảnh mẫu dùng bộ lọc NHA ngày 27/12 để minh họa. Khi triển khai, dùng ngày giờ, giải, tên đội đầy đủ và các con số từ truy vấn hiện hành, kể cả hậu tố FC hoặc AFC đã rút gọn trong ảnh.

## Phương án đã xem

| Mẫu | Lợi thế | Đánh đổi |
| --- | --- | --- |
| A · Elegant Light | Danh sách gọn, thấy nhiều trận cùng lúc | Ít không gian cho trận nổi bật |
| **B · Premium Sports, đã chọn** | Ảnh sân và logo tạo điểm nhấn cho một trận, các thẻ còn lại dễ so sánh | Cần giới hạn chiều cao ảnh trên điện thoại |
| C · Modern Dark | Biểu đồ tròn giúp nhận biết mức cao nhất | Chiếm chỗ bên cạnh tên đội trên màn hình hẹp |

## Phạm vi giao Gemini

Triển khai giao diện bóng đá trước, dùng Next.js, Tailwind, Be Vietnam Pro và luồng Supabase hiện hành. Giữ nguyên URL, kiểu dữ liệu, thuật toán, cách chấm điểm, cấu trúc bảng và quy trình đồng bộ. NBA dùng cùng quy chuẩn ở đợt tiếp theo theo tài liệu đa bộ môn ngày 26/12.

### Lịch đấu và lọc giải

- Giữ `/` làm trang bóng đá, `/match/[id]` cho chi tiết và `/accuracy` cho Độ chính xác. Thanh đầu trang có tên dự án, Lịch đấu, Độ chính xác và nút đổi giao diện. Nút chỉ có biểu tượng cần tên truy cập tiếng Việt.
- Giữ thứ tự **Tất cả, NHA, La Liga, Serie A, Bundesliga, Ligue 1**. Tất cả về `/`. Các giải lần lượt dùng `?league=PL`, `PD`, `SA`, `BL1`, `FL1`. Mở trực tiếp, tải lại và quay lại bằng trình duyệt phải phản ánh đúng bộ lọc. Đánh dấu lựa chọn bằng nền, viền và `aria-current`.
- Đề xuất xếp bộ lọc thành hai hàng, mỗi hàng ba nút trên điện thoại, một hàng trên máy tính khi đủ chỗ. Giữ cách nhóm theo ngày và số trận từng ngày, sắp xếp theo giờ Việt Nam. Mở toàn bộ lịch có sẵn trong truy vấn hiện tại. Bộ chọn ba ngày và lưu trận trong bản thử là ý tưởng cho đợt sau.

### Trận tâm điểm

- Đề xuất hiển thị tối đa một trận tâm điểm cho toàn bộ trang. Sau khi lọc giải và nhóm ngày theo giờ Việt Nam, xét nhóm ngày đầu tiên. Chọn trận có giờ bắt đầu gần nhất trong tương lai, có dự đoán hiện hành và đủ xác suất 1X2. Nếu cùng giờ, ưu tiên ID nhỏ hơn. Nếu nhóm này thiếu trận phù hợp, hiển thị lịch thường.
- Ảnh mẫu chọn Newcastle United gặp Manchester City để minh họa bố cục. Khi kiểm thử trước 00:30 ngày 27/12 với bốn trận trong ảnh, quy tắc trên sẽ đưa Hull City gặp Liverpool lên đầu. Tính lại khi tải lịch và dùng cùng mốc thời gian với truy vấn lịch đấu.
- Đặt thẻ lớn dưới tiêu đề ngày tương ứng. Số trận trong ngày tính cả trận tâm điểm. Danh sách “Các trận khác” chỉ đếm và hiển thị các trận còn lại theo thời gian, bỏ tiêu đề này khi danh sách rỗng. Các ngày sau hiển thị theo bố cục thông thường. Khi đổi giải, tính lại từ đúng tập trận đang lọc.
- Bên trái là ảnh sân có lớp phủ tối, tên giải, logo và tên hai đội hai bên giờ bóng lăn. Bên phải là thanh xác suất, chỉ số phụ và liên kết “Xem chi tiết”. Trên điện thoại, xếp ảnh trên và dữ liệu dưới. Dùng ảnh sân cục bộ đã tối ưu trong `web/public/` từ ảnh gốc đính kèm. Ảnh chỉ làm nền trang trí. Giữ chữ dễ đọc trên nền navy cả khi ảnh lỗi.

### Thẻ và số liệu

- Thẻ thường có giờ, giải, vòng đấu khi có và liên kết Chi tiết. Hai đội xếp dọc, chủ nhà ở trên. Cho tên dài xuống dòng. Dùng chữ cái thay thế khi thiếu hoặc lỗi logo. Mỗi thẻ dẫn đến đúng `/match/[id]`.
- Cả hai loại thẻ dùng một thanh ngang ba đoạn liền theo thứ tự **Chủ, Hòa, Khách**, độ dài theo xác suất gốc. Mỗi nhãn kèm giá trị phần trăm. Dòng bên dưới gồm Tài 2.5, BTTS và xG chủ – khách. Tái sử dụng `ProbabilityBar`, `formatPercent` và `formatExpectedGoals`. Giữ cách thể hiện này nhất quán trên trang chi tiết.
- Thiếu dự đoán thì hiển thị trạng thái chờ và cho mở trận, bỏ các biểu đồ thiếu dữ liệu. Giữ trạng thái chưa cấu hình, lỗi tải, lịch trống và đường dẫn trận không tồn tại.

### Chi tiết và Độ chính xác

- Trang trận giữ đường về giải, thời gian, thông tin hai đội, tỉ số khi có, xG, bảng 1X2, Tài/Xỉu 1.5, 2.5, 3.5, BTTS, Fair Odds, sáu tỉ số, giờ tính, phiên bản mô hình và trạng thái khóa. Ưu tiên xuống dòng cho tên dài, căn thẳng cột số liệu.
- Độ chính xác giữ số trận đã chấm, tỉ lệ đúng 1X2, Tài/Xỉu 2.5, BTTS, Brier 1X2 và lịch sử 20 trận gần nhất. Dùng thẻ trên điện thoại và bảng khi đủ chỗ. Giữ nhãn Đúng, Sai, Chưa chấm và liên kết từng trận.

### Màu sắc và kích thước

| Vai trò | Tối | Sáng |
| --- | --- | --- |
| Nền trang, nền thẻ | `#091624`, `#142337` | `#EEF5F5`, `#FFFFFF` |
| Chữ chính, chữ phụ | `#F6F9FF`, `#A5B3C9` | `#162031`, `#606F84` |
| Điểm nhấn | `#37E3AE` | `#00775E` |
| Thanh Chủ, Hòa, Khách | `#36DDAB`, `#8495AE`, `#66ABFF` | `#10AA83`, `#8495AE`, `#3485ED` |

- Đề xuất mặc định theo hệ thống khi truy cập lần đầu, có thể chuyển sáng hoặc tối và nhớ lựa chọn trên thiết bị. Áp dụng từ lần vẽ đầu tiên, tránh nháy nền lúc tải lại. Nền, chữ, đường viền, vùng chọn và trạng thái được khai báo qua biến CSS dùng chung. Mọi biểu đồ có nhãn chữ và giá trị riêng.
- Thẻ thường bo góc 16 px, xếp một cột trên điện thoại, hai cột ở mức trung bình và ba cột khi đủ chỗ như ảnh 1366 px. Tên đội khoảng 15–17 px trên điện thoại, chữ số căn đều. Vùng chạm chính tối thiểu 44 × 44 px. Duy trì focus bàn phím rõ ràng và tùy chọn giảm chuyển động. Gemini chọn điểm chuyển bố cục theo nội dung thực tế.

## Tiêu chí nghiệm thu

1. Thử ở 320, 360, 390, 430, 768 và 1366 px với cả hai chế độ màu. Kiểm tra tên dài như Brighton & Hove Albion FC và Nottingham Forest FC, nhãn tiếng Việt và các bảng số liệu. Toàn trang vừa màn hình, không mất tên, không đè chữ.
2. Thử Tất cả và từng giải, tải lại URL, vào trận rồi quay lại, mở trang Độ chính xác và theo liên kết lịch sử. Xác nhận trạng thái lọc, ngày giờ, trạng thái lỗi và dữ liệu trống.
3. Thử ngày có một trận, nhiều trận trùng giờ, thiếu dự đoán, thiếu ảnh và các trận đã qua giờ đấu. Kiểm tra không lặp, không mất trận, số đếm đúng và giới hạn một trận tâm điểm. Kiểm tra hiển thị khi đổi giải.
4. Đối chiếu 1X2, Tài 2.5, BTTS, xG và Fair Odds trên cùng bản ghi trước và sau đổi giao diện. Kiểm tra kết quả và lịch sử cho các trận đã chấm.
5. Gemini báo danh sách tệp thay đổi, kết quả `npm test`, `npx tsc --noEmit`, `npm run build` trong `web/`, ảnh sáng/tối và lỗi còn lại. Lệnh `npm run lint` ở bản nền đang hỏi cấu hình ESLint. Ghi riêng tình trạng này nếu chưa chạy được. Codex kiểm tra lại độc lập trước khi đề nghị gộp thay đổi.
