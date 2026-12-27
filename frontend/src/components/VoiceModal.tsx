import { createElement, useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  LuCalendar,
  LuCheck,
  LuInfo,
  LuMic,
  LuMicOff,
  LuPencil,
  LuSparkles,
  LuVolume2,
} from "react-icons/lu";
import { createTransaction, parseTransactionText } from "../api/finance";
import type { Category, SavedTx, Wallet } from "../api/finance";
import { categoryColor, categoryIcon } from "../utils/categoryIcon";
import { errMsg, money } from "../utils/format";
import { speechSupported, useSpeech } from "../utils/useSpeech";
import { dateLabel, parseVoice } from "../utils/voiceParser";
import type { TxDraft, VoiceResult } from "../utils/voiceParser";
import Modal from "./Modal";
import "./Fab.css";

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

function CategoryBadgeIcon({
  name,
  type,
}: {
  name: string;
  type: "income" | "expense";
}) {
  return createElement(categoryIcon(name, type), {
    size: 16,
    color: categoryColor(name, type),
    "aria-hidden": true,
  });
}

export default function VoiceModal({
  wallets,
  categories,
  onClose,
  onSaved,
  onEdit,
}: Props) {
  const [heard, setHeard] = useState("");
  const [typed, setTyped] = useState("");
  const [parsed, setParsed] = useState<VoiceResult | null>(null);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [walletId, setWalletId] = useState(() => initialWallet(wallets));
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiEnhanced, setAiEnhanced] = useState(false);
  const reqIdRef = useRef(0);
  const canSpeech = speechSupported();

  const analyze = useCallback(
    async (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      const reqId = ++reqIdRef.current;

      // 1) Tách tức thì bằng luật nội bộ
      const local = parseVoice(clean, categories);
      setHeard(clean);
      setParsed(local);
      setCategoryId(local.categoryId);
      setSaveError("");
      setAiEnhanced(false);

      // 2) Tăng cường bằng Gemini (tách ví, ngày phức tạp, ghi chú sạch, ngữ cảnh dài)
      if (clean.length < 2) return;
      setAiBusy(true);
      try {
        const ai = await parseTransactionText(clean);
        if (reqId !== reqIdRef.current) return;
        if (ai.available && ai.recognized && ai.amount) {
          const validCat =
            ai.categoryId !== null &&
            categories.some(
              (c) => c.id === ai.categoryId && c.type === ai.type,
            );
          const nextCatId = validCat
            ? ai.categoryId
            : local.type === ai.type
              ? local.categoryId
              : null;

          setParsed({
            amount: ai.amount,
            type: ai.type,
            categoryId: nextCatId,
            description: ai.description || local.description,
            date: ai.date ?? local.date,
          });
          setCategoryId(nextCatId);
          if (
            ai.walletId !== null &&
            wallets.some((w) => w.id === ai.walletId)
          ) {
            setWalletId(String(ai.walletId));
          }
          setAiEnhanced(true);
        }
      } catch {
        /* giữ nguyên kết quả local nếu AI lỗi */
      } finally {
        if (reqId === reqIdRef.current) setAiBusy(false);
      }
    },
    [categories, wallets],
  );

  const { listening, interim, error, start, stop } = useSpeech((text) => {
    setTyped(text);
    void analyze(text);
  });

  // Trên desktop: mở modal là nghe luôn. Trên điện thoại (đặc biệt iOS): buộc phải chạm trực tiếp vào nút micro mới được cấp quyền.
  useEffect(() => {
    if (!canSpeech) return;
    const isMobile =
      window.matchMedia?.("(pointer: coarse)").matches ||
      /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    if (isMobile) return;
    const t = setTimeout(start, 300);
    return () => clearTimeout(t);
  }, [start, canSpeech]);

  const category = categories.find((c) => c.id === categoryId) ?? null;
  const type = category?.type ?? parsed?.type ?? "expense";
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

  function submitTyped(e: FormEvent) {
    e.preventDefault();
    if (listening) stop();
    if (typed.trim().length < 2) return;
    void analyze(typed);
  }

  const hint = !canSpeech
    ? "Gõ một câu tự nhiên bên dưới để AI tách giao dịch"
    : listening
      ? "Đang nghe, bạn cứ nói..."
      : heard
        ? "Chạm để nói lại"
        : "Chạm vào micro rồi nói, ví dụ: “Ăn sáng 20 nghìn”";

  return (
    <Modal title="Nhập nhanh bằng giọng nói / câu" onClose={onClose}>
      <div className="vc">
        {canSpeech && (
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
        )}

        <form className="vc-text-form" onSubmit={submitTyped}>
          <input
            className="pg-input"
            maxLength={300}
            placeholder="Hoặc gõ câu: “Hôm qua ăn lẩu 450k trả bằng Mb Bank”"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
          <button
            type="submit"
            className="pg-btn"
            disabled={aiBusy || typed.trim().length < 2}
          >
            <LuSparkles size={15} aria-hidden="true" />
            {aiBusy ? "Đang tách..." : "Tách"}
          </button>
        </form>

        {error && (
          <p className="pg-error" role="alert">
            {error}
          </p>
        )}

        <div className="vc-card">
          <small>
            <LuVolume2 size={14} /> Nội dung nhận được:
          </small>
          <p className="vc-heard">{shown ? `“${shown}”` : "…"}</p>
        </div>

        {parsed && !listening && (
          <div className={`vc-card vc-result${parsed.amount ? "" : " warn"}`}>
            {parsed.amount ? (
              <>
                <small className="vc-ok">
                  <LuCheck size={14} /> Nhận diện thành công
                  {aiBusy && (
                    <span className="vc-ai-tag">Đang tinh chỉnh AI...</span>
                  )}
                  {!aiBusy && aiEnhanced && (
                    <span className="vc-ai-tag">Đã tối ưu bằng AI</span>
                  )}
                </small>
                <div className="vc-result-top">
                  <strong className="vc-amount">{money(parsed.amount)}</strong>
                  <label className="vc-cat">
                    <CategoryBadgeIcon
                      name={category?.name ?? ""}
                      type={type}
                    />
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
