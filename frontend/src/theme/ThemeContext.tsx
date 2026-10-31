import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { ReactNode } from "react";

export type ThemePref = "light" | "dark" | "system";

type Ctx = { pref: ThemePref; setPref: (p: ThemePref) => void };

const KEY = "theme";
const ThemeContext = createContext<Ctx | null>(null);

function read(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "light" || v === "dark" || v === "system") return v;
  } catch {
    /* bỏ qua */
  }
  return "system";
}

function apply(pref: ThemePref) {
  const dark =
    pref === "dark" ||
    (pref === "system" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [pref, setPrefState] = useState<ThemePref>(read);

  useEffect(() => {
    apply(pref);
    if (pref !== "system") return;
    // Chế độ "Hệ thống": tự đổi khi hệ điều hành đổi
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => apply("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [pref]);

  const setPref = useCallback((p: ThemePref) => {
    apply(p); // áp ngay, đồng bộ, để View Transition chụp được giao diện mới
    setPrefState(p);
    try {
      localStorage.setItem(KEY, p);
    } catch {
      /* bỏ qua */
    }
  }, []);

  return (
    <ThemeContext.Provider value={{ pref, setPref }}>
      {children}
    </ThemeContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme phải nằm trong ThemeProvider");
  return ctx;
}
