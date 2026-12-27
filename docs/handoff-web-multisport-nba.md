# Kế hoạch & Hợp đồng Kỹ thuật cho Mảng Web: Mở rộng Đa bộ môn (`Sports` / `Esports`) & NBA

- **Dự án:** `soi-keo-tx-uy-tin`
- **Ngày tạo:** 2026-12-26
- **Người nhận:** Phụ trách mảng Web (`web/` — Next.js App Router + Tailwind + Supabase)
- **Mục tiêu tài liệu:** Ghi rõ cấu trúc sản phẩm mới (**Sports / Esports**), hợp đồng bảng Supabase mới, cấu trúc JSON kèo NBA, câu truy vấn mẫu và checklist từng việc cần làm phía `web/` — để khi bạn rảnh có thể bắt tay vào làm luôn mà không làm ảnh hưởng tới phần bóng đá đang chạy.

---

## 1. Tóm tắt Phân chia Công việc & Nguyên tắc An toàn

| Mảng | Phụ trách | Thư mục / Phạm vi |
|---|---|---|
| **Data, Model & Automation** | Người làm Engine | `supabase/schema_multisport.sql`, `engine/src/multisport/`, `engine/src/nba/`, `.github/workflows/sync-nba.yml` |
| **Giao diện & Truy vấn Web** | **Bạn (Web)** | `web/` (Next.js App Router, components, lib, vitest) |

### 3 nguyên tắc quan trọng để 2 bên không đụng nhau
1. **Giữ nguyên 100% bóng đá đang chạy:** Không sửa 3 bảng bóng đá cũ (`leagues`, `matches`, `predictions`), không phá URL bóng đá hiện có (`/`, `/match/[id]`, `/accuracy`).
2. **Mọi bộ môn mới (NBA trước, sau này là Tennis & Esports) dùng chung 3 bảng mới:** `sport_leagues`, `sport_matches`, `sport_predictions` (chi tiết ở Mục 3).
3. **Không cần thêm biến môi trường mới trên Vercel / `.env.local`:** Dùng lại đúng `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_ANON_KEY` đang có.

---

## 2. Cấu trúc Sản phẩm & Điều hướng mới (`Sports` / `Esports`)

Web sẽ được tổ chức thành **2 phân khu cấp cao nhất**:

```text
Soi Kèo TX Uy Tín
├── Sports
│   ├── Bóng đá (5 giải: NHA, La Liga, Serie A, Bundesliga, Ligue 1)   ← Đã chạy (đọc 3 bảng cũ)
│   ├── Bóng rổ — NBA                                                   ← LÀM ĐỢT NÀY (đọc 3 bảng sport_*)
│   └── Tennis (ATP / WTA)                                              ← Giai đoạn sau (dùng chung sport_*)
│
├── Esports                                                             ← Giai đoạn sau (dùng chung sport_*)
│   ├── Valorant (VCT Americas / EMEA / Pacific / Masters / Champions)
│   ├── Liên Minh Huyền Thoại (LCK / LPL / Worlds)
│   └── CS2 / CS:GO (Major / ESL / BLAST / IEM)
│
└── Độ chính xác (/accuracy)
    ├── Tab Bóng đá                                                     ← Đã chạy
    └── Tab NBA (và sau này tự mở rộng thêm Esports / Tennis)           ← LÀM ĐỢT NÀY
```

