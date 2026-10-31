import { useEffect, useState } from "react";
import {
  LuCalendar,
  LuCheck,
  LuInfo,
  LuMic,
  LuMicOff,
  LuPencil,
  LuVolume2,
} from "react-icons/lu";
import { createTransaction } from "../api/finance";
import type { Category, SavedTx, Wallet } from "../api/finance";
import { categoryIcon } from "../utils/categoryIcon";
import { errMsg, money } from "../utils/format";
import { useSpeech } from "../utils/useSpeech";
import { dateLabel, parseVoice } from "../utils/voiceParser";
import type { TxDraft, VoiceResult } from "../utils/voiceParser";
import Modal from "./Modal";

type Props = {
  wallets: Wallet[];
  categories: Category[];
  onClose: () => void;
  onSaved: (saved: SavedTx) => void;
  onEdit: (draft: TxDraft) => void;
};

const LAST_WALLET = "voice:walletId";

function initialWallet(wallets: Wallet[]) {
  try {
    const s = localStorage.getItem(LAST_WALLET);
    if (s && wallets.some((w) => String(w.id) === s)) return s;
  } catch {
    /* localStorage bị chặn thì dùng ví đầu tiên */
  }
  return String(wallets[0]?.id ?? "");
}

export default function VoiceModal({
  wallets,
  categories,
  onClose,
  onSaved,
  onEdit,
}: Props) {
  const [heard, setHeard] = useState("");
  const [parsed, setParsed] = useState<VoiceResult | null>(null);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [walletId, setWalletId] = useState(() => initialWallet(wallets));
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const { listening, interim, error, start, stop } = useSpeech((text) => {
    const r = parseVoice(text, categories);
    setHeard(text);
    setParsed(r);
    setCategoryId(r.categoryId);
    setSaveError("");
  });

  // Mở modal là nghe luôn, giống app mẫu. Trễ một nhịp để tránh start/abort hai lần ở StrictMode.
  useEffect(() => {
    const t = setTimeout(start, 300);
    return () => clearTimeout(t);
  }, [start]);

  const category = categories.find((c) => c.id === categoryId) ?? null;
  const type = category?.type ?? parsed?.type ?? "expense";
  const Icon = categoryIcon(category?.name ?? "", type);
  const shown = listening ? interim : heard;
  const canSave =
    !!parsed?.amount && categoryId !== null && !!walletId && !saving;

  function toggle() {
    if (listening) {
      stop();
      return;
    }
    setParsed(null);
    setHeard("");
    setSaveError("");
    start();
  }

  async function save() {
    if (!parsed?.amount || categoryId === null || !walletId) return;
    setSaving(true);
    setSaveError("");
    try {
      await createTransaction({
        walletId: Number(walletId),
        categoryId,
        amount: parsed.amount,
        description: parsed.description || undefined,
        transactionDate: parsed.date,
      });
      try {
        localStorage.setItem(LAST_WALLET, walletId);
      } catch {
        /* bỏ qua */
      }
      onSaved({ date: parsed.date, amount: parsed.amount, type });
    } catch (e) {
      setSaveError(errMsg(e));
      setSaving(false);
    }
  }

  function edit() {
    if (!parsed) return;
    onEdit({
      type,
      walletId: Number(walletId),
      categoryId,
      amount: parsed.amount ?? 0,
      description: parsed.description,
      date: parsed.date,
    });
  }

  const hint = listening
    ? "Đang nghe, bạn cứ nói..."
    : heard
      ? "Chạm để nói lại"
      : "Chạm vào micro rồi nói, ví dụ: “Ăn sáng 20 nghìn”";

  return (
    <Modal title="Nhập chi tiêu bằng giọng nói" onClose={onClose}>
      <div className="vc">
        <div className="vc-mic-wrap">
          <button
            type="button"
            className={`vc-mic${listening ? " on" : ""}`}
            onClick={toggle}
            aria-label={listening ? "Dừng nghe" : "Bắt đầu nói"}
          >
            {listening ? <LuMic size={34} /> : <LuMicOff size={34} />}
          </button>
          <div
            className={`vc-bars${listening ? " on" : ""}`}
            aria-hidden="true"
          >
            <i />
            <i />
            <i />
            <i />
            <i />
          </div>
          <p className="vc-hint" aria-live="polite">
            {hint}
          </p>
        </div>

        {error && (
          <p className="pg-error" role="alert">
            {error}
          </p>
        )}

        <div className="vc-card">
          <small>
            <LuVolume2 size={14} /> Lời bạn nói:
          </small>
          <p className="vc-heard">{shown ? `“${shown}”` : "…"}</p>
        </div>

        {parsed && !listening && (
          <div className={`vc-card vc-result${parsed.amount ? "" : " warn"}`}>
            {parsed.amount ? (
              <>
                <small className="vc-ok">
                  <LuCheck size={14} /> Nhận diện thành công
                </small>
                <div className="vc-result-top">
                  <strong className="vc-amount">{money(parsed.amount)}</strong>
                  <label className="vc-cat">
                    <Icon size={16} aria-hidden="true" />
                    <select
                      aria-label="Danh mục"
                      value={categoryId ?? ""}
                      onChange={(e) =>
                        setCategoryId(
                          e.target.value ? Number(e.target.value) : null,
                        )
                      }
                    >
                      <option value="">Chọn danh mục</option>
                      <optgroup label="Chi tiêu">
                        {categories
                          .filter((c) => c.type === "expense")
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                      </optgroup>
                      <optgroup label="Thu nhập">
                        {categories
                          .filter((c) => c.type === "income")
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                      </optgroup>
                    </select>
                  </label>
                </div>
                <div className="vc-meta">
                  <span>
                    <LuPencil size={14} />{" "}
                    {parsed.description || category?.name || "Không có ghi chú"}
                  </span>
                  <span>
                    <LuCalendar size={14} /> {dateLabel(parsed.date)}
                  </span>
                </div>
                <label className="vc-wallet">
                  <span>Ví</span>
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
              </>
            ) : (
              <>
                <small className="vc-warn">
                  <LuInfo size={14} /> Chưa nhận ra số tiền
                </small>
                <p className="vc-warn-text">
                  Hãy nói lại có kèm số tiền, ví dụ “Cafe 30 nghìn” hoặc bấm
                  “Sửa chi tiết” để nhập tay.
                </p>
              </>
            )}
          </div>
        )}

        {saveError && (
          <p className="pg-error" role="alert">
            {saveError}
          </p>
        )}

        {parsed && !listening && (
          <div className="vc-foot">
            <button type="button" className="pg-btn" onClick={edit}>
              <LuPencil size={16} /> Sửa chi tiết
            </button>
            <button
              type="button"
              className="pg-btn primary"
              disabled={!canSave}
              onClick={() => void save()}
            >
              <LuCheck size={16} />
              {saving
                ? "Đang lưu..."
                : type === "income"
                  ? "Lưu thu nhập"
                  : "Lưu chi tiêu"}
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
