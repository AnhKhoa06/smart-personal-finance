# Benchmark Quét Hóa Đơn (OpenRouter Free)

Thư mục này dùng để chạy thử nghiệm độc lập, so sánh độ chính xác và tốc độ giữa các model AI khi đọc ảnh hóa đơn (rõ nét, nhăn nheo, mờ, thiếu sáng, ảnh không phải hóa đơn...).

## 1. Chuẩn bị OpenRouter API Key (Miễn phí)
1. Đăng ký tài khoản tại https://openrouter.ai (không cần nạp tiền).
2. Vào mục **Keys** → tạo 1 API key.
3. Mở file `backend/.env` và thêm dòng:
   ```env
   OPENROUTER_API_KEY=sk-or-v1-...
   ```
   *(Nếu trong `backend/.env` đã có sẵn `GEMINI_API_KEY` và `GEMINI_MODEL`, script sẽ tự động chạy thêm model Gemini trực tiếp của bạn để đối chiếu chung).*

## 2. Chuẩn bị bộ ảnh test
1. Chép các ảnh hóa đơn (`.jpg`, `.jpeg`, `.png`, `.webp`) vào thư mục `backend/benchmark/images/`.
2. Mở file `backend/benchmark/ground_truth.json` và khai báo đáp án đúng cho từng ảnh:
   - `file`: tên file ảnh trong `images/`
   - `condition`: nhóm điều kiện ảnh (`clear`, `wrinkled`, `blurry`, `low_light`, `skewed`, `non_receipt`, ...)
   - `expected`: đáp án đúng (`recognized`, `type`, `amount`, `date`, `categoryName`). Nếu không muốn chấm `date` hoặc `categoryName` cho ảnh đó thì để `null`.

## 3. Chạy benchmark
Mở terminal tại thư mục `backend` và chạy:

```bash
node benchmark/run.mjs
```

### Tùy chọn thêm
- Chọn danh sách model cụ thể trên OpenRouter:
  ```bash
  node benchmark/run.mjs --models=nvidia/nemotron-3.5-super-vl:free,openrouter/free
  ```
- Chỉnh thời gian nghỉ giữa các request (mặc định `3500` ms để tránh bị giới hạn tốc độ gói free):
  ```bash
  node benchmark/run.mjs --delay=5000
  ```
- Chỉ chạy OpenRouter, bỏ qua Gemini trực tiếp trong `.env`:
  ```bash
  node benchmark/run.mjs --no-gemini
  ```

## 4. Xem kết quả
Sau khi chạy xong, script tạo ra 2 file trong `backend/benchmark/`:
- `results.md`: Bảng tổng hợp tỷ lệ đúng theo từng model và theo từng điều kiện ảnh (tiện copy vào báo cáo).
- `results.csv`: Bảng chi tiết từng ảnh để mở bằng Excel.