### Đề xuất cấu trúc Route trong `web/src/app/` (giữ tương thích ngược 100%)
- `/` — Giữ nguyên là trang lịch thi đấu **Bóng đá** (hoặc mặc định chọn `Sports → Bóng đá`) để link cũ và SEO không bị gãy.
- `/match/[id]` — Giữ nguyên là trang chi tiết trận **Bóng đá**.
- `/sports/nba` — Trang lịch thi đấu & xác suất trước trận **NBA** (nhóm trận theo ngày Việt Nam UTC+7, giống trang chủ bóng đá).
- `/sports/nba/[gameId]` — Trang chi tiết 1 trận **NBA** *(mẹo URL sạch: `sport_matches.id` trong DB có dạng `'nba:401910945'`, nên trên URL chỉ để phần số `/sports/nba/401910945`, khi query Supabase thì ghép lại thành `` `nba:${gameId}` `` để tránh ký tự `%3A` xấu trên trình duyệt!)*.
- `/esports` — Trang **Esports**:
  - Trước mắt có thể hiển thị trạng thái *"Sắp ra mắt — Valorant (VCT), Liên Minh Huyền Thoại (LCK / LPL / Worlds), CS2"* nếu chưa có giải nào `is_active = true` trong `sport_leagues` với `category = 'esports'`.
  - Nếu code đọc động từ `sport_leagues WHERE category = 'esports' AND is_active = true`, sau này bên Engine đẩy dữ liệu Esports lên là web nhận diện được ngay.
- `/accuracy` — Giữ nguyên đường dẫn `/accuracy`, thêm thanh chuyển tab `?tab=football` (mặc định) và `?tab=nba`.

---

## 3. Hợp đồng Database Supabase mới (`supabase/schema_multisport.sql`)

Bên Engine sẽ chuẩn bị và chạy file SQL idempotent này trên Supabase (tách hoàn toàn khỏi `supabase/schema.sql` của bóng đá):

```sql
-- 1. Danh mục giải đấu đa bộ môn (3 tầng: category -> sport -> code)
CREATE TABLE IF NOT EXISTS public.sport_leagues (
    code TEXT PRIMARY KEY,                     -- 'NBA' (tương lai: 'VCT', 'LCK', 'LPL', 'WORLDS', 'CS2_TIER1', 'ATP'...)
    category TEXT NOT NULL CHECK (category IN ('sports', 'esports')),
    sport TEXT NOT NULL,                       -- 'basketball' (tương lai: 'tennis', 'valorant', 'lol', 'cs2')
    name TEXT NOT NULL,                        -- 'NBA'
    short_name TEXT NOT NULL,                  -- 'NBA'
    region TEXT,                               -- 'USA'
    emblem_url TEXT,
    display_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- 2. Lịch thi đấu & kết quả dùng chung cho các bộ môn mới
CREATE TABLE IF NOT EXISTS public.sport_matches (
    id TEXT PRIMARY KEY,                       -- Khóa tiền tố tránh trùng ID, vd: 'nba:401910945'
    league_code TEXT NOT NULL REFERENCES public.sport_leagues(code) ON DELETE RESTRICT,
    category TEXT NOT NULL CHECK (category IN ('sports', 'esports')),
    sport TEXT NOT NULL,
    season INT NOT NULL,                       -- NBA 2026-27 -> 2027
    stage TEXT,                                -- 'REGULAR' | 'PLAY_IN' | 'PLAYOFFS'
    utc_date TIMESTAMPTZ NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('SCHEDULED', 'IN_PLAY', 'FINISHED', 'POSTPONED', 'CANCELED')),
    neutral_site BOOLEAN NOT NULL DEFAULT FALSE,
    home_team_id TEXT,
    home_team_name TEXT NOT NULL,              -- 'Boston Celtics'
    home_team_short TEXT,                      -- 'BOS'
    home_team_crest TEXT,                      -- URL PNG logo đội
    away_team_id TEXT,
    away_team_name TEXT NOT NULL,              -- 'Los Angeles Lakers'
    away_team_short TEXT,                      -- 'LAL'
    away_team_crest TEXT,                      -- URL PNG logo đội
    home_score INT,                            -- NULL nếu chưa đá
    away_score INT,                            -- NULL nếu chưa đá
    periods INT,                               -- NBA: 4 (chính thức), 5+ (hiệp phụ OT)
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Dự đoán trước trận (khóa trước giờ đấu) & chấm điểm sau trận
CREATE TABLE IF NOT EXISTS public.sport_predictions (
    id BIGSERIAL PRIMARY KEY,
    match_id TEXT NOT NULL REFERENCES public.sport_matches(id) ON DELETE CASCADE,
    model_version TEXT NOT NULL,               -- NBA v1: 'nba_pace_ridge_v1'
    is_current BOOLEAN NOT NULL DEFAULT TRUE,
    is_locked BOOLEAN NOT NULL DEFAULT FALSE,
    calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    prob_home DOUBLE PRECISION NOT NULL CHECK (prob_home >= 0 AND prob_home <= 1),
    prob_draw DOUBLE PRECISION CHECK (prob_draw IS NULL OR (prob_draw >= 0 AND prob_draw <= 1)), -- NBA = NULL
    prob_away DOUBLE PRECISION NOT NULL CHECK (prob_away >= 0 AND prob_away <= 1),
    expected_home_score DOUBLE PRECISION CHECK (expected_home_score IS NULL OR expected_home_score >= 0),
    expected_away_score DOUBLE PRECISION CHECK (expected_away_score IS NULL OR expected_away_score >= 0),
    markets JSONB NOT NULL DEFAULT '{}'::jsonb,
    actual_outcome TEXT CHECK (actual_outcome IS NULL OR actual_outcome IN ('H', 'D', 'A')),
    brier_winner DOUBLE PRECISION CHECK (brier_winner IS NULL OR (brier_winner >= 0 AND brier_winner <= 2)),
    hit_winner BOOLEAN,
    evaluation_details JSONB NOT NULL DEFAULT '{}'::jsonb,
    evaluated_at TIMESTAMPTZ,
    CONSTRAINT sport_predictions_match_model_unique UNIQUE (match_id, model_version),
    CONSTRAINT sport_predictions_probs_sum_one CHECK (
        ABS(prob_home + COALESCE(prob_draw, 0) + prob_away - 1.0) <= 1e-4
    )
);
```

