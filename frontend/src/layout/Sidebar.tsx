import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  LuArrowLeftRight,
  LuBell,
  LuLayoutDashboard,
  LuPiggyBank,
  LuShieldCheck,
  LuTag,
  LuTarget,
  LuWallet,
} from "react-icons/lu";
import type { IconType } from "react-icons";
import { useAuth } from "../auth/AuthContext";
import Logo from "../components/Logo";
import Avatar from "../components/Avatar";
import "./sidebar-nav.css";

type Item = { to: string; label: string; icon: IconType; end?: boolean };
type Group = { title?: string; items: Item[] };

const GROUPS: Group[] = [
  {
    items: [
      { to: "/", label: "Tổng quan", icon: LuLayoutDashboard, end: true },
    ],
  },
  {
    title: "Quản lý",
    items: [
      { to: "/wallets", label: "Ví", icon: LuWallet },
      { to: "/transactions", label: "Giao dịch", icon: LuArrowLeftRight },
      { to: "/categories", label: "Danh mục", icon: LuTag },
    ],
  },
  {
    title: "Theo dõi",
    items: [
      { to: "/budgets", label: "Ngân sách", icon: LuPiggyBank },
      { to: "/goals", label: "Mục tiêu", icon: LuTarget },
      { to: "/notifications", label: "Thông báo", icon: LuBell },
    ],
  },
];

const ADMIN_GROUP: Group = {
  title: "Hệ thống",
  items: [{ to: "/admin", label: "Quản trị", icon: LuShieldCheck }],
};

const matches = (it: Item, path: string) =>
  it.end ? path === it.to : path === it.to || path.startsWith(it.to + "/");

export default function Sidebar({ onNavigate }: { onNavigate: () => void }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const isAdmin = user?.role === "admin";

  const groups = useMemo(
    () => (isAdmin ? [...GROUPS, ADMIN_GROUP] : GROUPS),
    [isAdmin],
  );
  const active =
    groups.flatMap((g) => g.items).find((it) => matches(it, pathname))?.to ??
    null;

  const pillRef = useRef<HTMLSpanElement>(null);
  const ghostRef = useRef<HTMLSpanElement>(null);
  const itemRefs = useRef(new Map<string, HTMLAnchorElement>());
  const [ready, setReady] = useState(false);

  // Đặt ô trượt đúng vị trí mục đang chọn. Chưa "ready" thì không có chuyển động,
  // để lần đầu vào trang ô nằm sẵn đúng chỗ chứ không bay từ trên xuống.
  useLayoutEffect(() => {
    const pill = pillRef.current;
    if (!pill) return;
    const el = active ? itemRefs.current.get(active) : undefined;
    if (!el) {
      pill.style.opacity = "0";
      return;
    }
    pill.style.opacity = "1";
    pill.style.height = `${el.offsetHeight}px`;
    pill.style.transform = `translateY(${el.offsetTop}px)`;
  }, [active, groups]);

  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

  function hover(el: HTMLElement) {
    const ghost = ghostRef.current;
    if (!ghost) return;
    const wasHidden = ghost.style.opacity !== "1";
    // Đang ẩn thì nhảy thẳng tới mục, không bay từ chỗ cũ sang
    if (wasHidden) ghost.style.transition = "none";
    ghost.style.height = `${el.offsetHeight}px`;
    ghost.style.transform = `translateY(${el.offsetTop}px)`;
    if (wasHidden) {
      void ghost.offsetWidth;
      ghost.style.transition = "";
    }
    ghost.style.opacity = "1";
  }

  function unhover() {
    if (ghostRef.current) ghostRef.current.style.opacity = "0";
  }

  return (
    <aside className="sidebar" id="sidebar" aria-label="Điều hướng chính">
      <div className="sidebar-in">
        <div className="side-brand">
          <span className="side-mark">
            <Logo />
          </span>
          <span className="side-brand-text">Smart Finance</span>
        </div>

        <nav
          className={`sb-nav${ready ? " ready" : ""}`}
          onMouseLeave={unhover}
        >
          <span ref={ghostRef} className="sb-ghost" aria-hidden="true" />
          <span ref={pillRef} className="sb-pill" aria-hidden="true" />

          {groups.map((g, gi) => (
            <div className="sb-group" key={g.title ?? gi}>
              {g.title && (
                <p className="sb-cap">
                  <span>{g.title}</span>
                </p>
              )}
              {g.items.map((it) => (
                <Link
                  key={it.to}
                  to={it.to}
                  ref={(el) => {
                    if (el) itemRefs.current.set(it.to, el);
                    else itemRefs.current.delete(it.to);
                  }}
                  className={`sb-item${active === it.to ? " active" : ""}`}
                  aria-current={active === it.to ? "page" : undefined}
                  title={it.label}
                  onClick={onNavigate}
                  onMouseEnter={(e) => hover(e.currentTarget)}
                  onFocus={(e) => hover(e.currentTarget)}
                  onBlur={unhover}
                >
                  <it.icon size={20} className="sb-icon" />
                  <span className="sb-label">{it.label}</span>
                </Link>
              ))}
            </div>
          ))}
        </nav>

        <div className="side-user" title={user?.email}>
          <span className="side-avatar">
            <Avatar
              seed={user?.email ?? user?.fullName ?? ""}
              src={user?.avatarUrl}
            />
          </span>
          <span className="side-user-text">
            <strong>{user?.fullName}</strong>
            <small>{user?.email}</small>
          </span>
        </div>
      </div>
    </aside>
  );
}
