import { useState } from "react";
import type { FormEvent } from "react";
import { createTransaction, updateTransaction } from "../api/finance";
import type {
  Category,
  SavedTx,
  Transaction,
  TxType,
  Wallet,
} from "../api/finance";
import { errMsg, todayISO } from "../utils/format";
import Modal from "./Modal";
import MoneyInput from "./MoneyInput";
import type { TxDraft } from "../utils/voiceParser";

type Props = {
  wallets: Wallet[];
  categories: Category[];
  tx: Transaction | null; // null = thêm mới
  onClose: () => void;
  onSaved: (saved: SavedTx) => void;
  draft?: TxDraft | null;
};

export default function TransactionModal({
  wallets,
  categories,
  tx,
  onClose,
  onSaved,
  draft,
}: Props) {
  const [type, setType] = useState<TxType>(
    tx?.type ?? draft?.type ?? "expense",
  );
  const [walletId, setWalletId] = useState(
    String(tx?.walletId ?? draft?.walletId ?? wallets[0]?.id ?? ""),
  );
  const [categoryId, setCategoryId] = useState(
    tx
      ? String(tx.categoryId)
      : draft?.categoryId
        ? String(draft.categoryId)
        : "",
  );
  const [amount, setAmount] = useState(
    tx
      ? String(Math.round(tx.amount))
      : draft?.amount
        ? String(Math.round(draft.amount))
        : "",
  );
  const [date, setDate] = useState(
    tx?.transactionDate ?? draft?.date ?? todayISO(),
  );
  const [desc, setDesc] = useState(tx?.description ?? draft?.description ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const cats = categories.filter((c) => c.type === type);

  function pickType(t: TxType) {
    setType(t);
    setCategoryId("");
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!walletId) return setError("Chọn ví");
    if (!categoryId) return setError("Chọn danh mục");
    if (!Number(amount)) return setError("Nhập số tiền");
    setSaving(true);
    const body = {
      walletId: Number(walletId),
      categoryId: Number(categoryId),
      amount: Number(amount),
      description: desc,
      transactionDate: date || undefined,
    };
    try {
      if (tx) await updateTransaction(tx.id, body);
      else await createTransaction(body);
      onSaved({ date: date || todayISO(), amount: Number(amount), type });
    } catch (err) {
      setError(errMsg(err));
      setSaving(false);
    }
  }

  return (
    <Modal title={tx ? "Sửa giao dịch" : "Thêm giao dịch"} onClose={onClose}>
      <form className="pg-form" onSubmit={submit}>
        {error && (
          <p className="pg-error" role="alert">
            {error}
          </p>
        )}

        <div
          className="seg pg-type"
          role="radiogroup"
          aria-label="Loại giao dịch"
        >
          <button
            type="button"
            role="radio"
            aria-checked={type === "expense"}
            className={type === "expense" ? "on" : ""}
            onClick={() => pickType("expense")}
          >
            Chi tiêu
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={type === "income"}
            className={type === "income" ? "on" : ""}
            onClick={() => pickType("income")}
          >
            Thu nhập
          </button>
        </div>

        <label className="pg-label">
          Số tiền (₫)
          <MoneyInput value={amount} onChange={setAmount} />
        </label>

        <div className="pg-row2">
          <label className="pg-label">
            Danh mục
            <select
              className="pg-select"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">Chọn danh mục</option>
              {cats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="pg-label">
            Ví
            <select
              className="pg-select"
              value={walletId}
              onChange={(e) => setWalletId(e.target.value)}
            >
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </label>
        </div>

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
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
            />
          </label>
        </div>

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