- **Quyền truy cập (RLS):** Cả 3 bảng bật RLS và chỉ mở `SELECT` cho `anon` (y hệt 3 bảng bóng đá cũ).
- **Lịch cập nhật dữ liệu NBA:** GitHub Actions tự chạy 2 lần/ngày lúc **07:00** và **20:30 giờ Việt Nam**, dự đoán trước các trận trong vòng **14 ngày tới**, tự khóa trước giờ bóng ném và tự chấm điểm sau trận.

---

## 4. Hợp đồng JSON của NBA (`markets` & `evaluation_details`)

Khác với bóng đá (có cửa Hòa, Tài/Xỉu cố định `1.5/2.5/3.5`, BTTS), NBA có **3 kèo chính** — toàn bộ tính theo phương pháp **Fair Line tự tính + dải 5 mốc lân cận** (0 phụ thuộc kèo nhà cái):

1. **Đội thắng (Moneyline — 2 cửa, không có Hòa):** `prob_home + prob_away = 1`, `prob_draw = null`.
2. **Kèo chấp điểm (Point Spread):** Mốc chấp công bằng (`fair_home_line`) + 5 mốc nửa điểm `.5` quanh mốc trung tâm (bước `2.0` điểm).
3. **Tài/Xỉu tổng điểm (Totals):** Tổng điểm kỳ vọng (`fair_line`) + 5 mốc nửa điểm `.5` quanh mốc trung tâm (bước `3.0` điểm).

### 4.1. Ví dụ thực tế cột `sport_predictions.markets` (NBA)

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
      { "home_line": -8.5,  "prob_home_cover": 0.4276, "prob_away_cover": 0.5724 },
      { "home_line": -6.5,  "prob_home_cover": 0.4905, "prob_away_cover": 0.5095 },
      { "home_line": -4.5,  "prob_home_cover": 0.5537, "prob_away_cover": 0.4463 },
      { "home_line": -2.5,  "prob_home_cover": 0.6155, "prob_away_cover": 0.3845 }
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

