import { useCallback, useEffect, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import {
  LuCalendarClock,
  LuCircleCheck,
  LuCoins,
  LuPencil,
  LuPlus,
  LuTarget,
  LuTrash2,
  LuTriangleAlert,
} from "react-icons/lu";
import {
  createGoal,
  deleteGoal,
  depositGoal,
  getGoals,
  updateGoal,
  getWallets,
} from "../api/finance";
import type { Goal, GoalList, Wallet } from "../api/finance";
import EmptyState from "../components/EmptyState";
import Modal from "../components/Modal";
import Money from "../components/Money";
import MoneyInput from "../components/MoneyInput";
import ProgressTrack from "../components/ProgressTrack";
import { useToast } from "../components/toastContext";
import { dateVN, errMsg, todayISO } from "../utils/format";
import "./pages.css";
import "./plans.css";

/** Phần trăm thời gian đã trôi qua từ lúc tạo đến hạn chót: mốc "lẽ ra nên đạt". */
function expectedPercent(g: Goal) {
  const start = new Date(g.createdAt).getTime();
  const end = new Date(`${g.deadline}T23:59:59`).getTime();
  if (end <= start) return 100;
  return Math.min(
    100,
    Math.max(0, ((Date.now() - start) / (end - start)) * 100),
  );
}

function dueNote(g: Goal) {
  if (g.status !== "active") return "";
  if (g.daysLeft === 0) return " · hết hạn hôm nay";
  return ` · còn ${g.daysLeft} ngày`;
}

function GoalModal({
  goal,
  onClose,
  onSaved,
}: {
  goal: Goal | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(goal?.name ?? "");
  const [target, setTarget] = useState(goal ? String(goal.targetAmount) : "");
  const [saved, setSaved] = useState("");
  const [deadline, setDeadline] = useState(goal?.deadline ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Nhập tên mục tiêu");
    if (!Number(target)) return setError("Nhập số tiền mục tiêu");
    if (!deadline) return setError("Chọn hạn chót");
    if (!goal && Number(saved) > Number(target))
      return setError("Số tiền đã có không được lớn hơn số tiền mục tiêu");
    if (goal && Number(target) < goal.savedAmount)
      return setError(
        "Số tiền mục tiêu không được nhỏ hơn số tiền đã tiết kiệm",
      );
    setSaving(true);
    try {
      if (goal) {
        await updateGoal(goal.id, {
          name,
          targetAmount: Number(target),
          deadline,
        });
      } else {
        await createGoal({
          name,
          targetAmount: Number(target),
          deadline,
          savedAmount: Number(saved) || 0,
        });
      }
      onSaved();
    } catch (err) {
      setError(errMsg(err));
      setSaving(false);
    }
  }

  return (
    <Modal title={goal ? "Sửa mục tiêu" : "Thêm mục tiêu"} onClose={onClose}>
      <form className="pg-form" onSubmit={submit}>
        {error && (
          <p className="pg-error" role="alert">
            {error}
          </p>
        )}
        <label className="pg-label">
          Tên mục tiêu
          <input
            className="pg-input"
            maxLength={100}
            placeholder="Ví dụ: Mua laptop, Du lịch Đà Lạt"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </label>
        <label className="pg-label">
          Số tiền cần đạt (₫)
          <MoneyInput value={target} onChange={setTarget} />
        </label>
        {!goal && (
          <label className="pg-label">
            Đã có sẵn (₫)
            <MoneyInput value={saved} onChange={setSaved} />
          </label>
        )}
        <label className="pg-label">
          Hạn chót
          <input
            className="pg-input"
            type="date"
            min={goal ? undefined : todayISO()}
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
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

function DepositModal({
  goal,
  wallets,
  onClose,
  onSaved,
}: {
  goal: Goal;
  wallets: Wallet[];
  onClose: () => void;
  onSaved: (g: Goal) => void;
}) {
  const [amount, setAmount] = useState("");
  const [walletId, setWalletId] = useState(
    wallets[0] ? String(wallets[0].id) : "",
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const wallet = wallets.find((w) => String(w.id) === walletId);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!Number(amount)) return setError("Nhập số tiền góp");
    if (Number(amount) > goal.remaining)
      return setError("Số tiền góp vượt quá số còn thiếu");
    if (wallet && Number(amount) > wallet.balance)
      return setError("Số dư ví không đủ");
    setSaving(true);
    try {
      onSaved(await depositGoal(goal.id, Number(amount), wallet?.id));
    } catch (err) {
      setError(errMsg(err));
      setSaving(false);
    }
  }

  return (
    <Modal title={`Góp vào "${goal.name}"`} onClose={onClose}>
      <form className="pg-form" onSubmit={submit}>
        {error && (
          <p className="pg-error" role="alert">
            {error}
          </p>
        )}
        <p className="pg-muted">
          Còn thiếu <Money value={goal.remaining} />.
        </p>
        <label className="pg-label">
          Số tiền góp (₫)
          <MoneyInput value={amount} onChange={setAmount} />
        </label>
        <label className="pg-label">
          Lấy từ ví
          <select
            className="pg-select"
            value={walletId}
            onChange={(e) => setWalletId(e.target.value)}
          >
            <option value="">Không trừ từ ví nào</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} · {w.balance.toLocaleString("vi-VN")} ₫
              </option>
            ))}
          </select>
        </label>
        <p className="pg-muted">
          {wallet
            ? `Số dư ví "${wallet.name}" sẽ giảm tương ứng.`
            : "Chỉ ghi nhận vào mục tiêu, không trừ tiền trong ví."}
        </p>
        <div className="pg-form-foot">
          <button type="button" className="pg-btn" onClick={onClose}>
            Hủy
          </button>
          <button type="submit" className="pg-btn primary" disabled={saving}>
            {saving ? "Đang lưu..." : "Góp tiền"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function GoalsPage() {
  const toast = useToast();
  const [data, setData] = useState<GoalList | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Goal | "new" | null>(null);
  const [depositing, setDepositing] = useState<Goal | null>(null);
  const [wallets, setWallets] = useState<Wallet[]>([]);

  const load = useCallback(async () => {
    try {
      const [g, w] = await Promise.all([getGoals(), getWallets()]);
      setData(g);
      setWallets(w.items);
      setError("");
    } catch (e) {
      setError(errMsg(e));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function remove(g: Goal) {
    if (
      !window.confirm(
        `Xóa mục tiêu "${g.name}"? Số tiền đã góp từ ví sẽ được hoàn lại về ví.`,
      )
    )
      return;
    try {
      await deleteGoal(g.id);
      toast.success(`Đã xóa mục tiêu "${g.name}"`);
      await load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  const s = data?.summary;
  const totalPct =
    s && s.totalTarget > 0
      ? Math.min(100, Math.floor((s.totalSaved / s.totalTarget) * 100))
      : 0;
  const monthlyAll = Math.ceil(
    (data?.items ?? []).reduce(
      (sum, g) => sum + (g.status === "active" ? (g.monthlyNeeded ?? 0) : 0),
      0,
    ),
  );

  const addButton = (
    <button
      type="button"
      className="pg-btn primary"
      onClick={() => setEditing("new")}
    >
      <LuPlus size={16} /> Thêm mục tiêu
    </button>
  );

  return (
    <div className="pg pl-page">
      {error && (
        <p className="pg-error" role="alert">
          {error}
        </p>
      )}

      <section className="pg-card pl-hero st-active">
        <div className="pl-hero-top">
          <span className="pl-eyebrow">Tổng tiết kiệm</span>
          {addButton}
        </div>
        <div className="pl-hero-main">
          <strong className="pl-big">
            <Money value={s?.totalSaved ?? 0} />
          </strong>
          <span className="pl-of">
            trên <Money value={s?.totalTarget ?? 0} /> tổng mục tiêu
          </span>
          <span className="pl-pct">{totalPct}%</span>
        </div>
        <ProgressTrack percent={totalPct} label="Tổng tiến độ tiết kiệm" />
        <dl className="pl-stats">
          <div>
            <dt>Mục tiêu hoàn thành</dt>
            <dd>
              {s?.completedCount ?? 0} / {s?.goalCount ?? 0}
            </dd>
          </div>
          <div>
            <dt>Cần góp mỗi tháng (tất cả)</dt>
            <dd>{monthlyAll > 0 ? <Money value={monthlyAll} /> : "—"}</dd>
          </div>
        </dl>
      </section>

      {!data ? (
        <p className="pg-empty">Đang tải...</p>
      ) : data.items.length === 0 ? (
        <section className="pg-card">
          <EmptyState
            icon={LuTarget}
            title="Chưa có mục tiêu nào"
            text="Đặt một khoản cần tiết kiệm kèm hạn chót, ứng dụng sẽ tính giúp bạn mỗi tháng cần góp bao nhiêu."
            action={addButton}
          />
        </section>
      ) : (
        <div className="pl-grid">
          {data.items.map((g, i) => {
            const pace = g.status === "active" ? expectedPercent(g) : null;
            const onTrack = pace === null || g.percent >= pace - 5;
            return (
              <article
                key={g.id}
                className={`pg-card gl st-${g.status}`}
                style={{ "--i": i } as CSSProperties}
              >
                <header className="gl-head">
                  <div>
                    <h3>{g.name}</h3>
                    <p>
                      <LuCalendarClock size={14} />
                      {dateVN(g.deadline)}
                      {dueNote(g)}
                    </p>
                  </div>
                  <div className="gl-tools">
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Sửa ${g.name}`}
                      title="Sửa"
                      onClick={() => setEditing(g)}
                    >
                      <LuPencil size={16} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Xóa ${g.name}`}
                      title="Xóa"
                      onClick={() => void remove(g)}
                    >
                      <LuTrash2 size={16} />
                    </button>
                  </div>
                </header>

                <div className="gl-amount">
                  <strong>
                    <Money value={g.savedAmount} />
                  </strong>
                  <span>
                    trên <Money value={g.targetAmount} />
                  </span>
                  <b>{g.percent}%</b>
                </div>

                <ProgressTrack
                  percent={g.percent}
                  pace={pace}
                  label={`Tiến độ ${g.name}`}
                />

                <div className="gl-pace">
                  {g.status === "completed" ? (
                    <span className="pl-pill">
                      <LuCircleCheck size={13} /> Đã hoàn thành
                    </span>
                  ) : g.status === "overdue" ? (
                    <span className="pl-pill">
                      <LuTriangleAlert size={13} /> Quá hạn{" "}
                      {Math.abs(g.daysLeft)} ngày
                    </span>
                  ) : (
                    <span
                      className={`pl-pill ${onTrack ? "st-ok" : "st-warning"}`}
                    >
                      {onTrack ? "Đúng tiến độ" : "Chậm hơn kế hoạch"}
                    </span>
                  )}
                </div>

                <dl className="gl-facts">
                  <div>
                    <dt>Còn thiếu</dt>
                    <dd>
                      <Money value={g.remaining} />
                    </dd>
                  </div>
                  <div>
                    <dt>
                      {g.daysLeft < 30
                        ? "Cần góp trước hạn"
                        : "Cần góp mỗi tháng"}
                    </dt>
                    <dd>
                      {g.monthlyNeeded !== null ? (
                        <Money value={Math.ceil(g.monthlyNeeded)} />
                      ) : (
                        "—"
                      )}
                    </dd>
                  </div>
                </dl>

                {g.status !== "completed" && (
                  <button
                    type="button"
                    className="pg-btn primary"
                    onClick={() => setDepositing(g)}
                  >
                    <LuCoins size={16} /> Góp tiền
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}

      {editing && (
        <GoalModal
          goal={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            toast.success(
              editing === "new" ? "Đã thêm mục tiêu" : "Đã cập nhật mục tiêu",
            );
            setEditing(null);
            void load();
          }}
        />
      )}
      {depositing && (
        <DepositModal
          goal={depositing}
          wallets={wallets}
          onClose={() => setDepositing(null)}
          onSaved={(g) => {
            toast.success(
              g.status === "completed"
                ? `Chúc mừng! Đã đạt mục tiêu "${g.name}"`
                : "Đã góp tiền vào mục tiêu",
            );
            setDepositing(null);
            void load();
          }}
        />
      )}
    </div>
  );
}
