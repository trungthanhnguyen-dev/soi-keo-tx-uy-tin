# Premium Sports · Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Gemini thực hiện trong Antigravity. Codex kiểm tra độc lập sau mỗi phần.

**Goal:** Đưa mẫu 2 nguyên bản lên lịch bóng đá, trang chi tiết và trang Độ chính xác với đủ năm giải trên máy tính và điện thoại.

**Architecture:** Giữ các trang Next.js và truy vấn Supabase chạy phía máy chủ. Dùng biến CSS chung cho hai chế độ màu, chỉ xử lý tùy chọn giao diện và lỗi ảnh ở trình duyệt. Lấy một trận tâm điểm từ danh sách đã lọc bằng hàm thuần, dùng cùng dữ liệu và định dạng hiển thị như thẻ thường.

**Tech Stack:** Next.js App Router, TypeScript, Tailwind, Lucide, Be Vietnam Pro, Vitest.

**Spec:** [Thiết kế Premium Sports](../specs/2026-12-26-web-premium-sports-design.md) · [Điện thoại](../specs/premium-sports/mobile.png) · [Máy tính](../specs/premium-sports/desktop.png) · [Ảnh sân gốc](../specs/premium-sports/stadium.png)

## Global Constraints

- Làm trong `web/` của repo `soikeouytin`, nhánh `web/premium-sports`. Giữ các chỉnh sửa có sẵn ở README và bản bàn giao đa bộ môn. Chỉ đọc tài liệu và ảnh trong `docs/`. Giữ nguyên dữ liệu, công thức, Engine, SQL, workflow, khóa và biến môi trường.
- Đợt này là bóng đá. URL gồm `/`, `/?league=PL|PD|SA|BL1|FL1` (mỗi lần một mã), `/match/[id]`, `/accuracy`. Dùng dữ liệu thật theo giờ Việt Nam và thân thiện với trạng thái thiếu dữ liệu.
- Dùng bảng màu trong thiết kế, nền tối navy, nhấn xanh ngọc, xác suất bằng thanh ngang ba phần. Vùng chạm chính tối thiểu 44 × 44 px. Cỡ kiểm tra 320, 360, 390, 430, 768 và 1366 px. Chạy các lệnh npm từ `web/`.
- Sau từng phần, báo tệp đã sửa, kết quả kiểm tra, ảnh tham chiếu và lỗi còn lại cho Codex. Để Codex kiểm tra diff trước khi chốt commit cục bộ theo đúng tệp. Việc push, tạo PR và triển khai lên Vercel nằm ngoài đợt này.

## Review Focus

1. Trình duyệt chặn lưu tùy chọn màu vẫn phải dùng được trang.
2. Tên đội dài và ảnh trả 404 cùng lúc vẫn đọc được đầy đủ tên hai đội.
3. Hai trận trùng giờ hoặc một trận vừa đến giờ đấu phải cho kết quả chọn ổn định.
4. Chuyển giải rồi quay lại không làm trùng trận hoặc sai số đếm theo ngày.
5. Trận chưa dự đoán và lịch sử có chỉ số bằng 0 phải phân biệt rõ dữ liệu thiếu với giá trị 0.

---

## Phần 1 · Màu, điều hướng và bộ lọc

**Tệp** — Sửa `web/src/app/globals.css`, `web/src/app/layout.tsx`, `web/src/components/Navbar.tsx`, `web/src/components/LeagueFilter.tsx`. Tạo `web/src/components/ThemeToggle.tsx`.

**Giao diện** — Giữ `Navbar()` và `LeagueFilter({ activeLeague })`. Thêm `ThemeToggle()` là client component. Đặt `data-theme="light"` hoặc `"dark"` trên `html` khi có lựa chọn thủ công. Khóa lưu cục bộ là `tx-theme`.

- [ ] Ghi trạng thái ban đầu ở 390 và 1366 px. Xác nhận phiên bản cũ chưa có nút chuyển chế độ hoặc lựa chọn giải ba cột trên điện thoại.
- [ ] Áp dụng màu chung từ thiết kế. Theo hệ thống ở lần đầu, khôi phục lựa chọn trước khi vẽ, xử lý lỗi đọc và ghi bộ nhớ. Giữ focus bàn phím, nhãn tiếng Việt và chế độ giảm chuyển động.
- [ ] Làm thanh đầu trang và sáu nút theo thứ tự Tất cả, NHA, La Liga, Serie A, Bundesliga, Ligue 1. Hai hàng ba nút trên điện thoại. Dùng `aria-current` thể hiện lựa chọn và giữ URL lọc.
- [ ] Chạy `npm run dev`. Thử tải lại với từng màu, chuyển trang, giả lập trình duyệt chặn lưu. Xác nhận vẫn chuyển màu được trong phiên, nút không che tiêu đề, đủ sáu bộ lọc. Kiểm tra `npm test` và `npx tsc --noEmit`. Mốc kiểm tra ban đầu gồm 25 test đạt.
- [ ] Bàn giao phần 1 cho Codex. Tên commit dự kiến `web: add Premium Sports theme and responsive league navigation`.

## Phần 2 · Lịch đấu, thẻ thường và trận tâm điểm

**Tệp** — Sửa `web/src/app/page.tsx`, `web/src/components/MatchCard.tsx`, `web/src/components/ProbabilityBar.tsx`. Tạo `web/src/lib/featured-match.ts`, `web/src/__tests__/featured-match.test.ts`, `web/src/components/TeamCrest.tsx`, `web/src/components/FeaturedMatch.tsx`, `web/public/stadium.webp`.