### Quy ước hiển thị rất quan trọng (tránh hiển thị ngược kèo!)
- **Fair Odds:** Database chỉ lưu xác suất `[0, 1]`. Web tính Fair Odds bằng hàm `formatFairOdds(prob)` sẵn có trong `web/src/lib/format.ts` (`1 / prob`, làm tròn 2 chữ số thập phân).
- **Quy ước dấu của Kèo chấp (`home_line`):**
  - `home_line = -6.5` → **Chủ nhà chấp `6.5`** (hiển thị Chủ `-6.5` / Khách `+6.5`).
  - `home_line = +4.5` → **Chủ nhà được chấp `4.5`** (hiển thị Chủ `+4.5` / Khách `-4.5`).
  - Mốc phía đội khách luôn là **số đối**: `away_line = -home_line`.
  - Mốc trung tâm `anchor_home_line` nên được đánh dấu nổi bật (highlight nhẹ) trong bảng 5 mốc vì đó là mốc sát điểm cân bằng 50/50 nhất của mô hình.
- **Định dạng điểm kỳ vọng NBA:** Dùng **1 chữ số thập phân** (`117.4 - 111.2`, tổng `228.6`), khác với xG bóng đá (`1.45 - 1.12`).
- **Ngữ cảnh (`markets.context`):**
  - Nếu `home_b2b === true` hoặc `away_b2b === true` → có thể gắn 1 tag nhỏ **`B2B`** (đá 2 ngày liên tiếp) cạnh tên đội tương ứng (người xem NBA rất thích thông tin này!).
  - Nếu `neutral_site === true` → gắn tag **`Sân trung lập`** thay vì nhãn "Chủ nhà / Đội khách" thông thường.

### 4.2. Ví dụ thực tế cột `sport_predictions.evaluation_details` (sau trận)

```json
{
  "actual_margin": 8,
  "actual_total": 224,
  "margin_error": 1.8,
  "total_error": 4.6,
  "margin_zscore": 0.143,
  "total_zscore": -0.245,
  "hit_anchor_spread": false,
  "hit_anchor_total": false
}
```

- `brier_winner` ở cột ngoài dùng đúng quy ước đa lớp giống bóng đá (`(p_H - y_H)^2 + (p_A - y_A)^2`, thang `[0, 2]`, đoán 50/50 = `0.500`, càng gần `0` càng tốt).
- `margin_error` = sai số tuyệt đối chênh lệch điểm (tính trung bình các trận đã chấm sẽ ra **Spread MAE**, vd `9.4 điểm`).
- `total_error` = sai số tuyệt đối tổng điểm (tính trung bình ra **Total MAE**, vd `13.8 điểm`).

---

## 5. TypeScript Types & Query Supabase mẫu (gắn vào `web/src/lib/`)

Khuyên tạo 2 file mới **`web/src/lib/sport-types.ts`** và **`web/src/lib/sport-queries.ts`** để không đụng vào `types.ts` và `queries.ts` của bóng đá.

### 5.1. `web/src/lib/sport-types.ts`

