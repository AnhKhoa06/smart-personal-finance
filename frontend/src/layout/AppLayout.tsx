import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import ChatBotWidget from "../components/ChatBotWidget";
import QuickAddFab from "../components/QuickAddFab";
import "./layout.css";

const titles: Record<string, string> = {
  "/": "Tổng quan",
  "/wallets": "Ví",
  "/transactions": "Giao dịch",
  "/categories": "Danh mục",
  "/budgets": "Ngân sách",
  "/goals": "Mục tiêu",
  "/notifications": "Thông báo",
  "/admin": "Quản trị",
  "/settings": "Cài đặt",
};

const KEY = "sidebar-open";
const isNarrow = () => window.matchMedia("(max-width: 900px)").matches;

export default function AppLayout() {
  const { pathname } = useLocation();
  // Mặc định mở. Màn hình hẹp thì mặc định đóng.
  const [open, setOpen] = useState(() => {
    if (isNarrow()) return false;
    try {
      return localStorage.getItem(KEY) !== "0";
    } catch {
      return true;
    }
  });

  function toggle() {
    setOpen((o) => {
      const next = !o;
      if (!isNarrow()) {
        try {
          localStorage.setItem(KEY, next ? "1" : "0");
        } catch {
          /* bỏ qua */
        }
      }
      return next;
    });
  }

  const closeIfNarrow = () => {
    if (isNarrow()) setOpen(false);
  };

  return (
    <div className={`app ${open ? "" : "closed"}`}>
      <Sidebar onNavigate={closeIfNarrow} />
      <div className="app-main">
        <Topbar title={titles[pathname] ?? ""} open={open} onToggle={toggle} />
        <main className="content">
          <Outlet />
        </main>
      </div>
      {open && <div className="scrim" onClick={closeIfNarrow} />}
      <ChatBotWidget />
      <QuickAddFab
        onSaved={(s) =>
          window.dispatchEvent(
            new CustomEvent("finance:changed", { detail: { saved: [s] } }),
          )
        }
      />
    </div>
  );
}
