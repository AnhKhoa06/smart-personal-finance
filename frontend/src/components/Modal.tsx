import { useEffect } from "react";
import type { ReactNode } from "react";
import { LuX } from "react-icons/lu";

type Props = { title: string; onClose: () => void; children: ReactNode };

export default function Modal({ title, onClose, children }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="pg-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="pg-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header className="pg-dialog-head">
          <h2>{title}</h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Đóng"
          >
            <LuX size={18} />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}