```ts
export type SportCategory = "sports" | "esports";
export type SportStatus =
  | "SCHEDULED"
  | "IN_PLAY"
  | "FINISHED"
  | "POSTPONED"
  | "CANCELED";

export interface SportLeague {
  code: string;
  category: SportCategory;
  sport: string;
  name: string;
  short_name: string;
  region: string | null;
  emblem_url: string | null;
  display_order: number;
  is_active: boolean;
}

export interface NbaSpreadLine {
  home_line: number;
  prob_home_cover: number;
  prob_away_cover: number;
}

export interface NbaTotalLine {
  line: number;
  prob_over: number;
  prob_under: number;
}

export interface NbaMarkets {
  expected_pace: number;
  expected_margin: number;
  expected_total: number;
  sigma_margin: number;
  sigma_total: number;
  context?: {
    home_rest_days: number;
    away_rest_days: number;
    home_b2b: boolean;
    away_b2b: boolean;
    neutral_site: boolean;
  };
  moneyline: {
    prob_home: number;
    prob_away: number;
  };
  spread: {
    fair_home_line: number;
    anchor_home_line: number;
    lines: NbaSpreadLine[];
  };
  total: {
    fair_line: number;
    anchor_line: number;
    lines: NbaTotalLine[];
  };
}

export interface NbaEvaluationDetails {
  actual_margin: number;
  actual_total: number;
  margin_error: number;
  total_error: number;
  margin_zscore?: number;
  total_zscore?: number;
  hit_anchor_spread?: boolean;
  hit_anchor_total?: boolean;
}

export interface SportPrediction<
  TMarkets = Record<string, unknown>,
  TEval = Record<string, unknown>
> {
  id: number;
  match_id: string;
  model_version: string;
  is_current: boolean;
  is_locked: boolean;
  calculated_at: string;
  prob_home: number;
  prob_draw: number | null;
  prob_away: number;
  expected_home_score: number | null;
  expected_away_score: number | null;
  markets: TMarkets;
  actual_outcome: "H" | "D" | "A" | null;
  brier_winner: number | null;
  hit_winner: boolean | null;
  evaluation_details: TEval;
  evaluated_at: string | null;
}

export interface SportMatchRow {
  id: string;
  league_code: string;
  category: SportCategory;
  sport: string;
  season: number;
  stage: string | null;
  utc_date: string;
  status: SportStatus;
  neutral_site: boolean;
  home_team_id: string | null;
  home_team_name: string;
  home_team_short: string | null;
  home_team_crest: string | null;
  away_team_id: string | null;
  away_team_name: string;
  away_team_short: string | null;
  away_team_crest: string | null;
  home_score: number | null;
  away_score: number | null;
  periods: number | null;
  metadata: Record<string, unknown>;
  updated_at: string;
}

export interface SportMatchWithPrediction<
  TMarkets = NbaMarkets,
  TEval = NbaEvaluationDetails
> extends SportMatchRow {
  league: SportLeague | null;
  prediction: SportPrediction<TMarkets, TEval> | null;
}

export interface NbaAccuracySummary {
  total: number;
  hitWinnerRate: number | null;
  avgBrierWinner: number | null;
  avgMarginError: number | null; // Spread MAE (điểm)
  avgTotalError: number | null;  // Total MAE (điểm)
}
```

### 5.2. Truy vấn Supabase mẫu (`web/src/lib/sport-queries.ts`)

- **Lấy lịch trận NBA sắp đấu** *(lưu ý `UPCOMING_GRACE_MS = 3 * 60 * 60 * 1000` vì trận NBA kéo dài khoảng 2.5 tiếng)*:
  ```ts
  const { data, error } = await supabase
    .from("sport_matches")
    .select("*, league:sport_leagues(*), predictions:sport_predictions(*)")
    .eq("league_code", "NBA")
    .in("status", ["SCHEDULED", "IN_PLAY"])
    .gte("utc_date", cutoffIso)
    .order("utc_date", { ascending: true })
    .limit(100);
  ```
  Sau khi nhận `data`, lọc prediction hiện hành theo đúng logic `pickCurrentPrediction` (`is_current === true`, ưu tiên `calculated_at` mới nhất rồi đến `id` lớn nhất) và parse an toàn cột `markets`.

- **Lấy chi tiết 1 trận NBA:**
  ```ts
  // URL /sports/nba/401910945 -> matchId = "nba:401910945"
  const { data, error } = await supabase
    .from("sport_matches")
    .select("*, league:sport_leagues(*), predictions:sport_predictions(*)")
    .eq("id", matchId)
    .maybeSingle();
  ```

- **Tổng hợp Độ chính xác NBA (lọc theo giải qua join `!inner`):**
  ```ts
  const { data, error } = await supabase
    .from("sport_predictions")
    .select(
      "hit_winner, brier_winner, evaluation_details, match:sport_matches!inner(league_code)"
    )
    .eq("is_current", true)
    .eq("match.league_code", "NBA")
    .not("evaluated_at", "is", null)
    .order("id", { ascending: true })
    .range(from, to);
  ```

