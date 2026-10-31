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

export default function ThemeToggle() {
  const { pref, setPref } = useTheme();

  // Nhóm radio đúng chuẩn: Tab chỉ vào nút đang chọn, mũi tên để đổi giữa các nút.
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const forward = e.key === "ArrowRight" || e.key === "ArrowDown";
    const backward = e.key === "ArrowLeft" || e.key === "ArrowUp";
    if (!forward && !backward) return;

    const current = options.findIndex((o) => o.value === pref);
    const next =
      (current + (forward ? 1 : -1) + options.length) % options.length;
    e.preventDefault();
    themeReveal(e.currentTarget, () => setPref(options[next].value));
    e.currentTarget
      .querySelectorAll<HTMLButtonElement>("button")
      [next]?.focus();
  }

  return (
    <div
      className="seg"
      role="radiogroup"
      aria-label="Giao diện"
      onKeyDown={onKeyDown}
    >
      {options.map((o) => {
        const checked = pref === o.value;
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
            onClick={(e) =>
              themeReveal(e.currentTarget, () => setPref(o.value))
            }
          >
            <o.icon size={16} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
