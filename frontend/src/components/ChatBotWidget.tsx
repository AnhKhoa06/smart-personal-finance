import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { createPortal } from "react-dom";
import {
  LuBot,
  LuCheck,
  LuRotateCcw,
  LuSend,
  LuSparkles,
  LuX,
} from "react-icons/lu";
import { useLocation } from "react-router-dom";
import { executeChatActions, sendChatMessage } from "../api/chatbot";
import type {
  ChatHistoryItem,
  ProposedTransaction,
  ProposedTransfer,
} from "../api/chatbot";
import { dateVN, errMsg, money } from "../utils/format";
import { useToast } from "./toastContext";
import "./ChatBotWidget.css";

type ActionStatus = "pending" | "saving" | "saved" | "dismissed";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  proposedTransactions?: ProposedTransaction[];
  proposedTransfer?: ProposedTransfer | null;
  actionStatus?: ActionStatus;
  suggestions?: string[];
};

const ROUTE_CHIPS: Record<string, string[]> = {
  "/": [
    "Tổng kết thu chi tháng này",
    "Nếu mua tai nghe 1 triệu có lố ngân sách không?",
    "Sáng ăn phở 45k, trưa đổ xăng 60k",
  ],
  "/budgets": [
    "Danh mục nào sắp vượt ngân sách?",
    "Nếu chi thêm 500k ăn uống có bị lố không?",
    "Tháng này tôi còn tiêu được bao nhiêu?",
  ],
  "/goals": [
    "Chi tiêu hiện tại có làm trễ mục tiêu không?",
    "Tôi cần tiết kiệm thêm bao nhiêu mỗi tháng?",
    "Nếu mua đồ 800k có ảnh hưởng mục tiêu không?",
  ],
  "/wallets": [
    "Số dư từng ví hiện tại là bao nhiêu?",
    "Chuyển 500k từ ngân hàng sang tiền mặt",
    "Ví nào đang chi nhiều nhất tháng này?",
  ],
  "/transactions": [
    "Tuần này tôi chi tiêu gì nhiều nhất?",
    "Sáng uống cà phê 35k, tối ăn cơm 50k",
    "Tổng kết chi tiêu 7 ngày gần nhất",
  ],
};

const DEFAULT_CHIPS = ROUTE_CHIPS["/"];

const WELCOME_MSG: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Xin chào! Mình là trợ lý tài chính AI. Bạn có thể hỏi số liệu thu chi thật, mô phỏng trước khi mua sắm (What-if), hoặc nhắn nhiều giao dịch / chuyển tiền trong 1 câu để mình ghi giúp.",
};

