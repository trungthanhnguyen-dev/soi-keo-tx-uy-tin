# Nâng cấp Thuật toán `dixon_coles_v2` — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nâng cấp mô hình dự đoán bóng đá trong `engine/` từ `dixon_coles_v1` sang `dixon_coles_v2` (pha trộn 50% Goals + 50% `HxG/AxG` hoặc proxy cú sút `HST/HS`, `l2_reg = 1.5`, `half_life_days = 300.0`, đạo hàm giải tích) và vá lỗi chấm điểm trận quay ngược trạng thái `TIMED`.

**Architecture:** Mở rộng `MatchRecord` và `historical_csv.py` để đọc thêm `HxG/AxG/HS/AS/HST/AST` (tương thích ngược với dữ liệu cũ không có cột này), nâng cấp `DixonColesModel` sang Quasi-Poisson MLE với đạo hàm giải tích `jac=True` và nhãn `dixon_coles_v2`, rồi cập nhật `run.py` + `db.py` để nạp CSV mùa hiện tại, gộp chống trùng theo `(home_team, away_team, ±1 ngày)` và tự dọn bản ghi chấm điểm sai nếu trận bị đổi ngược trạng thái.

**Tech Stack:** Python 3.12+ (`numpy`, `scipy`, `requests`, `supabase`, `pytest`). Không thêm dependency mới, không sửa `supabase/schema.sql`, không sửa `web/`.

