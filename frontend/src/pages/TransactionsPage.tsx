import { useEffect, useState } from "react";
import {
  LuArrowDownLeft,
  LuArrowUpRight,
  LuChevronLeft,
  LuChevronRight,
  LuPencil,
  LuPlus,
  LuScale,
  LuSearch,
  LuTrash2,
  LuMic,
} from "react-icons/lu";
import {
  deleteTransaction,
  getCategories,
  getTransactions,
  getWallets,
} from "../api/finance";
import type {
  Category,
  Transaction,
  TxFilters,
  TxList,
  Wallet,
} from "../api/finance";
import Money from "../components/Money";
import TransactionModal from "../components/TransactionModal";
import { useToast } from "../components/toastContext";
import { dateVN, errMsg, todayISO } from "../utils/format";
import "./pages.css";
import { categoryIcon, categoryIconStyle } from "../utils/categoryIcon";
import { useSearchParams } from "react-router-dom";
import { useHideBalance } from "../utils/hideBalance";
import VoiceModal from "../components/VoiceModal";
import { speechSupported } from "../utils/useSpeech";
import type { TxDraft } from "../utils/voiceParser";
import "./plans.css";

const EMPTY: TxFilters = {
  page: 1,
  q: "",
  walletId: "",
  categoryId: "",
  type: "",
  from: "",
  to: "",
};

function groupByDate(items: Transaction[]) {
  const m = new Map<string, Transaction[]>();
  for (const t of items) {
    const a = m.get(t.transactionDate);
    if (a) a.push(t);
    else m.set(t.transactionDate, [t]);
  }
  return [...m];
}

function dayLabel(s: string) {
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (s === todayISO()) return "Hôm nay";
  if (s === y.toLocaleDateString("en-CA")) return "Hôm qua";
  const wd = new Date(`${s}T00:00:00`).toLocaleDateString("vi-VN", {
    weekday: "long",
  });
  return `${wd}, ${dateVN(s)}`;
}

