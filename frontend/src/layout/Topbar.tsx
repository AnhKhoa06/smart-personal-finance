import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LuPanelLeftClose, LuPanelLeftOpen } from "react-icons/lu";
import { useAuth } from "../auth/AuthContext";
import ThemeToggle from "../components/ThemeToggle";
import Avatar from "../components/Avatar";

type Props = { title: string; open: boolean; onToggle: () => void };

export default function Topbar({ title, open, onToggle }: Props) {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [menu, setMenu] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setMenu(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menu]);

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
                <strong>{user?.fullName}</strong>
                <small>{user?.email}</small>
              </div>
              <Link
                to="/settings"
                role="menuitem"
                onClick={() => setMenu(false)}
              >
                Cài đặt
              </Link>
              <button type="button" role="menuitem" onClick={onLogout}>
                Đăng xuất
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