**Spec:** [2026-12-25-dixon-coles-v2-design.md](file:///g:/DOWNLOADS/cp/ML%20stuffs/TX/soi-keo-tx-uy-tin/docs/superpowers/specs/2026-12-25-dixon-coles-v2-design.md)

## Global Constraints

- Ngân sách 0đ/tháng; không thêm thư viện mới ngoài `engine/requirements.txt`.
- Chỉ sửa trên nhánh mới `engine/dixon-coles-v2` (cắt từ `main`), chỉ chạm trong `engine/` và `docs/`; không sửa `web/` hay `supabase/schema.sql`.
- Mọi kèo (1X2, O/U 1.5/2.5/3.5, BTTS, Top 6) vẫn bắt buộc suy ra từ 1 ma trận tỉ số `9×9` chuẩn hóa tổng `= 1.0`.
- Không rò rỉ tương lai: cả tập huấn luyện lẫn hệ số chuẩn hóa proxy cú sút chỉ được tính trên các trận đã kết thúc trước `now_utc`.
- Giữ nguyên lịch sử đã chấm điểm của `dixon_coles_v1`; chỉ xoay `is_current = false` cho các trận *chưa đá* khi nâng cấp sang `dixon_coles_v2`.

## Review Focus

1. **Cột `HxG/AxG/HST/AST` bị thiếu, rỗng, âm hoặc `NaN` ở các mùa cũ / dòng CSV lỗi:** Parser phải gán `None` an toàn mà không bỏ mất trận hợp lệ và không làm sinh `NaN` (Pin ở **Task 1**).
2. **Chia cho 0 khi chuẩn hóa proxy cú sút (`HST = 0, HS = 0`) hoặc toàn bộ tập train không có số liệu cú sút:** `DixonColesModel` phải tự fallback mượt về 100% bàn thắng thật mà không lỗi hay tạo `NaN` (Pin ở **Task 2**).
3. **Sai công thức đạo hàm giải tích (`jac=True`) làm `L-BFGS-B` hội tụ sai nghiệm:** So sánh trực tiếp đạo hàm giải tích với sai phân hữu hạn bằng `scipy.optimize.check_grad` (Pin ở **Task 2**).
4. **Lệch 1 ngày múi giờ giữa `football-data.co.uk` (giờ Anh) và `football-data.org` (UTC) khi gộp CSV mùa hiện tại với API:** Gộp cùng trận `(home_team, away_team)` trong sai số `±1 ngày`, ưu tiên giữ `HxG/HST` từ CSV và tỉ số mới nhất từ API, tuyệt đối không nhân đôi trận trong tập huấn luyện (Pin ở **Task 3**).
5. **Trận từng bị chấm điểm nhưng API đổi ngược về `TIMED` / `home_goals = None` (lỗi thực tế `Auxerre vs Toulouse`):** Pipeline phải phát hiện và xóa sạch 6 cột chấm điểm (`actual_outcome`, `brier_1x2`, `hit_*`, `evaluated_at`) của dòng lỗi đó (Pin ở **Task 3**).

---

### Task 1: Mở rộng `MatchRecord` và parser `historical_csv.py` đọc `HxG/AxG` & `HS/AS/HST/AST`

**Files:**
- Modify: `engine/src/model/markets.py:13-20`
- Modify: `engine/src/data/historical_csv.py:35-114`
- Test: `engine/tests/test_data_sources.py`

**Interfaces:**
- Consumes: `normalize_team_name` from `data.team_mapping`, `FOOTBALL_DATA_CO_UK_CODES` from `config`.
- Produces:
  - `MatchRecord` in `model/markets.py` với 6 trường tùy chọn mới (mặc định `None`): `home_xg: float | None = None`, `away_xg: float | None = None`, `home_shots: float | None = None`, `away_shots: float | None = None`, `home_sot: float | None = None`, `away_sot: float | None = None`.
  - `fetch_historical_csv_matches(...) -> list[MatchRecord]` trả về các trường `xG/shots` hợp lệ (`>= 0`, hữu hạn) hoặc `None`.

- [ ] **Step 1: Viết 2 test thất bại trong `engine/tests/test_data_sources.py`**
  - `test_historical_csv_parses_xg_and_shots_when_present`: CSV có cột `HxG,AxG,HS,AS,HST,AST` → `MatchRecord` chứa đúng giá trị `float` (vd `home_xg == 1.88`, `away_xg == 0.20`, `home_shots == 16.0`, `away_shots == 4.0`, `home_sot == 7.0`, `away_sot == 1.0`).
  - `test_historical_csv_handles_missing_or_corrupt_xg_and_shots_gracefully` *(Review Focus #1)*: CSV không có cột `HxG`, hoặc có ô `HST = "NaN"`, `HS = "-3"`, `AxG = ""` → trận vẫn được giữ lại bình thường với các trường lỗi/thiếu gán `None`.

- [ ] **Step 2: Chạy test xác nhận FAIL (RED)**
  - Run: `.\.venv\Scripts\python.exe -m pytest tests/test_data_sources.py -v`
  - Expected: 2 test mới FAIL (`AttributeError` trên `MatchRecord.home_xg`).

- [ ] **Step 3: Cập nhật `MatchRecord` trong `markets.py` và thêm `_parse_non_negative_float` trong `historical_csv.py`**
  - Thêm 6 trường tùy chọn mặc định `None` vào `MatchRecord`.
  - Trong `historical_csv.py`, parse `HxG`, `AxG`, `HS`, `AS`, `HST`, `AST` qua `_parse_non_negative_float` (trả `None` nếu rỗng, không phải số, `NaN`/`inf`, hoặc `< 0`).

- [ ] **Step 4: Chạy test xác nhận PASS (GREEN)**
  - Run: `.\.venv\Scripts\python.exe -m pytest tests/test_data_sources.py -v`
  - Expected: `6 passed`.

- [ ] **Step 5: Commit Task 1 trên nhánh `engine/dixon-coles-v2`**
  - `git add engine/src/model/markets.py engine/src/data/historical_csv.py engine/tests/test_data_sources.py`
  - `git commit -m "engine: parse optional xG and shot stats into MatchRecord"`

---

### Task 2: Nâng cấp `DixonColesModel` sang `dixon_coles_v2` (50% Goals + 50% xG/Shots, `l2_reg=1.5`, `half_life=300`, `jac=True`)

**Files:**
- Modify: `engine/src/model/dixon_coles.py`
- Test: `engine/tests/test_models.py`

**Interfaces:**
- Consumes: `MatchRecord` (với các trường tùy chọn `xG/shots`), `build_score_matrix`, `derive_markets` from `model.markets`.
- Produces:
  - `DixonColesModel`:
    - `model_version: str = "dixon_coles_v2"`
    - `__init__(self, l2_reg: float = 1.5, xg_blend: float = 0.5)`
    - `fit(self, matches: list[MatchRecord], reference_date: date, half_life_days: float = 300.0) -> DixonColesModel`
    - `predict_lambdas(self, home_team: str, away_team: str) -> tuple[float, float]`
    - `predict_match(self, home_team: str, away_team: str) -> dict`

- [ ] **Step 1: Cập nhật & thêm 3 test thất bại trong `engine/tests/test_models.py`**
  - Cập nhật kiểm tra `model.model_version == "dixon_coles_v2"` ở `test_dixon_coles_produces_consistent_prediction_and_favors_strong_home`.
  - `test_dixon_coles_v2_uses_xg_and_shots_blend_smoothly`: Tạo 2 đội cùng tỉ số hòa/thắng sít sao nhưng `TeamDominant` áp đảo `xG` (`2.6 vs 0.4`) còn `TeamLucky` thắng may (`0.4 vs 2.6`) → mô hình `xg_blend=0.5` phải đánh giá `expected_goals` của `TeamDominant` cao hơn hẳn mô hình thuần bàn thắng (`xg_blend=0.0`).
  - `test_dixon_coles_v2_analytic_gradient_matches_finite_difference` *(Review Focus #3)*: Dùng `scipy.optimize.check_grad` kiểm tra sai số gradient giải tích `< 1e-4` trên hàm mục tiêu thực tế của `DixonColesModel`.
  - `test_dixon_coles_v2_degrades_gracefully_with_zero_shots_or_missing_xg` *(Review Focus #2)*: Tập trận gồm trận có `home_sot=0, home_shots=0` và trận có toàn `None` vẫn hội tụ an toàn, không `NaN`, tổng 1X2 `= 1.0`.

- [ ] **Step 2: Chạy test xác nhận FAIL (RED)**
  - Run: `.\.venv\Scripts\python.exe -m pytest tests/test_models.py -v`
  - Expected: FAIL vì `model_version` vẫn là `"dixon_coles_v1"` và chưa có tham số `xg_blend` / hàm gradient.

- [ ] **Step 3: Cài đặt `dixon_coles_v2` trong `engine/src/model/dixon_coles.py`**
  - Đặt `model_version = "dixon_coles_v2"`, `l2_reg = 1.5`, `xg_blend = 0.5`, `half_life_days = 300.0`.
  - Viết `_effective_goals(matches)` tính mục tiêu pha trộn `(1 - w) * goals + w * proxy`: ưu tiên `home_xg/away_xg`, fallback sang proxy cú sút `(0.25 * sot + 0.04 * shots) * scale` (hệ số `scale` chuẩn hóa riêng sân nhà/sân khách trên đúng tập train, chặn chia 0), fallback cuối về `100%` bàn thắng thật.
  - Viết `_nll_and_grad(...)` trả `(loss, grad)` và gọi `minimize(..., method="L-BFGS-B", jac=True, bounds=bounds)` (nhớ kẹp gradient tại biên `log_lh` / `log_la` khớp với `np.clip` để `check_grad` chuẩn xác tuyệt đối).

- [ ] **Step 4: Chạy test xác nhận PASS (GREEN)**
  - Run: `.\.venv\Scripts\python.exe -m pytest tests/test_models.py -v`
  - Expected: `6 passed` trong dưới 2 giây.

- [ ] **Step 5: Commit Task 2**
  - `git add engine/src/model/dixon_coles.py engine/tests/test_models.py`
  - `git commit -m "engine: upgrade DixonColesModel to dixon_coles_v2 with xG/shots blend and L2 shrinkage"`

---

### Task 3: Cập nhật `run.py` & `db.py` (nạp CSV mùa hiện tại, gộp chống lệch ngày & tự dọn chấm điểm trận bị hủy/hoãn)

**Files:**
- Modify: `engine/src/pipeline/run.py`
- Modify: `engine/src/pipeline/db.py`
- Test: `engine/tests/test_pipeline.py`

**Interfaces:**
- Consumes: `fetch_historical_csv_matches`, `DixonColesModel` (`dixon_coles_v2`), `MatchRecord`.
- Produces:
  - `_season_codes_to_fetch(now_utc: datetime, n_previous: int = 2) -> list[str]` in `run.py` (trả `["2425", "2526", "2627"]` cho mùa 2026–27).
  - `SupabaseStore.reconcile_reverted_evaluations() -> int` in `db.py` (xóa 6 cột đánh giá nếu trận tương ứng không còn `FINISHED` hoặc thiếu tỉ số thật).
  - `run_sync_pipeline(...)` trả thêm khóa `"reverted_cleared": int` trong summary.

- [ ] **Step 1: Cập nhật & thêm 2 test thất bại trong `engine/tests/test_pipeline.py`**
  - Cập nhật `InMemoryStore` thêm `reconcile_reverted_evaluations()` và cập nhật kỳ vọng `model_version == "dixon_coles_v2"` (đồng thời test xoay `dixon_coles_v1 → dixon_coles_v2` giữ nguyên lịch sử trận đã đá!).
  - `test_pipeline_merges_current_season_csv_xg_with_api_matches_without_duplicates` *(Review Focus #4)*: Cùng 1 trận có trong CSV mùa `2627` (ngày `2026-12-05`, có `HxG=2.1, AxG=0.5`) và trong API `football-data.org` (lệch múi giờ sang `2026-12-06T00:15:00Z`, không có `xG`) → `_build_training_records` gộp thành **đúng 1 bản ghi duy nhất** giữ cả tỉ số API lẫn `HxG/AxG` của CSV!
  - `test_pipeline_clears_evaluation_if_match_reverts_from_finished_to_timed` *(Review Focus #5)*: Trận từng có `evaluated_at` nhưng nay trên bảng `matches` quay về `status="TIMED"`, `home_goals=None` → pipeline tự động xóa trắng 6 cột chấm điểm (`actual_outcome`, `brier_1x2`, `hit_*`, `evaluated_at`) và ghi nhận `summary["reverted_cleared"] == 1`.

- [ ] **Step 2: Chạy test xác nhận FAIL (RED)**
  - Run: `.\.venv\Scripts\python.exe -m pytest tests/test_pipeline.py -v`
  - Expected: FAIL trên 2 test mới và assertion `dixon_coles_v2`.

- [ ] **Step 3: Cài đặt trong `engine/src/pipeline/db.py` và `engine/src/pipeline/run.py`**
  - Trong `db.py`, thêm `reconcile_reverted_evaluations()`: lấy các dòng `predictions` có `evaluated_at IS NOT NULL`, tra `matches`, nếu trận không còn `status == "FINISHED"` hoặc `home_goals is None` / `away_goals is None` thì reset 6 cột đánh giá về `None`.
  - Trong `run.py`:
    - Thay `_previous_season_codes` bằng `_season_codes_to_fetch` lấy cả 2 mùa trước + mùa hiện tại (`["2425", "2526", "2627"]`).
    - Trong `_build_training_records`: gộp thông minh trận CSV và trận API cùng `(home_team, away_team)` trong khoảng `±1 ngày`, giữ `home_xg/away_xg/shots/sot` từ CSV + tỉ số mới nhất từ API, không bao giờ tạo bản ghi trùng.
    - Gọi `store.reconcile_reverted_evaluations()` trước bước chấm điểm mới.

- [ ] **Step 4: Chạy toàn bộ test suite `engine/` xác nhận PASS (GREEN)**
  - Run: `.\.venv\Scripts\python.exe -m pytest -v`
  - Expected: Toàn bộ **22 test PASSED** trong dưới 4 giây.

- [ ] **Step 5: Kiểm chứng chạy thật end-to-end & Commit Task 3**
  - Chạy `PYTHONPATH=src .\.venv\Scripts\python.exe -m pipeline.run` kiểm tra:
    - 5/5 giải đồng bộ xanh với `dixon_coles_v2`, trận sắp đá xoay sang `is_current = true` (`dixon_coles_v2`), lịch sử 107 trận `dixon_coles_v1` còn nguyên vẹn, và bản ghi lỗi `Auxerre vs Toulouse` (`TIMED`) được tự dọn sạch!
  - Quét bảo mật (`engine/.env` không tracked) rồi commit:
    `git add engine/src/pipeline/ engine/tests/test_pipeline.py docs/superpowers/`
    `git commit -m "engine: wire dixon_coles_v2 current-season xG sync and reverted-match cleanup"`