export default function TransactionsPage() {
  const toast = useToast();
  const [sp] = useSearchParams();
  const initialQ = sp.get("q") ?? "";
  const [filters, setFilters] = useState<TxFilters>(() => ({
    ...EMPTY,
    from: sp.get("from") ?? "",
    to: sp.get("to") ?? "",
    categoryId: sp.get("categoryId") ?? "",
    q: initialQ,
  }));
  const [qInput, setQInput] = useState(initialQ);
  const urlQ = sp.get("q") ?? "";
  const [prevUrlQ, setPrevUrlQ] = useState(urlQ);
  if (urlQ !== prevUrlQ) {
    setPrevUrlQ(urlQ);
    setQInput(urlQ);
    setFilters((f) => ({ ...f, q: urlQ, page: 1 }));
  }
  const [data, setData] = useState<TxList | null>(null);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [totalBalance, setTotalBalance] = useState(0);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  const [editing, setEditing] = useState<Transaction | "new" | null>(null);
  const [hidden] = useHideBalance();
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [draft, setDraft] = useState<TxDraft | null>(null);

  useEffect(() => {
    Promise.all([getWallets(), getCategories()])
      .then(([w, c]) => {
        setWallets(w.items);
        setCategories(c);
      })
      .catch((e) => setError(errMsg(e)));
  }, []);

  useEffect(() => {
    const onChanged = () => setTick((t) => t + 1);
    window.addEventListener("finance:changed", onChanged);
    return () => window.removeEventListener("finance:changed", onChanged);
  }, []);

  // Tổng số dư: tải lại mỗi khi có thay đổi (tick)
  useEffect(() => {
    let off = false;
    getWallets()
      .then((w) => {
        if (off) return;
        setTotalBalance(w.summary.totalBalance);
        setWallets(w.items);
      })
      .catch(() => {});
    return () => {
      off = true;
    };
  }, [tick]);

  useEffect(() => {
    const t = setTimeout(
      () =>
        setFilters((f) => (f.q === qInput ? f : { ...f, q: qInput, page: 1 })),
      300,
    );
    return () => clearTimeout(t);
  }, [qInput]);

  useEffect(() => {
    let off = false;
    getTransactions(filters)
      .then((d) => {
        if (off) return;
        setData(d);
        setError("");
      })
      .catch((e) => {
        if (!off) setError(errMsg(e));
      });
    return () => {
      off = true;
    };
  }, [filters, tick]);

  const set = (patch: Partial<TxFilters>) =>
    setFilters((f) => ({ ...f, ...patch, page: 1 }));
  const goPage = (page: number) => setFilters((f) => ({ ...f, page }));
  const reload = () => setTick((t) => t + 1);

  async function remove(tx: Transaction) {
    if (!window.confirm("Xóa giao dịch này? Số dư ví sẽ được hoàn lại."))
      return;
    try {
      await deleteTransaction(tx.id);
      toast.success("Đã xóa giao dịch, số dư ví đã hoàn lại");
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  const catOptions = categories.filter(
    (c) => !filters.type || c.type === filters.type,
  );
  const hasFilter =
    JSON.stringify({ ...filters, page: 1 }) !== JSON.stringify(EMPTY);
  const income = data?.summary.income ?? 0;
  const expense = data?.summary.expense ?? 0;

  return (
    <div className="pg">
      <section className="tx-sum">
        <div className="tx-sc hero">
          <span className="tx-sc-label">
            <LuScale size={16} /> Chênh lệch
          </span>
          <span className="tx-sc-bal">
            <small>Tổng số dư ví</small>
            <Money
              value={totalBalance}
              hidden={hidden}
              unit="VND"
              className="money-vnd"
            />
          </span>
          <strong className="tx-sc-amount">
            <Money value={income - expense} hidden={hidden} />
          </strong>
          <small className="tx-count">
            <b>{data ? data.total : "…"}</b> giao dịch ·{" "}
            {hasFilter ? "theo bộ lọc hiện tại" : "tất cả"}
          </small>
        </div>
        <div className="tx-sc">
          <span className="tx-sc-label inc">
            <LuArrowDownLeft size={16} /> Thu nhập
          </span>
          <strong className="tx-sc-amount inc">
            <Money value={income} />
          </strong>
        </div>
        <div className="tx-sc">
          <span className="tx-sc-label exp">
            <LuArrowUpRight size={16} /> Chi tiêu
          </span>
          <strong className="tx-sc-amount exp">
            <Money value={expense} />
          </strong>
        </div>
      </section>

      <div className="pg-head">
        <div className="pg-search tx-search">
          <LuSearch size={16} />
          <input
            className="pg-input"
            placeholder="Tìm trong ghi chú"
            value={qInput}
            onChange={(e) => setQInput(e.target.value)}
            aria-label="Tìm trong ghi chú"
          />
        </div>
        <div className="pg-actions">
          {speechSupported() && (
            <button
              type="button"
              className="pg-btn"
              onClick={() => setVoiceOpen(true)}
              disabled={wallets.length === 0 || categories.length === 0}
            >
              <LuMic size={16} /> Nói để thêm
            </button>
          )}
          <button
            type="button"
            className="pg-btn primary"
            onClick={() => setEditing("new")}
            disabled={wallets.length === 0}
          >
            <LuPlus size={16} /> Thêm giao dịch
          </button>
        </div>
      </div>

      {error && (
        <p className="pg-error" role="alert">
          {error}
        </p>
      )}

      <div className="pg-filters">
        <select
          className="pg-select"
          aria-label="Loại"
          value={filters.type}
          onChange={(e) =>
            set({ type: e.target.value as TxFilters["type"], categoryId: "" })
          }
        >
          <option value="">Tất cả loại</option>
          <option value="expense">Chi tiêu</option>
          <option value="income">Thu nhập</option>
        </select>
        <select
          className="pg-select"
          aria-label="Ví"
          value={filters.walletId}
          onChange={(e) => set({ walletId: e.target.value })}
        >
          <option value="">Tất cả ví</option>
          {wallets.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
        <select
          className="pg-select"
          aria-label="Danh mục"
          value={filters.categoryId}
          onChange={(e) => set({ categoryId: e.target.value })}
        >
          <option value="">Tất cả danh mục</option>
          {catOptions.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <label className="pg-date">
          <span>Từ</span>
          <input
            className="pg-input"
            type="date"
            value={filters.from}
            onChange={(e) => set({ from: e.target.value })}
          />
        </label>
        <label className="pg-date">
          <span>Đến</span>
          <input
            className="pg-input"
            type="date"
            value={filters.to}
            onChange={(e) => set({ to: e.target.value })}
          />
        </label>
        {hasFilter && (
          <button
            type="button"
            className="pg-btn"
            onClick={() => {
              setQInput("");
              setFilters(EMPTY);
            }}
          >
            Xóa lọc
          </button>
        )}
      </div>

      <div className="tx-body">
        {!data ? (
          <p className="pg-empty">Đang tải...</p>
        ) : data.items.length === 0 ? (
          <div className="pg-card">
            <p className="pg-empty">
              {hasFilter
                ? "Không có giao dịch nào khớp bộ lọc."
                : "Chưa có giao dịch nào. Bấm “Thêm giao dịch” để ghi khoản đầu tiên."}
            </p>
          </div>
        ) : (
          <div className="pg-card tx-ledger">
            <div className="tx-line tx-thead" aria-hidden="true">
              <span>Giao dịch</span>
              <span>Danh mục</span>
              <span>Ví</span>
              <span className="r">Số tiền</span>
              <span />
            </div>
            {groupByDate(data.items).map(([date, list]) => (
              <div key={date} className="tx-group">
                <div className="tx-dayhead">{dayLabel(date)}</div>
                {list.map((t) => {
                  const Icon = categoryIcon(t.category.name, t.type);
                  return (
                    <div className="tx-line" key={t.id}>
                      <div className="tx-who">
                        <span
                          className="tx-ico colored"
                          style={categoryIconStyle(t.category.name, t.type)}
                          aria-hidden="true"
                        >
                          <Icon size={20} />
                        </span>
                        <strong>{t.description || t.category.name}</strong>
                        {t.isAutoCategorized && (
                          <em
                            className="tx-auto"
                            title="Danh mục được tự chọn. Bấm sửa để đổi."
                          >
                            Tự động
                          </em>
                        )}
                      </div>
                      <span className="tx-cat">{t.category.name}</span>
                      <span className="tx-wal">{t.wallet.name}</span>
                      <span
                        className={`tx-amount ${t.type === "income" ? "inc" : "exp"}`}
                      >
                        <Money
                          value={t.amount}
                          sign={t.type === "income" ? "+" : "−"}
                        />
                      </span>
                      <div className="tx-acts">
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label="Sửa giao dịch"
                          title="Sửa"
                          onClick={() => setEditing(t)}
                        >
                          <LuPencil size={16} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label="Xóa giao dịch"
                          title="Xóa"
                          onClick={() => void remove(t)}
                        >
                          <LuTrash2 size={16} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>

      {data && data.total > 0 && (
        <div className="pg-pager">
          <span className="pg-muted">
            Hiển thị {(data.page - 1) * data.limit + 1}–
            {Math.min(data.page * data.limit, data.total)}
          </span>
          <div className="pg-actions">
            <button
              type="button"
              className="icon-btn"
              aria-label="Trang trước"
              disabled={data.page <= 1}
              onClick={() => goPage(data.page - 1)}
            >
              <LuChevronLeft size={18} />
            </button>
            <span className="money">
              {data.page} / {data.totalPages}
            </span>
            <button
              type="button"
              className="icon-btn"
              aria-label="Trang sau"
              disabled={data.page >= data.totalPages}
              onClick={() => goPage(data.page + 1)}
            >
              <LuChevronRight size={18} />
            </button>
          </div>
        </div>
      )}

      {voiceOpen && (
        <VoiceModal
          wallets={wallets}
          categories={categories}
          onClose={() => setVoiceOpen(false)}
          onSaved={() => {
            toast.success("Đã thêm giao dịch bằng giọng nói");
            setVoiceOpen(false);
            reload();
          }}
          onEdit={(d) => {
            setVoiceOpen(false);
            setDraft(d);
            setEditing("new");
          }}
        />
      )}

      {editing && (
        <TransactionModal
          wallets={wallets}
          categories={categories}
          tx={editing === "new" ? null : editing}
          draft={editing === "new" ? draft : null}
          onClose={() => {
            setEditing(null);
            setDraft(null);
          }}
          onSaved={() => {
            toast.success(
              editing === "new" ? "Đã thêm giao dịch" : "Đã cập nhật giao dịch",
            );
            setEditing(null);
            setDraft(null);
            reload();
          }}
        />
      )}
    </div>
  );
}