export default function ChatBotWidget() {
  const { pathname } = useLocation();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MSG]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const nextIdRef = useRef(1);
  const nextId = (prefix: string) => `${prefix}-${nextIdRef.current++}`;

  const contextChips = useMemo(
    () => ROUTE_CHIPS[pathname] ?? DEFAULT_CHIPS,
    [pathname],
  );

  const latestSuggestions = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (m.role === "assistant" && m.suggestions && m.suggestions.length > 0) {
        return m.suggestions;
      }
    }
    return contextChips;
  }, [messages, contextChips]);

  useEffect(() => {
    if (!open) return;
    bodyRef.current?.scrollTo({
      top: bodyRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, sending, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function send(text: string) {
    const clean = text.trim();
    if (!clean || sending) return;

    const userMsg: ChatMessage = {
      id: nextId("u"),
      role: "user",
      content: clean,
    };

    const history: ChatHistoryItem[] = messages
      .filter((m) => m.id !== "welcome")
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setSending(true);

    try {
      const res = await sendChatMessage({
        message: clean,
        route: pathname,
        history,
      });
      const hasAction =
        res.proposedTransactions.length > 0 || res.proposedTransfer !== null;

      setMessages((prev) => [
        ...prev,
        {
          id: nextId("a"),
          role: "assistant",
          content: res.reply,
          proposedTransactions: res.proposedTransactions,
          proposedTransfer: res.proposedTransfer,
          actionStatus: hasAction ? "pending" : undefined,
          suggestions: res.suggestions,
        },
      ]);
    } catch (e) {
      toast.error(errMsg(e));
      setMessages((prev) => [
        ...prev,
        {
          id: nextId("e"),
          role: "assistant",
          content: "Xin lỗi, hiện không thể kết nối trợ lý. Bạn thử lại sau nhé.",
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void send(input);
  }

  async function confirmAction(msg: ChatMessage) {
    if (msg.actionStatus !== "pending") return;

    setMessages((prev) =>
      prev.map((m) =>
        m.id === msg.id ? { ...m, actionStatus: "saving" } : m,
      ),
    );

    try {
      await executeChatActions({
        transactions: msg.proposedTransactions?.map((t) => ({
          walletId: t.walletId,
          categoryId: t.categoryId,
          amount: t.amount,
          description: t.description || undefined,
          transactionDate: t.date,
        })),
        transfer: msg.proposedTransfer
          ? {
              fromWalletId: msg.proposedTransfer.fromWalletId,
              toWalletId: msg.proposedTransfer.toWalletId,
              amount: msg.proposedTransfer.amount,
              note: msg.proposedTransfer.note || undefined,
              transferDate: msg.proposedTransfer.date,
            }
          : undefined,
      });

      setMessages((prev) =>
        prev.map((m) =>
          m.id === msg.id ? { ...m, actionStatus: "saved" } : m,
        ),
      );
      toast.success("Đã thực hiện thao tác từ trợ lý AI");
      const savedList = (msg.proposedTransactions ?? []).map((t) => ({
        date: t.date,
        amount: t.amount,
        type: t.type,
      }));
      window.dispatchEvent(
        new CustomEvent("finance:changed", { detail: { saved: savedList } }),
      );
    } catch (e) {
      toast.error(errMsg(e));
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msg.id ? { ...m, actionStatus: "pending" } : m,
        ),
      );
    }
  }

  function dismissAction(id: string) {
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, actionStatus: "dismissed" } : m)),
    );
  }

  function resetChat() {
    setMessages([WELCOME_MSG]);
    setInput("");
  }

  if (!open) {
    return createPortal(
      <button
        type="button"
        className="cb-trigger"
        onClick={() => setOpen(true)}
        aria-label="Mở trợ lý tài chính AI"
        title="Trợ lý tài chính AI"
      >
        <span className="cb-trigger-icon">
          <LuSparkles size={15} />
        </span>
        <span className="cb-trigger-label">Trợ lý AI</span>
      </button>,
      document.body,
    );
  }

  return createPortal(
    <>
      <div
        className="cb-scrim"
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />
      <section className="cb-panel" aria-label="Trợ lý tài chính AI">
      <header className="cb-head">
        <div className="cb-head-info">
          <div className="cb-avatar">
            <LuBot size={18} />
          </div>
          <div>
            <h3 className="cb-title">Trợ lý Tài chính AI</h3>
            <p className="cb-sub">Hỏi đáp số liệu · Mô phỏng What-if · Ghi nhanh</p>
          </div>
        </div>
        <div className="cb-head-actions">
          <button
            type="button"
            className="cb-icon-btn"
            onClick={resetChat}
            title="Cuộc trò chuyện mới"
            aria-label="Cuộc trò chuyện mới"
          >
            <LuRotateCcw size={15} />
          </button>
          <button
            type="button"
            className="cb-icon-btn"
            onClick={() => setOpen(false)}
            title="Đóng"
            aria-label="Đóng"
          >
            <LuX size={17} />
          </button>
        </div>
      </header>

      <div className="cb-body" ref={bodyRef}>
        {messages.map((m) => {
          const txs = m.proposedTransactions ?? [];
          const tr = m.proposedTransfer ?? null;
          const showCard =
            (txs.length > 0 || tr !== null) && m.actionStatus !== "dismissed";

          return (
            <div key={m.id} className={`cb-msg ${m.role}`}>
              <div className="cb-bubble">{m.content}</div>

              {showCard && (
                <div className="cb-action-card">
                  <div className="cb-action-title">
                    {tr ? "Đề xuất chuyển tiền" : `Đề xuất lưu ${txs.length} giao dịch`}
                  </div>

                  {txs.map((t, idx) => (
                    <div key={idx} className="cb-action-row">
                      <div className="cb-action-meta">
                        <strong>
                          {t.description || t.categoryName}
                        </strong>
                        <span>
                          {t.categoryName} · {t.walletName} · {dateVN(t.date)}
                        </span>
                      </div>
                      <span className={`cb-amt ${t.type}`}>
                        {t.type === "income" ? "+" : "-"}
                        {money(t.amount)}
                      </span>
                    </div>
                  ))}

                  {tr && (
                    <div className="cb-action-row">
                      <div className="cb-action-meta">
                        <strong>
                          {tr.fromWalletName} → {tr.toWalletName}
                        </strong>
                        <span>
                          {tr.note || "Chuyển tiền nội bộ"} · {dateVN(tr.date)}
                        </span>
                      </div>
                      <span className="cb-amt">{money(tr.amount)}</span>
                    </div>
                  )}

                  {m.actionStatus === "saved" ? (
                    <div className="cb-saved-badge">
                      <LuCheck size={15} />
                      <span>Đã lưu vào hệ thống</span>
                    </div>
                  ) : (
                    <div className="cb-action-btns">
                      <button
                        type="button"
                        className="cb-btn-save"
                        disabled={m.actionStatus === "saving"}
                        onClick={() => void confirmAction(m)}
                      >
                        <LuCheck size={14} />
                        {m.actionStatus === "saving"
                          ? "Đang lưu..."
                          : tr
                            ? "Xác nhận chuyển"
                            : `Lưu ${txs.length} giao dịch`}
                      </button>
                      <button
                        type="button"
                        className="cb-btn-skip"
                        disabled={m.actionStatus === "saving"}
                        onClick={() => dismissAction(m.id)}
                      >
                        Bỏ qua
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {sending && <div className="cb-typing">Đang phân tích dữ liệu của bạn...</div>}
      </div>

      {!sending && latestSuggestions.length > 0 && (
        <div className="cb-chips">
          {latestSuggestions.map((s) => (
            <button
              key={s}
              type="button"
              className="cb-chip"
              onClick={() => void send(s)}
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <form className="cb-foot" onSubmit={handleSubmit}>
        <input
          className="cb-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Hỏi chi tiêu, What-if hoặc ghi giao dịch..."
          maxLength={1000}
          disabled={sending}
        />
        <button
          type="submit"
          className="cb-send"
          disabled={!input.trim() || sending}
          aria-label="Gửi"
        >
          <LuSend size={16} />
        </button>
      </form>
    </section>
    </>,
    document.body,
  );
}
