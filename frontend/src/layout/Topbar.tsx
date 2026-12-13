import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  LuBell,
  LuLogOut,
  LuPanelLeftClose,
  LuPanelLeftOpen,
  LuSearch,
  LuSettings,
} from "react-icons/lu";
import { getNotifications, markBankSyncSeen } from "../api/finance";
import type { AppNotification } from "../api/finance";
import { useAuth } from "../auth/AuthContext";
import ThemeToggle from "../components/ThemeToggle";
import Avatar from "../components/Avatar";
import { useToast } from "../components/toastContext";

type Props = { title: string; open: boolean; onToggle: () => void };

export default function Topbar({ title, open, onToggle }: Props) {
  const { user, logout } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [menu, setMenu] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifTab, setNotifTab] = useState<"transactions" | "reminders">(
    "transactions",
  );
  const [notifs, setNotifs] = useState<AppNotification[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const searchWrapRef = useRef<HTMLFormElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const seenIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let off = false;
    const load = () => {
      getNotifications()
        .then((list) => {
          if (off) return;
          setNotifs(list);
          const unseenBank = list.filter(
            (n) =>
              n.type === "bank_sync" &&
              n.unseen &&
              !seenIdsRef.current.has(n.id),
          );
          if (unseenBank.length > 0) {
            for (const item of unseenBank) {
              seenIdsRef.current.add(item.id);
              toast.info(`${item.title} (${item.message})`);
            }
            void markBankSyncSeen().catch(() => undefined);
            window.dispatchEvent(new Event("finance:changed"));
          }
        })
        .catch(() => {
          /* bỏ qua nếu lỗi mạng tạm thời */
        });
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    load();
    window.addEventListener("finance:changed", load);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      off = true;
      window.removeEventListener("finance:changed", load);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [toast]);

  useEffect(() => {
    const onShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
        requestAnimationFrame(() => searchRef.current?.focus());
      }
    };
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);

  useEffect(() => {
    if (!menu && !notifOpen && !searchOpen) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (ref.current && !ref.current.contains(target)) setMenu(false);
      if (notifRef.current && !notifRef.current.contains(target))
        setNotifOpen(false);
      if (
        searchOpen &&
        !search.trim() &&
        searchWrapRef.current &&
        !searchWrapRef.current.contains(target)
      ) {
        setSearchOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenu(false);
        setNotifOpen(false);
        if (searchOpen && !search.trim()) setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menu, notifOpen, searchOpen, search]);

  function onSearchSubmit(e: FormEvent) {
    e.preventDefault();
    const q = search.trim();
    nav(q ? `/transactions?q=${encodeURIComponent(q)}` : "/transactions");
  }

  async function onLogout() {
    setMenu(false);
    await logout();
    nav("/login", { replace: true });
  }

  const Toggle = open ? LuPanelLeftClose : LuPanelLeftOpen;

  return (
    <header className="topbar">
      <div className="top-left">
        <button
          type="button"
          className="icon-btn"
          onClick={onToggle}
          aria-label={open ? "Thu gọn thanh bên" : "Mở rộng thanh bên"}
          aria-expanded={open}
          aria-controls="sidebar"
          title={open ? "Thu gọn thanh bên" : "Mở rộng thanh bên"}
        >
          <Toggle size={19} />
        </button>
        <h1>{title}</h1>
      </div>

      <div className="top-right">
        <form
          ref={searchWrapRef}
          className={`top-search${searchOpen ? " open" : ""}`}
          onSubmit={onSearchSubmit}
        >
          {searchOpen ? (
            <>
              <LuSearch
                size={16}
                className="top-search-ico"
                aria-hidden="true"
              />
              <input
                ref={searchRef}
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm giao dịch..."
                aria-label="Tìm kiếm giao dịch nhanh"
                autoFocus
              />
            </>
          ) : (
            <button
              type="button"
              className="top-pill-btn"
              onClick={() => {
                setSearchOpen(true);
                requestAnimationFrame(() => searchRef.current?.focus());
              }}
              aria-label="Tìm kiếm giao dịch nhanh"
              title="Tìm giao dịch (Ctrl+K)"
            >
              <LuSearch size={17} />
            </button>
          )}
        </form>

        <div className="notif-wrap" ref={notifRef}>
          <button
            type="button"
            className="top-pill-btn notif-btn"
            onClick={() => setNotifOpen((o) => !o)}
            aria-haspopup="menu"
            aria-expanded={notifOpen}
            aria-label="Thông báo"
            title="Thông báo"
          >
            <LuBell size={17} />
            {notifs.length > 0 && (
              <span className="notif-badge">
                {notifs.length > 9 ? "9+" : notifs.length}
              </span>
            )}
          </button>

          {notifOpen && (() => {
            const txNotifs = notifs.filter((n) => n.type === "bank_sync");
            const reminderNotifs = notifs.filter((n) => n.type !== "bank_sync");
            const shownNotifs =
              notifTab === "transactions" ? txNotifs : reminderNotifs;
            return (
              <div className="menu notif-menu" role="menu">
                <div className="notif-head">
                  <strong>Thông báo</strong>
                  <span>{notifs.length} mục</span>
                </div>
                <div className="notif-tabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={notifTab === "transactions"}
                    className={`notif-tab${notifTab === "transactions" ? " on" : ""}`}
                    onClick={() => setNotifTab("transactions")}
                  >
                    Giao dịch <em>{txNotifs.length}</em>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={notifTab === "reminders"}
                    className={`notif-tab${notifTab === "reminders" ? " on" : ""}`}
                    onClick={() => setNotifTab("reminders")}
                  >
                    Nhắc nhở <em>{reminderNotifs.length}</em>
                  </button>
                </div>
                {shownNotifs.length === 0 ? (
                  <p className="notif-empty">
                    {notifTab === "transactions"
                      ? "Chưa có giao dịch tự động nào."
                      : "Không có nhắc nhở nào."}
                  </p>
                ) : (
                  <div className="notif-list">
                    {shownNotifs.slice(0, 5).map((n) => (
                      <Link
                        key={n.id}
                        to={n.link}
                        className="notif-item"
                        onClick={() => setNotifOpen(false)}
                      >
                        <span
                          className={`notif-dot ${n.severity}`}
                          aria-hidden="true"
                        />
                        <span className="notif-txt">
                          <strong>{n.title}</strong>
                          <small>{n.message}</small>
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
                <Link
                  to="/notifications"
                  className="notif-all"
                  onClick={() => setNotifOpen(false)}
                >
                  Xem tất cả thông báo
                </Link>
              </div>
            );
          })()}
        </div>

        <ThemeToggle />
        <div className="avatar-wrap" ref={ref}>
          <button
            type="button"
            className="avatar"
            onClick={() => setMenu((m) => !m)}
            aria-haspopup="menu"
            aria-expanded={menu}
            aria-label="Tài khoản"
          >
            <Avatar
              seed={user?.email ?? user?.fullName ?? ""}
              src={user?.avatarUrl}
            />
          </button>
          {menu && (
            <div className="menu" role="menu">
              <div className="menu-head">
                <span className="menu-ava">
                  <Avatar
                    seed={user?.email ?? user?.fullName ?? ""}
                    src={user?.avatarUrl}
                  />
                </span>
                <span className="menu-who">
                  <strong>{user?.fullName}</strong>
                  <small>{user?.email}</small>
                </span>
              </div>
              <div className="menu-list">
                <Link
                  to="/settings"
                  role="menuitem"
                  className="menu-item"
                  onClick={() => setMenu(false)}
                >
                  <LuSettings size={17} aria-hidden="true" /> Cài đặt
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item danger"
                  onClick={onLogout}
                >
                  <LuLogOut size={17} aria-hidden="true" /> Đăng xuất
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
