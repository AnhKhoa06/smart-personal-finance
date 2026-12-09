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
import { getBudgets, getNotifications } from "../api/finance";
import { useAuth } from "../auth/AuthContext";
import Logo from "../components/Logo";
import { money, todayISO } from "../utils/format";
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
  const [budget, setBudget] = useState<{
    totalBudget: number;
    totalSpent: number;
  } | null>(null);
  const [notifCount, setNotifCount] = useState(0);

  useEffect(() => {
    let off = false;
    const month = todayISO().slice(0, 7);
    const load = () => {
      getBudgets(month)
        .then((res) => {
          if (!off) {
            setBudget({
              totalBudget: res.summary.totalBudget,
              totalSpent: res.summary.totalSpent,
            });
          }
        })
        .catch(() => {
          /* bỏ qua nếu lỗi mạng */
        });
      getNotifications()
        .then((list) => {
          if (!off) setNotifCount(list.length);
        })
        .catch(() => {
          /* bỏ qua nếu lỗi mạng */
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
  }, []);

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
                  {it.to === "/notifications" && notifCount > 0 && (
                    <span className="sb-badge">
                      {notifCount > 9 ? "9+" : notifCount}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          ))}
        </nav>

        {(() => {
          const total = budget?.totalBudget ?? 0;
          const spent = budget?.totalSpent ?? 0;
          const pct = total > 0 ? Math.round((spent / total) * 100) : 0;
          const barPct = Math.min(100, pct);
          const tone = pct >= 100 ? "over" : pct >= 80 ? "warn" : "ok";
          return (
            <Link
              to="/budgets"
              className={`side-budget ${tone}`}
              onClick={onNavigate}
              title={
                total > 0
                  ? `Ngân sách tháng này: ${pct}% (${money(spent)} / ${money(total)})`
                  : "Chưa đặt ngân sách tháng này"
              }
            >
              <span className="side-budget-ico" aria-hidden="true">
                <LuPiggyBank size={18} />
              </span>
              <span className="side-budget-body">
                <span className="side-budget-top">
                  <strong>Ngân sách tháng</strong>
                  <span>{total > 0 ? `${pct}%` : "Chưa đặt"}</span>
                </span>
                <span className="side-budget-track">
                  <span
                    className="side-budget-fill"
                    style={{ width: `${barPct}%` }}
                  />
                </span>
                <small>
                  {total > 0
                    ? `${money(spent)} / ${money(total)}`
                    : "Bấm để thiết lập hạn mức →"}
                </small>
              </span>
            </Link>
          );
        })()}
      </div>
    </aside>
  );
}
