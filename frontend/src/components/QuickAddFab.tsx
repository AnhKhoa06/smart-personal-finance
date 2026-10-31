import { useCallback, useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { createPortal } from "react-dom";
import { LuMic, LuPencil, LuPlus } from "react-icons/lu";
import { getCategories, getWallets } from "../api/finance";
import type { Category, SavedTx, Wallet } from "../api/finance";
import { errMsg, todayISO } from "../utils/format";
import { speechSupported } from "../utils/useSpeech";
import type { TxDraft } from "../utils/voiceParser";
import TransactionModal from "./TransactionModal";
import VoiceModal from "./VoiceModal";
import { useToast } from "./toastContext";
import "./Fab.css";

const LAST_WALLET = "voice:walletId"; // dùng chung với nhập giọng nói

function pickWallet(wallets: Wallet[]) {
  try {
    const s = localStorage.getItem(LAST_WALLET);
    const w = wallets.find((x) => String(x.id) === s);
    if (w) return w.id;
  } catch {
    /* bỏ qua */
  }
  return wallets[0]?.id ?? 0;
}

type Mode = "manual" | "voice";

export default function QuickAddFab({
  onSaved,
}: {
  onSaved: (s: SavedTx) => void;
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [draft, setDraft] = useState<TxDraft | null>(null);

  const canVoice = speechSupported();

  const load = useCallback(async () => {
    try {
      const [w, c] = await Promise.all([getWallets(), getCategories()]);
      setWallets(w.items);
      setCategories(c);
      setLoaded(true);
      return w.items;
    } catch (e) {
      toast.error(errMsg(e));
      return null;
    }
  }, [toast]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next && !loaded) await load();
  }

  async function choose(mode: Mode) {
    setOpen(false);
    // Luôn tải lại để ví và danh mục mới tạo có mặt
    const list = await load();
    if (!list) return;
    if (list.length === 0) {
      toast.warning("Hãy tạo ví trước khi thêm giao dịch");
      return;
    }
    if (mode === "voice") {
      setVoiceOpen(true);
      return;
    }
    setDraft({
      type: "expense",
      walletId: pickWallet(list),
      categoryId: null,
      amount: 0,
      description: "",
      date: todayISO(),
    });
  }

  const options: { mode: Mode; label: string; Icon: typeof LuPlus }[] = [
    ...(canVoice
      ? [{ mode: "voice" as const, label: "Nói để thêm", Icon: LuMic }]
      : []),
    { mode: "manual", label: "Thêm giao dịch", Icon: LuPencil },
  ];

  return createPortal(
    <>
      {open && <div className="fab-scrim" onClick={() => setOpen(false)} />}

      <div className={`fab${open ? " open" : ""}`}>
        <div className="fab-menu" role="menu" aria-hidden={!open}>
          {options.map(({ mode, label, Icon }, i) => (
            <button
              key={mode}
              type="button"
              role="menuitem"
              tabIndex={open ? 0 : -1}
              className={`fab-opt ${mode}`}
              style={{ "--n": options.length - 1 - i } as CSSProperties}
              onClick={() => void choose(mode)}
            >
              <span className="fab-opt-label">{label}</span>
              <span className="fab-opt-ico">
                <Icon size={20} />
              </span>
            </button>
          ))}
        </div>

        <button
          type="button"
          className="fab-main"
          onClick={() => void toggle()}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={open ? "Đóng menu thêm nhanh" : "Thêm giao dịch nhanh"}
          title="Thêm nhanh"
        >
          <LuPlus size={26} strokeWidth={2.4} />
        </button>
      </div>

      {voiceOpen && (
        <VoiceModal
          wallets={wallets}
          categories={categories}
          onClose={() => setVoiceOpen(false)}
          onSaved={(s) => {
            toast.success("Đã thêm giao dịch bằng giọng nói");
            setVoiceOpen(false);
            onSaved(s);
          }}
          onEdit={(d) => {
            setVoiceOpen(false);
            setDraft(d);
          }}
        />
      )}

      {draft && (
        <TransactionModal
          wallets={wallets}
          categories={categories}
          tx={null}
          draft={draft}
          onClose={() => setDraft(null)}
          onSaved={(s) => {
            toast.success("Đã thêm giao dịch");
            setDraft(null);
            onSaved(s);
          }}
        />
      )}
    </>,
    document.body,
  );
}
