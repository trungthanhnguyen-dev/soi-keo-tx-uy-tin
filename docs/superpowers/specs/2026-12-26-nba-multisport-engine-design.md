# Thiết kế dự án: Hệ thống Dự đoán NBA & Nền tảng Đa bộ môn (`Sports` / `Esports`)

- **Ngày tạo:** 2026-12-26
- **Quy mô:** Dự án (Project) — Mở rộng nền tảng đa bộ môn phía Data/Model/Database và triển khai trọn bộ bộ môn đầu tiên là **NBA**
- **Trạng thái:** Chờ người dùng phê duyệt (đã qua bước rà soát kỹ thuật)

---

## 1. Mục tiêu & Lý do (Intent & Why)

Dự án `soi-keo-tx-uy-tin` hiện đã vận hành ổn định mảng bóng đá Top 5 châu Âu (`dixon_coles_v2`, 0đ/tháng, tự động chạy 2 lần/ngày trên GitHub Actions). Bước tiếp theo là mở rộng nền tảng sang nhiều bộ môn thể thao và thể thao điện tử, tổ chức thành **2 phân khu chính** ở tầng sản phẩm:

- **`Sports` (Thể thao truyền thống):**
  - **Bóng đá (`football`):** 5 giải VĐQG hàng đầu châu Âu (`PL`, `PD`, `BL1`, `SA`, `FL1`) — *đã hoạt động, giữ nguyên 100%*.
  - **Bóng rổ (`basketball`):** **NBA** — *triển khai trong dự án này*.
  - *(Mở rộng giai đoạn sau: Tennis — ATP/WTA.)*
- **`Esports` (Thể thao điện tử — giai đoạn sau):**
  - **Valorant (`valorant`):** các giải lớn (ví dụ VCT Americas/EMEA/Pacific/Masters/Champions).
  - **Liên Minh Huyền Thoại (`lol`):** các giải lớn (LCK, LPL, Worlds...).
  - **CS2 / CS:GO (`cs2`):** các giải lớn (Major, ESL, BLAST, IEM...).

Vì bạn phụ trách mảng Web (`web/`) hiện đang bận, dự án này tập trung làm trọn vẹn mọi phần có thể triển khai độc lập ở phía **Dữ liệu + Mô hình toán NBA + Khuôn cơ sở dữ liệu đa bộ môn trên Supabase + Tự động hóa GitHub Actions + Tài liệu bàn giao cho Web**, để khi bạn làm Web rảnh là có sẵn dữ liệu thật đang chạy hàng ngày và chỉ cần dựng giao diện đọc từ Supabase.

---

## 2. Phạm vi: Mục tiêu, Ngoài phạm vi & Điều cần tránh

### Mục tiêu (Goals)
1. **Khuôn cơ sở dữ liệu đa bộ môn (`supabase/schema_multisport.sql`):**
   - Tạo 3 bảng mới (`sport_leagues`, `sport_matches`, `sport_predictions`) tách biệt hoàn toàn với 3 bảng bóng đá v1 (`leagues`, `matches`, `predictions`), có phân cấp 3 tầng `category` (`sports` / `esports`) → `sport` → `league_code` để sau này cắm Esports và Tennis vào mà không cần sửa cấu trúc bảng.
   - Bật Row Level Security (RLS) chuẩn: `anon` chỉ được đọc (`SELECT`), ghi dữ liệu bắt buộc dùng `service_role` / secret key.
2. **Nguồn dữ liệu NBA 0đ, 0 API key, không bị chặn trên GitHub Actions:**
   - Sử dụng kho dữ liệu mở **SportsDataverse** (`sportsdataverse/sportsdataverse-data` trên GitHub Releases): tải `nba_schedule_{season}.csv` và `team_box_{season}.csv` cho 3 mùa gần nhất (`[mùa hiện tại - 2, mùa hiện tại - 1, mùa hiện tại]`).
   - Lọc chặt 30 đội bóng NBA chính thức (loại bỏ All-Star/giao hữu) và các trận chính thức (`season_type` gồm Regular Season, Play-In, Playoffs).
   - Trích xuất đủ thông số cốt lõi: lịch đấu, logo đội, sân trung lập, số hiệp phụ (OT), số lượt kiểm soát bóng (*Pace* chuẩn hóa về 48 phút), hiệu suất công/thủ trên 100 lượt bóng (*ORtg/DRtg*), và số ngày nghỉ / đá 2 ngày liên tiếp (*Back-to-Back*).
