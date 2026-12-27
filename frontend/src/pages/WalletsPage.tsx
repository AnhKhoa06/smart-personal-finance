import { useCallback, useEffect, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import type { IconType } from "react-icons";
import {
  LuArrowLeftRight,
  LuBanknote,
  LuExternalLink,
  LuLandmark,
  LuLink,
  LuPencil,
  LuPlus,
  LuSmartphone,
  LuTrash2,
} from "react-icons/lu";
import type { WalletType } from "../api/auth";
import {
  createWallet,
  deleteWallet,
  getGpmPayOAuthStatus,
  getWallets,
  startGpmPayOAuth,
  updateWallet,
} from "../api/finance";
import type { Wallet, WalletList } from "../api/finance";
import Modal from "../components/Modal";
import Money from "../components/Money";
import MoneyInput from "../components/MoneyInput";
import TransferModal from "../components/TransferModal";
import { useToast } from "../components/toastContext";
import { errMsg } from "../utils/format";
import "./pages.css";
import { useHideBalance } from "../utils/hideBalance";

const TYPES: { value: WalletType; label: string }[] = [
  { value: "cash", label: "Tiền mặt" },
  { value: "bank", label: "Ngân hàng" },
  { value: "e_wallet", label: "Ví điện tử" },
];
const typeLabel = (t: WalletType) =>
  TYPES.find((x) => x.value === t)?.label ?? "";

const TYPE_ICON: Record<WalletType, IconType> = {
  cash: LuBanknote,
  bank: LuLandmark,
  e_wallet: LuSmartphone,
};

const BANK_CODES = [
  { value: "", label: "-- Chọn ngân hàng --" },
  { value: "MB", label: "MB Bank (MB)" },
  { value: "BIDV", label: "BIDV" },
  { value: "VCB", label: "Vietcombank (VCB)" },
  { value: "TCB", label: "Techcombank (TCB)" },
  { value: "ACB", label: "ACB" },
  { value: "TPB", label: "TPBank (TPB)" },
  { value: "OCB", label: "OCB" },
];

function WalletModal({
  wallet,
  onClose,
  onSaved,
}: {
  wallet: Wallet | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(wallet?.name ?? "");
  const [type, setType] = useState<WalletType>(wallet?.type ?? "cash");
  const [balance, setBalance] = useState("");
  const [bankCode, setBankCode] = useState(wallet?.bankCode ?? "");
  const [bankAccountNumber, setBankAccountNumber] = useState(
    wallet?.bankAccountNumber ?? "",
  );
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(
    Boolean(wallet?.autoSyncEnabled),
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Nhập tên ví");
    const acc = bankAccountNumber.trim().replace(/\s+/g, "");
    const bankFields =
      type === "bank"
        ? {
            bankCode: bankCode || null,
            bankAccountNumber: acc || null,
            autoSyncEnabled: Boolean(autoSyncEnabled && acc),
          }
        : {
            bankCode: null,
            bankAccountNumber: null,
            autoSyncEnabled: false,
          };
    setSaving(true);
    try {
      if (wallet) await updateWallet(wallet.id, { name, type, ...bankFields });
      else
        await createWallet({
          name,
          type,
          balance: Number(balance) || 0,
          ...bankFields,
        });
      onSaved();
    } catch (err) {
      setError(errMsg(err));
      setSaving(false);
    }
  }

  return (
    <Modal title={wallet ? "Sửa ví" : "Thêm ví"} onClose={onClose}>
      <form className="pg-form" onSubmit={submit}>
        {error && (
          <p className="pg-error" role="alert">
            {error}
          </p>
        )}
        <label className="pg-label">
          Tên ví
          <input
            className="pg-input"
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </label>
        <label className="pg-label">
          Loại ví
          <select
            className="pg-select"
            value={type}
            onChange={(e) => setType(e.target.value as WalletType)}
          >
            {TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        {type === "bank" && (
          <>
            <label className="pg-label">
              Ngân hàng liên kết (GPMPay)
              <select
                className="pg-select"
                value={bankCode}
                onChange={(e) => setBankCode(e.target.value)}
              >
                {BANK_CODES.map((b) => (
                  <option key={b.value} value={b.value}>
                    {b.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="pg-label">
              Số tài khoản ngân hàng
              <input
                className="pg-input"
                maxLength={40}
                placeholder="VD: 9368624062005"
                value={bankAccountNumber}
                onChange={(e) => setBankAccountNumber(e.target.value)}
              />
            </label>
            <label className="wc-sync-check">
              <input
                type="checkbox"
                checked={autoSyncEnabled}
                disabled={!bankAccountNumber.trim()}
                onChange={(e) => setAutoSyncEnabled(e.target.checked)}
              />
              <span>
                Tự động ghi nhận thu/chi &amp; thông báo khi có biến động số dư
              </span>
            </label>
          </>
        )}
        {!wallet && (
          <label className="pg-label">
            Số dư ban đầu (₫)
            <MoneyInput value={balance} onChange={setBalance} />
          </label>
        )}
        {wallet && (
          <p className="pg-muted">
            Số dư thay đổi qua giao dịch và chuyển tiền, không sửa trực tiếp.
          </p>
        )}
        <div className="pg-form-foot">
          <button type="button" className="pg-btn" onClick={onClose}>
            Hủy
          </button>
          <button type="submit" className="pg-btn primary" disabled={saving}>
            {saving ? "Đang lưu..." : "Lưu"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function GpmPayConnectModal({ onClose }: { onClose: () => void }) {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void getGpmPayOAuthStatus()
      .then((res) => setConfigured(res.configured))
      .catch(() => setConfigured(false));
  }, []);

  async function handleConnect() {
    setError("");
    setConnecting(true);
    try {
      const { consentUrl } = await startGpmPayOAuth();
      window.location.href = consentUrl;
    } catch (e) {
      setError(errMsg(e));
      setConnecting(false);
    }
  }

  return (
    <Modal title="Kết nối đồng bộ ngân hàng (GPMPay)" onClose={onClose}>
      <div className="pg-form">
        {error && (
          <p className="pg-error" role="alert">
            {error}
          </p>
        )}
        <p className="pg-muted" style={{ marginTop: 0 }}>
          Tự động ghi nhận thu/chi, cập nhật số dư ví và hiện thông báo realtime
          mỗi khi tài khoản MB Bank (hoặc ngân hàng hỗ trợ) có biến động số dư.
        </p>

        <ol
          style={{
            margin: "4px 0 8px",
            paddingLeft: "20px",
            display: "grid",
            gap: "10px",
            fontSize: "14px",
            lineHeight: 1.5,
          }}
        >
          <li>
            <strong>Đăng ký &amp; liên kết MB Bank trên GPMPay:</strong> Nếu bạn
            chưa có tài khoản GPMPay, bấm nút <em>Mở GPMPay</em> bên dưới để
            đăng ký và liên kết tài khoản ngân hàng (xác thực OTP chính chủ).
          </li>
          <li>
            <strong>Ủy quyền 1 chạm:</strong> Quay lại đây và bấm{" "}
            <em>Kết nối GPMPay ngay</em>, sau đó bấm <strong>Cho phép</strong>{" "}
            trên màn hình GPMPay.
          </li>
          <li>
            <strong>Hoàn tất tự động:</strong> Hệ thống sẽ tự lấy số tài khoản
            ngân hàng của bạn để tạo ví và cài đặt Webhook — không cần copy URL
            hay API Key thủ công.
          </li>
        </ol>

        <p className="pg-muted" style={{ margin: 0, fontSize: "12.5px" }}>
          Mẹo: Chỉ cần thực hiện bước kết nối này <strong>1 lần duy nhất</strong>{" "}
          (nếu trình duyệt điện thoại đời cũ không tải được trang GPMPay, bạn có
          thể kết nối trên máy tính rồi sử dụng đồng bộ bình thường trên mọi
          thiết bị).
        </p>

        {configured === false && (
          <p className="pg-muted" role="status">
            Server chưa cấu hình <code>GPMPAY_CLIENT_ID</code> /{" "}
            <code>GPMPAY_CLIENT_SECRET</code>. Nếu bạn là quản trị viên, hãy
            tạo OAuth App trên GPMPay và thêm vào <code>backend/.env</code>.
          </p>
        )}

        <div className="pg-form-foot" style={{ flexWrap: "wrap", gap: "8px" }}>
          <a
            href="https://app.gpmpay.com"
            target="_blank"
            rel="noreferrer"
            className="pg-btn"
            style={{ textDecoration: "none" }}
          >
            <LuExternalLink size={15} /> Mở GPMPay
          </a>
          <button
            type="button"
            className="pg-btn primary"
            onClick={() => void handleConnect()}
            disabled={connecting || configured === false}
          >
            <LuLink size={15} />
            {connecting ? "Đang chuyển hướng..." : "Kết nối GPMPay ngay"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export default function WalletsPage() {
  const toast = useToast();
  const [data, setData] = useState<WalletList | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Wallet | "new" | null>(null);
  const [transfer, setTransfer] = useState(false);
  const [showGpmPay, setShowGpmPay] = useState(false);
  const [hidden] = useHideBalance();

  const load = useCallback(async () => {
    try {
      setData(await getWallets());
      setError("");
    } catch (e) {
      setError(errMsg(e));
    }
  }, []);

  useEffect(() => {
    void load();
    const onChanged = () => void load();
    window.addEventListener("finance:changed", onChanged);
    return () => window.removeEventListener("finance:changed", onChanged);
  }, [load]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const gpm = params.get("gpmpay");
    if (!gpm) return;

    const count = Number(params.get("count") ?? "0");
    const reason = params.get("reason") ?? "";

    if (gpm === "connected") {
      toast.success(
        `Đã kết nối GPMPay và đồng bộ ${count || 1} tài khoản ngân hàng!`,
      );
      void load();
    } else if (gpm === "partial") {
      toast.info(
        `Đã lưu ${count || 1} ví ngân hàng, nhưng chưa đăng ký được Webhook tự động (kiểm tra GPMPAY_WEBHOOK_URL).`,
      );
      void load();
    } else if (gpm === "empty") {
      toast.info(
        "Tài khoản GPMPay của bạn chưa có tài khoản ngân hàng nào đang hoạt động.",
      );
    } else if (gpm === "error") {
      toast.error(
        reason === "access_denied"
          ? "Bạn đã hủy kết nối GPMPay."
          : `Kết nối GPMPay thất bại (${reason || "lỗi không rõ"}).`,
      );
    }

    params.delete("gpmpay");
    params.delete("count");
    params.delete("reason");
    const nextSearch = params.toString();
    const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}`;
    window.history.replaceState({}, "", nextUrl);
  }, [load, toast]);

  async function remove(w: Wallet) {
    if (!window.confirm(`Xóa ví "${w.name}"?`)) return;
    try {
      await deleteWallet(w.id);
      toast.success(`Đã xóa ví "${w.name}"`);
      await load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  async function toggleAutoSync(w: Wallet) {
    if (!w.bankAccountNumber) {
      setEditing(w);
      return;
    }
    const next = !w.autoSyncEnabled;
    try {
      await updateWallet(w.id, { autoSyncEnabled: next });
      toast.success(
        next
          ? `Đã bật tự động ghi nhận cho "${w.name}"`
          : `Đã tắt tự động ghi nhận cho "${w.name}"`,
      );
      await load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  const s = data?.summary;
  const total = s?.totalBalance ?? 0;

  return (
    <div className="pg">
      {error && (
        <p className="pg-error" role="alert">
          {error}
        </p>
      )}

      <div className="w-layout">
        <aside className="w-sum">
          <div className="w-sum-top">
            <span className="w-sum-label">Tổng số dư</span>
            <strong className="w-sum-amount">
              <Money
                value={total}
                hidden={hidden}
                unit="VND"
                className="money-vnd"
              />
            </strong>
            <span className="w-sum-sub">{s?.walletCount ?? 0} ví</span>
          </div>

          <ul className="w-legend">
            {TYPES.map((t) => (
              <li key={t.value} className={`t-${t.value}`}>
                <span className="bar" />
                <span className="lbl">{t.label}</span>
                <Money
                  value={s?.byType[t.value].balance ?? 0}
                  hidden={hidden}
                  unit="VND"
                  className="money-vnd"
                />
              </li>
            ))}
          </ul>

          <div className="w-sum-actions">
            <button
              type="button"
              className="pg-btn lift"
              onClick={() => setTransfer(true)}
              disabled={!data || data.items.length < 2}
            >
              <LuArrowLeftRight size={16} /> Chuyển tiền
            </button>
          </div>
        </aside>

        <section className="wc-wrap">
          <header className="wc-head">
            <h2>Danh sách ví</h2>
            <button
              type="button"
              className="pg-btn lift"
              onClick={() => setShowGpmPay(true)}
            >
              <LuLink size={15} /> Kết nối GPMPay
            </button>
          </header>

          {!data ? (
            <p className="pg-empty">Đang tải...</p>
          ) : (
            <div className="wc-grid">
              {data.items.map((w, i) => {
                const Icon = TYPE_ICON[w.type];
                return (
                  <article
                    key={w.id}
                    className={`wc t-${w.type}`}
                    style={{ "--i": i } as CSSProperties}
                  >
                    <div className="wc-top">
                      <span className="wc-type">
                        <Icon size={18} aria-hidden="true" />
                        {typeLabel(w.type)}
                      </span>
                      <div className="wc-acts">
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`Sửa ${w.name}`}
                          title="Sửa"
                          onClick={() => setEditing(w)}
                        >
                          <LuPencil size={16} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`Xóa ${w.name}`}
                          title="Xóa"
                          onClick={() => void remove(w)}
                        >
                          <LuTrash2 size={16} />
                        </button>
                      </div>
                    </div>
                    <div className="wc-bottom">
                      <p className="wc-name">{w.name}</p>
                      <div className="wc-bal">
                        <Money
                          value={w.balance}
                          hidden={hidden}
                          unit="VND"
                          className="money-vnd"
                          animate
                        />
                      </div>
                      {w.type === "bank" && (
                        <div className="wc-sync-row">
                          <span className="wc-sync-meta">
                            {w.bankAccountNumber
                              ? `${w.bankCode ? `${w.bankCode} · ` : ""}${w.bankAccountNumber}`
                              : "Chưa gắn STK"}
                          </span>
                          <button
                            type="button"
                            className={`wc-sync-pill${w.autoSyncEnabled ? " on" : ""}`}
                            onClick={() => void toggleAutoSync(w)}
                            title={
                              w.bankAccountNumber
                                ? "Bật/tắt tự động thêm giao dịch & thông báo từ ngân hàng"
                                : "Bấm để gắn số tài khoản ngân hàng"
                            }
                          >
                            {w.bankAccountNumber
                              ? w.autoSyncEnabled
                                ? "Tự động: BẬT"
                                : "Tự động: TẮT"
                              : "Gắn STK"}
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}

              <button
                type="button"
                className="wc-add"
                style={{ "--i": data.items.length } as CSSProperties}
                onClick={() => setEditing("new")}
              >
                <LuPlus size={22} />
                Thêm ví
              </button>
            </div>
          )}
        </section>
      </div>

      {editing && (
        <WalletModal
          wallet={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            toast.success(
              editing === "new" ? "Đã thêm ví mới" : "Đã cập nhật ví",
            );
            setEditing(null);
            void load();
          }}
        />
      )}
      {transfer && data && (
        <TransferModal
          wallets={data.items}
          onClose={() => setTransfer(false)}
          onDone={() => {
            toast.success("Chuyển tiền thành công");
            setTransfer(false);
            void load();
          }}
        />
      )}
      {showGpmPay && (
        <GpmPayConnectModal onClose={() => setShowGpmPay(false)} />
      )}
    </div>
  );
}
