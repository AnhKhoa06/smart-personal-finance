import { useEffect, useRef, useState } from "react";
import type { ClipboardEvent, FormEvent } from "react";
import { createPortal } from "react-dom";
import { LuCamera, LuX } from "react-icons/lu";
import {
  createTransaction,
  scanReceipt,
  suggestCategory,
  updateTransaction,
} from "../api/finance";
import type {
  Category,
  SavedTx,
  Suggestion,
  Transaction,
  TxType,
  Wallet,
} from "../api/finance";
import { errMsg, todayISO } from "../utils/format";
import { toReceiptDataUrl } from "../utils/receiptImage";
import Modal from "./Modal";
import MoneyInput from "./MoneyInput";
import type { TxDraft } from "../utils/voiceParser";
import "./Fab.css";

type Props = {
  wallets: Wallet[];
  categories: Category[];
  tx: Transaction | null; // null = thêm mới
  onClose: () => void;
  onSaved: (saved: SavedTx) => void;
  draft?: TxDraft | null;
};

const SOURCE_LABEL = {
  learned: "thói quen của bạn",
  rule: "từ khóa",
  llm: "AI",
} as const;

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

  // touched = người dùng đã tự chọn danh mục (hoặc đang sửa giao dịch cũ): không tự đổi nữa
  const [touched, setTouched] = useState(
    Boolean(tx) || Boolean(draft?.categoryId),
  );
  const [source, setSource] = useState<Suggestion["source"]>(
    !tx && draft?.categoryId ? "llm" : null,
  );
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanNote, setScanNote] = useState(
    !tx && draft?.receiptImage
      ? "Đã điền từ hóa đơn. Bấm vào ảnh để xem rõ."
      : "",
  );
  const [receiptUrl, setReceiptUrl] = useState(
    !tx && draft?.receiptImage ? draft.receiptImage : "",
  );
  const [previewOpen, setPreviewOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const skipDescRef = useRef<string | null>(
    !tx && draft?.description ? draft.description.trim() : null,
  );

  const cats = categories.filter((c) => c.type === type);

  // Gõ ghi chú xong thì tự gợi ý danh mục (chờ một nhịp để không gọi liên tục khi đang gõ)
  useEffect(() => {
    if (touched) return;
    const text = desc.trim();
    if (skipDescRef.current !== null && text === skipDescRef.current) {
      skipDescRef.current = null;
      return;
    }
    let off = false;
    const timer = setTimeout(async () => {
      if (text.length < 3) {
        setSource(null);
        setCategoryId("");
        return;
      }
      setBusy(true);
      try {
        const s = await suggestCategory(text, type);
        if (off) return;
        const ok = categories.some(
          (c) => c.id === s.categoryId && c.type === type,
        );
        if (s.categoryId && ok) {
          setCategoryId(String(s.categoryId));
          setSource(s.source);
        } else {
          setCategoryId("");
          setSource(null);
        }
      } catch {
        if (!off) setSource(null);
      } finally {
        if (!off) setBusy(false);
      }
    }, 700);
    return () => {
      off = true;
      clearTimeout(timer);
    };
  }, [desc, type, touched, categories]);

  function pickType(t: TxType) {
    setType(t);
    setCategoryId("");
    setSource(null);
    setTouched(false);
  }

  async function handleReceiptFile(file: File | undefined) {
    if (!file || scanning) return;
    setError("");
    setScanNote("");
    setScanning(true);
    try {
      const dataUrl = await toReceiptDataUrl(file);
      setReceiptUrl(dataUrl);
      const res = await scanReceipt(dataUrl);
      if (!res.available) {
        setError("AI quét hóa đơn tạm thời chưa sẵn sàng.");
        return;
      }
      if (!res.recognized || !res.amount) {
        setError("Chưa đọc được số tiền trên ảnh, hãy thử ảnh rõ hơn.");
        return;
      }
      setType(res.type);
      setAmount(String(res.amount));
      if (res.date) setDate(res.date);
      if (res.description) {
        skipDescRef.current = res.description.trim();
        setDesc(res.description);
      }
      const okCat =
        res.categoryId !== null &&
        categories.some(
          (c) => c.id === res.categoryId && c.type === res.type,
        );
      if (okCat && res.categoryId !== null) {
        setCategoryId(String(res.categoryId));
        setSource("llm");
        setTouched(false);
      } else {
        setCategoryId("");
        setSource(null);
      }
      setScanNote("Đã điền từ hóa đơn. Kiểm tra lại trước khi lưu.");
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setScanning(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function onFormPaste(e: ClipboardEvent<HTMLFormElement>) {
    if (tx) return;
    const item = Array.from(e.clipboardData.items).find((it) =>
      it.type.startsWith("image/"),
    );
    const file = item?.getAsFile();
    if (file) {
      e.preventDefault();
      void handleReceiptFile(file);
    }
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
      else
        await createTransaction({
          ...body,
          isAutoCategorized: !touched && source !== null,
        });
      onSaved({ date: date || todayISO(), amount: Number(amount), type });
    } catch (err) {
      setError(errMsg(err));
      setSaving(false);
    }
  }

  return (
    <Modal title={tx ? "Sửa giao dịch" : "Thêm giao dịch"} onClose={onClose}>
      <form className="pg-form" onSubmit={submit} onPaste={onFormPaste}>
        {!tx && (
          <div className="rc-scan">
            <div className="rc-scan-main">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="sr-file-input"
                onChange={(e) => void handleReceiptFile(e.target.files?.[0])}
              />
              <button
                type="button"
                className="pg-btn rc-btn"
                disabled={scanning}
                onClick={() => fileRef.current?.click()}
              >
                <LuCamera size={16} aria-hidden="true" />
                {scanning ? "Đang đọc hóa đơn..." : "Quét hóa đơn / Bill"}
              </button>
              <small className="pg-muted">
                {scanNote || "Chụp, chọn ảnh hoặc dán (Ctrl+V)"}
              </small>
            </div>
            {receiptUrl && (
              <button
                type="button"
                className="rc-thumb"
                title="Bấm để xem rõ hóa đơn"
                aria-label="Xem ảnh hóa đơn phóng to"
                onClick={() => setPreviewOpen(true)}
              >
                <img src={receiptUrl} alt="Ảnh hóa đơn" />
              </button>
            )}
          </div>
        )}
        {previewOpen &&
          receiptUrl &&
          createPortal(
            <div
              className="rc-lightbox"
              role="dialog"
              aria-modal="true"
              aria-label="Xem ảnh hóa đơn"
              onClick={() => setPreviewOpen(false)}
            >
              <button
                type="button"
                className="rc-lightbox-close"
                aria-label="Đóng ảnh"
                onClick={() => setPreviewOpen(false)}
              >
                <LuX size={20} />
              </button>
              <img
                src={receiptUrl}
                alt="Ảnh hóa đơn phóng to"
                onClick={(e) => e.stopPropagation()}
              />
            </div>,
            document.body,
          )}
        {error && (
          <p className="pg-error" role="alert">
            {error}
          </p>
        )}

        <div
          className="seg pg-type"
          role="radiogroup"
          aria-label="Loại giao dịch"
          data-type={type}
        >
          <span className="pg-type-thumb" aria-hidden="true" />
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

        <label className="pg-label">
          Ghi chú
          <input
            className="pg-input"
            maxLength={255}
            placeholder="Ví dụ: grab đi làm, cơm trưa"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
          />
        </label>

        <div className="pg-row2">
          <label className="pg-label">
            Danh mục
            <select
              className="pg-select"
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setTouched(true);
                setSource(null);
              }}
            >
              <option value="">Chọn danh mục</option>
              {cats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {!touched && busy ? (
              <small className="pg-muted">Đang gợi ý danh mục...</small>
            ) : !touched && source ? (
              <small className="pg-muted">
                Tự chọn theo {SOURCE_LABEL[source]}. Bạn có thể đổi lại.
              </small>
            ) : null}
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

        <label className="pg-label">
          Ngày
          <input
            className="pg-input"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>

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