3. **Mô hình thống kê NBA đồng nhất cả 3 kèo (`nba_pace_ridge_v1`):**
   - Ước lượng điểm kỳ vọng 2 đội `(expected_home_score, expected_away_score)` từ mô hình hồi quy Ridge có trọng số suy giảm theo thời gian cho **Pace** và **Offensive/Defensive Rating**, có tính đến lợi thế sân nhà (tắt khi đá sân trung lập) và yếu tố mệt mỏi ngày nghỉ / Back-to-Back.
   - Suy ra đồng nhất từ cùng 1 phân phối điểm kỳ vọng và độ lệch chuẩn sai số (`sigma_margin`, `sigma_total`) cả **3 loại kèo** người dùng yêu cầu (theo **Cách A — Fair Line tự tính + dải mốc lân cận**, không cần kéo kèo nhà cái):
     1. **Đội thắng (Moneyline):** xác suất thắng 2 chiều (`prob_home + prob_away = 1`, không có hòa) + Fair Odds `1/p`.
     2. **Kèo chấp điểm (Point Spread):** mốc chấp công bằng (`fair_home_line`) + dải 5 mốc nửa điểm `.5` xung quanh mốc trung tâm (`anchor_home_line ± 4`, bước `2.0` điểm) kèm xác suất thắng kèo & Fair Odds.
     3. **Tài/Xỉu tổng điểm (Totals):** tổng điểm công bằng (`fair_line`) + dải 5 mốc nửa điểm `.5` xung quanh mốc trung tâm (`anchor_line ± 6`, bước `3.0` điểm) kèm xác suất Tài/Xỉu & Fair Odds.
   - Chứng minh qua backtest cuốn chiếu (walk-forward) trên các mùa NBA lịch sử (`2025–2026`, dùng dữ liệu huấn luyện cuốn chiếu từ `2024` trở đi) so với mô hình nền tảng **Phương án 1** (hồi quy Ridge điểm số thuần túy + lợi thế sân nhà, không có Pace/Efficiency và không có Rest/B2B): **bắt buộc cải thiện `brier_winner`** và **không tụt hậu (tốt hơn hoặc chênh tối đa `≤ 0.05` điểm MAE)** trên cả Spread MAE và Total MAE. *(Đề xuất kỹ thuật: cũng ghi nhận thêm số liệu đối chiếu với bản Points + Rest/B2B để minh bạch mức đóng góp của từng thành phần; nếu `nba_pace_ridge_v1` bị tụt hậu rõ rệt ở bất kỳ chỉ số nào vượt ngưỡng trên, bước triển khai sẽ dừng lại báo số liệu cho người dùng trước khi chốt mô hình.)*
4. **Pipeline tự động & công bằng:**
   - Khóa cứng dự đoán trước giờ bóng ném (`is_locked = true` khi `utc_date <= now_utc` hoặc trạng thái không còn `SCHEDULED`).
   - Tự động chấm điểm các trận đã kết thúc (tỷ lệ đoán đúng đội thắng, Brier Score, sai số điểm thực tế so với dự đoán, tỷ lệ trúng mốc trung tâm) và tự dọn sạch kết quả chấm nếu trận đấu bị đảo trạng thái khỏi `FINISHED`.
   - Chạy tự động 2 lần/ngày bằng một GitHub Actions workflow riêng (`.github/workflows/sync-nba.yml`), chỉ tái sử dụng `SUPABASE_URL` và `SUPABASE_SERVICE_ROLE_KEY` đang có.
5. **Tài liệu bàn giao cho Web (`docs/handoff-web-multisport-nba.md`):**
   - Ghi rõ cấu trúc phân khu `Sports` / `Esports`, hợp đồng bảng Supabase, kiểu dữ liệu TypeScript, truy vấn mẫu và cấu trúc JSON của `markets` & `evaluation_details` để bạn làm Web dựng giao diện sau này không phải hỏi lại.

### Ngoài phạm vi (Non-Goals)
- **Không chỉnh sửa bất kỳ file nào trong thư mục `web/`.**
- **Không chỉnh sửa `supabase/schema.sql`**, không chạm vào 3 bảng bóng đá đang chạy (`leagues`, `matches`, `predictions`), không sửa code bóng đá trong `engine/src/{config.py,data/,model/,pipeline/}` hay `.github/workflows/sync-predictions.yml`.
- **Không tích hợp The Odds API hay kéo tỷ lệ kèo nhà cái** (người dùng đã chọn Cách A).
- **Không xây dựng engine cho Esports (Valorant, LoL, CS2) hay Tennis trong dự án này** — các bộ môn đó sẽ là những dự án riêng tiếp nối, tái sử dụng trực tiếp bộ bảng `sport_*` và tầng `multisport/` được xây sẵn ở đây.
- **Không thu thập thống kê từng cầu thủ (`player_box`) hay danh sách chấn thương live** (ESPN/NBA CDN bị chặn 403 trên môi trường cloud/GitHub Actions, và không có nguồn danh sách ra sân trước trận miễn phí ổn định).