- **Lấy 20 trận NBA chấm điểm gần nhất:**
  ```ts
  const { data, error } = await supabase
    .from("sport_predictions")
    .select(
      "id, match_id, model_version, is_current, is_locked, calculated_at, prob_home, prob_away, expected_home_score, expected_away_score, markets, actual_outcome, brier_winner, hit_winner, evaluation_details, evaluated_at, match:sport_matches!inner(*, league:sport_leagues(*))"
    )
    .eq("is_current", true)
    .eq("match.league_code", "NBA")
    .not("evaluated_at", "is", null)
    .order("evaluated_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(20);
  ```

---

## 6. Checklist chi tiết các việc cần làm phía Web (`web/`)

Bạn có thể làm lần lượt theo 6 task nhỏ dưới đây (mỗi task gọn, dễ test độc lập):

### Task W1 — Nâng cấp Điều hướng 2 phân khu (`Sports` / `Esports`)
- Cập nhật `web/src/components/Navbar.tsx`:
  - Hiển thị rõ 2 mục chính **`Sports`** và **`Esports`**, cùng mục **`Độ chính xác`** (`/accuracy`).
  - Trong phân khu **`Sports`** (có thể làm thanh chọn bộ môn ngay dưới header hoặc dropdown/pill bar gọn gàng trên mobile): **`Bóng đá`** (`/`) và **`NBA`** (`/sports/nba`), giữ chỗ cho `Tennis` sau này.
  - Mục **`Esports`** (`/esports`): tạo trang `web/src/app/esports/page.tsx` hiển thị gọn 3 bộ môn sắp ra mắt (**Valorant · VCT**, **Liên Minh Huyền Thoại · LCK / LPL / Worlds**, **CS2**) hoặc tự động hiện trận nếu sau này có giải `is_active = true` trong DB.
- Cập nhật `metadata` trong `web/src/app/layout.tsx` cho phù hợp đa bộ môn (thay vì chỉ ghi "bóng đá Top 5 châu Âu").

### Task W2 — Thêm tầng dữ liệu & định dạng cho NBA
- Tạo `web/src/lib/sport-types.ts` và `web/src/lib/sport-queries.ts` (kèm helper `parseNbaMarkets` & `computeNbaAccuracySummary` kiểm tra `Number.isFinite` để không bao giờ crash nếu gặp dữ liệu lạ).
- Bổ sung vào `web/src/lib/format.ts`:
  - `formatExpectedScore(score)`: 1 chữ số thập phân (`117.4`), trả `"—"` nếu null/invalid.
  - `formatSpreadLine(line)`: luôn có dấu `+` hoặc `-` với 1 chữ số thập phân (`-6.5`, `+4.5`, `0.0`).
  - `formatSignedPoints(val)`: dùng cho hiệu số điểm thực tế / dự đoán.
  - `formatMae(val)`: hiển thị sai số điểm trung bình (`±9.4 đ`).

### Task W3 — Trang danh sách NBA (`/sports/nba`) & Thẻ trận `NbaMatchCard.tsx`
- Tạo `web/src/components/TwoWayProbabilityBar.tsx` (hoặc tái sử dụng/mở rộng `ProbabilityBar`) cho thanh xác suất **2 cửa** (Chủ vs Khách, không có thanh Hòa ở giữa — sau này dùng lại luôn cho Esports & Tennis!).
- Tạo `web/src/components/NbaMatchCard.tsx` hiển thị gọn trong 1 card (cùng ngôn ngữ thiết kế với `MatchCard.tsx`):
  - Giờ Việt Nam (`formatVietnamTime`), badge `NBA` + giai đoạn nếu là `PLAY_IN` / `PLAYOFFS`, link `Chi tiết →` tới `/sports/nba/{numericId}`.
  - 2 đội + logo (`home_team_crest`, `away_team_crest`), badge nhỏ `B2B` cạnh đội nào đá 2 ngày liên tiếp (nếu có).
  - Thanh xác suất 2 chiều Đội thắng (`Celtics 68.9%` vs `Lakers 31.1%`).
  - Dòng tóm tắt 3 chỉ số bên dưới:
    - **Chấp:** `BOS -6.5` (hoặc `fair_home_line`)
    - **Tài/Xỉu:** `228.5`
    - **Điểm kỳ vọng:** `117.4 - 111.2`
