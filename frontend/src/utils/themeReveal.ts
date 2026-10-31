import { flushSync } from "react-dom";

type VT = { ready: Promise<void> };
type Doc = Document & { startViewTransition?: (cb: () => void) => VT };

const POINTS = 72; // số điểm trên mép loang
const FRAMES = 48; // số khung hình nội suy
const DURATION = 900; // ms

const easeInOut = (p: number) =>
  p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;

/** Tạo các keyframe clip-path có mép loang ngẫu nhiên, mượt. */
function blobFrames(x: number, y: number, maxR: number) {
  // Mỗi lần bấm một "hạt giống" khác nhau
  const rnd = () => Math.random() * Math.PI * 2;
  const waves = [
    { k: 2, a: 0.45, ph: rnd(), sp: 1.4 },
    { k: 3, a: 0.35, ph: rnd(), sp: -1.9 },
    { k: 5, a: 0.28, ph: rnd(), sp: 2.3 },
    { k: 8, a: 0.16, ph: rnd(), sp: -3.1 },
    { k: 13, a: 0.08, ph: rnd(), sp: 4.0 },
  ];
  const total = waves.reduce((s, w) => s + w.a, 0);
  const R = maxR * 1.08; // bán kính cuối, dư một chút để phủ kín góc

  const frames: Keyframe[] = [];
  for (let f = 0; f <= FRAMES; f++) {
    const t = f / FRAMES;
    const r = R * easeInOut(t);
    // Độ lệch lớn ở giữa, về 0 ở đầu và cuối
    const amp = 0.3 * Math.pow(Math.sin(Math.PI * t), 0.8);
    const pts: string[] = [];
    for (let i = 0; i < POINTS; i++) {
      const th = (i / POINTS) * Math.PI * 2;
      let n = 0;
      for (const w of waves)
        n += w.a * Math.sin(w.k * th + w.ph + w.sp * t * 2);
      const rr = Math.max(0, r * (1 + (amp * n) / total));
      pts.push(
        `${(x + rr * Math.cos(th)).toFixed(1)}px ${(y + rr * Math.sin(th)).toFixed(1)}px`,
      );
    }
    frames.push({ clipPath: `polygon(${pts.join(",")})`, offset: t });
  }
  return frames;
}

/** Đổi theme với hiệu ứng loang mực tự nhiên xuất phát từ nút `origin`. */
export function themeReveal(origin: HTMLElement, change: () => void) {
  const doc = document as Doc;
  if (!doc.startViewTransition) {
    change();
    return;
  }

  const r = origin.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  const maxR = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  );

  const t = doc.startViewTransition(() => {
    flushSync(change);
  });

  void t.ready.then(() => {
    document.documentElement.animate(blobFrames(x, y, maxR), {
      duration: DURATION,
      easing: "linear", // easing đã tính sẵn trong từng khung
      pseudoElement: "::view-transition-new(root)",
    });
  });
}