### Điều cần tránh (Anti-Goals)
- **Mâu thuẫn xác suất giữa các kèo:** xác suất thắng Moneyline phải khớp đúng 100% với xác suất thắng Kèo chấp tại mốc `0`, và xác suất trên các dải mốc Chấp / Tài-Xỉu phải đơn điệu tuyệt đối.
- **Rò rỉ tương lai (Data Leakage):** tuyệt đối không dùng trận có `utc_date >= now_utc`, trận chưa hoàn tất, hoặc lịch thi đấu tương lai để tính trọng số huấn luyện, ngày nghỉ hay hiệu chỉnh `sigma`.
- **Nhiễu từ trận All-Star / giao hữu:** dữ liệu `SportsDataverse` mùa 2024–2026 có lẫn đội `EAST`, `CHK`, `SHQ`, `STARS`, `STRIPES` trong `season_type = 2` — bắt buộc lọc sạch bằng danh sách 30 đội NBA chuẩn.
- **Ảnh hưởng dây chuyền tới bóng đá:** lỗi mạng hoặc lỗi dữ liệu NBA không được phép làm gián đoạn pipeline bóng đá.
- **Lộ khóa bảo mật:** repo là Public — tuyệt đối không commit `.env` hay key thật.

---

## 3. Ràng buộc (Constraints)

- **Chi phí:** 0đ/tháng, 0 API key mới, chỉ sử dụng các thư viện Python nhẹ đã có trong `engine/requirements.txt` (`numpy`, `scipy`, `pandas`, `requests`, `supabase`, `python-dotenv`, `pytest`).
- **Tương thích môi trường:** Phải chạy thông suốt trên cả Windows cục bộ (Python 3.14 / `.venv`) và GitHub Actions `ubuntu-latest` (Python 3.12). Lưu ý thực tế đã kiểm chứng: `site.api.espn.com` và `cdn.nba.com` trả về `403 Access Denied`, trong khi GitHub Releases (`github.com/sportsdataverse/sportsdataverse-data`) trả về `200 OK` ổn định.
- **Độ trễ dữ liệu đã chấp nhận:** SportsDataverse cập nhật CSV 1 lần/ngày vào khoảng ~12:45 UTC (~19:45 giờ Việt Nam). Lịch thi đấu sắp tới luôn có sẵn trọn mùa, còn tỷ số các trận vừa kết thúc buổi sáng giờ VN sẽ được tự động chấm điểm vào đợt chạy tối cùng ngày.
- **Quy trình Git:** Phát triển trên nhánh mới (ví dụ `engine/nba-multisport-v1`), toàn bộ test bóng đá cũ (24 test) + test mới cho NBA/multisport phải PASS 100% trước khi tạo Pull Request.

---

## 4. Các phương án đã cân nhắc (Approaches)

1. **Phương án 1 — Bảng riêng cho NBA (`nba_matches`, `nba_predictions`) + Mô hình điểm số thuần túy:**
   - *Đánh đổi:* Dễ code nhất nhưng mỗi môn mới (Valorant, LoL, CS2, Tennis) lại phải tạo cặp bảng mới, và bỏ qua Pace + Efficiency + Back-to-Back nên độ chính xác Tài/Xỉu & Kèo chấp kém hơn.
2. **Phương án 2 *(Đã được người dùng chọn)* — Nền tảng bảng đa bộ môn (`sport_leagues`, `sport_matches`, `sport_predictions`) + Mô hình NBA Pace-Adjusted Efficiency & Ngày nghỉ (`nba_pace_ridge_v1`):**
   - *Lý do chọn:* Giải quyết tốt đặc thù bóng rổ (tách tốc độ trận đấu với hiệu suất ghi điểm và độ mệt khi đá 2 ngày liên tiếp), sinh đồng nhất 3 kèo từ cùng 1 phân phối, đồng thời xây sẵn khuôn 2 phân khu `Sports` / `Esports` để ghép Esports & Tennis sau này không phải làm lại database.
3. **Phương án 3 — XGBoost/LightGBM + dữ liệu từng cầu thủ (`player_box`):**
   - *Lý do loại:* Thiếu nguồn chấn thương trước trận miễn phí đáng tin cậy, dễ gây mâu thuẫn giữa 3 kèo khi train 3 model riêng, tăng độ phức tạp và rủi ro overfit.

---

## 5. Thiết kế chi tiết (Các phần đã chốt & Đề xuất kỹ thuật)

### 5.1. Hợp đồng Cơ sở dữ liệu Đa bộ môn (`supabase/schema_multisport.sql`)
*(Quyết định phân khu `Sports` / `Esports` từ người dùng; chi tiết tên bảng, khóa chính tiền tố `TEXT`, cột và RLS là đề xuất kỹ thuật của kiến trúc sư để đảm bảo mở rộng sạch và không đụng bảng bóng đá cũ.)*

File SQL riêng `supabase/schema_multisport.sql` (idempotent, chạy an toàn nhiều lần trên Supabase SQL Editor) định nghĩa 3 bảng mới:

