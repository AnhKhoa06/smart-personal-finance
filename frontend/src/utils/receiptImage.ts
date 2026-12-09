const MAX_SIDE = 1400;
const MAX_CHARS = 1_600_000;

/** Thu nhỏ ảnh hóa đơn về cạnh dài tối đa 1400px, xuất JPEG để gửi nhanh và nhẹ. */
export async function toReceiptDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Hãy chọn một file ảnh");
  if (file.size > 15 * 1024 * 1024) throw new Error("Ảnh lớn quá 15MB");

  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    throw new Error("Không đọc được ảnh này, hãy thử ảnh khác");
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale));
  const h = Math.max(1, Math.round(bmp.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bmp.close();
    throw new Error("Trình duyệt không hỗ trợ xử lý ảnh");
  }

  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();

  for (const q of [0.82, 0.68, 0.55]) {
    const url = canvas.toDataURL("image/jpeg", q);
    if (url.length <= MAX_CHARS) return url;
  }
  throw new Error("Ảnh quá lớn, hãy chụp gần hóa đơn hơn hoặc chọn ảnh khác");
}
