# Thiết kế Dự án v1: `soi-keo-tx-uy-tin`

- **Ngày tạo:** 2026-12-04
- **Quy mô:** Dự án hoàn chỉnh bản 1 (2 người, làm từ con số 0)
- **Trạng thái:** Đã chốt (cả 2 thành viên đồng ý)

---

## 1. Mục tiêu & Lý do xây dựng (Intent & Why)

Hai thành viên muốn xây dựng một công cụ web gọn, dùng nội bộ để mở ra xem và tham khảo **xác suất xảy ra** (và tỉ lệ quy đổi tương đương) của các biến cố liên quan đến bàn thắng trước giờ bóng lăn cho **Top 5 giải vô địch châu Âu**.

Dự án đồng thời là **lần đầu tiên làm việc nhóm 2 người trên GitHub** của chủ dự án. Cả hai thành viên chủ yếu dùng cách làm **vibecode** (dùng AI hỗ trợ viết code), không chuyên sâu kỹ thuật nền tảng, và đã có kinh nghiệm cơ bản với **Supabase**, **Vercel**, **Neon**, **Render** và **Gemini API miễn phí**. Do đó, thiết kế ưu tiên tuyệt đối 3 điều:
1. **Chi phí 0đ** (chạy hoàn toàn trên gói miễn phí ổn định).
2. **Tách đôi công việc sạch sẽ** để 2 người làm song song mà ít gặp xung đột code (merge conflict) nhất.
3. **Xác suất có cơ sở toán học nhất quán** và tự theo dõi được độ chính xác sau khi trận đấu kết thúc.

---

## 2. Phạm vi: Mục tiêu, Ngoài phạm vi & Điều cần tránh

### Mục tiêu bản 1 (Goals)
- Tự động lấy lịch thi đấu sắp tới và kết quả các trận đã đá của **Top 5 giải châu Âu**: Premier League (`PL`), La Liga (`PD`), Serie A (`SA`), Bundesliga (`BL1`), Ligue 1 (`FL1`).
- Tính xác suất **trước trận (Pre-match)** cho 4 nhóm biến cố bàn thắng:
  - Thắng / Hòa / Thua (**1X2**)
  - Tài / Xỉu bàn thắng (**O/U 1.5, 2.5, 3.5**)
  - Cả 2 đội cùng ghi bàn (**BTTS Yes/No**)
  - Các tỉ số dễ xảy ra nhất (**Top 6 Correct Scores**)
- Hiển thị song song **xác suất `%`** và **odds công bằng (`1 / xác suất`)** để hai bạn tự đối chiếu với kèo bên ngoài.
- Giao diện web gọn trên **Vercel**, xem tốt trên cả điện thoại và máy tính: lọc theo giải đấu, xem danh sách trận sắp đá, bấm xem chi tiết bảng xác suất từng trận, và xem bảng thống kê độ chính xác các trận đã qua.
- Có sẵn quy trình GitHub và cách chia mảng công việc rõ ràng để hai người phối hợp trơn tru ngay từ ngày đầu.

### Ngoài phạm vi bản 1 (Non-Goals)
- Không cập nhật xác suất trực tiếp trong lúc trận đang đá (**Live / In-play**).
- Không tính các kèo phụ ngoài bàn thắng (phạt góc, thẻ phạt, cầu thủ ghi bàn, kèo chấp châu Á chi tiết) — để dành bản sau nếu cần.
- Không cào hoặc kéo tỉ lệ kèo từ nhà cái bên ngoài ở bản 1.
- Không xây hệ thống đăng ký tài khoản, phân quyền nhiều người dùng hay thanh toán.
- Không dùng LLM/Gemini để tự "đoán" con số xác suất (phần AI tóm tắt giải thích chữ có thể gắn thêm ở bản 2).

### Điều cần tránh — Anti-Goals (thất bại dù hệ thống chạy được)
- **Xác suất tự mâu thuẫn:** Ví dụ tổng 1X2 không bằng 100%, hoặc xác suất Tài 2.5 lại cao hơn Tài 1.5. Mọi biến cố bắt buộc phải suy ra từ *cùng một ma trận xác suất tỉ số*.
- **Ghi đè lịch sử dự đoán:** Nếu trận đã đá xong mà script chạy lại ghi đè xác suất mới (đã "nhìn thấy" kết quả trận đó) thì không bao giờ biết mô hình đoán đúng hay sai. Dự đoán trước trận phải được khóa lại trước giờ bóng lăn.
- **Hai người giẫm chân lên code của nhau:** Merge conflict liên tục sẽ làm dự án 2 người dễ bỏ dở sớm.
- **Phải trả phí duy trì hoặc phải chạy tay từng trận** mỗi cuối tuần.

