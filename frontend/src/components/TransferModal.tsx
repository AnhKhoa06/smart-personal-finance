import { useState } from "react";
import type { FormEvent } from "react";
import { createTransfer } from "../api/finance";
import type { Wallet } from "../api/finance";
import { errMsg, money, todayISO } from "../utils/format";
import Modal from "./Modal";
import MoneyInput from "./MoneyInput";

type Props = { wallets: Wallet[]; onClose: () => void; onDone: () => void };

export default function TransferModal({ wallets, onClose, onDone }: Props) {
  const [from, setFrom] = useState(String(wallets[0]?.id ?? ""));
  const [to, setTo] = useState(String(wallets[1]?.id ?? ""));
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(todayISO());
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!from || !to || from === to) return setError("Chọn hai ví khác nhau");
    if (!Number(amount)) return setError("Nhập số tiền cần chuyển");
    setSaving(true);
    try {
      await createTransfer({
        fromWalletId: Number(from),
        toWalletId: Number(to),
        amount: Number(amount),
        note: note || undefined,
        transferDate: date || undefined,
      });
      onDone();
    } catch (err) {
      setError(errMsg(err));
      setSaving(false);
    }
  }

  const label = (w: Wallet) => `${w.name} (${money(w.balance)})`;

  return (
    <Modal title="Chuyển tiền giữa các ví" onClose={onClose}>
      {wallets.length < 2 ? (
        <div className="pg-form">
          <p className="pg-muted">Bạn cần có ít nhất hai ví để chuyển tiền.</p>
          <button type="button" className="pg-btn" onClick={onClose}>
            Đóng
          </button>
        </div>
      ) : (
        <form className="pg-form" onSubmit={submit}>
          {error && (
            <p className="pg-error" role="alert">
              {error}
            </p>
          )}
          <div className="pg-row2">
            <label className="pg-label">
              Từ ví
              <select
                className="pg-select"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {label(w)}
                  </option>
                ))}
              </select>
            </label>
            <label className="pg-label">
              Đến ví
              <select
                className="pg-select"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {label(w)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="pg-label">
            Số tiền (₫)
            <MoneyInput value={amount} onChange={setAmount} />
          </label>
          <div className="pg-row2">
            <label className="pg-label">
              Ngày
              <input
                className="pg-input"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
            <label className="pg-label">
              Ghi chú
              <input
                className="pg-input"
                maxLength={255}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
          </div>
          <div className="pg-form-foot">
            <button type="button" className="pg-btn" onClick={onClose}>
              Hủy
            </button>
            <button type="submit" className="pg-btn primary" disabled={saving}>
              {saving ? "Đang chuyển..." : "Chuyển tiền"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
