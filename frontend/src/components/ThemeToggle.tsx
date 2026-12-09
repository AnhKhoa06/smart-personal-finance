import { useEffect, useRef, useState } from "react";
import type { IconType } from "react-icons";
import type { KeyboardEvent } from "react";
import { LuMonitor, LuMoon, LuSun } from "react-icons/lu";
import { useTheme } from "../theme/ThemeContext";
import type { ThemePref } from "../theme/ThemeContext";
import { themeReveal } from "../utils/themeReveal";

const options: { value: ThemePref; label: string; icon: IconType }[] = [
  { value: "light", label: "Giao diện sáng", icon: LuSun },
  { value: "dark", label: "Giao diện tối", icon: LuMoon },
  { value: "system", label: "Theo hệ thống", icon: LuMonitor },
];

// Mỗi nút rộng 30px, cách nhau 2px: ô nền trượt đúng 32px cho mỗi bước.
const STEP = 32;
// Chờ ô trượt chạy xong phần lớn rồi mới bắt đầu vòng loang màu.
const SLIDE_MS = 180;

export default function ThemeToggle() {
  const { pref, setPref } = useTheme();
  // Vị trí ô trượt đổi ngay khi bấm, còn giao diện thật đổi sau một nhịp
  const [pending, setPending] = useState<ThemePref | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const active = pending ?? pref;
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === active),
  );

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function choose(value: ThemePref, el: HTMLElement) {
    if (value === active) return;
    setPending(value);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(
      () =>
        themeReveal(el, () => {
          setPref(value);
          setPending(null);
        }),
      SLIDE_MS,
    );
  }

  // Nhóm radio đúng chuẩn: Tab chỉ vào nút đang chọn, mũi tên để đổi giữa các nút.
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const forward = e.key === "ArrowRight" || e.key === "ArrowDown";
    const backward = e.key === "ArrowLeft" || e.key === "ArrowUp";
    if (!forward && !backward) return;

    const group = e.currentTarget;
    const next = (index + (forward ? 1 : -1) + options.length) % options.length;
    e.preventDefault();
    choose(options[next].value, group);
    group.querySelectorAll<HTMLButtonElement>("button")[next]?.focus();
  }

  return (
    <div
      className="seg"
      role="radiogroup"
      aria-label="Giao diện"
      onKeyDown={onKeyDown}
    >
      <i
        className="seg-thumb"
        aria-hidden="true"
        style={{ transform: `translateX(${index * STEP}px)` }}
      />
      {options.map((o) => {
        const checked = active === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={o.label}
            title={o.label}
            tabIndex={checked ? 0 : -1}
            className={checked ? "on" : ""}
            onClick={(e) => choose(o.value, e.currentTarget)}
          >
            <o.icon size={16} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
