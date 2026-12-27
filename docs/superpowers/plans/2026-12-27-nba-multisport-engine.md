# Hệ thống Dự đoán NBA & Nền tảng Đa bộ môn (`Sports` / `Esports`) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Xây dựng nền tảng cơ sở dữ liệu đa bộ môn trên Supabase (`sport_leagues`, `sport_matches`, `sport_predictions` với 2 phân khu `Sports`/`Esports`) và triển khai trọn bộ Engine dự đoán **NBA** (`nba_pace_ridge_v1`, 0đ, 0 API key) xuất đồng nhất 3 kèo **Đội thắng**, **Kèo chấp** và **Tài/Xỉu tổng điểm**, tự động chạy 2 lần/ngày qua GitHub Actions để ghép trực tiếp với giao diện Web NBA đã hoàn thiện.

**Architecture:** Tách sạch hoàn toàn khỏi mảng bóng đá đang chạy: thêm file SQL bổ sung `supabase/schema_multisport.sql`, tầng lưu trữ đa bộ môn dùng chung `engine/src/multisport/{config.py,db.py}`, bộ tải dữ liệu NBA từ SportsDataverse GitHub Releases `engine/src/nba/data_source.py`, mô hình hồi quy Ridge Pace 48 phút × Hiệu suất Công/Thủ + Ngày nghỉ/Back-to-Back `engine/src/nba/model.py`, bộ chấm điểm `engine/src/nba/evaluator.py`, pipeline `engine/src/nba/run.py`, và workflow riêng `.github/workflows/sync-nba.yml`.

**Tech Stack:** Python 3.12+ (`numpy`, `scipy`, `pandas`, `requests`, `supabase`, `python-dotenv`, `pytest`), Supabase Postgres (SQL + RLS), GitHub Actions. Không thêm thư viện mới ngoài `engine/requirements.txt`, không sửa `web/`, không sửa 3 bảng và mã nguồn bóng đá cũ.

