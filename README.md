# Smart Finance — Ứng dụng Quản lý Tài chính Cá nhân Thông minh

Ứng dụng web full-stack hỗ trợ quản lý thu chi cá nhân, theo dõi ví tiền, tự động ghi nhận giao dịch chi tiêu từ ngân hàng theo thời gian thực qua **GPMPay Webhook + SSE**, lập ngân sách, đặt mục tiêu tiết kiệm và phân tích/hỏi đáp bằng AI (**Google Gemini**).

---

## Tính năng chính

### 1. Quản lý Giao dịch & Ví tiền
- **Đa dạng ví (`Wallets`):** Quản lý nhiều nguồn tiền (tiền mặt, tài khoản ngân hàng, ví điện tử), theo dõi số dư theo thời gian thực và chuyển tiền nội bộ giữa các ví (`Transfers`).
- **Liên kết ví Ngân hàng (`Bank Sync`):** Cho phép gắn mã ngân hàng (MB, BIDV, VCB, TCB, ACB, TPB, OCB...) và số tài khoản vào ví `Ngân hàng`, kèm công tắc **`Tự động: BẬT / TẮT`** ngay trên từng thẻ ví để chủ động kiểm soát lúc nào tự động ghi nhận.
- **Giao dịch thu / chi (`Transactions`):** Thêm, sửa, xóa, lọc theo thời gian, danh mục, ví, từ khóa và xuất báo cáo Excel (`exceljs`).
- **Tự động phân loại 3 tầng (`Classifier`):** Gợi ý và tự động gán danh mục dựa trên: (1) thói quen người dùng đã học (`learned`), (2) bộ từ khóa tiếng Việt dựng sẵn (`rule`), và (3) Google Gemini (`llm`).

### 2. Tự động ghi nhận chi tiêu từ Ngân hàng (GPMPay Webhook + Realtime SSE)
- **Webhook bảo mật (`POST /api/webhooks/gpmpay`):** Tiếp nhận biến động số dư tiền ra (`transferType: "out"`) từ ngân hàng (VD: MB Bank qua GPMPay Open API), xác thực chữ ký **`HMAC-SHA256`** (`X-GPMPay-Signature` trên `rawBody`, chống replay 300s) hoặc `Authorization` header, hỗ trợ gói tin kiểm tra kết nối (`test: true`) và chống ghi trùng bằng `externalId`.
- **Cập nhật Realtime (Server-Sent Events):** Kết nối `GET /api/notifications/stream` đẩy sự kiện `bank_sync` ngay khi giao dịch vừa hoàn tất về trình duyệt — tự động cộng giao dịch, chạy hiệu ứng số tiền bay vào ô **Lịch tài chính (`CalFly`)**, cập nhật số dư ví, badge thông báo ở **Sidebar & Topbar**, và bật toast thông báo tức thì mà không cần tải lại trang.

### 3. Nhập liệu thông minh & Trợ lý AI
- **Trợ lý AI Chatbot (`ChatBotWidget`):** Chatbot tích hợp Google Gemini giúp hỏi đáp tình hình thu chi, ngân sách và hỗ trợ thao tác nhanh ngay trên giao diện.
- **Nhập giao dịch bằng giọng nói (`VoiceModal`):** Dùng Web Speech API (`vi-VN`) kết hợp bộ phân tích cú pháp nội bộ (`voiceParser.ts`) và Gemini AI để tự động tách số tiền, danh mục, ngày giao dịch, ví và ghi chú.
- **Quét ảnh hóa đơn (`Receipt Scanner`):** Nén ảnh bằng HTML5 Canvas (`toReceiptDataUrl`) và gửi qua Google Gemini Vision (`/api/classify/receipt`) để trích xuất tự động số tiền, ngày, cửa hàng và danh mục.

### 4. Ngân sách, Mục tiêu, Thông báo & Phân tích AI (`Insights`)
- **Ngân sách (`Budgets`):** Đặt hạn mức chi tiêu theo tháng cho từng danh mục, theo dõi tiến độ ngay trên Sidebar và cảnh báo khi sắp chạm hoặc vượt ngân sách.
- **Mục tiêu tiết kiệm (`Goals`):** Theo dõi tiến độ tích lũy theo hạn chót và số tiền cần góp mỗi tháng.
- **Thông báo tập trung (`Notifications`):** Tổng hợp cảnh báo ngân sách, mục tiêu, bất thường chi tiêu và thông báo giao dịch tự động từ ngân hàng (luôn ưu tiên hiển thị mới nhất lên đầu ở cả Topbar, Sidebar badge và trang Thông báo).
- **Gợi ý tiết kiệm & Phát hiện bất thường (`Anomaly Detection`):** Tính mức chi trung bình 3 tháng gần nhất, đề xuất mức cắt giảm hợp lý (5%–30%) và tích hợp Gemini AI phân tích chi tiêu bất thường.

### 5. Xác thực & Bảo mật
- Đăng ký / đăng nhập bằng Email & Mật khẩu (mã hóa `bcrypt`) hoặc **Google OAuth** (`google-auth-library`).
- Cơ chế **JWT Access Token + Refresh Token** lưu trong HTTP-only cookie, rate limiting (`@nestjs/throttler`) và kiểm tra biến môi trường khi khởi động (`validateEnv`).

---

## Công nghệ sử dụng

