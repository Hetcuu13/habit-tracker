# Nhịp Sống — Habit Tracker PWA & MCP Server

- **Mở ứng dụng trực tiếp (HTTPS / PWA):** https://hetcuu13.github.io/habit-tracker/
- **Mã nguồn GitHub:** https://github.com/Hetcuu13/habit-tracker

Bộ khung ứng dụng theo dõi thói quen & việc cần làm hằng ngày hoạt động miễn phí, lưu dữ liệu gói gọn trong 1 file [`data/habits.json`](data/habits.json), đồng bộ mượt mà giữa điện thoại Android và máy tính Windows 11, đồng thời kết nối trực tiếp với AI (Antigravity) qua MCP Server.

---

## 1. Cấu trúc thư mục

```text
habit-tracker/
├── data/
│   └── habits.json            # File dữ liệu thống nhất (2 mẫu placeholder sẵn để test)
├── web/                       # Web App PWA (React + TypeScript + Tailwind CSS + Lucide)
│   ├── public/
│   │   ├── manifest.webmanifest
│   │   ├── sw.js              # Service Worker hỗ trợ offline PWA
│   │   └── icon-*.png / .svg
│   ├── src/
│   │   ├── components/        # TodayTab, ReportsTab, ScheduleTab, TimerTab & Modals
│   │   ├── hooks/             # useThemeScheduler (Sáng/Tối theo giờ), useReminders (nhắc trước 1h)
│   │   ├── services/          # storage.ts (localStorage, /api/habits, Drive file, GitHub Repo)
│   │   ├── types/             # TypeScript schema khớp 1:1 với habits.json
│   │   └── utils/             # Tính streak, giới hạn 3 Skip/tuần (reset 00:00 T2), heatmap
│   └── vite.config.ts         # Có sẵn middleware /api/habits ghi trực tiếp data/habits.json
├── mcp/                       # MCP Server Python siêu nhẹ
│   ├── mcp_server.py          # 6 công cụ MCP đọc/ghi trực tiếp vào habits.json
│   ├── requirements.txt
│   └── test_mcp_server.py     # Unit tests kiểm tra đầy đủ 6 tools & luật Skip
└── README.md
```

---

## 2. Chạy Web App cục bộ (Windows 11 / macOS / Linux)

```bash
cd web
npm install
npm run dev
```

Mở trình duyệt tại `http://localhost:5173`.
- Khi chạy ở chế độ dev (`npm run dev`), mọi thao tác trên Web App sẽ tự động đồng bộ 2 chiều với `data/habits.json` thông qua `/api/habits` và lưu cache offline trong `localStorage`.
- Để build bản tĩnh (triển khai miễn phí lên GitHub Pages / Cloudflare Pages / Vercel):

```bash
cd web
npm run build
# Thư mục đầu ra: web/dist
```

---

## 3. Cài đặt dạng PWA trên điện thoại Android & Windows 11

- **Android (Chrome / Edge):** Mở địa chỉ Web App đã deploy (HTTPS) → nhấn menu **⋮** → chọn **Thêm vào màn hình chính (Add to Home Screen / Install App)**. Ứng dụng chạy toàn màn hình (`standalone`) và dùng được offline.
- **Windows 11 (Chrome / Edge):** Mở Web App → nhấn biểu tượng **Cài đặt (Install)** trên thanh địa chỉ (hoặc nút **Cài đặt ứng dụng (PWA)** ở sidebar).

---

## 4. Đồng bộ `habits.json` giữa Android ↔ Windows 11 ↔ AI

Trong mục **Cài đặt & Đồng bộ JSON** của ứng dụng, bạn có 3 cách đồng bộ miễn phí (không cần đăng nhập hay backend):

1. **GitHub Repo riêng tư (Khuyên dùng cho Android ↔ Windows ↔ MCP):**
   - Tạo 1 repo private (ví dụ `my-habits-data`) chứa file `data/habits.json`.
   - Tạo Fine-grained Personal Access Token chỉ cấp quyền `Contents: Read and write` cho repo đó.
   - Nhập thông tin repo + token trong **Cài đặt** (Token chỉ lưu cục bộ trong `localStorage`, không bao giờ ghi vào `habits.json`).
   - Trên Windows 11, clone repo về và trỏ biến `HABITS_FILE` của MCP Server vào file đó.
2. **Thư mục Google Drive Desktop (Windows 11):**
   - Đặt `habits.json` trong thư mục Google Drive trên máy tính.
   - Trên Chrome/Edge máy tính, vào **Cài đặt → Chọn habits.json** (dùng File System Access API) để ứng dụng tự ghi đè trực tiếp vào file trong Drive.
3. **Xuất / Nhập JSON thủ công:** Dùng nút **Xuất file habits.json** / **Nhập file habits.json** bất cứ lúc nào.

---

## 5. Cài đặt & Khai báo MCP Server cho Antigravity

### Bước 1: Cài thư viện Python

```bash
cd mcp
python3 -m venv .venv

# Windows (PowerShell):
.\.venv\Scripts\Activate.ps1
# Linux / macOS:
# source .venv/bin/activate

pip install -r requirements.txt
```

Chạy kiểm thử nhanh:

```bash
python -m unittest discover -s . -v
```

### Bước 2: Khai báo trong cấu hình MCP (`mcp_config.json`)

Thay đường dẫn tuyệt đối theo máy của bạn (có thể trỏ `HABITS_FILE` sang thư mục Google Drive hoặc GitHub repo đã clone):

```json
{
  "mcpServers": {
    "habit-tracker": {
      "command": "C:/path/to/habit-tracker/mcp/.venv/Scripts/python.exe",
      "args": [
        "C:/path/to/habit-tracker/mcp/mcp_server.py"
      ],
      "env": {
        "HABITS_FILE": "C:/path/to/habit-tracker/data/habits.json"
      }
    }
  }
}
```

*(Trên macOS / Linux, đổi `command` thành `/path/to/habit-tracker/mcp/.venv/bin/python`.)*

### Danh sách 6 công cụ MCP sẵn có

| Công cụ | Mô tả |
| :--- | :--- |
| `get_today_status(target_date?)` | Xem toàn bộ thói quen, tiến độ, streak, lượt Skip còn lại và việc cần làm hôm nay |
| `add_habit(name, habit_type, ...)` | Thêm thói quen mới (`boolean`, `counter`, hoặc `quit`) kèm giờ nhắc |
| `add_todo(title, target_date?, time?)` | Thêm việc cần làm mới kèm giờ nhắc |
| `toggle_habit_progress(habit_id_or_name, delta?, set_value?)` | Cộng tiến độ hoặc đánh dấu hoàn thành thói quen |
| `reset_bad_habit(habit_id_or_name, note?)` | Reset đồng hồ đếm thời gian cho thói quen xấu (`quit`) |
| `use_skip(habit_id_or_name, target_date?)` | Dùng 1 lượt Skip bảo toàn chuỗi (kiểm tra giới hạn 3 lượt/tuần, tự reset 00:00 Thứ Hai) |
