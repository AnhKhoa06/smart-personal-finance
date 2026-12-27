import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { createPortal } from "react-dom";
import { LuCamera, LuMic, LuPencil, LuPlus } from "react-icons/lu";
import { getCategories, getWallets, scanReceipt } from "../api/finance";
import type { Category, SavedTx, Wallet } from "../api/finance";
import { errMsg, todayISO } from "../utils/format";
import { toReceiptDataUrl } from "../utils/receiptImage";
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

type Mode = "manual" | "voice" | "receipt";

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
  const [scanning, setScanning] = useState(false);
  const receiptRef = useRef<HTMLInputElement>(null);
  const pendingLoadRef = useRef<Promise<Wallet[] | null> | null>(null);

  const canVoice = speechSupported();
  const isMobile =
    typeof window !== "undefined" &&
    ((typeof window.matchMedia === "function" &&
      window.matchMedia("(pointer: coarse)").matches) ||
      /iPhone|iPad|iPod|Android/i.test(navigator.userAgent));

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

  function choose(mode: Mode) {
    setOpen(false);
    if (mode === "receipt") {
      if (loaded && wallets.length === 0) {
        toast.warning("Hãy tạo ví trước khi thêm giao dịch");
        return;
      }
      // Gọi .click() đồng bộ ngay trong user gesture để iOS/Android mở camera trực tiếp không bị chặn
      pendingLoadRef.current = load();
      receiptRef.current?.click();
      return;
    }
    void chooseAsync(mode);
  }

  async function chooseAsync(mode: Exclude<Mode, "receipt">) {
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

  async function onPickReceipt(file: File | undefined) {
    if (!file || scanning) return;
    setScanning(true);
    toast.info("Đang đọc hóa đơn...");
    try {
      const loadPromise = pendingLoadRef.current ?? load();
      pendingLoadRef.current = null;
      const [dataUrl, loadedWallets] = await Promise.all([
        toReceiptDataUrl(file),
        loadPromise,
      ]);
      const list = loadedWallets ?? wallets;
      if (list.length === 0) {
        toast.warning("Hãy tạo ví trước khi thêm giao dịch");
        return;
      }
      const res = await scanReceipt(dataUrl);
      if (!res.available) {
        toast.error("AI quét hóa đơn tạm thời chưa sẵn sàng.");
        return;
      }
      if (!res.recognized || !res.amount) {
        toast.warning("Chưa đọc được số tiền trên ảnh, bạn nhập tay nhé.");
      }
      setDraft({
        type: res.type,
        walletId: pickWallet(list),
        categoryId: res.categoryId,
        amount: res.amount ?? 0,
        description: res.description,
        date: res.date ?? todayISO(),
        receiptImage: dataUrl,
      });
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setScanning(false);
      if (receiptRef.current) receiptRef.current.value = "";
    }
  }

  const options: { mode: Mode; label: string; Icon: typeof LuPlus }[] = [
    {
      mode: "voice",
      label: canVoice ? "Nói / Nhập câu" : "Nhập nhanh bằng câu",
      Icon: LuMic,
    },
    { mode: "receipt", label: "Quét hóa đơn", Icon: LuCamera },
    { mode: "manual", label: "Thêm giao dịch", Icon: LuPencil },
  ];

  return createPortal(
    <>
      <input
        ref={receiptRef}
        type="file"
        accept="image/*"
        capture={isMobile ? "environment" : undefined}
        className="sr-file-input"
        onChange={(e) => void onPickReceipt(e.target.files?.[0])}
      />
      {scanning && (
        <div className="rc-scanning" role="status" aria-live="polite">
          <span className="rc-spin" aria-hidden="true" />
          <span>Đang đọc hóa đơn...</span>
        </div>
      )}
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
              onClick={() => choose(mode)}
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
