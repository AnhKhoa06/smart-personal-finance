import { useCallback, useEffect, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import type { IconType } from "react-icons";
import {
  LuArrowLeftRight,
  LuBanknote,
  LuLandmark,
  LuPencil,
  LuPlus,
  LuSmartphone,
  LuTrash2,
} from "react-icons/lu";
import type { WalletType } from "../api/auth";
import {
  createWallet,
  deleteWallet,
  getWallets,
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
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Nhập tên ví");
    setSaving(true);
    try {
      if (wallet) await updateWallet(wallet.id, { name, type });
      else await createWallet({ name, type, balance: Number(balance) || 0 });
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

export default function WalletsPage() {
  const toast = useToast();
  const [data, setData] = useState<WalletList | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Wallet | "new" | null>(null);
  const [transfer, setTransfer] = useState(false);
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
  }, [load]);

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
    </div>
  );
}
