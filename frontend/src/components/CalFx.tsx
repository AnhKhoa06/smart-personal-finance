import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { TxType } from "../api/finance";
import "./CalFx.css";

/** 50000 -> ["50", "k"], 1500000 -> ["1.5", "M"] */
export function splitShort(n: number): [string, string] {
  if (n >= 1_000_000) return [String(Number((n / 1_000_000).toFixed(1))), "M"];
  if (n >= 1000) return [String(Math.round(n / 1000)), "k"];
  return [String(n), "đ"];
}

type FlyProps = {
  target: DOMRect; // vị trí ô ngày
  amount: number;
  type: TxType;
  onLand: () => void; // hai mảnh chạm vào ô
  onDone: () => void; // kết thúc
};

export function CalFly({ target, amount, type, onLand, onDone }: FlyProps) {
  const chip = useRef<HTMLDivElement>(null);
  const bg = useRef<HTMLSpanElement>(null);
  const a = useRef<HTMLSpanElement>(null);
  const b = useRef<HTMLSpanElement>(null);
  const cb = useRef({ onLand, onDone });
  useEffect(() => {
    cb.current = { onLand, onDone };
  });

  const [num, unit] = splitShort(amount);
  const sign = type === "expense" ? "−" : "+";
  const tx = target.left + target.width / 2;
  const ty = target.top + target.height * 0.74; // chỗ chữ nhỏ trong ô
  const dy = target.bottom + 16 - ty; // xuất phát bên dưới ô

  useEffect(() => {
    const FLY = 380;
    const SPLIT = 220;
    const fill = "forwards" as const;
    const anims = [
      chip.current!.animate(
        [
          {
            transform: `translate(-6px, ${dy + 8}px) scale(.85)`,
            opacity: 0,
            offset: 0,
          },
          {
            transform: `translate(-16px, ${dy}px) scale(1)`,
            opacity: 1,
            offset: 0.25,
          },
          {
            transform: `translate(-16px, ${dy}px) scale(1)`,
            opacity: 1,
            offset: 0.32,
          },
          { transform: "translate(0, 0) scale(1)", opacity: 1, offset: 1 },
        ],
        { duration: FLY, easing: "cubic-bezier(0.5, 0, 0.1, 1)", fill },
      ),
      bg.current!.animate([{ opacity: 1 }, { opacity: 0 }], {
        delay: FLY,
        duration: 100,
        fill,
      }),
      a.current!.animate(
        [
          { transform: "translateX(0)", opacity: 1 },
          { transform: "translateX(-8px)", opacity: 1, offset: 0.35 },
          { transform: "translateX(3px) scale(.5)", opacity: 0 },
        ],
        {
          delay: FLY,
          duration: SPLIT,
          easing: "cubic-bezier(0.4, 0, 0.2, 1)",
          fill,
        },
      ),
      b.current!.animate(
        [
          { transform: "translateX(0)", opacity: 1 },
          { transform: "translateX(8px)", opacity: 1, offset: 0.35 },
          { transform: "translateX(-3px) scale(.5)", opacity: 0 },
        ],
        {
          delay: FLY,
          duration: SPLIT,
          easing: "cubic-bezier(0.4, 0, 0.2, 1)",
          fill,
        },
      ),
    ];
    const t1 = setTimeout(() => cb.current.onLand(), FLY + SPLIT * 0.6);
    const t2 = setTimeout(() => cb.current.onDone(), FLY + SPLIT + 20);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      anims.forEach((x) => x.cancel());
    };
  }, [dy]);

  return createPortal(
    <div
      className={`cfx ${type}`}
      style={{ left: tx, top: ty }}
      aria-hidden="true"
    >
      <div className="cfx-chip" ref={chip}>
        <span className="cfx-bg" ref={bg} />
        <span className="cfx-t" ref={a}>
          {sign}
          {num}
        </span>
        <span className="cfx-t" ref={b}>
          {unit}
        </span>
      </div>
    </div>,
    document.body,
  );
}

/** Số nhỏ trong ô lịch: khi `count` bật, giá trị đổi sẽ đếm nhảy lên. */
export function CalAmt({
  value,
  count,
  format,
}: {
  value: number;
  count: boolean;
  format: (n: number) => string;
}) {
  const [shown, setShown] = useState(value);
  const last = useRef(value);

  useEffect(() => {
    if (!count || last.current === value) {
      last.current = value;
      setShown(value);
      return;
    }
    const from = last.current;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / 500);
      const cur = from + (value - from) * (1 - Math.pow(1 - p, 3));
      last.current = cur;
      setShown(cur);
      if (p < 1) raf = requestAnimationFrame(tick);
      else last.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, count]);

  const n = Math.round(shown);
  return <>{n > 0 ? format(n) : ""}</>;
}