---

## 3. Ràng buộc thực tế (Constraints)

- **Ngân sách:** 0đ/tháng (GitHub Actions Free, Supabase Free, Vercel Hobby Free, `football-data.org` Free, `football-data.co.uk` CSV).
- **Trạng thái Repo GitHub (đã chốt):** Chuyển repo `soi-keo-tx-uy-tin` sang **Public** để Vercel Hobby Free tự động deploy và tạo bản xem trước (PR Preview) cho cả 2 thành viên mà không cần thêm CI/CD deploy phức tạp. Vì repo công khai, **tuyệt đối không commit bất kỳ API key, token hay file `.env` nào** (chỉ lưu trong GitHub Secrets và Vercel Environment Variables).
- **Quyền truy cập Web bản 1 (đã chốt):** Mở trực tiếp bằng link Vercel, **không cần mật khẩu / đăng nhập**.
- **Giới hạn nguồn dữ liệu miễn phí:**
  - `football-data.org` (Free tier): Hỗ trợ đủ 5 giải (`PL`, `PD`, `BL1`, `SA`, `FL1`), giới hạn **10 requests/phút**, chỉ cung cấp dữ liệu **mùa hiện tại** (lịch thi đấu, kết quả, bảng xếp hạng), dữ liệu không phải real-time (phù hợp với Pre-match).
  - `football-data.co.uk` (CSV miễn phí): Cung cấp lịch sử nhiều mùa của đủ 5 giải để mô hình có đủ dữ liệu ngay cả ở đầu mùa giải mới. Lưu ý tên đội bóng giữa hai nguồn có thể viết hơi khác nhau (ví dụ `Man United` vs `Manchester United FC`), cần bảng ánh xạ tên đội thống nhất.
- **Supabase Free Tier:** Tự tạm dừng (pause) nếu 7 ngày không có truy vấn nào — việc GitHub Actions chạy cập nhật mỗi ngày sẽ đồng thời giữ database luôn thức.
- **Đội ngũ:** 2 người đều vibecode và lần đầu cộng tác Git → mọi quy ước thư mục, nhánh Git và hợp đồng dữ liệu phải thật ngắn gọn, dễ làm theo.

---

## 4. Các phương án đã cân nhắc (Approaches)

### Các hướng kiến trúc kỹ thuật
1. **Phương án A — Tách đôi qua Supabase (Python + GitHub Actions & Next.js + Vercel):**
   - *Cách chạy:* Script Python chạy định kỳ tự động trên GitHub Actions (1–2 lần/ngày) để kéo dữ liệu, tính mô hình thống kê, ghi kết quả vào Supabase. Web Next.js trên Vercel chỉ đọc dữ liệu đã tính sẵn từ Supabase để hiển thị.
   - *Đánh đổi:* Phải dùng 2 ngôn ngữ (Python cho dữ liệu/toán + TypeScript cho web) và cập nhật theo lịch thay vì từng giây; đổi lại chia 2 mảng cực sạch cho 2 người, web tải siêu nhanh, không dính lỗi Render miễn phí ngủ đông, dễ nâng cấp mô hình thống kê/backtest bằng Python.
2. **Phương án B — Một ngôn ngữ duy nhất (Full-stack Next.js + Supabase):**
   - *Cách chạy:* Viết cả kéo dữ liệu, công thức tính xác suất và giao diện bằng TypeScript trong cùng project Next.js, dùng Vercel Cron chạy định kỳ.
   - *Đánh đổi:* Gọn 1 ngôn ngữ, 1 chỗ deploy; nhưng TypeScript yếu hơn Python khi làm thống kê/backtest và 2 người sửa chung 1 project Next.js dễ bị đụng code hơn.
3. **Phương án C — Thống kê + Gemini API diễn giải (Phương án A + AI viết tóm tắt):**
   - *Cách chạy:* Giống Phương án A nhưng gọi thêm Gemini API miễn phí viết 2–3 dòng giải thích vì sao xác suất nghiêng về cửa đó.
   - *Đánh đổi:* Đọc trực quan hơn nhưng tăng độ phức tạp và rủi ro AI giải thích lệch số liệu ở bản 1.

