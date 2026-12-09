import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { FormEvent, KeyboardEvent } from "react";
import {
  LuDatabase,
  LuDownload,
  LuEye,
  LuEyeOff,
  LuMonitor,
  LuMoon,
  LuPalette,
  LuShieldCheck,
  LuSun,
  LuUpload,
  LuUser,
} from "react-icons/lu";
import type { IconType } from "react-icons";
import { changePassword, updateProfile } from "../api/auth";
import { getExport } from "../api/finance";
import { useAuth } from "../auth/AuthContext";
import Avatar from "../components/Avatar";
import MoneyInput from "../components/MoneyInput";
import { useToast } from "../components/toastContext";
import { useTheme } from "../theme/ThemeContext";
import type { ThemePref } from "../theme/ThemeContext";
import { toAvatarDataUrl } from "../utils/avatar";
import { loadLevels, resetLevels, saveLevels } from "../utils/calLevels";
import { errMsg, todayISO } from "../utils/format";
import { useHideBalance } from "../utils/hideBalance";
import { themeReveal } from "../utils/themeReveal";
import { exportTransactionsXlsx } from "../utils/xlsx";
import "./pages.css";
import "./settings.css";

type TabKey = "profile" | "security" | "appearance" | "data";

const TABS: { key: TabKey; label: string; icon: IconType }[] = [
  { key: "profile", label: "Hồ sơ", icon: LuUser },
  { key: "security", label: "Bảo mật", icon: LuShieldCheck },
  { key: "appearance", label: "Giao diện", icon: LuPalette },
  { key: "data", label: "Dữ liệu", icon: LuDatabase },
];

/* ---------------- Hồ sơ ---------------- */

function ProfileTab() {
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(user?.fullName ?? "");
  const [savingName, setSavingName] = useState(false);
  const [busyAvatar, setBusyAvatar] = useState(false);

  if (!user) return null;

  const trimmed = name.trim();
  const nameOk = trimmed.length >= 2 && trimmed.length <= 100;
  const dirty = trimmed !== user.fullName;

  async function saveName(e: FormEvent) {
    e.preventDefault();
    if (!dirty || !nameOk) return;
    setSavingName(true);
    try {
      updateUser(await updateProfile({ fullName: trimmed }));
      toast.success("Đã cập nhật tên hiển thị");
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSavingName(false);
    }
  }

  async function pickFile(file: File | undefined) {
    if (!file) return;
    setBusyAvatar(true);
    try {
      const url = await toAvatarDataUrl(file);
      updateUser(await updateProfile({ avatarUrl: url }));
      toast.success("Đã đổi ảnh đại diện");
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusyAvatar(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <>
      <section className="pg-card st-card">
        <h2>Ảnh đại diện</h2>
        <div className="st-avatar-row">
          <span className="st-avatar">
            <Avatar seed={user.email} src={user.avatarUrl} />
          </span>
          <div className="st-avatar-actions">
            <div className="st-btns">
              <button
                type="button"
                className="pg-btn"
                disabled={busyAvatar}
                onClick={() => fileRef.current?.click()}
              >
                <LuUpload size={16} />{" "}
                {busyAvatar ? "Đang xử lý..." : "Đổi ảnh"}
              </button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => void pickFile(e.target.files?.[0])}
            />
            <p className="pg-muted">
              Ảnh được cắt vuông và thu nhỏ tự động. Ảnh tự tạo lấy theo email
              của bạn.
            </p>
          </div>
        </div>
      </section>

      <form className="pg-card st-card" onSubmit={saveName}>
        <h2>Thông tin cá nhân</h2>
        <label className="pg-label">
          Tên hiển thị
          <input
            className="pg-input"
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          {dirty && !nameOk && (
            <span className="st-hint err">Tên dài từ 2 đến 100 ký tự</span>
          )}
        </label>
        <label className="pg-label">
          Email
          <input className="pg-input" value={user.email} readOnly disabled />
          <span className="st-hint">
            Email dùng để đăng nhập nên không đổi được.
          </span>
        </label>
        <dl className="st-facts">
          <div>
            <dt>Vai trò</dt>
            <dd>{user.role === "admin" ? "Quản trị viên" : "Người dùng"}</dd>
          </div>
          <div>
            <dt>Tham gia từ</dt>
            <dd>
              {user.createdAt
                ? new Date(user.createdAt).toLocaleDateString("vi-VN")
                : "—"}
            </dd>
          </div>
        </dl>
        <div className="st-foot">
          <button
            type="submit"
            className="pg-btn primary"
            disabled={!dirty || !nameOk || savingName}
          >
            {savingName ? "Đang lưu..." : "Lưu thay đổi"}
          </button>
        </div>
      </form>
    </>
  );
}

/* ---------------- Bảo mật ---------------- */

function strength(p: string) {
  let s = 0;
  if (p.length >= 8) s++;
  if (p.length >= 12) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  return s;
}
const STRENGTH_LABEL = ["", "Yếu", "Trung bình", "Khá", "Mạnh"];

function PwField({
  label,
  value,
  onChange,
  show,
  onToggle,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  show: boolean;
  onToggle: () => void;
  autoComplete: string;
}) {
  return (
    <label className="pg-label">
      {label}
      <span className="st-pw">
        <input
          className="pg-input"
          type={show ? "text" : "password"}
          value={value}
          autoComplete={autoComplete}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          className="st-eye"
          aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          onClick={onToggle}
        >
          {show ? <LuEyeOff size={16} /> : <LuEye size={16} />}
        </button>
      </span>
    </label>
  );
}

function SecurityTab() {
  const toast = useToast();
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const lv = next ? Math.max(1, strength(next)) : 0;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!cur) return setError("Nhập mật khẩu hiện tại");
    if (next.length < 8) return setError("Mật khẩu mới cần ít nhất 8 ký tự");
    if (next !== again) return setError("Nhập lại mật khẩu chưa khớp");
    if (next === cur)
      return setError("Mật khẩu mới phải khác mật khẩu hiện tại");
    setSaving(true);
    setError("");
    try {
      await changePassword(cur, next);
      setCur("");
      setNext("");
      setAgain("");
      toast.success("Các thiết bị khác đã được đăng xuất.", "Đã đổi mật khẩu");
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="pg-card st-card" onSubmit={submit}>
      <h2>Đổi mật khẩu</h2>
      <p className="pg-muted">
        Sau khi đổi, mọi thiết bị khác sẽ bị đăng xuất. Thiết bị này vẫn giữ
        đăng nhập.
      </p>
      {error && (
        <p className="pg-error" role="alert">
          {error}
        </p>
      )}
      <PwField
        label="Mật khẩu hiện tại"
        value={cur}
        onChange={setCur}
        show={show}
        onToggle={() => setShow((v) => !v)}
        autoComplete="current-password"
      />
      <div>
        <PwField
          label="Mật khẩu mới"
          value={next}
          onChange={setNext}
          show={show}
          onToggle={() => setShow((v) => !v)}
          autoComplete="new-password"
        />
        <div className={`st-meter lv${lv}`} aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </div>
        <span className="st-hint">
          {lv ? `Độ mạnh: ${STRENGTH_LABEL[lv]}` : "Ít nhất 8 ký tự"}
        </span>
      </div>
      <PwField
        label="Nhập lại mật khẩu mới"
        value={again}
        onChange={setAgain}
        show={show}
        onToggle={() => setShow((v) => !v)}
        autoComplete="new-password"
      />
      <div className="st-foot">
        <button type="submit" className="pg-btn primary" disabled={saving}>
          {saving ? "Đang đổi..." : "Đổi mật khẩu"}
        </button>
      </div>
    </form>
  );
}

