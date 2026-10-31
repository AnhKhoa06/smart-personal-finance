import { useCallback, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { LuCheck, LuInfo, LuX } from "react-icons/lu";
import { ToastContext } from "./toastContext";
import type { ToastApi, ToastKind } from "./toastContext";
import "./toast.css";

type Item = {
  id: number;
  kind: ToastKind;
  title: string;
  message: string;
  duration: number;
  leaving: boolean;
};

const TITLES: Record<ToastKind, string> = {
  success: "Thành công",
  error: "Không thành công",
  info: "Thông báo",
  warning: "Lưu ý",
};
const DURATION: Record<ToastKind, number> = {
  success: 1000,
  info: 1800,
  warning: 1800,
  error: 1800,
};
const MAX = 4;

function Icon({ kind }: { kind: ToastKind }) {
  if (kind === "success") return <LuCheck size={16} strokeWidth={3} />;
  if (kind === "error") return <LuX size={16} strokeWidth={3} />;
  if (kind === "info") return <LuInfo size={16} strokeWidth={2.5} />;
  return <b aria-hidden="true">!</b>;
}

export default function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setItems((list) =>
      list.map((t) => (t.id === id ? { ...t, leaving: true } : t)),
    );
    setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), 300);
  }, []);

  const push = useCallback(
    (kind: ToastKind, message: string, title?: string) => {
      const item: Item = {
        id: nextId.current++,
        kind,
        message,
        title: title ?? TITLES[kind],
        duration: DURATION[kind],
        leaving: false,
      };
      setItems((list) => [...list, item].slice(-MAX));
    },
    [],
  );

  const api = useMemo<ToastApi>(
    () => ({
      success: (m, t) => push("success", m, t),
      error: (m, t) => push("error", m, t),
      info: (m, t) => push("info", m, t),
      warning: (m, t) => push("warning", m, t),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-stack" aria-live="polite">
        {items.map((t) => (
          <div
            key={t.id}
            className={`toast ${t.kind}${t.leaving ? " leaving" : ""}`}
            role={t.kind === "error" ? "alert" : "status"}
          >
            <span className="toast-ico">
              <Icon kind={t.kind} />
            </span>
            <div className="toast-body">
              <strong>{t.title}</strong>
              <p>{t.message}</p>
            </div>
            <button
              type="button"
              className="toast-x"
              aria-label="Đóng thông báo"
              onClick={() => dismiss(t.id)}
            >
              <LuX size={16} />
            </button>
            <span
              className="toast-bar"
              style={{ animationDuration: `${t.duration}ms` }}
              onAnimationEnd={() => dismiss(t.id)}
            />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