1. **`public.sport_leagues`** — Danh mục giải đấu theo cây 3 tầng `category` → `sport` → `code`:
   - `code TEXT PRIMARY KEY` — Mã giải duy nhất (ví dụ: `'NBA'`; tương lai: `'VCT'`, `'LCK'`, `'LPL'`, `'WORLDS'`, `'CS2_TIER1'`, `'ATP'`, `'WTA'`).
   - `category TEXT NOT NULL CHECK (category IN ('sports', 'esports'))` — 2 mục cấp cao nhất theo yêu cầu người dùng.
   - `sport TEXT NOT NULL` — Bộ môn (`'basketball'`; tương lai `'tennis'`, `'valorant'`, `'lol'`, `'cs2'`).
   - `name TEXT NOT NULL` — Tên đầy đủ (ví dụ: `'NBA'`).
   - `short_name TEXT NOT NULL` — Tên ngắn trên tab lọc (ví dụ: `'NBA'`).
   - `region TEXT` — Khu vực (ví dụ: `'USA'`).
   - `emblem_url TEXT` — Logo giải (nếu có).
   - `display_order INT NOT NULL DEFAULT 0` — Thứ tự hiển thị trên web.
   - `is_active BOOLEAN NOT NULL DEFAULT TRUE`.

2. **`public.sport_matches`** — Lịch thi đấu & kết quả dùng chung mọi bộ môn mới:
   - `id TEXT PRIMARY KEY` — Khóa có tiền tố để tránh trùng ID giữa các nguồn API khác nhau (với NBA: `'nba:{game_id}'`, ví dụ `'nba:401910945'`).
   - `league_code TEXT NOT NULL REFERENCES public.sport_leagues(code) ON DELETE RESTRICT`.
   - `category TEXT NOT NULL CHECK (category IN ('sports', 'esports'))`.
   - `sport TEXT NOT NULL`.
   - `season INT NOT NULL` — Mùa giải (NBA dùng năm kết thúc mùa theo chuẩn SportsDataverse, ví dụ mùa 2026–27 là `2027`).
   - `stage TEXT` — Giai đoạn giải (NBA: `'REGULAR'`, `'PLAY_IN'`, `'PLAYOFFS'`).
   - `utc_date TIMESTAMPTZ NOT NULL` — Giờ bắt đầu theo UTC.
   - `status TEXT NOT NULL CHECK (status IN ('SCHEDULED', 'IN_PLAY', 'FINISHED', 'POSTPONED', 'CANCELED'))`.
   - `neutral_site BOOLEAN NOT NULL DEFAULT FALSE` — Cờ sân trung lập (rất quan trọng cho NBA Cup / trận quốc tế và Esports LAN).
   - `home_team_id TEXT`, `home_team_name TEXT NOT NULL`, `home_team_short TEXT`, `home_team_crest TEXT`.
   - `away_team_id TEXT`, `away_team_name TEXT NOT NULL`, `away_team_short TEXT`, `away_team_crest TEXT`.
   - `home_score INT`, `away_score INT` — Điểm số chung cuộc (chỉ điền khi đã kết thúc hoặc đang diễn ra; `NULL` khi `SCHEDULED`/`POSTPONED`/`CANCELED`).
   - `periods INT` — Số hiệp đấu đã chơi (NBA: `4` cho trận chính thức, `5+` cho hiệp phụ; Esports: số ván BO3/BO5).
   - `metadata JSONB NOT NULL DEFAULT '{}'::jsonb` — Thông tin ngữ cảnh phụ (ví dụ địa điểm thi đấu, ngày nghỉ 2 đội trước trận).
   - `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.

3. **`public.sport_predictions`** — Dự đoán trước trận (khóa trước giờ đấu) & kết quả chấm sau trận:
   - `id BIGSERIAL PRIMARY KEY`.
   - `match_id TEXT NOT NULL REFERENCES public.sport_matches(id) ON DELETE CASCADE`.
   - `model_version TEXT NOT NULL` — Phiên bản mô hình (NBA v1: `'nba_pace_ridge_v1'`).
   - `is_current BOOLEAN NOT NULL DEFAULT TRUE`.
   - `is_locked BOOLEAN NOT NULL DEFAULT FALSE`.
   - `calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
   - `prob_home DOUBLE PRECISION NOT NULL CHECK (prob_home >= 0 AND prob_home <= 1)`.
   - `prob_draw DOUBLE PRECISION CHECK (prob_draw IS NULL OR (prob_draw >= 0 AND prob_draw <= 1))` — Với NBA/Esports/Tennis là `NULL`.
   - `prob_away DOUBLE PRECISION NOT NULL CHECK (prob_away >= 0 AND prob_away <= 1)`.
   - `expected_home_score DOUBLE PRECISION CHECK (expected_home_score IS NULL OR expected_home_score >= 0)`.
   - `expected_away_score DOUBLE PRECISION CHECK (expected_away_score IS NULL OR expected_away_score >= 0)`.
   - `markets JSONB NOT NULL DEFAULT '{}'::jsonb` — Chi tiết đầy đủ các kèo đặc thù theo bộ môn (hợp đồng NBA ở mục 5.3).
   - `actual_outcome TEXT CHECK (actual_outcome IS NULL OR actual_outcome IN ('H', 'D', 'A'))`.
   - `brier_winner DOUBLE PRECISION CHECK (brier_winner IS NULL OR (brier_winner >= 0 AND brier_winner <= 2))`.
   - `hit_winner BOOLEAN`.
   - `evaluation_details JSONB NOT NULL DEFAULT '{}'::jsonb` — Chỉ số chấm điểm bổ sung theo từng bộ môn.
   - `evaluated_at TIMESTAMPTZ`.
   - Ràng buộc duy nhất & nhất quán:
     - `CONSTRAINT sport_predictions_match_model_unique UNIQUE (match_id, model_version)`
     - `CONSTRAINT sport_predictions_probs_sum_one CHECK (ABS(prob_home + COALESCE(prob_draw, 0) + prob_away - 1.0) <= 1e-4)`