/* ---------------- Giao diện ---------------- */

const THEMES: { value: ThemePref; label: string; icon: IconType }[] = [
  { value: "light", label: "Sáng", icon: LuSun },
  { value: "dark", label: "Tối", icon: LuMoon },
  { value: "system", label: "Theo hệ thống", icon: LuMonitor },
];

function AppearanceTab() {
  const toast = useToast();
  const { pref, setPref } = useTheme();
  const [hidden, toggleHidden] = useHideBalance();
  const [lo, setLo] = useState(() => String(loadLevels()[0]));
  const [hi, setHi] = useState(() => String(loadLevels()[1]));

  function saveLv(e: FormEvent) {
    e.preventDefault();
    const a = Number(lo);
    const b = Number(hi);
    if (!(a > 0 && b > a)) {
      toast.error("Mức chi nhiều phải lớn hơn mức chi vừa");
      return;
    }
    saveLevels([a, b]);
    toast.success("Lịch ở Tổng quan sẽ dùng ngưỡng mới.", "Đã lưu");
  }

  function reset() {
    resetLevels();
    const [a, b] = loadLevels();
    setLo(String(a));
    setHi(String(b));
    toast.info("Đã về ngưỡng mặc định");
  }

  return (
    <>
      <section className="pg-card st-card">
        <h2>Chủ đề</h2>
        <div className="st-themes" role="radiogroup" aria-label="Giao diện">
          {THEMES.map((t) => (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={pref === t.value}
              className={`st-theme${pref === t.value ? " on" : ""}`}
              onClick={(e) => {
                if (pref !== t.value)
                  themeReveal(e.currentTarget, () => setPref(t.value));
              }}
            >
              <span className={`st-prev ${t.value}`} aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="st-theme-label">
                <t.icon size={16} aria-hidden="true" /> {t.label}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="pg-card st-card">
        <div className="st-row">
          <span>
            <strong>Ẩn số dư</strong>
            <small>
              Che tổng số dư bằng dấu * ở mọi trang. Cũng bật nhanh được bằng
              nút con mắt ở Tổng quan.
            </small>
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={hidden}
            aria-label="Ẩn số dư"
            className={`st-switch${hidden ? " on" : ""}`}
            onClick={toggleHidden}
          >
            <i />
          </button>
        </div>
      </section>

      <form className="pg-card st-card" onSubmit={saveLv}>
        <h2>Lịch tài chính</h2>
        <p className="pg-muted">
          Mức chi dùng để tô màu từng ngày: dưới mức vừa là xanh, từ mức vừa đến
          mức nhiều là vàng, trên mức nhiều là đỏ.
        </p>
        <div className="pg-row2">
          <label className="pg-label">
            Từ mức này là chi vừa (₫)
            <MoneyInput value={lo} onChange={setLo} />
          </label>
          <label className="pg-label">
            Từ mức này là chi nhiều (₫)
            <MoneyInput value={hi} onChange={setHi} />
          </label>
        </div>
        <div className="st-foot">
          <button type="button" className="pg-btn" onClick={reset}>
            Về mặc định
          </button>
          <button type="submit" className="pg-btn primary">
            Lưu
          </button>
        </div>
      </form>
    </>
  );
}

/* ---------------- Dữ liệu ---------------- */

function DataTab() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function exportXlsx() {
    setBusy(true);
    try {
      const rows = await getExport();
      if (rows.length === 0) {
        toast.info("Chưa có giao dịch nào để xuất");
        return;
      }
      await exportTransactionsXlsx(rows, `giao-dich-${todayISO()}.xlsx`);
      toast.success(`Đã xuất ${rows.length} giao dịch`);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="pg-card st-card">
      <h2>Xuất giao dịch</h2>
      <p className="pg-muted">
        Tải toàn bộ giao dịch của bạn thành file Excel (.xlsx). Gồm các cột:
        Ngày, Loại, Danh mục, Ví, Số tiền, Ghi chú.
      </p>
      <div className="st-foot">
        <button
          type="button"
          className="pg-btn primary"
          disabled={busy}
          onClick={() => void exportXlsx()}
        >
          <LuDownload size={16} />{" "}
          {busy ? "Đang chuẩn bị..." : "Tải file Excel"}
        </button>
      </div>
    </section>
  );
}

/* ---------------- Trang ---------------- */

export default function SettingsPage() {
  const [tab, setTab] = useState<TabKey>("profile");
  // 0: chưa đổi tab nào (chưa cần hiệu ứng trượt nội dung)
  const [dir, setDir] = useState<0 | 1 | -1>(0);
  const [ready, setReady] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);
  const tabRefs = useRef(new Map<TabKey, HTMLButtonElement>());
  const index = TABS.findIndex((t) => t.key === tab);

  // Đặt ô xanh đúng vị trí tab đang chọn
  const place = useCallback(() => {
    const thumb = thumbRef.current;
    const el = tabRefs.current.get(tab);
    if (!thumb || !el) return;
    thumb.style.width = `${el.offsetWidth}px`;
    thumb.style.transform = `translateX(${el.offsetLeft}px)`;
  }, [tab]);

  useLayoutEffect(() => {
    place();
  }, [place]);

  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true));
    window.addEventListener("resize", place);
    void document.fonts.ready.then(place);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("resize", place);
    };
  }, [place]);

  function go(next: TabKey) {
    if (next === tab) return;
    setDir(TABS.findIndex((t) => t.key === next) > index ? 1 : -1);
    setTab(next);
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const forward = e.key === "ArrowRight";
    const backward = e.key === "ArrowLeft";
    if (!forward && !backward) return;
    e.preventDefault();
    const next = (index + (forward ? 1 : -1) + TABS.length) % TABS.length;
    go(TABS[next].key);
    barRef.current
      ?.querySelectorAll<HTMLButtonElement>("button")
      [next]?.focus();
  }

  return (
    <div className="pg st-page">
      <div
        ref={barRef}
        className={`st-tabs${ready ? " ready" : ""}`}
        role="tablist"
        aria-label="Cài đặt"
        onKeyDown={onKeyDown}
      >
        <span ref={thumbRef} className="st-thumb" aria-hidden="true" />
        {TABS.map((t) => (
          <button
            key={t.key}
            ref={(el) => {
              if (el) tabRefs.current.set(t.key, el);
              else tabRefs.current.delete(t.key);
            }}
            type="button"
            role="tab"
            id={`st-tab-${t.key}`}
            aria-selected={tab === t.key}
            aria-controls="st-panel"
            tabIndex={tab === t.key ? 0 : -1}
            className={`st-tab${tab === t.key ? " on" : ""}`}
            onClick={() => go(t.key)}
          >
            <t.icon size={17} aria-hidden="true" />
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      <div className="st-body">
        <div
          key={tab}
          id="st-panel"
          role="tabpanel"
          aria-labelledby={`st-tab-${tab}`}
          className={`st-panel${dir === 1 ? " from-r" : dir === -1 ? " from-l" : ""}`}
        >
          {tab === "profile" && <ProfileTab />}
          {tab === "security" && <SecurityTab />}
          {tab === "appearance" && <AppearanceTab />}
          {tab === "data" && <DataTab />}
        </div>
      </div>
    </div>
  );
}
