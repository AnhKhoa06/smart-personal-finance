import { NavLink } from "react-router-dom";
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

type Item = { to: string; label: string; icon: IconType; end?: boolean };

const items: Item[] = [
  { to: "/", label: "Tổng quan", icon: LuLayoutDashboard, end: true },
  { to: "/wallets", label: "Ví", icon: LuWallet },
  { to: "/transactions", label: "Giao dịch", icon: LuArrowLeftRight },
  { to: "/categories", label: "Danh mục", icon: LuTag },
  { to: "/budgets", label: "Ngân sách", icon: LuPiggyBank },
  { to: "/goals", label: "Mục tiêu", icon: LuTarget },
  { to: "/notifications", label: "Thông báo", icon: LuBell },
];

const cls = ({ isActive }: { isActive: boolean }) =>
  "nav-item" + (isActive ? " active" : "");

function Item({ it, onNavigate }: { it: Item; onNavigate: () => void }) {
  return (
    <NavLink
      to={it.to}
      end={it.end}
      className={cls}
      onClick={onNavigate}
      title={it.label}
    >
      <it.icon size={20} className="nav-icon" />
      <span className="nav-label">{it.label}</span>
    </NavLink>
  );
}

export default function Sidebar({ onNavigate }: { onNavigate: () => void }) {
  const { user } = useAuth();

  return (
    <aside className="sidebar" id="sidebar" aria-label="Điều hướng chính">
      <div className="sidebar-in">
        <div className="side-brand">
          <span className="side-mark">
            <Logo />
          </span>
          <span className="side-brand-text">Smart Finance</span>
        </div>

        <nav className="side-nav">
          {items.map((i) => (
            <Item key={i.to} it={i} onNavigate={onNavigate} />
          ))}

          {user?.role === "admin" && (
            <>
              <p className="nav-group">Hệ thống</p>
              <Item
                it={{ to: "/admin", label: "Quản trị", icon: LuShieldCheck }}
                onNavigate={onNavigate}
              />
            </>
          )}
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
