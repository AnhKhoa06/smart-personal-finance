const MAX_CHARS = 80_000;

/** Cắt vuông ở giữa, thu về 256x256, xuất JPEG (giảm chất lượng dần nếu còn quá nặng). */
export async function toAvatarDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Hãy chọn một file ảnh");
  if (file.size > 10 * 1024 * 1024) throw new Error("Ảnh lớn quá 10MB");

  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    throw new Error("Không đọc được ảnh này, hãy thử ảnh khác");
  }

  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Trình duyệt không hỗ trợ xử lý ảnh");

  const side = Math.min(bmp.width, bmp.height);
  ctx.fillStyle = "#fff"; // ảnh PNG trong suốt thì nền trắng
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(
    bmp,
    (bmp.width - side) / 2,
    (bmp.height - side) / 2,
    side,
    side,
    0,
    0,
    size,
    size,
  );
  bmp.close();

  for (const q of [0.85, 0.7, 0.55]) {
    const url = canvas.toDataURL("image/jpeg", q);
    if (url.length <= MAX_CHARS) return url;
  }
  throw new Error("Ảnh quá phức tạp, hãy chọn ảnh khác");
}