- **Chỉ mục (Indexes):**
  - `idx_sport_matches_nav ON public.sport_matches (category, sport, league_code, utc_date)`
  - `idx_sport_matches_status_date ON public.sport_matches (status, utc_date)`
  - `idx_sport_predictions_current_match ON public.sport_predictions (is_current, match_id)`
  - `idx_sport_predictions_evaluated ON public.sport_predictions (evaluated_at DESC) WHERE is_current = TRUE AND evaluated_at IS NOT NULL`
- **RLS:** Bật RLS trên cả 3 bảng; cấp chính sách `FOR SELECT TO anon USING (true)` tương tự `supabase/schema.sql`.

*(Ghi chú phối hợp bóng đá: 3 bảng bóng đá cũ `leagues`, `matches`, `predictions` giữ nguyên 100% để web đang chạy không bị gián đoạn; khi bạn làm Web xây giao diện đa bộ môn, mục `Sports → Bóng đá` vẫn đọc từ 3 bảng bóng đá cũ còn `Sports → Bóng rổ (NBA)` và toàn bộ mục `Esports` đọc từ bộ bảng `sport_*` mới.)*

---

### 5.2. Nguồn dữ liệu NBA & Quy tắc làm sạch (`engine/src/nba/data_source.py`)
*(Đề xuất kỹ thuật đã kiểm chứng trực tiếp trên dữ liệu thật mùa 2024–2027.)*

- **URL tải dữ liệu (0đ, 0 API key):**
  - Lịch thi đấu: `https://github.com/sportsdataverse/sportsdataverse-data/releases/download/espn_nba_schedules/nba_schedule_{season}.csv`
  - Box-score đội: `https://github.com/sportsdataverse/sportsdataverse-data/releases/download/espn_nba_team_boxscores/team_box_{season}.csv`
- **Cửa sổ mùa giải tự động:**
  - Năm mùa giải hiện tại: `current_season = now_utc.year + 1 if now_utc.month >= 8 else now_utc.year` (tháng 12/2026 → mùa `2027`, tức mùa 2026–27).
  - Tải 3 mùa `[current_season - 2, current_season - 1, current_season]` để huấn luyện; riêng `current_season` dùng để đồng bộ lịch thi đấu & kết quả lên `sport_matches`.
- **Lọc sạch dữ liệu (đã xác minh từ audit 2024–2027):**
  - Chỉ giữ các trận có `season_type` thuộc `{2: 'REGULAR', 3: 'PLAYOFFS', 5: 'PLAY_IN'}`.
  - Chỉ giữ các trận mà cả `home_abbreviation` và `away_abbreviation` đều nằm trong đúng **30 đội NBA chính thức** (`ATL, BKN, BOS, CHA, CHI, CLE, DAL, DEN, DET, GS, HOU, IND, LAC, LAL, MEM, MIA, MIL, MIN, NO, NY, OKC, ORL, PHI, PHX, POR, SA, SAC, TOR, UTAH, WSH`) — tự động loại bỏ các trận All-Star (`EAST`, `CHK`, `SHQ`, `STARS`, `STRIPES`) và giao hữu quốc tế.
  - Chuẩn hóa trạng thái trận đấu từ `status_type_name` & `status_type_completed`:
    - `status_type_completed == True` hoặc `STATUS_FINAL` → `'FINISHED'` (chỉ coi là hợp lệ khi điểm 2 đội khác nhau và đều `> 0`; NBA không có hòa).
    - `STATUS_SCHEDULED` → `'SCHEDULED'` (ghi `home_score = None, away_score = None` vì CSV ESPN thường điền `0-0` cho trận chưa đá!).
    - `STATUS_POSTPONED` → `'POSTPONED'`.
    - `STATUS_CANCELED` → `'CANCELED'`.
    - Các trạng thái đang diễn ra (`STATUS_IN_PROGRESS`, `STATUS_HALFTIME`, `STATUS_END_PERIOD`, v.v.) → `'IN_PLAY'`.