| Thành phần | Công nghệ |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, React Router 7, React Icons, ExcelJS, Web Speech API |
| **Backend** | NestJS, TypeScript, TypeORM, PostgreSQL (`pg`), Class Validator, RxJS (SSE) |
| **Xác thực** | JWT (`@nestjs/jwt`), `bcrypt`, `cookie-parser`, Google Auth Library |
| **Ngân hàng & Realtime** | GPMPay Open API Webhook (`HMAC-SHA256`), Server-Sent Events (`EventSource`), Cloudflare Tunnel (`cloudflared` khi test local) |
| **AI** | Google Gemini API (Chatbot, phân tích giọng nói, quét hóa đơn Vision, phân loại giao dịch, nhận xét tiết kiệm & bất thường) |

---

## Cấu trúc thư mục

```text
finance-management/
├── backend/                  # NestJS REST API (/api)
│   ├── src/
│   │   ├── auth/             # Đăng nhập, đăng ký, JWT, Google OAuth
│   │   ├── budgets/          # Quản lý ngân sách theo tháng
│   │   ├── categories/       # Danh mục thu/chi mặc định & cá nhân
│   │   ├── chatbot/          # Trợ lý AI Chatbot (Gemini)
│   │   ├── classifier/       # Phân loại giao dịch 3 tầng, parse text & quét hóa đơn
│   │   ├── common/           # Guards, decorators, GeminiService, helpers
│   │   ├── config/           # Kiểm tra biến môi trường
│   │   ├── goals/            # Mục tiêu tiết kiệm
│   │   ├── insights/         # Gợi ý tiết kiệm, cảnh báo bất thường & Gemini AI
│   │   ├── notifications/    # Thông báo tổng hợp & kênh SSE realtime (/stream)
│   │   ├── transactions/     # Giao dịch thu chi
│   │   ├── transfers/        # Chuyển khoản giữa các ví
│   │   ├── users/            # Thông tin người dùng
│   │   ├── wallets/          # Quản lý ví tiền & liên kết ngân hàng
│   │   └── webhooks/         # Nhận webhook GPMPay & xác thực HMAC-SHA256
│   ├── .env.example
│   └── package.json
├── frontend/                 # React + Vite SPA
│   ├── src/
│   │   ├── api/              # Giao tiếp API backend & token refresh
│   │   ├── components/       # Modals, biểu đồ, CalFx, ChatBotWidget, VoiceModal...
│   │   ├── layout/           # AppLayout (SSE listener), Sidebar (badge), Topbar
│   │   ├── pages/            # Overview, Transactions, Wallets, Budgets, Goals, Notifications...
│   │   └── utils/            # voiceParser, useSpeech, receiptImage, format
│   └── package.json
└── README.md
```

---

## Hướng dẫn cài đặt & chạy dự án

### Yêu cầu hệ thống
- **Node.js** >= 20
- **PostgreSQL** >= 14
- **npm**

### 1. Cấu hình & chạy Backend

```bash
cd backend
npm install
```

Tạo file `.env` từ mẫu `.env.example` và điền đầy đủ thông tin kết nối PostgreSQL, JWT secret (tối thiểu 32 ký tự, `JWT_ACCESS_SECRET` và `JWT_REFRESH_SECRET` phải khác nhau), Google Client ID, Gemini API key/model và `GPMPAY_WEBHOOK_SECRET` (nếu dùng webhook GPMPay):

```bash
cp .env.example .env
```

Tạo database `finance_db` trong PostgreSQL, sau đó khởi chạy server:

```bash
# Chế độ phát triển (watch)
npm run start:dev
```

Backend mặc định chạy tại `http://localhost:3000` với prefix `/api`.

### 2. Cấu hình & chạy Frontend

Mở terminal mới:

```bash
cd frontend
npm install
npm run dev
```

Frontend mặc định chạy tại `http://localhost:5173` (đã cấu hình proxy `/api` sang backend `localhost:3000`).

### 3. Test Webhook GPMPay trên máy local (tùy chọn)

1. Mở một terminal khác chạy **Cloudflare Tunnel** trỏ tới cổng backend:
   ```powershell
   cloudflared tunnel --url http://localhost:3000
   ```
2. Copy URL `https://...trycloudflare.com` vừa tạo, ghép thêm `/api/webhooks/gpmpay` rồi dán vào phần cấu hình Webhook trên **GPMPay** (chọn chế độ xác thực `HMAC signed`, Secret khớp với `GPMPAY_WEBHOOK_SECRET` trong `backend/.env`, loại giao dịch `Giao dịch ra (ghi nợ)`).
3. Vào trang **Ví** trên app, chỉnh sửa ví **Ngân hàng** để gắn mã ngân hàng + số tài khoản và bật **`Tự động: BẬT`**.

---

## Các lệnh kiểm tra & build

### Backend (`backend/`)
- `npm run build` — Build mã nguồn TypeScript ra `dist/`
- `npm run lint` — Kiểm tra code bằng `oxlint`
- `npm run format` — Format code bằng `prettier`
- `npm run test` — Chạy unit test với Jest
- `npm run test:e2e` — Chạy end-to-end test

### Frontend (`frontend/`)
- `npm run build` — Kiểm tra TypeScript (`tsc -b`) và build production bằng Vite
- `npm run lint` — Kiểm tra code bằng ESLint
- `npm run preview` — Xem trước bản build production