**Giao diện** — Dùng `getUpcomingMatches(leagueCode?: string, now?: Date)`, `groupMatchesByVietnamDate(matches)`. Thêm `pickFeaturedMatch(matches: readonly MatchWithPrediction[], now: Date): MatchWithPrediction | null` cho nhóm ngày đầu tiên. `FeaturedMatch({ match }: { match: MatchWithPrediction })` và `MatchCard` cùng dùng `TeamCrest({ name, src }: { name: string; src: string | null })`. Giữ props hiện tại của `ProbabilityBar`.

- [ ] Viết test Vitest trước khi tạo hàm. Dựng fixture `game(id, utcDate, prediction)` từ kiểu `MatchWithPrediction` và mẫu dữ liệu của `queries.test.ts`. Dùng các giá trị dưới đây, với `ok` là dự đoán hiện hành hợp lệ.

```ts
const now = new Date("2026-12-26T17:00:00Z")
const soon = "2026-12-26T17:30:00Z"
const late = "2026-12-26T20:00:00Z"
it("chọn giờ gần nhất và ID nhỏ hơn khi trùng giờ", () => {
  const rows = [game(1, late, ok), game(8, soon, ok), game(3, soon, ok)]
  expect(pickFeaturedMatch(rows, now)?.id).toBe(3)
  expect(rows.map(m => m.id)).toEqual([1, 8, 3])
})
it("bỏ qua trận đã đến giờ, thiếu dự đoán hoặc xác suất lỗi", () => {
  const rows = [game(1, now.toISOString(), ok), game(2, soon, null),
    game(3, soon, { ...ok, prob_draw: NaN })]
  expect(pickFeaturedMatch(rows, now)).toBeNull()
  expect(pickFeaturedMatch([], now)).toBeNull()
})
```

- [ ] Chạy `npm test -- src/__tests__/featured-match.test.ts` và xác nhận lỗi do thiếu hàm. Sau đó viết hàm theo thiết kế. Truyền cùng một `now` cho truy vấn lịch và hàm chọn. Kiểm tra cả ba xác suất hữu hạn trong [0, 1]. Chạy lại để xác nhận các test đạt.
- [ ] Ở nhóm đầu, tính tổng trước khi tách trận. Dùng thẻ lớn một lần, lọc ID đó khỏi thẻ thường, ẩn tiêu đề “Các trận khác” khi rỗng. Các ngày sau giữ nguyên thứ tự. Dùng ảnh sân đã tối ưu từ file gốc, nền dự phòng navy và lớp phủ tối.
- [ ] Hiển thị giờ, giải, vòng khi có, tên, logo, thanh Chủ/Hòa/Khách, Tài 2.5, BTTS, xG, liên kết chi tiết. Dùng các hàm định dạng hiện có. Thẻ thường bo 16 px, từ một đến ba cột theo diện tích. Cho tên dài xuống dòng. Tách `TeamCrest` hiện có trong `MatchCard.tsx` thành component dùng chung, thay logo lỗi bằng chữ cái. Đối chiếu với hai ảnh mẫu.
- [ ] Thử từng giải, quay lại, lịch trống, một trận, nhiều trận, hai ngày cách nhau qua nửa đêm Việt Nam, thiếu ảnh sân và logo lỗi. So sánh danh sách ID hiển thị với đầu vào đã lọc, mỗi ID xuất hiện đúng một lần. Thử Brighton & Hove Albion FC ở 320 px.
- [ ] Bàn giao phần 2 cho Codex. Tên commit dự kiến `web: present featured fixture and responsive match cards`.

## Phần 3 · Chi tiết, Độ chính xác và kiểm tra toàn bộ

**Tệp** — Sửa `web/src/app/match/[id]/page.tsx`, `web/src/app/match/[id]/not-found.tsx`, `web/src/app/accuracy/page.tsx` và `web/src/app/error.tsx` theo nhu cầu hiển thị.

**Giao diện** — Giữ `getMatchDetail(matchId: number)`, `getAccuracySummary()`, `getEvaluatedHistory(20)`, `formatFairOdds`, `formatPercent` và `formatBrier`.

- [ ] Ghi ảnh trước chỉnh sửa với một trận dài tên, một trận chưa có dự đoán và trang tổng hợp. Dùng dữ liệu thử cục bộ khi cần. Đối chiếu các giá trị sau với `web/src/__tests__/format.test.ts`. Kiểm tra thêm Brier bằng 0 khi hiển thị trên trang.

```ts
expect(formatPercent(0)).toBe("0.0%")
expect(formatPercent(null)).toBe("—")
expect(formatBrier(0)).toBe("0.000")
expect(formatBrier(null)).toBe("—")
```

- [ ] Sửa hiển thị chi tiết theo bảng màu chung. Giữ đường về giải, ngày giờ, tỉ số, 1X2, Tài/Xỉu 1.5/2.5/3.5, BTTS, xG, Fair Odds, Top 6 tỉ số, giờ tính, mô hình và khóa dự đoán. Kiểm tra trang lỗi và ID không tồn tại.
- [ ] Giữ năm chỉ số tổng hợp và 20 trận gần nhất. Dùng thẻ trên điện thoại và bảng trên máy tính. Đối chiếu cùng một trận giữa lịch, chi tiết và lịch sử khi có. Kiểm tra trạng thái Đúng, Sai, Chưa chấm.
- [ ] Xác nhận cả hai màu và sáu chiều rộng. Kiểm tra tên, số liệu, cuộn ngang, phím Tab, nút quay về và điều hướng. Chạy `npm test`, `npx tsc --noEmit`, `npm run build` và `git diff --check`. Ghi rõ nếu `npm run lint` vẫn dừng ở trình thiết lập ESLint của bản nền. Giữ cấu hình lint ngoài phạm vi giao diện.
- [ ] Gửi Codex kết quả và ảnh để kiểm thử lại. Tên commit dự kiến `web: align match details and accuracy with Premium Sports`.
