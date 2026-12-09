# Finance Management — Ứng dụng Quản lý Tài chính Cá nhân Thông minh

Ứng dụng web full-stack hỗ trợ quản lý thu chi cá nhân, theo dõi ví tiền, lập ngân sách, đặt mục tiêu tiết kiệm và phân tích thói quen chi tiêu bằng AI (Google Gemini).

---

## Tính năng chính

### 1. Quản lý Giao dịch & Ví tiền
- **Đa dạng ví (`Wallets`):** Quản lý nhiều nguồn tiền (tiền mặt, tài khoản ngân hàng, ví điện tử), theo dõi số dư theo thời gian thực và chuyển tiền nội bộ giữa các ví (`Transfers`).
- **Giao dịch thu / chi (`Transactions`):** Thêm, sửa, xóa, lọc theo thời gian, danh mục, ví, từ khóa và xuất báo cáo Excel (`exceljs`).
- **Tự động phân loại (`Classifier`):** Gợi ý và tự động gán danh mục dựa trên nội dung mô tả giao dịch.

### 2. Nhập liệu thông minh (AI & Giọng nói)
- **Nhập giao dịch bằng giọng nói (`VoiceModal`):** Nhận diện giọng nói tiếng Việt trực tiếp trên trình duyệt kết hợp bộ phân tích cú pháp nội bộ và Gemini AI để tự động tách số tiền, danh mục, ngày giao dịch, ví và ghi chú.
- **Quét hóa đơn (`Receipt Scanner`):** Hỗ trợ trích xuất thông tin giao dịch từ hình ảnh hóa đơn.

### 3. Ngân sách, Mục tiêu & Phân tích AI (`Insights`)
- **Ngân sách (`Budgets`):** Đặt hạn mức chi tiêu theo tháng cho từng danh mục, cảnh báo khi sắp chạm hoặc vượt ngân sách (`Notifications`).
- **Mục tiêu tiết kiệm (`Goals`):** Theo dõi tiến độ tích lũy theo hạn chót và số tiền cần góp mỗi tháng.
- **Gợi ý tiết kiệm & Dự báo cuối tháng:** Tính mức chi trung bình 3 tháng gần nhất, đề xuất mức cắt giảm hợp lý (5%–30%) để đạt mục tiêu, đồng thời tích hợp Gemini AI phân tích thói quen chi tiêu và phát hiện giao dịch bất thường (`Anomaly Detection`).

### 4. Xác thực & Bảo mật
- Đăng ký / đăng nhập bằng Email & Mật khẩu (mã hóa `bcrypt`) hoặc **Google OAuth** (`google-auth-library`).
- Cơ chế **JWT Access Token + Refresh Token** lưu trong HTTP-only cookie, kết hợp rate limiting (`@nestjs/throttler`) và kiểm tra biến môi trường khi khởi động.

---

## Công nghệ sử dụng

| Thành phần | Công nghệ |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, React Router 7, React Icons, ExcelJS |
| **Backend** | NestJS 12, TypeScript, TypeORM, PostgreSQL (`pg`), Class Validator |
| **Xác thực** | JWT (`@nestjs/jwt`), `bcrypt`, `cookie-parser`, Google Auth Library |
| **AI** | Google Gemini API (phân tích câu nói, quét hóa đơn, nhận xét tiết kiệm & bất thường) |

---

## Cấu trúc thư mục

```text
finance-management/
├── backend/                  # NestJS REST API (/api)
│   ├── src/
│   │   ├── auth/             # Đăng nhập, đăng ký, JWT, Google OAuth
│   │   ├── budgets/          # Quản lý ngân sách theo tháng
│   │   ├── categories/       # Danh mục thu/chi mặc định & cá nhân
│   │   ├── classifier/       # Phân loại giao dịch tự động
│   │   ├── common/           # Guards, decorators, filters dùng chung
│   │   ├── config/           # Kiểm tra biến môi trường
│   │   ├── goals/            # Mục tiêu tiết kiệm
│   │   ├── insights/         # Gợi ý tiết kiệm, cảnh báo bất thường & Gemini AI
│   │   ├── notifications/    # Thông báo vượt ngân sách / nhắc nhở
│   │   ├── transactions/     # Giao dịch thu chi
│   │   ├── transfers/        # Chuyển khoản giữa các ví
│   │   ├── users/            # Thông tin người dùng
│   │   └── wallets/          # Quản lý ví tiền
│   ├── .env.example
│   └── package.json
├── frontend/                 # React + Vite SPA
│   ├── src/
│   │   ├── api/              # Giao tiếp API backend
│   │   ├── components/       # Modals, biểu đồ, điều hướng, VoiceModal, SavingsTips...
│   │   ├── pages/            # Overview, Transactions, Wallets, Budgets, Goals, Settings...
│   │   └── utils/            # Bộ tách câu tiếng Việt (voiceParser), format tiền/ngày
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

Tạo file `.env` từ mẫu `.env.example` và điền đầy đủ thông tin kết nối PostgreSQL, JWT secret (tối thiểu 32 ký tự, `JWT_ACCESS_SECRET` và `JWT_REFRESH_SECRET` phải khác nhau), Google Client ID và Gemini API key/model:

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
```

Cấu hình file `.env` trong thư mục `frontend/` (nếu cần trỏ tới địa chỉ API hoặc Google Client ID) và khởi chạy:

```bash
npm run dev
```

Frontend mặc định chạy tại `http://localhost:5173`.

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