**Spec:** [2026-12-26-nba-multisport-engine-design.md](file:///G:/DOWNLOADS/cp/ML%20stuffs/TX/soi-keo-tx-uy-tin/docs/superpowers/specs/2026-12-26-nba-multisport-engine-design.md)

**Verified Walk-Forward Calibration (3,109 real out-of-sample NBA games, seasons 2025–2027):**
- Baseline A (Phương án 1 — Bare Points-Only Ridge, tuned `hl=60, l2=6.0`): `Brier=0.4254`, `SpreadMAE=11.361`, `TotalMAE=14.909` (`hl=75, l2=6.0`: `Brier=0.4258`, `SpreadMAE=11.354`, `TotalMAE=14.908`).
- Diagnostic B (Points + Rest/B2B Ridge, `hl=60, l2=6.0`): `Brier=0.4244`, `SpreadMAE=11.328`, `TotalMAE=14.941`.
- Selected **`nba_pace_ridge_v1`** (`half_life_pace=45.0, l2_reg_pace=5.0, half_life_eff=60.0, l2_reg_eff=5.0`, Pace 48m × ORtg/DRtg + Rest/B2B + empirical OT bump): **`Brier=0.4234`**, **`Hit=66.23%`**, **`SpreadMAE=11.312`**, **`TotalMAE=14.905`** — vượt trội cả 3 chỉ số trên cả Baseline A lẫn Diagnostic B, độ hiệu chuẩn `z_margin ≈ 1.01`, `z_total ≈ 1.00` (với `sigma_margin_scale=1.06`, `sigma_total_scale=1.04`).

## Global Constraints

- Chi phí **0đ/tháng**, **0 API key mới**, không thêm dependency ngoài `engine/requirements.txt`.
- **Không chỉnh sửa** bất kỳ file nào trong `web/`, `supabase/schema.sql`, `engine/src/{config.py,data/,model/,pipeline/}`, hay `.github/workflows/sync-predictions.yml`.
- Toàn bộ làm việc trên nhánh mới `engine/nba-multisport-v1` (cắt từ `main`); mọi 24 test bóng đá cũ + toàn bộ test mới phải PASS 100%, không commit `.env` hay key thật lên Public repo.
- Mọi kèo NBA (Đội thắng, Kèo chấp, Tài/Xỉu) suy ra đồng nhất từ cùng 1 bộ `(expected_home_score, expected_away_score, sigma_margin, sigma_total)` theo **Cách A** (Fair Line + 5 mốc `.5` lân cận, bước `2.0` cho Spread và `3.0` cho Total).
- Quy ước dấu Spread: `home_line < 0` nghĩa là đội nhà chấp; `brier_winner = (p_h - y_h)^2 + (p_a - y_a)^2 ∈ [0, 2]`.
- Dự đoán trước trận trong cửa sổ **14 ngày**, khóa trước giờ bóng ném (`is_locked = true`), không bao giờ ghi đè dự đoán đã khóa, không rò rỉ dữ liệu tương lai.

## Review Focus

1. **Trận NBA đảo trạng thái (`FINISHED → SCHEDULED/POSTPONED`) hoặc dữ liệu lỗi tỉ số hòa (`home_score == away_score`):** `reconcile_reverted_evaluations()` phải xóa sạch cột chấm điểm kèm reset `evaluation_details = {}`, và pipeline/evaluator tuyệt đối không chấm trận hòa lỗi (Pin ở **Task 1, Task 4 & Task 5**).
2. **Đội All-Star / giao hữu lẫn trong `season_type = 2` (`EAST`, `CHK`, `SHQ`, `STARS`, `STRIPES`) và tỉ số giả `0-0` trên trận `SCHEDULED` của CSV ESPN:** Bộ nạp dữ liệu phải lọc chặt bằng danh sách 30 đội NBA chuẩn và ép `home_score = None, away_score = None` với mọi trận chưa kết thúc (Pin ở **Task 2**).
3. **Trận hiệp phụ OT (`status_period > 4`), trận mới xong chưa lên `team_box`, và trận `POSTPONED`/`CANCELED` trong chuỗi tính ngày nghỉ:** `pace_48` phải chuẩn hóa theo `48 / (48 + 5 * ot_periods)`; trận thiếu `team_box` không làm lỗi mà được ước lượng bằng nhịp độ trung bình giải trong mô hình Efficiency; trận bị hoãn/hủy không được tính là trận đã đấu khi tính `rest_days`/`is_b2b` (Pin ở **Task 2 & Task 3**).
4. **Tính nhất quán toán học giữa 3 kèo & sân trung lập:** Tại `L = 0`, công thức kèo chấp khớp tuyệt đối `prob_home` (Moneyline); 5 mốc Spread và 5 mốc Total đều kết thúc `.5`, đơn điệu chặt chẽ, tổng 2 cửa `= 1.0`; khi `neutral_site = True`, lợi thế sân nhà triệt tiêu hoàn toàn (Pin ở **Task 3**).
5. **Chống rò rỉ trận tương lai / cùng ngày và độc lập hoàn toàn với `FOOTBALL_DATA_API_KEY`:** Trận có `utc_date >= now_utc` hoặc `status != 'FINISHED'` bị loại khỏi tập huấn luyện; `load_multisport_settings()` và workflow `sync-nba.yml` chạy thông suốt khi không có biến `FOOTBALL_DATA_API_KEY` (Pin ở **Task 1 & Task 5**).

---

### Task 1: Khuôn bảng Supabase Đa bộ môn & Tầng lưu trữ `multisport/`

**Files:**
- Create: `supabase/schema_multisport.sql`
- Create: `engine/src/multisport/__init__.py`
- Create: `engine/src/multisport/config.py`
- Create: `engine/src/multisport/db.py`
- Test: `engine/tests/test_multisport_db.py`

**Interfaces:**
- Consumes: `supabase.create_client`, `python-dotenv` (`load_dotenv`).
- Produces:
  - `supabase/schema_multisport.sql` (idempotent DDL tạo `public.sport_leagues`, `public.sport_matches`, `public.sport_predictions`, 4 indexes và RLS `SELECT` cho `anon`).
  - `MultiSportSettings(supabase_url: str, supabase_service_role_key: str)` và `load_multisport_settings() -> MultiSportSettings` trong `multisport/config.py`.
  - `MultiSportSupabaseStore(supabase_url: str, service_role_key: str, client: Any | None = None)` trong `multisport/db.py` với các method:
    - `upsert_league(league: dict[str, Any]) -> None`
    - `upsert_matches(matches: list[dict[str, Any]]) -> None`
    - `lock_started_predictions(now_utc: datetime, league_code: str | None = None) -> int`
    - `upsert_upcoming_prediction(match_id: str, model_version: str, prediction: dict[str, Any], calculated_at: datetime) -> bool`
    - `get_unevaluated_finished_predictions(league_code: str | None = None) -> list[dict[str, Any]]`
    - `save_evaluation(prediction_id: int, evaluation: dict[str, Any], evaluated_at: datetime) -> None`
    - `reconcile_reverted_evaluations(league_code: str | None = None) -> int`

- [ ] **Step 1: Tạo nhánh mới `engine/nba-multisport-v1` từ `main` và viết test thất bại trong `engine/tests/test_multisport_db.py`**
  - `test_load_multisport_settings_does_not_require_football_api_key` *(Review Focus #5)*: Xóa `FOOTBALL_DATA_API_KEY`, đặt `SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` → `load_multisport_settings()` trả về đúng cấu hình; thiếu 1 trong 2 biến Supabase thì ném `RuntimeError`.
  - `test_schema_multisport_sql_defines_tables_constraints_and_rls`: Kiểm tra file `supabase/schema_multisport.sql` tồn tại, chứa đủ `sport_leagues`, `sport_matches`, `sport_predictions`, `CHECK (category IN ('sports', 'esports'))`, `sport_predictions_probs_sum_one`, và 3 policy `FOR SELECT TO anon`.
  - `test_multisport_store_locks_rotates_evaluates_and_clears_reverted` *(Review Focus #1)*: Dùng mock Supabase client kiểm chứng `lock_started_predictions` khóa trận đã qua `utc_date` hoặc `status != 'SCHEDULED'`; `upsert_upcoming_prediction` từ chối ghi đè dòng `is_locked=True` và xoay `is_current=False` khi nâng cấp `model_version`; `reconcile_reverted_evaluations` xóa trắng `actual_outcome`, `brier_winner`, `hit_winner`, `evaluated_at` và đặt `evaluation_details={}` khi trận quay về `SCHEDULED`/`POSTPONED` hoặc thiếu tỉ số.

- [ ] **Step 2: Chạy test xác nhận FAIL (RED)**
  - Run: `.\.venv\Scripts\python.exe -m pytest tests/test_multisport_db.py -v`
  - Expected: FAIL (`ModuleNotFoundError: No module named 'multisport'`).

- [ ] **Step 3: Viết `supabase/schema_multisport.sql`, `multisport/config.py` và `multisport/db.py`**
  - `supabase/schema_multisport.sql`: Giữ khớp 100% từng tên bảng, tên cột, ràng buộc `CHECK`, `UNIQUE`, 4 indexes và 3 RLS `SELECT TO anon` trong Spec Mục 5.1 & bản bàn giao Web.
  - `multisport/config.py`: `load_multisport_settings()` đọc `SUPABASE_URL` và `SUPABASE_SERVICE_ROLE_KEY` (qua `load_dotenv()`, không đụng `FOOTBALL_DATA_API_KEY`).
  - `multisport/db.py`: Triển khai `MultiSportSupabaseStore` chia lô 200 bản ghi (`_chunks`), phân trang 1000 dòng khi quét `evaluated_at IS NOT NULL`, hỗ trợ tùy chọn lọc `league_code` để pipeline NBA không chạm vào dữ liệu Esports/Tennis tương lai, và nhận `client` tiêm vào phục vụ unit test.

- [ ] **Step 4: Chạy test xác nhận PASS (GREEN)**
  - Run: `.\.venv\Scripts\python.exe -m pytest tests/test_multisport_db.py -v`
  - Expected: `3 passed`.

- [ ] **Step 5: Commit Task 1**
  - `git add supabase/schema_multisport.sql engine/src/multisport/ engine/tests/test_multisport_db.py`
  - `git commit -m "multisport: add 3-table Supabase schema and shared MultiSportSupabaseStore"`

---

### Task 2: Bộ tải & làm sạch dữ liệu NBA từ SportsDataverse (`engine/src/nba/data_source.py`)

**Files:**
- Create: `engine/src/nba/__init__.py`
- Create: `engine/src/nba/data_source.py`
- Test: `engine/tests/test_nba_data_source.py`

**Interfaces:**
- Consumes: `requests`, `pandas` (hoặc `csv.DictReader`).
- Produces:
  - `NBA_LEAGUE_ROW: dict[str, Any]` (metadata hàng cho `sport_leagues`: `code="NBA"`, `category="sports"`, `sport="basketball"`, `name="NBA"`, `short_name="NBA"`, `region="USA"`, `display_order=10`, `is_active=True`).
  - `NBA_TEAMS_30: frozenset[str]` (đúng 30 mã đội ESPN chuẩn: `ATL..WSH`).
  - `NbaGameRecord` dataclass (`game_id: int`, `match_id: str`, `season: int`, `stage: str`, `utc_date: str`, `game_date: date`, `status: str`, `neutral_site: bool`, `home_team: str`, `away_team: str`, `home_team_id: str | None`, `home_team_name: str`, `home_team_crest: str | None`, `away_team_id: str | None`, `away_team_name: str`, `away_team_crest: str | None`, `home_score: int | None`, `away_score: int | None`, `periods: int | None`, `game_poss: float | None`, `pace_48: float | None`, `home_ortg: float | None`, `away_ortg: float | None`, `home_rest_days: int`, `away_rest_days: int`, `home_b2b: bool`, `away_b2b: bool`).
  - `current_nba_season(now_utc: datetime) -> int` và `seasons_to_fetch(now_utc: datetime, n_previous: int = 2) -> list[int]`.
  - `SportsDataverseNbaClient(timeout_sec: float = 30.0, max_retries: int = 2, session: Any | None = None)` với `fetch_seasons(seasons: Sequence[int]) -> list[NbaGameRecord]` và `record_to_match_row(rec: NbaGameRecord) -> dict[str, Any]`.

- [ ] **Step 1: Viết 5 test thất bại trong `engine/tests/test_nba_data_source.py`**
  - `test_current_nba_season_transitions_in_august`: `2026-12-27` → `2027`, `seasons_to_fetch` trả `[2025, 2026, 2027]`; `2027-06-15` → `2027`; `2027-08-01` → `2028`.
  - `test_filters_out_all_star_and_preseason_and_clears_scheduled_zero_scores` *(Review Focus #2)*: CSV chứa trận `EAST vs WEST`, `STARS vs STRIPES`, `season_type=1`, và trận `BOS vs LAL` trạng thái `STATUS_SCHEDULED` có `home_score=0, away_score=0` → chỉ giữ đúng trận NBA chính thức, `match_id == "nba:..."`, `home_score is None`, `away_score is None`.
  - `test_computes_dean_oliver_possessions_and_normalizes_overtime_pace` *(Review Focus #3)*: Trận 1OT (`status_period=5`, `game_minutes=53`) với số liệu `FGA, FTA, ORB, TOV` đã biết → `game_poss` khớp công thức Dean Oliver trung bình 2 đội, `pace_48 == game_poss * 48.0 / 53.0`, `home_ortg == 100 * home_score / game_poss`, và fallback sang `total_turnovers` khi `turnovers` rỗng.
  - `test_degrades_gracefully_when_finished_game_missing_from_team_box` *(Review Focus #3)*: Trận `STATUS_FINAL` có trong schedule nhưng chưa có dòng trong `team_box` (hoặc `team_box` trả HTTP 404) → vẫn trả về `NbaGameRecord` hợp lệ với `pace_48=None`, `game_poss=None`, không crash.
  - `test_computes_chronological_rest_days_and_b2b_ignoring_postponed_games` *(Review Focus #3)*: Chuỗi trận của `BOS` ngày 10 (FINAL), ngày 11 (POSTPONED), ngày 12 (SCHEDULED), ngày 13 (SCHEDULED) → trận ngày 12 có `rest_days=1, b2b=False` (bỏ qua trận hoãn ngày 11), trận ngày 13 có `rest_days=0, b2b=True`; trận đầu mùa mặc định `rest_days=3`, chặn trên `4`.

- [ ] **Step 2: Chạy test xác nhận FAIL (RED)**
  - Run: `.\.venv\Scripts\python.exe -m pytest tests/test_nba_data_source.py -v`
  - Expected: FAIL (`ModuleNotFoundError: No module named 'nba'`).

- [ ] **Step 3: Cài đặt `engine/src/nba/data_source.py`**
  - Ánh xạ `season_type`: `{2: "REGULAR", 3: "PLAYOFFS", 5: "PLAY_IN"}`.
  - Ánh xạ `status`: `STATUS_FINAL` / `status_type_completed == True` → `"FINISHED"` (chỉ gán điểm khi `> 0`; nếu `home_score == away_score` vẫn lưu tỉ số vào `sport_matches` nhưng model/evaluator sẽ chặn); `STATUS_SCHEDULED` → `"SCHEDULED"` (ép `home_score=None, away_score=None, periods=None`); `STATUS_POSTPONED` → `"POSTPONED"`; `STATUS_CANCELED` → `"CANCELED"`; các trạng thái live khác → `"IN_PLAY"`.
  - Tính `rest_days` / `is_b2b` riêng trong từng `season` theo thứ tự `(game_date, game_id)` bỏ qua trận `POSTPONED`/`CANCELED`, chỉ dùng lịch đấu trước ngày trận hiện tại.
  - `record_to_match_row(rec)` trả đúng các cột của bảng `sport_matches`, lưu thêm `home_rest_days`, `away_rest_days`, `home_b2b`, `away_b2b` vào `metadata`.

- [ ] **Step 4: Chạy test xác nhận PASS (GREEN)**
  - Run: `.\.venv\Scripts\python.exe -m pytest tests/test_nba_data_source.py -v`
  - Expected: `5 passed`.

- [ ] **Step 5: Commit Task 2**
  - `git add engine/src/nba/__init__.py engine/src/nba/data_source.py engine/tests/test_nba_data_source.py`
  - `git commit -m "nba: add SportsDataverse schedule/box-score loader with 30-team filter and rest features"`

---

### Task 3: Mô hình Toán `NbaPaceRidgeModel` (`nba_pace_ridge_v1`) & Suy diễn 3 Kèo đồng nhất

**Files:**
- Create: `engine/src/nba/model.py`
- Test: `engine/tests/test_nba_model.py`

**Interfaces:**
- Consumes: `NbaGameRecord`, `NBA_TEAMS_30` from `nba.data_source`, `numpy`, `scipy.stats.norm`.
- Produces:
  - `NbaPaceRidgeModel`:
    - `model_version: str = "nba_pace_ridge_v1"`
    - `__init__(self, half_life_pace: float = 45.0, l2_reg_pace: float = 5.0, half_life_eff: float = 60.0, l2_reg_eff: float = 5.0, sigma_margin_scale: float = 1.06, sigma_total_scale: float = 1.04)`
    - `fit(self, games: Sequence[NbaGameRecord], reference_date: date) -> NbaPaceRidgeModel`
    - `predict_game(self, home_team: str, away_team: str, *, neutral_site: bool = False, home_rest_days: int = 1, away_rest_days: int = 1, home_b2b: bool = False, away_b2b: bool = False) -> dict[str, Any]` (trả đúng payload gồm `prob_home`, `prob_draw=None`, `prob_away`, `expected_home_score`, `expected_away_score`, `markets` khớp 100% hợp đồng JSONB ở Spec Mục 5.3).

- [ ] **Step 1: Viết 5 test thất bại trong `engine/tests/test_nba_model.py`**
  - `test_nba_model_ranks_strong_fast_teams_and_derives_consistent_three_markets` *(Review Focus #4)*: Tạo tập dữ liệu tổng hợp rõ rệt (`BOS` công mạnh/nhanh, `DET` yếu/chậm) → `model.model_version == "nba_pace_ridge_v1"`, `prob_home > 0.65`, `prob_draw is None`, `prob_home + prob_away == pytest.approx(1.0, abs=1e-9)`, `expected_margin == pytest.approx(expected_home_score - expected_away_score)`, `expected_total == pytest.approx(expected_home_score + expected_away_score)`, Spread `prob_home_cover` tại `L=0` khớp `prob_home`, 5 mốc Spread kết thúc `.5` cách nhau `2.0` và đơn điệu tăng theo `home_line`, 5 mốc Total kết thúc `.5` cách nhau `3.0` và `prob_over` đơn điệu giảm theo `line`.
  - `test_neutral_site_removes_home_court_advantage` *(Review Focus #4)*: Hai đội sức mạnh tương đương khi `neutral_site=False` thì đội nhà được cộng HCA (`prob_home > 0.52`), còn khi `neutral_site=True` thì `prob_home == pytest.approx(0.5, abs=0.02)` và `expected_margin == pytest.approx(0.0, abs=0.3)`.
  - `test_back_to_back_fatigue_reduces_team_expected_margin`: Khi dữ liệu huấn luyện có phạt B2B âm rõ rệt, đội khách đá B2B (`away_b2b=True, home_rest_days=2, away_rest_days=0`) khiến `expected_margin` tăng lên đáng kể so với cùng cặp đấu đều nghỉ 1 ngày.
  - `test_handles_games_missing_pace_box_scores_without_nan` *(Review Focus #3)*: Trộn trận có `pace_48` đầy đủ với trận mới xong `pace_48=None, home_ortg=None` → `fit()` vẫn dùng được trận thiếu box-score ở bước Efficiency bằng nhịp độ trung bình giải, không `NaN`, dự đoán hợp lệ.
  - `test_unseen_team_shrinks_cleanly_to_league_average`: Gọi `predict_game("NEW_EXPANSION", "BOS")` không crash, xác suất nằm trong `(0, 1)`, tổng bằng `1.0`.

- [ ] **Step 2: Chạy test xác nhận FAIL (RED)**
  - Run: `.\.venv\Scripts\python.exe -m pytest tests/test_nba_model.py -v`
  - Expected: FAIL (`ModuleNotFoundError: No module named 'nba.model'`).

- [ ] **Step 3: Cài đặt `NbaPaceRidgeModel` trong `engine/src/nba/model.py`**
  - Giải 2 hệ phương trình tuyến tính chuẩn tắc Ridge có trọng số thời gian bằng `np.linalg.solve` (phạt L2 nhẹ `1.0` trên các hệ số `hca`, `b2b`, `rest_diff` và `l2_reg_pace` / `l2_reg_eff` trên vector đội).
  - Xử lý an toàn trường hợp tập train có trận `pace_48=None`: bỏ qua ở bước fit Pace, còn ở bước fit Efficiency thì nội suy `game_poss = league_avg_pace * (48 + 5 * ot_periods) / 48` để tính `ortg` (nếu toàn bộ tập train thiếu `pace_48`, đặt `league_avg_pace = 99.0`).
  - Tính `ot_bump_each = max(0.0, 0.5 * weighted_mean(actual_total - pred_reg_total))` (giới hạn an toàn `[0.0, 2.5]` điểm/đội).
  - Tính `sigma_margin` (chặn dưới `6.0`) và `sigma_total` (chặn dưới `8.0`) từ độ lệch chuẩn có trọng số của phần dư trên tập train nhân hệ số hiệu chỉnh (`1.06`, `1.04`).
  - Sinh `anchor_home_line = math.floor(fair_home_line) + 0.5` và `anchor_line = math.floor(fair_line) + 0.5` (đảm bảo luôn kết thúc `.5` và nằm trong khoảng `0.5` điểm quanh `fair_line`!), rồi sinh 5 mốc Spread (`[-4, -2, 0, +2, +4]`) và 5 mốc Total (`[-6, -3, 0, +3, +6]`) qua `scipy.stats.norm.cdf`.

- [ ] **Step 4: Chạy test xác nhận PASS (GREEN)**
  - Run: `.\.venv\Scripts\python.exe -m pytest tests/test_nba_model.py -v`
  - Expected: `5 passed`.

- [ ] **Step 5: Commit Task 3**
  - `git add engine/src/nba/model.py engine/tests/test_nba_model.py`
  - `git commit -m "nba: implement NbaPaceRidgeModel (nba_pace_ridge_v1) with consistent 3-market derivation"`

---

### Task 4: Bộ chấm điểm sau trận NBA (`engine/src/nba/evaluator.py`)

**Files:**
- Create: `engine/src/nba/evaluator.py`
- Test: `engine/tests/test_nba_evaluator.py`

**Interfaces:**
- Consumes: prediction dict từ `sport_predictions` (`prob_home`, `prob_away`, `expected_home_score`, `expected_away_score`, `markets`).
- Produces:
  - `evaluate_nba_prediction(pred: dict[str, Any], home_score: int, away_score: int) -> dict[str, Any]` trả về `{"actual_outcome": "H" | "A", "brier_winner": float, "hit_winner": bool, "evaluation_details": dict[str, Any]}`.

- [ ] **Step 1: Viết 3 test thất bại trong `engine/tests/test_nba_evaluator.py`**
  - `test_evaluate_nba_home_win_computes_brier_mae_and_anchor_hits`: Trận `118-110` (`actual_margin=+8, actual_total=228`) với `prob_home=0.70, expected_margin=6.2, expected_total=228.6, anchor_home_line=-6.5 (prob_home_cover=0.49), anchor_line=228.5 (prob_over=0.502)` → `actual_outcome=="H"`, `brier_winner == pytest.approx(0.18, abs=1e-9)`, `hit_winner is True`, `margin_error == pytest.approx(1.8)`, `total_error == pytest.approx(0.6)`, `hit_anchor_spread is False` (vì mô hình chọn Away `+6.5` ở `51%` nhưng Home thắng `+8` > `6.5`!), `hit_anchor_total is False` (mô hình chọn Tài `228.5` nhưng thực tế `228` là Xỉu!).
  - `test_evaluate_nba_away_win_with_positive_home_spread`: Trận đội nhà được chấp (`anchor_home_line=+4.5`), thực tế đội khách thắng `105-102` (`actual_margin=-3`) → `actual_outcome=="A"`, kiểm chứng đội nhà vẫn thắng kèo chấp `+4.5` (`-3 + 4.5 = +1.5 > 0`).
  - `test_evaluate_nba_rejects_equal_scores` *(Review Focus #1)*: Truyền `home_score=100, away_score=100` → ném `ValueError` thay vì chấm sai.

- [ ] **Step 2: Chạy test xác nhận FAIL (RED)**
  - Run: `.\.venv\Scripts\python.exe -m pytest tests/test_nba_evaluator.py -v`
  - Expected: FAIL (`ModuleNotFoundError: No module named 'nba.evaluator'`).

- [ ] **Step 3: Cài đặt `evaluate_nba_prediction` trong `engine/src/nba/evaluator.py`**
  - Kiểm tra `home_score != away_score` (nếu bằng nhau ném `ValueError`).
  - Tính `brier_winner = (p_h - y_h) ** 2 + (p_a - y_a) ** 2` khớp chuẩn `[0, 2]` với bóng đá.
  - Tính `actual_margin`, `actual_total`, `margin_error`, `total_error`, `margin_zscore`, `total_zscore`, `hit_anchor_spread` (tra đúng dòng có `home_line == anchor_home_line` trong `markets["spread"]["lines"]`), `hit_anchor_total` (tra đúng dòng có `line == anchor_line` trong `markets["total"]["lines"]`).

- [ ] **Step 4: Chạy test xác nhận PASS (GREEN)**
  - Run: `.\.venv\Scripts\python.exe -m pytest tests/test_nba_evaluator.py -v`
  - Expected: `3 passed`.

- [ ] **Step 5: Commit Task 4**
  - `git add engine/src/nba/evaluator.py engine/tests/test_nba_evaluator.py`
  - `git commit -m "nba: add post-match evaluator for Moneyline Brier, Spread/Total MAE, and anchor hits"`

---

### Task 5: Pipeline NBA End-to-End, GitHub Actions riêng & Tài liệu bàn giao Web

**Files:**
- Create: `engine/src/nba/run.py`
- Create: `.github/workflows/sync-nba.yml`
- Create: `docs/handoff-web-multisport-nba.md` (bản chuẩn lưu trong repo đồng bộ với file đã gửi bạn làm Web)
- Test: `engine/tests/test_nba_pipeline.py`

**Interfaces:**
- Consumes: `load_multisport_settings`, `MultiSportSupabaseStore`, `SportsDataverseNbaClient`, `NBA_LEAGUE_ROW`, `seasons_to_fetch`, `record_to_match_row`, `NbaPaceRidgeModel`, `evaluate_nba_prediction`.
- Produces:
  - `run_nba_sync_pipeline(client: Any, store: Any, now_utc: datetime | None = None, upcoming_horizon_days: int = 14) -> dict[str, Any]` và `main() -> int` (`python -m nba.run`) trong `engine/src/nba/run.py`.
  - `.github/workflows/sync-nba.yml` chạy `pytest -v` và `PYTHONPATH=src python -m nba.run` lúc `00:00 UTC` (07:00 VN) & `13:30 UTC` (20:30 VN) + `workflow_dispatch`.

- [ ] **Step 1: Viết 4 test thất bại trong `engine/tests/test_nba_pipeline.py`**
  - `test_nba_pipeline_locks_evaluates_predicts_within_14_day_horizon_and_never_overwrites_locked`: Tạo `InMemoryMultiSportStore` (tương đương hợp đồng `MultiSportSupabaseStore`) + fake NBA client có: 1 trận `FINISHED` (đã có dự đoán cũ mở khóa), 1 trận `IN_PLAY`, 1 trận `SCHEDULED` sau 2 ngày, 1 trận `SCHEDULED` sau 20 ngày (ngoài cửa sổ 14 ngày) → xác nhận trận `FINISHED` được khóa + chấm điểm đầy đủ (`brier_winner`, `evaluation_details`), trận `IN_PLAY` bị khóa và không bị ghi đè, trận sau 2 ngày sinh dự đoán `nba_pace_ridge_v1` mới, trận sau 20 ngày không sinh dự đoán.
  - `test_nba_pipeline_blocks_future_and_unplayed_games_from_training` *(Review Focus #5)*: Tập dữ liệu gồm trận có `utc_date >= now_utc` dù đánh cờ `FINISHED` và trận `FINISHED` lỗi tỉ số hòa `100-100` → bị lọc khỏi tập huấn luyện và không bị chấm điểm (Review Focus #1).
  - `test_nba_pipeline_rotates_is_current_and_reconciles_reverted_matches` *(Review Focus #1)*: Dự đoán cũ `nba_baseline_v0` trên trận sắp đấu xoay sang `is_current=False` khi `nba_pace_ridge_v1` ghi vào; trận từng chấm điểm nhưng quay về `POSTPONED` được dọn sạch (`reverted_cleared == 1`).
  - `test_sync_nba_workflow_uses_only_supabase_secrets` *(Review Focus #5)*: Đọc `.github/workflows/sync-nba.yml` xác nhận có `pytest -v`, `python -m nba.run`, lịch cron `0 0 * * *` và `30 13 * * *`, chỉ tham chiếu `SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY`, không tham chiếu `FOOTBALL_DATA_API_KEY`.

- [ ] **Step 2: Chạy test xác nhận FAIL (RED)**
  - Run: `.\.venv\Scripts\python.exe -m pytest tests/test_nba_pipeline.py -v`
  - Expected: FAIL (`ModuleNotFoundError: No module named 'nba.run'`).

- [ ] **Step 3: Cài đặt `engine/src/nba/run.py`, `.github/workflows/sync-nba.yml` và `docs/handoff-web-multisport-nba.md`**
  - `nba/run.py`:
    1. `store.upsert_league(NBA_LEAGUE_ROW)`
    2. Tải 3 mùa `[current - 2, current - 1, current]` từ `client.fetch_seasons(...)`.
    3. Đồng bộ toàn bộ trận thuộc `current_season` lên `store.upsert_matches(...)`.
    4. Khóa các dự đoán đã qua giờ bóng ném (`store.lock_started_predictions(now, league_code="NBA")`).
    5. Lọc tập huấn luyện chống rò rỉ (`status == "FINISHED"`, `utc_date < now`, điểm `> 0`, `home_score != away_score`). Nếu `>= MIN_TRAINING_GAMES` (`30`), fit `NbaPaceRidgeModel` và dự đoán các trận `current_season` có `status == "SCHEDULED"` và `now < utc_date <= now + 14 days`.
    6. Khóa lần cuối → `store.reconcile_reverted_evaluations(league_code="NBA")` → chấm các trận `FINISHED` có điểm hợp lệ không hòa.
  - `.github/workflows/sync-nba.yml`: Copy mẫu an toàn của `sync-predictions.yml`, đổi lịch cron (`0 0 * * *` và `30 13 * * *`), chỉ dùng 2 secret Supabase và chạy `python -m nba.run`.
  - Tạo `docs/handoff-web-multisport-nba.md` trong repo (khớp bản đã gửi bạn làm Web).

- [ ] **Step 4: Chạy toàn bộ test suite `engine/` xác nhận PASS 100% (GREEN)**
  - Run: `.\.venv\Scripts\python.exe -m pytest -v`
  - Expected: Toàn bộ **24 test bóng đá cũ + 20 test NBA/multisport mới = 44 passed** trong dưới 10 giây.

- [ ] **Step 5: Quét bảo mật & Commit Task 5**
  - Kiểm tra `git status` không có file `.env`, không đụng `web/` hay bất kỳ file bóng đá cũ nào.
  - `git add engine/src/nba/run.py engine/tests/test_nba_pipeline.py .github/workflows/sync-nba.yml docs/`
  - `git commit -m "nba: add end-to-end sync pipeline, GitHub Actions workflow, and Web handoff doc"`

---

### Task 6: Kích hoạt Supabase thật & Xác minh Live End-to-End cho Web

- [ ] **Step 1: Người dùng chạy 1 lần `supabase/schema_multisport.sql` trong Supabase SQL Editor**
  - Mở Supabase Dashboard → **SQL Editor** → dán toàn bộ nội dung `supabase/schema_multisport.sql` → bấm **Run** (tạo 3 bảng `sport_leagues`, `sport_matches`, `sport_predictions` + bật quyền đọc `anon` cho Web; hoàn toàn không đụng 3 bảng bóng đá).
- [ ] **Step 2: Chạy live `python -m nba.run` đẩy dữ liệu NBA mùa 2026–27 thật lên Supabase**
  - Run: `cd engine; $env:PYTHONPATH="src"; .\.venv\Scripts\python.exe -m nba.run`
  - Expected: Đồng bộ thành công ~1,231 trận NBA 2026–27 (`sport_matches`), sinh dự đoán `nba_pace_ridge_v1` cho các trận sắp đấu trong 14 ngày tới (`sport_predictions`, `is_current=true`, `is_locked=false`), xác minh đọc được trực tiếp bằng `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publishable key của Web!).
- [ ] **Step 3: Thông báo bạn làm Web kiểm tra dữ liệu thật & tạo Pull Request `engine/nba-multisport-v1 → main`**
  - Sau khi đẩy nhánh lên GitHub và merge PR, bấm chạy tay 1 lần **Actions → Sync NBA Predictions → Run workflow (`main`)** xác nhận tích xanh ✅.
