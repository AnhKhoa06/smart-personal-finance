const MAX_SIDE = 1400;
const MAX_CHARS = 1_600_000;
const MAX_BYTES = 25 * 1024 * 1024;

type Drawable = {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
};

/** Đọc ảnh an toàn trên cả iOS 15 Safari (ưu tiên HTMLImageElement để giữ đúng chiều EXIF từ camera). */
async function loadDrawable(file: File): Promise<Drawable> {
  const objUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("img-load-failed"));
      el.src = objUrl;
    });
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (width > 0 && height > 0) {
      return {
        source: img,
        width,
        height,
        cleanup: () => URL.revokeObjectURL(objUrl),
      };
    }
    URL.revokeObjectURL(objUrl);
  } catch {
    URL.revokeObjectURL(objUrl);
  }

  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file);
      return {
        source: bmp,
        width: bmp.width,
        height: bmp.height,
        cleanup: () => bmp.close(),
      };
    } catch {
      /* rơi xuống báo lỗi chung */
    }
  }

  throw new Error("Không đọc được ảnh này, hãy thử chụp lại rõ hơn");
}

/** Thu nhỏ ảnh hóa đơn về cạnh dài tối đa 1400px, xuất JPEG để gửi nhanh và nhẹ. */
export async function toReceiptDataUrl(file: File): Promise<string> {
  // Một số trình duyệt mobile trả file.type rỗng khi chụp trực tiếp từ camera
  if (file.type && !file.type.startsWith("image/")) {
    throw new Error("Hãy chọn một file ảnh");
  }
  if (file.size > MAX_BYTES) throw new Error("Ảnh lớn quá 25MB");

  const drawable = await loadDrawable(file);
  try {
    const scale = Math.min(
      1,
      MAX_SIDE / Math.max(drawable.width, drawable.height),
    );
    const w = Math.max(1, Math.round(drawable.width * scale));
    const h = Math.max(1, Math.round(drawable.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Trình duyệt không hỗ trợ xử lý ảnh");
    }

    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(drawable.source, 0, 0, w, h);

    for (const q of [0.82, 0.68, 0.55]) {
      const url = canvas.toDataURL("image/jpeg", q);
      if (url.length <= MAX_CHARS) return url;
    }
    throw new Error(
      "Ảnh quá lớn, hãy chụp gần hóa đơn hơn hoặc chọn ảnh khác",
    );
  } finally {
    drawable.cleanup();
  }
}