- **Tính thông số Pace, Efficiency & Ngày nghỉ (chống rò rỉ tương lai):**
  - **Số lượt kiểm soát bóng (Possessions):** Dùng công thức chuẩn Dean Oliver từ `team_box`:
    $$\text{Poss}_{\text{team}} = \text{FGA} + 0.44 \times \text{FTA} - \text{ORB} + \text{TOV}$$
    (lấy cột `turnovers`, dự phòng `total_turnovers` nếu thiếu; không dùng cột `sc_poss` vì đó là lượt bóng *second-chance*).
  - Lấy trung bình lượt bóng 2 đội `game_poss = 0.5 * (poss_home + poss_away)`.
  - **Chuẩn hóa tốc độ về 48 phút (loại méo do hiệp phụ OT):**
    `ot_periods = max(0, periods - 4)` (với `periods` lấy từ `status_period`, mặc định `4`),
    `pace_48 = game_poss * 48.0 / (48.0 + 5.0 * ot_periods)`.
  - **Hiệu suất Công/Thủ trên 100 lượt bóng:**
    `home_ortg = 100.0 * home_score / game_poss`, `away_ortg = 100.0 * away_score / game_poss`.
  - **Dự phòng khi `team_box` cập nhật chậm hơn `schedule`:** Nếu một trận `FINISHED` hợp lệ chưa có dòng trong `team_box`, gán tạm `pace_48 = None` (chỉ bỏ qua trận đó ở bước fit Pace, còn ở bước fit Efficiency thì ước lượng lượt bóng bằng mức trung bình giải) để pipeline không bao giờ bị lỗi.
  - **Số ngày nghỉ & Back-to-Back (B2B):** Tính theo thứ tự thời gian `game_date` riêng cho từng đội từ tất cả các trận đã diễn ra/lên lịch *trước* ngày đấu hiện tại (`status` không thuộc `POSTPONED`/`CANCELED`):
    `rest_days = min(max((current_game_date - prev_game_date).days - 1, 0), 4)` (nếu là trận mở màn mùa giải hoặc lần đầu xuất hiện thì mặc định `rest_days = 3`). Cờ `is_b2b = (rest_days == 0)` (đã thi đấu ngay hôm trước).

---

### 5.3. Mô hình Toán NBA (`nba_pace_ridge_v1`) & Hợp đồng 3 Kèo (`engine/src/nba/model.py`)
*(Yêu cầu 3 kèo và Cách A từ người dùng; cấu trúc mô hình Pace + Efficiency Ridge + Normal 2 chiều và cấu trúc JSON `markets` là đề xuất kỹ thuật.)*

1. **Cấu trúc mô hình (2 hồi quy Ridge có trọng số suy giảm theo thời gian):**
   - Mỗi trận hoàn tất có ngày đấu `< now_utc` (loại bỏ mọi trận `utc_date >= now_utc`) nhận trọng số thời gian $w_i = \exp(-\ln 2 \cdot \Delta t_i / H)$, với $\Delta t_i$ là số ngày từ trận đó đến `reference_date`.
   - **Mô hình 1 — Nhịp độ trận đấu (`Pace`, lượt bóng / 48 phút):**
     $$\widehat{\text{Pace}}_i = \mu_{\text{pace}} + p_{\text{home}} + p_{\text{away}} + \beta_{\text{b2b\_pace}} \cdot (\text{b2b}_H + \text{b2b}_A)$$
     Ước lượng bằng hồi quy Ridge có trọng số $w_i$ (phạt L2 lên các vector $p$ để đội ít trận tự co về trung bình giải ~99 lượt bóng).
   - **Mô hình 2 — Hiệu suất Công/Thủ (`ORtg / DRtg`, điểm / 100 lượt bóng):**
     Gộp mỗi trận thành 2 quan sát có trọng số $w_i$:
     - Công đội nhà vs Thủ đội khách: $\widehat{\text{ORtg}}_{H,i} = \mu_{\text{eff}} + \text{off}_H + \text{def}_A + \frac{1}{2} h \cdot \mathbb{I}[\neg \text{neutral}_i] + \gamma_{\text{b2b}} \cdot \text{b2b}_H + \gamma_{\text{rest}} \cdot \text{rest\_adv}_i$
     - Công đội khách vs Thủ đội nhà: $\widehat{\text{ORtg}}_{A,i} = \mu_{\text{eff}} + \text{off}_A + \text{def}_H - \frac{1}{2} h \cdot \mathbb{I}[\neg \text{neutral}_i] + \gamma_{\text{b2b}} \cdot \text{b2b}_A - \gamma_{\text{rest}} \cdot \text{rest\_adv}_i$
     Ước lượng đồng thời bằng hồi quy Ridge có trọng số $w_i$ (chỉ dùng `scipy`/`numpy`, giải hệ tuyến tính chuẩn tắc trong < 0.05 giây!).
   - **Điểm kỳ vọng chung cuộc:**
     - Điểm chính thức 48 phút: $\mu_{H,48} = \widehat{\text{Pace}} \cdot \widehat{\text{ORtg}}_H / 100$, $\mu_{A,48} = \widehat{\text{Pace}} \cdot \widehat{\text{ORtg}}_A / 100$.
     - Cộng phần điều chỉnh kỳ vọng hiệp phụ (OT bump, hiệu chỉnh theo số liệu thực tế mùa lịch sử để tổng điểm dự đoán không bị lệch thấp so với tỷ số chung cuộc có tính OT) → `expected_home_score`, `expected_away_score`.
     - Suy ra: `expected_margin = expected_home_score - expected_away_score`, `expected_total = expected_home_score + expected_away_score`.