### Các hướng hiển thị cho 2 người dùng
- **Web gọn (Vercel):** Dễ lọc ~50 trận/cuối tuần và đọc bảng nhiều kèo nhất, chia việc 2 người rõ nhất.
- **Bot Telegram/Discord:** Làm nhanh nhất nhưng đọc ~50 trận × nhiều kèo trên khung chat bị trôi và rối mắt.
- **Streamlit / Google Sheets:** Chỉ cần Python nhưng giao diện kém mượt trên điện thoại, Streamlit miễn phí bị ngủ sau vài tiếng.

### Lựa chọn cuối cùng
- **Đã chọn:** **Phương án A với Web gọn trên Vercel.**
- **Lý do:** Đáp ứng tốt nhất cả trải nghiệm xem bảng xác suất nhiều trận lẫn bài toán chia việc độc lập cho 2 người lần đầu làm chung, đồng thời tận dụng đúng Supabase + Vercel đã quen và dễ gắn thêm phần AI diễn giải (Phương án C) ở bản 2.

---

## 5. Thiết kế hệ thống (Phần chốt & Đề xuất kỹ thuật)

*(Các mục ghi **[Đề xuất của AI]** là phương án kỹ thuật gợi ý để hai bạn duyệt hoặc chỉnh lại trước khi lập kế hoạch code.)*

### 5.1. Luồng dữ liệu tổng thể

```text
[football-data.org API]  (lịch thi đấu & kết quả mùa hiện tại)
           +
[football-data.co.uk CSV] (lịch sử 1-2 mùa gần nhất để khởi tạo sức mạnh đội)
           |
           v
   [engine/ - Python]  (chạy tự động 2 lần/ngày qua GitHub Actions)
     1. Đồng bộ trận sắp đá & kết quả trận vừa xong
     2. Chấm điểm các dự đoán cũ đã có kết quả
     3. Huấn luyện mô hình & tính xác suất cho các trận sắp đá (chưa bắt đầu)
           |
           v  (ghi bằng SUPABASE_SERVICE_ROLE_KEY)
   [Supabase Postgres]  <--- Hợp đồng dữ liệu chung duy nhất giữa 2 người
           |
           v  (đọc bằng NEXT_PUBLIC_SUPABASE_ANON_KEY - chỉ quyền đọc)
   [web/ - Next.js trên Vercel]  --> Hai bạn mở trình duyệt điện thoại / máy tính xem
```

### 5.2. Cấu trúc dữ liệu chung trên Supabase **[Đề xuất của AI]**

Đây là **"hợp đồng chung"** quan trọng nhất: chốt xong 3 bảng này ở ngày đầu tiên là 2 người có thể làm hoàn toàn song song.

1. **`leagues`** — Danh mục 5 giải đấu:
   - `code` (PK: `PL`, `PD`, `BL1`, `SA`, `FL1`), `name`, `country`, `emblem_url`
2. **`matches`** — Danh sách trận đấu (cả sắp đá và đã đá):
   - `id` (PK, dùng đúng ID trận của `football-data.org`)
   - `league_code` (FK → `leagues.code`), `season` (ví dụ `2026`), `matchday`
   - `utc_date` (timestamp giờ UTC, web tự quy đổi sang giờ Việt Nam `UTC+7`)
   - `status` (`SCHEDULED`, `TIMED`, `IN_PLAY`, `FINISHED`, `POSTPONED`...)
   - `home_team_id`, `home_team_name`, `home_team_crest`
   - `away_team_id`, `away_team_name`, `away_team_crest`
   - `home_goals` (nullable), `away_goals` (nullable)
   - `updated_at`
