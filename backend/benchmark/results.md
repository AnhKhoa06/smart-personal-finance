# Kết quả Benchmark Quét Hóa Đơn

## 1. Tổng hợp theo Model

| Model | Đúng số tiền | Đúng nhận diện | Đúng loại | Đúng ngày | Đúng danh mục | JSON hợp lệ | Độ trễ TB |
| --- | --- | --- | --- | --- | --- | --- | --- |
| nvidia/nemotron-3.5-super-vl:free | 20% (1/5) | 20% (1/5) | 20% (1/5) | 100% (1/1) | 100% (1/1) | 20% (1/5) | 3370 ms |
| nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free | 60% (3/5) | 80% (4/5) | 80% (4/5) | 50% (1/2) | 100% (4/4) | 80% (4/5) | 3274 ms |
| openrouter/free | 40% (2/5) | 40% (2/5) | 40% (2/5) | 100% (2/2) | 100% (2/2) | 40% (2/5) | 3300 ms |
| groq:qwen/qwen3.8-27b | 80% (4/5) | 100% (5/5) | 100% (5/5) | 67% (2/3) | 100% (5/5) | 100% (5/5) | 10232 ms |
| gemini-direct:gemini-3.5-flash-lite | 100% (5/5) | 100% (5/5) | 100% (5/5) | 100% (3/3) | 100% (5/5) | 100% (5/5) | 1299 ms |

## 2. Độ chính xác số tiền theo Điều kiện ảnh

| Điều kiện | nvidia/nemotron-3.5-super-vl:free | nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free | openrouter/free | groq:qwen/qwen3.8-27b | gemini-direct:gemini-3.5-flash-lite |
| --- | --- | --- | --- | --- | --- |
| clear | 100% (1/1) | 100% (1/1) | 100% (1/1) | 100% (1/1) | 100% (1/1) |
| blurry | 0% (0/1) | 100% (1/1) | 0% (0/1) | 100% (1/1) | 100% (1/1) |
| wrinkled | 0% (0/1) | 0% (0/1) | 100% (1/1) | 0% (0/1) | 100% (1/1) |
| stamped | 0% (0/1) | 100% (1/1) | 0% (0/1) | 100% (1/1) | 100% (1/1) |
| handwritten | 0% (0/1) | 0% (0/1) | 0% (0/1) | 100% (1/1) | 100% (1/1) |
