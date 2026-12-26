import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import {
  LuArrowUpRight,
  LuChevronRight,
  LuPencil,
  LuPlus,
  LuSearch,
  LuTrash2,
  LuX,
} from "react-icons/lu";
import { Link } from "react-router-dom";
import {
  createCategory,
  deleteCategory,
  deleteCategoryKeyword,
  getCategories,
  getCategoryKeywords,
  getCategoryStats,
  updateCategory,
} from "../api/finance";
import type {
  Category,
  CategoryKeywords,
  CategoryStat,
  TxType,
} from "../api/finance";
import Modal from "../components/Modal";
import { useToast } from "../components/toastContext";
import { categoryIcon, categoryIconStyle } from "../utils/categoryIcon";
import { errMsg } from "../utils/format";
import "./pages.css";
import "./plans.css";

const TABS: { type: TxType; label: string }[] = [
  { type: "expense", label: "Chi tiêu" },
  { type: "income", label: "Thu nhập" },
];

type Sort = "amount" | "count" | "name";
type Editing = { type: TxType; category: Category | null };

const EMPTY: CategoryStat = {
  categoryId: 0,
  count: 0,
  monthCount: 0,
  monthTotal: 0,
};

const nf = new Intl.NumberFormat("vi-VN");
const money = (n: number) => `${nf.format(n)}₫`;