3. **`predictions`** — Xác suất dự đoán đã khóa trước giờ bóng lăn:
   - `id` (PK), `match_id` (FK → `matches.id`), `model_version` (ví dụ `poisson_v1`, `dixon_coles_v1`) — unique trên `(match_id, model_version)`
   - `is_current` (boolean, mặc định `true`) — đánh dấu phiên bản dự đoán đang dùng để hiển thị cho trận sắp đá. Khi `engine/` nâng cấp từ `poisson_v1` sang `dixon_coles_v1`, `engine/` chuyển `is_current = false` cho các dự đoán *chưa đá* của bản cũ và ghi dự đoán mới với `is_current = true`; các trận *đã đá xong* giữ nguyên lịch sử kèm nhãn `model_version` **[Đề xuất của AI]**.
   - `calculated_at` (thời điểm tính cuối cùng trước giờ đá), `is_locked` (boolean — khóa lại khi trận sắp/đã đá, không bao giờ ghi đè sau kickoff)
   - `expected_home_goals` ($\lambda_{home}$), `expected_away_goals` ($\lambda_{away}$)
   - `prob_home`, `prob_draw`, `prob_away` (số thực từ `0` đến `1`, tổng = `1.0`)
   - `prob_over_15`, `prob_over_25`, `prob_over_35` (số thực từ `0` đến `1`; Xỉu = `1 - Tài`)
   - `prob_btts_yes` (BTTS No = `1 - prob_btts_yes`)
   - `top_scores` (JSONB: mảng 6 tỉ số xác suất cao nhất, ví dụ `[{"home": 1, "away": 1, "prob": 0.124}, ...]`)
   - Các cột chấm điểm sau trận (nullable cho tới khi trận `FINISHED`):
     - `actual_outcome` (`H`, `D`, `A`), `brier_1x2` (chỉ số đo độ chuẩn xác xác suất — càng nhỏ càng tốt), `hit_1x2` (boolean), `hit_over_25` (boolean), `hit_btts` (boolean), `evaluated_at`

- **Quyền truy cập (RLS) & Bảo mật:** Bật Row Level Security trên cả 3 bảng với policy cho phép `anon` chỉ được **SELECT (đọc)** để `web/` đọc trực tiếp bằng `NEXT_PUBLIC_SUPABASE_ANON_KEY` (khớp với lựa chọn không cần mật khẩu ở bản 1). Toàn bộ thao tác ghi từ `engine/` dùng `SUPABASE_SERVICE_ROLE_KEY` lưu kín trong GitHub Actions Secrets.

### 5.3. Mô hình tính xác suất (`engine/`) **[Đề xuất của AI]**

- **Nguyên tắc cốt lõi:** Mô hình ước lượng số bàn thắng kỳ vọng của đội chủ nhà ($\lambda_{home}$) và đội khách ($\lambda_{away}$) dựa trên sức tấn công, sức phòng ngự và lợi thế sân nhà của hai đội trong cùng giải đấu (có trọng số giảm dần theo thời gian để trận gần đây có ảnh hưởng lớn hơn).
- **Lộ trình 2 bước gọn nhẹ trong cùng `engine/`:**
  - *Mốc 1 (chạy nhanh để nối ống với Web):* Mô hình **Poisson độc lập** theo sức công/thủ từng đội.
  - *Mốc 2 (bản chuẩn của v1):* Nâng cấp sang **Dixon-Coles** (bổ sung hệ số hiệu chỉnh cho các tỉ số thấp 0-0, 1-0, 0-1, 1-1 vốn xảy ra nhiều hơn Poisson thuần dự đoán).
- **Sinh tất cả các kèo từ 1 ma trận duy nhất:** Tính ma trận xác suất tỉ số $(i, j)$ với $i, j \in \{0..8\}$ (chuẩn hóa tổng bằng 1.0), rồi cộng dồn trực tiếp ra 1X2, O/U 1.5/2.5/3.5, BTTS và Top 6 tỉ số. Điều này đảm bảo 100% không bao giờ bị lệch logic giữa các kèo.
- **Lịch chạy tự động:** GitHub Actions chạy 2 lần/ngày (ví dụ 06:00 và 18:00 giờ VN) + hỗ trợ nút bấm chạy tay (`workflow_dispatch`) bất cứ lúc nào hai bạn muốn cập nhật gấp trước vòng đấu.

### 5.4. Phác thảo giao diện Web gọn (`web/`) **[Đề xuất của AI]**

Web chỉ cần **3 góc nhìn gọn**, ưu tiên hiển thị đẹp trên điện thoại (mobile-first) lẫn máy tính:

**Màn hình 1 — Danh sách trận sắp đá (`/`):**
```text
+----------------------------------------------------+
|  SOI KÈO TX UY TÍN        [Sắp đá]  [Độ chính xác] |
+----------------------------------------------------+
| [Tất cả] [NHA] [La Liga] [Serie A] [Bundes] [L1]   |
+----------------------------------------------------+
| Thứ Bảy, 05/12/2026                                |
| +------------------------------------------------+ |
| | 19:30  NHA                                     | |
| | Arsenal  vs  Chelsea                           | |
| | [=== 52% ===|== 26% ==|== 22% ==]  (1 / X / 2) | |
| | Tài 2.5: 58%  |  BTTS: 55%           [Chi tiết]| |
| +------------------------------------------------+ |
| | 22:00  NHA                                     | |
| | Liverpool  vs  Aston Villa                     | |
| | ...                                            | |
+----------------------------------------------------+
```

