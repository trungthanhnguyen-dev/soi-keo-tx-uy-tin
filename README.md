# soi-keo-tx-uy-tin (v1)

Công cụ web nội bộ **0đ** (nhóm 2 người) ước lượng xác suất **trước trận (Pre-match)** và **Fair Odds (`1 / p`)** cho các biến cố bàn thắng của **Top 5 giải vô địch châu Âu** (`PL`, `PD`, `BL1`, `SA`, `FL1`):

- **1X2** (Thắng / Hòa / Thua)
- **Tài / Xỉu bàn thắng** (O/U 1.5, 2.5, 3.5)
- **BTTS** (Cả 2 đội cùng ghi bàn)
- **Top 6 Correct Scores** (6 tỉ số dễ xảy ra nhất)
- Tự động **khóa dự đoán trước giờ bóng lăn** và **chấm điểm độ chính xác** sau trận (Hit rate & Brier score).

---

## Cấu trúc Thư mục & Phân chia 2 Người

```text
soi-keo-tx-uy-tin/
├── .gitignore                         # [Chung] Chặn .env, node_modules, .venv, __pycache__
├── README.md                          # [Chung] Hướng dẫn dự án & quy ước Git 2 người
├── docs/superpowers/                  # [Chung] Tài liệu thiết kế & kế hoạch triển khai v1
├── supabase/
│   ├── schema.sql                     # [Chung] Hợp đồng 3 bảng (leagues, matches, predictions) + RLS
│   └── seed_sample.sql                # [Chung] Dữ liệu mẫu để web/ làm song song không cần chờ engine/
├── .github/workflows/
│   └── sync-predictions.yml           # [Người 1] Cron tự chạy 2 lần/ngày (06:00 & 18:00 VN)
├── engine/                            # [Người 1] Python Data + Poisson/Dixon-Coles + Supabase writer
└── web/                               # [Người 2] Next.js App Router + Tailwind (deploy trên Vercel)
```

**Quy tắc vùng sở hữu:**
- **Người 1** chỉ sửa trong `engine/` và `.github/workflows/`.
- **Người 2** chỉ sửa trong `web/`.
- Mọi thay đổi trong `supabase/schema.sql` phải thống nhất giữa 2 người trước khi sửa.

---

## Biến Môi trường & Bảo mật

> **QUAN TRỌNG:** Repo ở chế độ **Public** để dùng Vercel Hobby Free. **Tuyệt đối không commit file `.env`, `.env.local` hay bất kỳ API key thật nào lên GitHub!**

| Biến môi trường | Dùng ở đâu | Ghi chú |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | `web/.env.local`, Vercel | Project URL của Supabase (`https://<ref>.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `web/.env.local`, Vercel | **Publishable / `anon` key** (chỉ quyền đọc `SELECT` theo RLS) |
| `SUPABASE_URL` | `engine/.env`, GitHub Secrets | Project URL của Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | `engine/.env`, GitHub Secrets | **Secret / `service_role` key** (quyền ghi DB — KHÔNG dùng trong `web/`) |
| `FOOTBALL_DATA_API_KEY` | `engine/.env`, GitHub Secrets | API Token miễn phí từ `football-data.org` |

---

## Cài đặt Nhanh

### 1. Khởi tạo bảng trên Supabase (làm 1 lần)
1. Mở **Supabase → SQL Editor → New query**, chạy toàn bộ `supabase/schema.sql`.
2. Mở query mới, chạy toàn bộ `supabase/seed_sample.sql` để nạp dữ liệu mẫu (5 giải, 6 trận, 5 dự đoán).

### 2. Chạy mảng `engine/` (Người 1)
```powershell
cd engine
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
Copy-Item .env.example .env   # điền 3 key thật
.\.venv\Scripts\python.exe -m pytest -v
```

### 3. Chạy mảng `web/` (Người 2)
```powershell
cd web
npm install
Copy-Item .env.example .env.local   # điền NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY
npm test
npm run dev
```

---

## Cẩm nang 5 Lệnh Git & Pull Request (Nhóm 2 Người)

**Lần đầu Collaborator tải code về máy:**
```powershell
git clone https://github.com/trungthanhnguyen-dev/soi-keo-tx-uy-tin.git
cd soi-keo-tx-uy-tin
```

**Vòng lặp mỗi khi làm xong 1 phần việc (không push thẳng lên `main`):**
```powershell
# 1. Luôn kéo code mới nhất từ main trước
git checkout main
git pull origin main

# 2. Tạo nhánh riêng (Người 1: engine/..., Người 2: web/...)
git checkout -b web/ten-viec-ngan

# 3. Kiểm tra danh sách file thay đổi (đảm bảo KHÔNG thấy .env hay .env.local)
git status

# 4. Commit và đẩy nhánh lên GitHub
git add .
git commit -m "web: mo ta ngan viec vua lam"
git push -u origin web/ten-viec-ngan
```
5. Mở GitHub → bấm **Compare & pull request** → người kia xem nhanh tab **Files changed** (kiểm tra không lộ key, không sửa chéo thư mục) rồi bấm **Merge pull request** → **Delete branch**.