2. **Suy diễn đồng nhất cả 3 kèo bằng phân phối Chuẩn ($\Phi$):**
   Với độ lệch chuẩn sai số `sigma_margin` và `sigma_total` được ước lượng từ phần dư (có hiệu chỉnh tránh quá tự tin trên tập huấn luyện):
   - **Đội thắng (Moneyline):**
     $$P(\text{Home thắng}) = \Phi\!\left(\frac{\text{expected\_margin}}{\sigma_{\text{margin}}}\right), \qquad P(\text{Away thắng}) = 1 - P(\text{Home thắng})$$
   - **Kèo chấp điểm (Point Spread — Cách A):**
     - `fair_home_line = -expected_margin` (âm = đội nhà chấp, dương = đội nhà được chấp).
     - Mốc nửa điểm trung tâm: `anchor_home_line = round(fair_home_line - 0.5) + 0.5` (luôn kết thúc bằng `.5` để không có cửa hòa tiền/push).
     - Dải 5 mốc xung quanh: `anchor_home_line + [-4.0, -2.0, 0.0, +2.0, +4.0]`.
     - Tại mỗi mốc chấp đội nhà $L$:
       $$P(\text{Home thắng kèo } L) = \Phi\!\left(\frac{\text{expected\_margin} + L}{\sigma_{\text{margin}}}\right), \qquad P(\text{Away thắng kèo } -L) = 1 - P(\text{Home thắng kèo } L)$$
   - **Tài/Xỉu tổng điểm (Totals — Cách A):**
     - `fair_line = expected_total`.
     - Mốc nửa điểm trung tâm: `anchor_line = round(fair_line - 0.5) + 0.5`.
     - Dải 5 mốc xung quanh: `anchor_line + [-6.0, -3.0, 0.0, +3.0, +6.0]`.
     - Tại mỗi mốc tổng điểm $T$:
       $$P(\text{Tài } T) = \Phi\!\left(\frac{\text{expected\_total} - T}{\sigma_{\text{total}}}\right), \qquad P(\text{Xỉu } T) = 1 - P(\text{Tài } T)$$
   - *(Lưu ý: Fair Odds hiển thị trên web tính thống nhất bằng `1 / prob` như bóng đá, nên database chỉ lưu xác suất chuẩn `[0, 1]` để tránh dư thừa và lệch làm tròn.)*

3. **Cấu trúc JSONB `sport_predictions.markets` cho NBA:**
   ```json
   {
     "expected_pace": 99.4,
     "expected_margin": 6.2,
     "expected_total": 228.6,
     "sigma_margin": 12.6,
     "sigma_total": 18.8,
     "context": {
       "home_rest_days": 2,
       "away_rest_days": 0,
       "home_b2b": false,
       "away_b2b": true,
       "neutral_site": false
     },
     "moneyline": {
       "prob_home": 0.6887,
       "prob_away": 0.3113
     },
     "spread": {
       "fair_home_line": -6.2,
       "anchor_home_line": -6.5,
       "lines": [
         { "home_line": -10.5, "prob_home_cover": 0.3665, "prob_away_cover": 0.6335 },
         { "home_line": -8.5, "prob_home_cover": 0.4276, "prob_away_cover": 0.5724 },
         { "home_line": -6.5, "prob_home_cover": 0.4905, "prob_away_cover": 0.5095 },
         { "home_line": -4.5, "prob_home_cover": 0.5537, "prob_away_cover": 0.4463 },
         { "home_line": -2.5, "prob_home_cover": 0.6155, "prob_away_cover": 0.3845 }
       ]
     },
     "total": {
       "fair_line": 228.6,
       "anchor_line": 228.5,
       "lines": [
         { "line": 222.5, "prob_over": 0.6272, "prob_under": 0.3728 },
         { "line": 225.5, "prob_over": 0.5655, "prob_under": 0.4345 },
         { "line": 228.5, "prob_over": 0.5021, "prob_under": 0.4979 },
         { "line": 231.5, "prob_over": 0.4387, "prob_under": 0.5613 },
         { "line": 234.5, "prob_over": 0.3768, "prob_under": 0.6232 }
       ]
     }
   }
   ```

---

### 5.4. Chấm điểm sau trận (`engine/src/nba/evaluator.py`)
- Chỉ chấm các dự đoán đã khóa/chưa chấm của trận có `status == 'FINISHED'`, `home_score != None`, `away_score != None`, và `home_score != away_score`.
- `actual_outcome`: `'H'` nếu `home_score > away_score`, ngược lại `'A'`.
- `brier_winner`: giữ đúng quy ước Brier đa lớp `sum((p_k - y_k)^2)` giống bóng đá (`evaluator.py`):
  $$\text{brier\_winner} = (p_H - y_H)^2 + (p_A - y_A)^2 \in [0, 2]$$
  *(Đoán ngẫu nhiên 50/50 cho điểm `0.50`, càng gần `0` càng sát thực tế.)*