**Màn hình 2 — Chi tiết xác suất trận đấu (`/match/[id]`):**
```text
+----------------------------------------------------+
| <- Quay lại        Ngoại Hạng Anh · 19:30 (05/12)  |
|             Arsenal   vs   Chelsea                 |
|      Bàn thắng kỳ vọng:  1.82  -  1.14             |
+----------------------------------------------------+
| THẮNG / HÒA / THUA (1X2)                           |
|  Arsenal thắng   52.0%   (Odds công bằng: 1.92)    |
|  Hòa             26.0%   (Odds công bằng: 3.85)    |
|  Chelsea thắng   22.0%   (Odds công bằng: 4.55)    |
+----------------------------------------------------+
| TÀI / XỈU BÀN THẮNG                                |
|  Trên 1.5: 79% (1.27)  |  Dưới 1.5: 21% (4.76)     |
|  Trên 2.5: 58% (1.72)  |  Dưới 2.5: 42% (2.38)     |
|  Trên 3.5: 34% (2.94)  |  Dưới 3.5: 66% (1.52)     |
+----------------------------------------------------+
| CẢ 2 ĐỘI GHI BÀN (BTTS)                            |
|  Có: 55% (1.82)        |  Không: 45% (2.22)        |
+----------------------------------------------------+
| TOP 6 TỈ SỐ DỄ XẢY RA NHẤT                         |
|  [1-1: 12.1%]  [2-1: 11.4%]  [1-0: 10.2%]          |
|  [2-0:  9.8%]  [2-2:  6.7%]  [0-1:  6.1%]          |
+----------------------------------------------------+
| Cập nhật lúc: 05/12 18:05 · Mô hình: dixon_coles_v1|
+----------------------------------------------------+
```

**Màn hình 3 — Theo dõi độ chính xác (`/accuracy`):**
- Hiển thị tổng số trận đã chấm điểm, tỉ lệ đoán đúng cửa cao nhất (1X2, Tài/Xỉu 2.5, BTTS), điểm Brier trung bình, và bảng 20 trận gần nhất (dự đoán trước trận vs tỉ số thực tế, kèm nhãn `model_version` trên từng dòng). Ở bản 1 **không làm giao diện so sánh nhiều mô hình song song** — web chỉ hiển thị một dòng lịch sử thống nhất theo `is_current = true` cho gọn **[Đề xuất của AI]**.

---

## 6. Kế hoạch phối hợp 2 người & Quy trình GitHub cho người mới

Đây là phần trực tiếp giải quyết bài toán **"lần đầu làm dự án 2 người nên bắt đầu thế nào"**.

### 6.1. Cấu trúc chung 1 Repo duy nhất (`soi-keo-tx-uy-tin`)

```text
soi-keo-tx-uy-tin/
├── README.md                  # Hướng dẫn ngắn chạy project & quy ước 2 người
├── .gitignore                 # Bỏ qua .env, node_modules, __pycache__, .venv
├── docs/                      # Tài liệu thiết kế & kế hoạch làm việc
├── supabase/
│   ├── schema.sql             # Lệnh tạo 3 bảng + RLS (hợp đồng chung)
│   └── seed_sample.sql        # 5-10 trận dữ liệu giả để Web làm song song ngay
├── engine/                    # [Mảng của Người 1] Python lấy data + model + test
└── web/                       # [Mảng của Người 2] Next.js deploy lên Vercel
    └── (Vercel trỏ Root Directory = web/)
```

### 6.2. Phân chia vai trò song song (không phải chờ nhau)
- **Người 1 — Chủ mảng `engine/` (Data & Model):**
  - Đăng ký tài khoản miễn phí `football-data.org`, viết script kéo dữ liệu + nạp lịch sử từ `football-data.co.uk`.
  - Xây mô hình Poisson → Dixon-Coles, ghi kết quả lên Supabase, viết phần chấm điểm sau trận và thiết lập GitHub Actions chạy tự động.