- Tạo `web/src/app/sports/nba/page.tsx` (`export const revalidate = 300;`), nhóm trận theo ngày Việt Nam bằng `groupMatchesByVietnamDate` tương tự trang bóng đá, có empty state & cảnh báo chưa cấu hình Supabase thân thiện.

### Task W4 — Trang Chi tiết Trận NBA (`/sports/nba/[gameId]`)
- Tạo `web/src/app/sports/nba/[gameId]/page.tsx` và `not-found.tsx` với 5 khối rõ ràng:
  1. **Match Header:** Logo + tên 2 đội, giờ VN, tỉ số chung cuộc (nếu `FINISHED`, kèm nhãn `OT` nếu `periods > 4`), **Điểm kỳ vọng** (`117.4 - 111.2 · Tổng 228.6 · Pace ~99.4`), và thẻ ngữ cảnh ngày nghỉ (`Nghỉ 2 ngày` / `B2B` / `Sân trung lập`).
  2. **Kèo 1 — Đội thắng (Moneyline):** Thanh xác suất 2 chiều + bảng 2 dòng (`Chủ nhà thắng`, `Đội khách thắng`) hiện `%` và `Fair Odds`.
  3. **Kèo 2 — Kèo chấp điểm (Point Spread):**
     - Ghi chú nhanh *"Mốc chấp công bằng mô hình: `BOS -6.2`"* ở đầu khối.
     - Bảng **5 mốc nửa điểm `.5`** (cột: `Kèo Chủ nhà` | `Chủ thắng kèo (% · Odds)` | `Khách thắng kèo (% · Odds)` — nhớ hiển thị số đối `-home_line` bên phía Khách!), highlight dòng `anchor_home_line`.
  4. **Kèo 3 — Tài/Xỉu tổng điểm (Totals):**
     - Ghi chú nhanh *"Tổng điểm kỳ vọng mô hình: `228.6`"* ở đầu khối.
     - Bảng **5 mốc nửa điểm `.5`** (cột: `Mốc tổng điểm` | `Tài (% · Odds)` | `Xỉu (% · Odds)`), highlight dòng `anchor_line`.
  5. **Footer mô hình:** Thời gian cập nhật (giờ VN), `model_version` (`nba_pace_ridge_v1`), và huy hiệu `Đã khóa trước giờ bóng ném` khi `is_locked = true`.

### Task W5 — Mở rộng Trang Độ chính xác (`/accuracy`) thêm Tab NBA
- Thêm bộ chọn tab ở đầu trang `/accuracy` (`?tab=football` mặc định, `?tab=nba`).
- Khi chọn tab **`NBA`**:
  - **5 thẻ tổng hợp:**
    1. `Trận đã chấm` (`summary.total`)
    2. `Đúng Đội thắng` (`summary.hitWinnerRate` — %)
    3. `Sai số Kèo chấp (MAE)` (`summary.avgMarginError` — vd `9.4 điểm`, *"Độ lệch hiệu số trung bình"*)
    4. `Sai số Tổng điểm (MAE)` (`summary.avgTotalError` — vd `13.8 điểm`, *"Độ lệch tổng điểm trung bình"*)
    5. `Điểm Brier` (`summary.avgBrierWinner` — *"50/50 là 0.500, càng nhỏ càng sát"*)
  - **Bảng 20 trận NBA chấm điểm gần nhất** (có giao diện mobile + desktop như bóng đá):
    - Trận đấu + ngày giờ VN · Tỉ số thật (`118 - 110`) · Dự đoán Đội thắng (`BOS 68.9%` + badge Đúng/Sai) · Dự đoán Hiệu số vs Thực tế (`+6.2` vs `+8`, lệch `1.8 đ`) · Dự đoán Tổng điểm vs Thực tế (`228.6` vs `224`, lệch `4.6 đ`) · Điểm Brier / `model_version`.