- `hit_winner`: `(prob_home >= 0.5)` khớp với `(actual_outcome == 'H')`.
- `evaluation_details` (JSONB):
  - `actual_margin`, `actual_total`
  - `margin_error = abs(actual_margin - expected_margin)` (để trang Độ chính xác tính Spread MAE)
  - `total_error = abs(actual_total - expected_total)` (để tính Total MAE)
  - `margin_zscore`, `total_zscore` (kiểm tra độ hiệu chuẩn của `sigma`)
  - `hit_anchor_spread` (đúng/sai tại mốc `anchor_home_line` theo cửa có xác suất `>= 0.5`)
  - `hit_anchor_total` (đúng/sai tại mốc `anchor_line` theo cửa có xác suất `>= 0.5`)

---

### 5.5. Kiến trúc mã nguồn, Pipeline & GitHub Actions
- **Cấu trúc module trong `engine/src/` (không sửa file bóng đá cũ):**
  - `engine/src/multisport/config.py`: Đọc chỉ 2 biến `SUPABASE_URL` và `SUPABASE_SERVICE_ROLE_KEY` (không phụ thuộc `FOOTBALL_DATA_API_KEY`).
  - `engine/src/multisport/db.py`: Lớp `MultiSportSupabaseStore` dùng chung cho NBA và các môn Esports/Tennis sau này (`upsert_league`, `upsert_matches`, `lock_started_predictions`, `upsert_upcoming_prediction`, `get_unevaluated_finished_predictions`, `save_evaluation`, `reconcile_reverted_evaluations`).
  - `engine/src/nba/data_source.py`: Tải & chuẩn hóa CSV từ SportsDataverse, lọc 30 đội NBA, tính Pace/ORtg/DRtg và ngày nghỉ/B2B.
  - `engine/src/nba/model.py`: `NbaPaceRidgeModel` (`model_version = "nba_pace_ridge_v1"`).
  - `engine/src/nba/evaluator.py`: Chấm điểm sau trận NBA.
  - `engine/src/nba/run.py`: Điểm chạy `python -m nba.run` (tầm nhìn dự đoán trước trận đề xuất: **14 ngày** — đủ phủ ~100 trận NBA sắp tới trong khi thông tin ngày nghỉ còn chính xác; khóa dự đoán trước giờ bóng ném; dọn đánh giá của trận đảo trạng thái; chấm các trận vừa xong).
- **Workflow GitHub Actions riêng (`.github/workflows/sync-nba.yml`):**
  - Chạy `pytest -v` (chạy cả 24 test bóng đá + toàn bộ test mới cho NBA/multisport) rồi chạy `PYTHONPATH=src python -m nba.run`.
  - Lịch chạy 2 lần/ngày: `00:00 UTC` (07:00 sáng VN) và `13:30 UTC` (20:30 tối VN — ngay sau khung cập nhật ~12:47 UTC hàng ngày của SportsDataverse), cộng thêm nút `workflow_dispatch` chạy tay.
  - Chỉ dùng 2 secret có sẵn trên repo (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`).
- **Tài liệu bàn giao Web (`docs/handoff-web-multisport-nba.md`):**
  - Tài liệu tiếng Việt đầy đủ cho bạn làm Web: cấu trúc điều hướng `Sports` / `Esports`, hướng dẫn chạy `supabase/schema_multisport.sql`, TypeScript types, query Supabase mẫu, và gợi ý bố cục Card/Chi tiết/Độ chính xác cho NBA.

---

## 6. Những phần để lại cho bước lập kế hoạch & triển khai (Left to the Builder)

Các chi tiết sau được để mở có chủ đích cho giai đoạn lập kế hoạch (`writing-plans`) và hiệu chỉnh thực nghiệm:
1. **Siêu tham số tối ưu của `nba_pace_ridge_v1`:** Giá trị cụ thể của `half_life_pace`, `half_life_efficiency`, `l2_reg_pace`, `l2_reg_efficiency` (cho phép tinh chỉnh độc lập giữa mô hình Pace và mô hình Efficiency), dạng biến số ngày nghỉ (ví dụ `is_b2b` riêng hay kèm `rest_diff` bị chặn trên), hệ số cộng kỳ vọng hiệp phụ (OT bump), và phương pháp hiệu chỉnh độ lệch chuẩn `sigma_margin` / `sigma_total` sẽ được **kiểm chứng bằng backtest cuốn chiếu (walk-forward) trên các mùa NBA 2025–2026** (huấn luyện cuốn chiếu từ mùa 2024) theo tiêu chí đối chiếu ở Mục 2, rồi chốt giá trị tốt nhất vào code và ghi lại bảng kết quả thực nghiệm.
2. **Chi tiết kỹ thuật nội bộ:** Tên hàm nội bộ, cơ chế retry/timeout HTTP, cấu trúc fixture test offline trong `engine/tests/test_nba_*.py` và `engine/tests/test_multisport_db.py`, cũng như số trận tối thiểu `MIN_TRAINING_GAMES` để kích hoạt dự đoán.
3. **Hướng dẫn người dùng chạy 1 lần file `supabase/schema_multisport.sql`** trên Supabase SQL Editor trước khi chạy live pipeline NBA lần đầu (vì Supabase REST client không tự chạy DDL `CREATE TABLE`).