function monthNow() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function CategoryModal({
  editing,
  onClose,
  onSaved,
}: {
  editing: Editing;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { type, category } = editing;
  const [name, setName] = useState(category?.name ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const typeLabel = type === "expense" ? "chi tiêu" : "thu nhập";

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Nhập tên danh mục");
    setSaving(true);
    try {
      if (category) await updateCategory(category.id, name);
      else await createCategory({ name, type });
      onSaved();
    } catch (err) {
      setError(errMsg(err));
      setSaving(false);
    }
  }

  return (
    <Modal
      title={
        category ? `Sửa danh mục ${typeLabel}` : `Thêm danh mục ${typeLabel}`
      }
      onClose={onClose}
    >
      <form className="pg-form" onSubmit={submit}>
        {error && (
          <p className="pg-error" role="alert">
            {error}
          </p>
        )}
        <label className="pg-label">
          Tên danh mục
          <input
            className="pg-input"
            maxLength={50}
            placeholder={
              type === "expense" ? "Ví dụ: Cà phê, Thú cưng" : "Ví dụ: Bán hàng"
            }
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </label>
        {category && (
          <p className="pg-muted">Loại danh mục không đổi được sau khi tạo.</p>
        )}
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

function DetailModal({
  category,
  stat,
  onClose,
  onEdit,
  onRemove,
}: {
  category: Category;
  stat: CategoryStat;
  onClose: () => void;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const toast = useToast();
  const [kw, setKw] = useState<CategoryKeywords | null>(null);
  const [failed, setFailed] = useState(false);
  const isDefault = category.userId == null;

  useEffect(() => {
    let alive = true;
    getCategoryKeywords(category.id)
      .then((d) => alive && setKw(d))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [category.id]);

  async function forget(id: number, keyword: string) {
    try {
      await deleteCategoryKeyword(id);
      setKw((p) =>
        p ? { ...p, learned: p.learned.filter((x) => x.id !== id) } : p,
      );
      toast.success(`Đã quên cụm "${keyword}"`);
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  const verb = category.type === "expense" ? "Đã chi" : "Đã thu";

  return (
    <Modal title={category.name} onClose={onClose}>
      <div className="ct-det">
        <div className="ct-facts">
          <div>
            <span>{verb} tháng này</span>
            <strong>{money(stat.monthTotal)}</strong>
          </div>
          <div>
            <span>Tổng giao dịch</span>
            <strong>{stat.count}</strong>
          </div>
        </div>

        {stat.count > 0 && (
          <Link
            className="pg-btn ct-see"
            to={`/transactions?categoryId=${category.id}`}
          >
            Xem giao dịch <LuArrowUpRight size={16} />
          </Link>
        )}

        <section className="ct-sec">
          <h3>Hệ thống nhớ từ bạn</h3>
          <p className="pg-muted">
            Ghi chú giao dịch có chứa cụm này sẽ tự được xếp vào danh mục này.
          </p>
          {failed ? (
            <p className="pg-muted">Không tải được từ khóa.</p>
          ) : !kw ? (
            <p className="pg-muted">Đang tải...</p>
          ) : kw.learned.length === 0 ? (
            <p className="ct-none">
              Chưa có. Khi bạn tự chọn danh mục cho một ghi chú, hệ thống sẽ ghi
              nhớ ở đây.
            </p>
          ) : (
            <div className="ct-chips">
              {kw.learned.map((k) => (
                <span className="ct-chip learned" key={k.id}>
                  {k.keyword}
                  <button
                    type="button"
                    aria-label={`Quên cụm ${k.keyword}`}
                    title="Quên cụm này"
                    onClick={() => void forget(k.id, k.keyword)}
                  >
                    <LuX size={14} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </section>

        {isDefault && kw && kw.builtin.length > 0 && (
          <section className="ct-sec">
            <h3>Từ khóa có sẵn</h3>
            <p className="pg-muted">
              Bộ từ khóa dựng sẵn, không chỉnh sửa được (viết không dấu).
            </p>
            <div className="ct-chips">
              {kw.builtin.map((k) => (
                <span className="ct-chip" key={k}>
                  {k}
                </span>
              ))}
            </div>
          </section>
        )}

        {!isDefault && (
          <div className="ct-actions">
            <button type="button" className="pg-btn" onClick={onEdit}>
              <LuPencil size={16} /> Đổi tên
            </button>
            <button
              type="button"
              className="pg-btn"
              disabled={stat.count > 0}
              title={
                stat.count > 0 ? "Đã có giao dịch nên không xóa được" : "Xóa"
              }
              onClick={onRemove}
            >
              <LuTrash2 size={16} /> Xóa danh mục
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}

export default function CategoriesPage() {
  const toast = useToast();
  const [month] = useState(monthNow);
  const [items, setItems] = useState<Category[] | null>(null);
  const [stats, setStats] = useState<Map<number, CategoryStat>>(new Map());
  const [error, setError] = useState("");
  const [tab, setTab] = useState<TxType>("expense");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("amount");
  const [editing, setEditing] = useState<Editing | null>(null);
  const [detail, setDetail] = useState<Category | null>(null);

  const load = useCallback(async () => {
    try {
      const [cats, st] = await Promise.all([
        getCategories(),
        getCategoryStats(month),
      ]);
      setItems(cats);
      setStats(new Map(st.map((s) => [s.categoryId, s])));
      setError("");
    } catch (e) {
      setError(errMsg(e));
    }
  }, [month]);

  useEffect(() => {
    void load();
  }, [load]);

  const statOf = (id: number) => stats.get(id) ?? EMPTY;

  const { list, total, counts } = useMemo(() => {
    const all = items ?? [];
    const ofTab = all.filter((c) => c.type === tab);
    const q = query.trim().toLowerCase();
    const filtered = q
      ? ofTab.filter((c) => c.name.toLowerCase().includes(q))
      : ofTab;
    const get = (id: number) => stats.get(id) ?? EMPTY;
    const sorted = [...filtered].sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name, "vi");
      if (sort === "count") return get(b.id).count - get(a.id).count;
      return (
        get(b.id).monthTotal - get(a.id).monthTotal ||
        get(b.id).count - get(a.id).count
      );
    });
    return {
      list: sorted,
      total: ofTab.reduce((s, c) => s + get(c.id).monthTotal, 0),
      counts: {
        expense: all.filter((c) => c.type === "expense").length,
        income: all.filter((c) => c.type === "income").length,
      },
    };
  }, [items, stats, tab, query, sort]);

  async function remove(c: Category) {
    if (
      !window.confirm(
        `Xóa danh mục "${c.name}"? Ngân sách của danh mục này (nếu có) cũng bị xóa.`,
      )
    )
      return;
    try {
      await deleteCategory(c.id);
      toast.success(`Đã xóa danh mục "${c.name}"`);
      setDetail(null);
      await load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  function onCardKey(e: KeyboardEvent, c: Category) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setDetail(c);
    }
  }

  const [y, m] = month.split("-");
  const verb = tab === "expense" ? "chi" : "thu";

  return (
    <div className="pg pl-page">
      {error && (
        <p className="pg-error" role="alert">
          {error}
        </p>
      )}

      {!items ? (
        <p className="pg-empty">Đang tải...</p>
      ) : (
        <>
          <div className="ct-bar">
            <div className="ct-tabs" role="tablist" data-tab={tab}>
              <span className="ct-thumb" aria-hidden="true" />
              {TABS.map((t) => (
                <button
                  key={t.type}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.type}
                  className={tab === t.type ? "ct-tab on" : "ct-tab"}
                  onClick={() => setTab(t.type)}
                >
                  {t.label}
                  <em>{counts[t.type]}</em>
                </button>
              ))}
            </div>
            <div className="ct-tools">
              <label className="ct-search">
                <LuSearch size={16} aria-hidden="true" />
                <input
                  placeholder="Tìm danh mục"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <select
                className="pg-input ct-sort"
                value={sort}
                onChange={(e) => setSort(e.target.value as Sort)}
                aria-label="Sắp xếp"
              >
                <option value="amount">Nhiều tiền nhất</option>
                <option value="count">Nhiều giao dịch nhất</option>
                <option value="name">Tên A–Z</option>
              </select>
              <button
                type="button"
                className="pg-btn primary ct-new"
                onClick={() => setEditing({ type: tab, category: null })}
              >
                <LuPlus size={16} /> Thêm
              </button>
            </div>
          </div>

          <p className="ct-sum">
            Tháng {m}/{y}: đã {verb} <strong>{money(total)}</strong>
          </p>

          <section className="pg-card ct-list">
            <div className="ct-row ct-head" aria-hidden="true">
              <span>Danh mục</span>
              <span>Tháng này</span>
              <span>{tab === "expense" ? "Đã chi" : "Đã thu"}</span>
              <span />
            </div>
            {list.map((c) => {
              const Icon = categoryIcon(c.name, c.type);
              const s = statOf(c.id);
              const note =
                s.count === 0
                  ? "Chưa dùng"
                  : s.monthCount === 0
                    ? "Không phát sinh"
                    : `${s.monthCount} giao dịch`;
              return (
                <div
                  key={c.id}
                  className={
                    s.count === 0 ? "ct-row ct-item ct-idle" : "ct-row ct-item"
                  }
                  role="button"
                  tabIndex={0}
                  onClick={() => setDetail(c)}
                  onKeyDown={(e) => onCardKey(e, c)}
                >
                  <div className="ct-who">
                    <span
                      className="tx-ico colored"
                      style={categoryIconStyle(c.name, c.type)}
                      aria-hidden="true"
                    >
                      <Icon size={20} />
                    </span>
                    <strong>{c.name}</strong>
                    {c.userId != null && <small>Của bạn</small>}
                  </div>
                  <span className="ct-cnt">{note}</span>
                  <span className="ct-money">
                    {s.monthTotal > 0 ? money(s.monthTotal) : "—"}
                  </span>
                  <LuChevronRight
                    size={18}
                    className="ct-go"
                    aria-hidden="true"
                  />
                </div>
              );
            })}
            {list.length === 0 && (
              <p className="ct-empty">Không có danh mục nào khớp.</p>
            )}
          </section>
        </>
      )}

      {detail && (
        <DetailModal
          category={detail}
          stat={statOf(detail.id)}
          onClose={() => setDetail(null)}
          onEdit={() => {
            setEditing({ type: detail.type, category: detail });
            setDetail(null);
          }}
          onRemove={() => void remove(detail)}
        />
      )}

      {editing && (
        <CategoryModal
          editing={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            toast.success(
              editing.category ? "Đã đổi tên danh mục" : "Đã thêm danh mục",
            );
            setEditing(null);
            void load();
          }}
        />
      )}
    </div>
  );
}