### Task W6 — Kiểm thử & Tạo Pull Request
- Thêm unit test trong `web/src/__tests__/` cho `formatSpreadLine`, `formatExpectedScore`, `parseNbaMarkets`, `computeNbaAccuracySummary`.
- Chạy xác nhận xanh toàn bộ trước khi mở PR:
  ```bash
  cd web
  npm test
  npm run lint
  npm run build
  ```
- Làm việc trên nhánh mới (ví dụ `web/multisport-nba`), sau đó tạo Pull Request gộp vào `main`.

---

## 7. Dữ liệu giả lập nhanh để Test Giao diện (nếu muốn code trước khi Engine chạy)

Nếu bạn muốn dựng giao diện trước khi bên Engine đẩy dữ liệu thật, có thể chạy nhanh đoạn seed mẫu này trên Supabase (sau khi đã chạy `supabase/schema_multisport.sql`) — ID mẫu dùng prefix `nba:demo_` nên không bao giờ xung đột với dữ liệu thật:

```sql
INSERT INTO public.sport_leagues (code, category, sport, name, short_name, region, display_order)
VALUES ('NBA', 'sports', 'basketball', 'NBA', 'NBA', 'USA', 10)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.sport_matches (
  id, league_code, category, sport, season, stage, utc_date, status, neutral_site,
  home_team_id, home_team_name, home_team_short, home_team_crest,
  away_team_id, away_team_name, away_team_short, away_team_crest
) VALUES (
  'nba:demo_1', 'NBA', 'sports', 'basketball', 2027, 'REGULAR',
  NOW() + INTERVAL '1 day', 'SCHEDULED', FALSE,
  '2', 'Boston Celtics', 'BOS', 'https://a.espncdn.com/i/teamlogos/nba/500/scoreboard/bos.png',
  '13', 'Los Angeles Lakers', 'LAL', 'https://a.espncdn.com/i/teamlogos/nba/500/scoreboard/lal.png'
) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.sport_predictions (
  match_id, model_version, is_current, is_locked,
  prob_home, prob_draw, prob_away, expected_home_score, expected_away_score, markets
) VALUES (
  'nba:demo_1', 'nba_pace_ridge_v1', TRUE, FALSE,
  0.6887, NULL, 0.3113, 117.4, 111.2,
  '{
    "expected_pace": 99.4,
    "expected_margin": 6.2,
    "expected_total": 228.6,
    "sigma_margin": 12.6,
    "sigma_total": 18.8,
    "context": { "home_rest_days": 2, "away_rest_days": 0, "home_b2b": false, "away_b2b": true, "neutral_site": false },
    "moneyline": { "prob_home": 0.6887, "prob_away": 0.3113 },
    "spread": {
      "fair_home_line": -6.2,
      "anchor_home_line": -6.5,
      "lines": [
        { "home_line": -10.5, "prob_home_cover": 0.3665, "prob_away_cover": 0.6335 },
        { "home_line": -8.5,  "prob_home_cover": 0.4276, "prob_away_cover": 0.5724 },
        { "home_line": -6.5,  "prob_home_cover": 0.4905, "prob_away_cover": 0.5095 },
        { "home_line": -4.5,  "prob_home_cover": 0.5537, "prob_away_cover": 0.4463 },
        { "home_line": -2.5,  "prob_home_cover": 0.6155, "prob_away_cover": 0.3845 }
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
  }'::jsonb
) ON CONFLICT (match_id, model_version) DO NOTHING;
```

*(Nhớ xóa dòng `nba:demo_1` bằng `DELETE FROM public.sport_matches WHERE id LIKE 'nba:demo_%';` khi lên production nhé!)*

---

**Ghi chú phối hợp:** Nếu trong quá trình dựng UI bạn muốn điều chỉnh thêm cột, cấu trúc JSON hay thêm trường hiển thị nào trong `markets` / `metadata`, cứ nhắn trao đổi trước khi merge để bên Engine đồng bộ khớp 100%.