- **Người 2 — Chủ mảng `web/` (Giao diện & Trải nghiệm):**
  - Dựng Next.js + Tailwind kết nối Supabase, triển khai lên Vercel (trỏ `Root Directory` vào `web/`).
  - Trong khi Người 1 chưa chạy xong dữ liệu thật, Người 2 dùng ngay `supabase/seed_sample.sql` (dữ liệu mẫu nạp sẵn ngày đầu) để dựng xong toàn bộ 3 màn hình. Khi Người 1 đẩy dữ liệu thật vào Supabase, Web tự hiện dữ liệu thật mà không cần sửa lại.

*(Gợi ý phân công: Bạn đã từng làm cả Vercel+Supabase lẫn Python/Render, nên hãy hỏi collaborator xem bạn ấy thích mảng giao diện Web hay mảng dữ liệu/toán học hơn rồi bạn nhận mảng còn lại.)*

### 6.3. Quy trình GitHub 5 bước tối giản (chống vỡ code cho lần đầu làm nhóm)
1. **Chuyển Public & mời thành viên:** Vào repo `soi-keo-tx-uy-tin` → `Settings` → đổi visibility sang **Public** (để cả 2 người đều được Vercel Hobby tự động deploy & tạo PR preview miễn phí), sau đó vào `Collaborators` → `Add people` gửi lời mời cho collaborator.
2. **Bảo vệ nhánh `main`:** Quy ước chung là **nhánh `main` luôn chạy được**, không push thẳng lên `main` sau ngày khởi tạo.
3. **Mỗi việc một nhánh nhỏ:**
   - Người 1 tạo nhánh bắt đầu bằng `engine/...` (ví dụ `engine/fetch-matches`, `engine/dixon-coles`).
   - Người 2 tạo nhánh bắt đầu bằng `web/...` (ví dụ `web/match-list`, `web/match-detail`).
4. **Mở Pull Request (PR) mỗi khi xong 1 việc nhỏ (1–2 ngày/lần):** Người kia vào GitHub xem nhanh (có thể bấm mở link PR Preview do Vercel tự tạo để xem thử giao diện) rồi bấm **Merge**. Sau khi merge, cả hai chạy `git checkout main && git pull` trước khi mở nhánh mới.
5. **Quy tắc vùng sở hữu & bảo mật (rất quan trọng khi repo Public):**
   - Người 1 chỉ sửa trong `engine/` và `.github/workflows/`; Người 2 chỉ sửa trong `web/`.
   - Muốn đổi tên cột hay thêm cột trong `supabase/schema.sql` → nhắn nhau thống nhất trước rồi mới đổi.
   - **Tuyệt đối không đẩy API key / file `.env` lên GitHub** — chỉ commit file `.env.example` (để trống giá trị), còn key thật chia sẻ riêng và dán vào **Vercel Environment Variables** / **GitHub Actions Secrets**.

### 6.4. Checklist buổi họp khởi động 30 phút của 2 người (làm ngay trước khi code)
1. Chuyển repo `soi-keo-tx-uy-tin` sang **Public** và mời collaborator vào repo.
2. Chốt ai nhận mảng `engine/`, ai nhận mảng `web/`.
3. Thống nhất bản thiết kế này (đặc biệt là 3 bảng dữ liệu trong mục 5.2).
4. Cùng tạo tài khoản/project miễn phí dùng chung: **1 project Supabase**, **1 API key `football-data.org`**, **1 project Vercel** nối với repo GitHub (Root Directory: `web`).
5. Hẹn lịch đồng bộ ngắn (ví dụ 15 phút vào tối thứ 4 & Chủ nhật) để xem kết quả chạy thực tế và chốt việc tiếp theo.

---

## 7. Những quyết định để lại cho bước lập kế hoạch & triển khai (Left to the Builder)

- Cách tổ chức thư mục con chi tiết bên trong `engine/` và `web/` (App Router, component UI, bảng màu/font chữ cụ thể).
- Thư viện Python cụ thể cho tối ưu hóa tham số Dixon-Coles (`scipy.optimize`, `numpy`, `pandas`...) và tham số làm suy giảm theo thời gian ($\xi$ / half-life) được chọn qua backtest thực tế.
- Chi tiết xử lý bảng ánh xạ tên đội giữa `football-data.co.uk` và `football-data.org`, cũng như cơ chế nghỉ giữa các request (rate-limit handling) để không vượt 10 requests/phút của `football-data.org`.
- Cấu hình thời gian cron cụ thể trên GitHub Actions và cách xử lý múi giờ hiển thị trên trình duyệt.
