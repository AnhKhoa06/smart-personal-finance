import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  LuChevronLeft,
  LuChevronRight,
  LuPencil,
  LuPiggyBank,
  LuPlus,
  LuTrash2,
  LuCopy,
} from "react-icons/lu";
import {
  copyBudgets,
  createBudget,
  deleteBudget,
  getBudgets,
  getCategories,
  updateBudget,
} from "../api/finance";
import type { Budget, BudgetList, Category } from "../api/finance";
import EmptyState from "../components/EmptyState";
import Modal from "../components/Modal";
import Money from "../components/Money";
import MoneyInput from "../components/MoneyInput";
import ProgressTrack from "../components/ProgressTrack";
import { useToast } from "../components/toastContext";
import { categoryIcon, categoryIconStyle } from "../utils/categoryIcon";
import { errMsg } from "../utils/format";
import "./pages.css";
import "./plans.css";

const pad = (n: number) => String(n).padStart(2, "0");
const thisMonth = () => new Date().toLocaleDateString("en-CA").slice(0, 7);

function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

const STATE_TEXT = {
  ok: "Trong hạn mức",
  warning: "Sắp chạm hạn mức",
  over: "Đã vượt hạn mức",
} as const;

function BudgetModal({
  month,
  budget,
  categories,
  onClose,
  onSaved,
}: {
  month: string;
  budget: Budget | null;
  categories: Category[]; // các danh mục chi tiêu chưa có ngân sách trong tháng
  onClose: () => void;
  onSaved: () => void;
}) {
  const [categoryId, setCategoryId] = useState(
    categories[0] ? String(categories[0].id) : "",
  );
  const [amount, setAmount] = useState(budget ? String(budget.amount) : "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!budget && !categoryId) return setError("Chọn danh mục");
    if (!Number(amount)) return setError("Nhập hạn mức chi");
    setSaving(true);
    try {
      if (budget) await updateBudget(budget.id, Number(amount));
      else
        await createBudget({
          categoryId: Number(categoryId),
          month,
          amount: Number(amount),
        });
      onSaved();
    } catch (err) {
      setError(errMsg(err));
      setSaving(false);
    }
  }

  return (
    <Modal
      title={
        budget ? `Sửa ngân sách "${budget.category.name}"` : "Thêm ngân sách"
      }
      onClose={onClose}
    >
      <form className="pg-form" onSubmit={submit}>
        {error && (
          <p className="pg-error" role="alert">
            {error}
          </p>
        )}
        {!budget && (
          <label className="pg-label">
            Danh mục chi tiêu
            <select
              className="pg-select"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="pg-label">
          Hạn mức chi trong tháng (₫)
          <MoneyInput value={amount} onChange={setAmount} />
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

export default function BudgetsPage() {
  const toast = useToast();
  const [month, setMonth] = useState(thisMonth);
  const [data, setData] = useState<BudgetList | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Budget | "new" | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await getBudgets(month));
      setError("");
    } catch (e) {
      setError(errMsg(e));
    }
  }, [month]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    getCategories()
      .then(setCategories)
      .catch((e) => setError(errMsg(e)));
  }, []);

  async function remove(b: Budget) {
    if (!window.confirm(`Xóa ngân sách "${b.category.name}"?`)) return;
    try {
      await deleteBudget(b.id);
      toast.success("Đã xóa ngân sách");
      await load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  async function copyFromPrev() {
    const prev = shiftMonth(month, -1);
    try {
      const r = await copyBudgets(prev, month);
      if (r.copied > 0) {
        toast.success(`Đã sao chép ${r.copied} ngân sách từ tháng trước`);
        await load();
      } else if (r.skipped > 0) {
        toast.error("Các danh mục này đã có ngân sách trong tháng rồi");
      } else {
        toast.error("Tháng trước chưa có ngân sách nào để sao chép");
      }
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  const [y, m] = month.split("-").map(Number);
  const today = new Date();
  const daysInMonth = new Date(y, m, 0).getDate();
  const isCurrent = month === thisMonth();
  // Mốc "lẽ ra đã dùng đến đâu": chỉ có ý nghĩa với tháng đang diễn ra
  const pace = isCurrent ? (today.getDate() / daysInMonth) * 100 : null;
  const daysLeft = isCurrent ? daysInMonth - today.getDate() : null;

  const used = new Set((data?.items ?? []).map((b) => b.categoryId));
  const free = categories.filter(
    (c) => c.type === "expense" && !used.has(c.id),
  );
  const s = data?.summary;

  const totalBudget = s?.totalBudget ?? 0;
  const totalSpent = s?.totalSpent ?? 0;
  const totalPct =
    totalBudget > 0 ? Math.floor((totalSpent / totalBudget) * 100) : 0;
  const totalStatus =
    totalBudget > 0 && totalSpent >= totalBudget
      ? "over"
      : totalPct >= 80
        ? "warning"
        : "ok";
  const left = totalBudget - totalSpent;

  return (
    <div className="pg pl-page">
      {error && (
        <p className="pg-error" role="alert">
          {error}
        </p>
      )}

      <section className={`pg-card pl-hero st-${totalStatus}`}>
        <div className="pl-hero-top">
          <div className="pl-month">
            <button
              type="button"
              className="icon-btn"
              aria-label="Tháng trước"
              onClick={() => setMonth((v) => shiftMonth(v, -1))}
            >
              <LuChevronLeft size={18} />
            </button>
            <strong>
              Tháng {m}, {y}
            </strong>
            <button
              type="button"
              className="icon-btn"
              aria-label="Tháng sau"
              onClick={() => setMonth((v) => shiftMonth(v, 1))}
            >
              <LuChevronRight size={18} />
            </button>
          </div>
          <div className="pg-actions">
            <button
              type="button"
              className="pg-btn"
              onClick={() => void copyFromPrev()}
              disabled={!data}
            >
              <LuCopy size={16} /> Sao chép từ tháng trước
            </button>
            <button
              type="button"
              className="pg-btn primary"
              onClick={() => setEditing("new")}
              disabled={free.length === 0}
            >
              <LuPlus size={16} /> Thêm ngân sách
            </button>
          </div>
        </div>

        <div className="pl-hero-main">
          <strong className="pl-big">
            <Money value={totalSpent} />
          </strong>
          <span className="pl-of">
            đã chi trên <Money value={totalBudget} /> ngân sách
          </span>
          <span className="pl-pct">{totalPct}%</span>
        </div>
        <ProgressTrack
          percent={totalPct}
          pace={totalBudget > 0 ? pace : null}
          label="Tổng mức đã dùng của ngân sách"
        />
        {pace !== null && totalBudget > 0 && (
          <span className="pl-legend">
            <i /> Vạch mốc: mức chi dự kiến đến hôm nay
          </span>
        )}

        <dl className="pl-stats">
          <div>
            <dt>{left >= 0 ? "Còn lại" : "Đã vượt"}</dt>
            <dd>
              <Money value={Math.abs(left)} />
            </dd>
          </div>
          <div>
            <dt>Danh mục vượt hạn mức</dt>
            <dd>
              {s?.overCount ?? 0} / {s?.budgetCount ?? 0}
            </dd>
          </div>
          {daysLeft !== null && (
            <div>
              <dt>Số ngày còn lại</dt>
              <dd>{daysLeft} ngày</dd>
            </div>
          )}
        </dl>
      </section>

      <section className="pg-card">
        {!data ? (
          <p className="pg-empty">Đang tải...</p>
        ) : data.items.length === 0 ? (
          <EmptyState
            icon={LuPiggyBank}
            title={`Chưa có ngân sách cho tháng ${m}`}
            text="Đặt hạn mức chi cho từng danh mục để biết mình còn được tiêu bao nhiêu trong tháng."
            action={
              <button
                type="button"
                className="pg-btn primary"
                onClick={() => setEditing("new")}
                disabled={free.length === 0}
              >
                <LuPlus size={16} /> Thêm ngân sách
              </button>
            }
          />
        ) : (
          <div className="bd-list">
            {data.items.map((b) => {
              const Icon = categoryIcon(b.category.name, "expense");
              const fast =
                b.status === "ok" && pace !== null && b.percent > pace + 10;
              return (
                <div key={b.id} className={`bd st-${b.status}`}>
                  <span
                    className="tx-ico colored"
                    style={categoryIconStyle(b.category.name, "expense")}
                    aria-hidden="true"
                  >
                    <Icon size={20} />
                  </span>
                  <div className="bd-main">
                    <div className="bd-line">
                      <strong>{b.category.name}</strong>
                      <span className="bd-amt">
                        <Money value={b.spent} />{" "}
                        <em>
                          / <Money value={b.amount} />
                        </em>
                      </span>
                    </div>
                    <ProgressTrack
                      percent={b.percent}
                      pace={pace}
                      label={`Đã dùng ${b.category.name}`}
                    />
                    <div className="bd-line bd-sub">
                      <span className="pl-pill">
                        {fast
                          ? "Đang chi nhanh hơn dự kiến"
                          : STATE_TEXT[b.status]}
                      </span>
                      <span>
                        {b.remaining >= 0 ? (
                          <>
                            Còn <Money value={b.remaining} />
                          </>
                        ) : (
                          <>
                            Vượt <Money value={-b.remaining} />
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                  <div className="bd-tools">
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Sửa ${b.category.name}`}
                      title="Sửa"
                      onClick={() => setEditing(b)}
                    >
                      <LuPencil size={16} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Xóa ${b.category.name}`}
                      title="Xóa"
                      onClick={() => void remove(b)}
                    >
                      <LuTrash2 size={16} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {editing && (
        <BudgetModal
          month={month}
          budget={editing === "new" ? null : editing}
          categories={free}
          onClose={() => setEditing(null)}
          onSaved={() => {
            toast.success(
              editing === "new" ? "Đã thêm ngân sách" : "Đã cập nhật ngân sách",
            );
            setEditing(null);
            void load();
          }}
        />
      )}
    </div>
  );
}
