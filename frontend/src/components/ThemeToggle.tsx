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

// Mỗi nút rộng 30px, cách nhau 2px: ô nền nhảy đúng 32px cho mỗi bước.
const STEP = 32;

export default function ThemeToggle() {
  const { pref, setPref } = useTheme();
  const active = pref;
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === active),
  );

  function choose(value: ThemePref, el: HTMLElement) {
    if (value === active) return;
    themeReveal(el, () => setPref(value));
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
