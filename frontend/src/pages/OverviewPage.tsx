import { useEffect, useMemo, useRef, useState } from "react";
import {
  LuArrowDownLeft,
  LuArrowLeftRight,
  LuArrowUpRight,
  LuChevronLeft,
  LuChevronRight,
  LuEye,
  LuEyeOff,
  LuSettings2,
  LuWallet,
  LuTrendingDown,
  LuTrendingUp,
} from "react-icons/lu";
import { useNavigate } from "react-router-dom";
import { getDaily, getTransactions, getWallets } from "../api/finance";
import type {
  DailyTotal,
  Transaction,
  WalletList,
  SavedTx,
  TxType,
} from "../api/finance";
import Money from "../components/Money";
import MoneyInput from "../components/MoneyInput";
import { categoryIcon, categoryIconStyle } from "../utils/categoryIcon";
import { dateVN, errMsg, todayISO } from "../utils/format";
import { useHideBalance } from "../utils/hideBalance";
import "./pages.css";
import BalanceMascot from "../components/BalanceMascot";
import { CalFly } from "../components/CalFx";
import PlanSnapshot from "../components/PlanSnapshot";
import SavingsTips from "../components/SavingsTips";

const DOW = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const LS_KEY = "sf-cal-levels";

const VIEWS = [
  { key: "all", label: "Tổng số dư" },
  { key: "cash", label: "Tiền mặt" },
  { key: "bank", label: "Ngân hàng" },
  { key: "e_wallet", label: "Ví điện tử" },
] as const;

const pad = (n: number) => String(n).padStart(2, "0");
const monthKey = (y: number, m: number) => `${y}-${pad(m)}`;

function short(n: number) {
  if (n >= 1_000_000)
    return `${(n / 1_000_000).toFixed(n % 1_000_000 ? 1 : 0).replace(".0", "")}M`;
  if (n >= 1000) return `${Math.round(n / 1000)}k`;
  return String(n);
}

const isoOf = (d: Date) => d.toLocaleDateString("en-CA");
/** n ngày kết thúc cách hôm nay `back` ngày. lastDays(7) = 7 ngày gần nhất. */
function lastDays(n: number, back = 0) {
  const t = new Date();
  const out: string[] = [];
  for (let i = n - 1 + back; i >= back; i--) {
    out.push(isoOf(new Date(t.getFullYear(), t.getMonth(), t.getDate() - i)));
  }
  return out;
}
const prevYm = (y: number, m: number) =>
  m === 1 ? { y: y - 1, m: 12 } : { y, m: m - 1 };

const mult = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

function Delta({
  cur,
  prev,
  good,
  label,
}: {
  cur: number;
  prev: number;
  good: "up" | "down";
  label: string;
}) {
  if (prev <= 0)
    return <small className="ov-delta">Chưa có dữ liệu {label}</small>;
  const pct = Math.round((Math.abs(cur - prev) / prev) * 100);
  if (pct === 0)
    return <small className="ov-delta">Không đổi so với {label}</small>;
  const up = cur > prev;
  const ok = good === "up" ? up : !up;
  const Icon = up ? LuTrendingUp : LuTrendingDown;
  const ratio = cur / prev;
  const diff = Math.abs(cur - prev).toLocaleString("vi-VN");
  return (
    <small
      className={`ov-delta ${ok ? "ok" : "bad"}`}
      title={`${up ? "Tăng" : "Giảm"} ${diff} ₫`}
    >
      <Icon size={14} />{" "}
      {up && ratio >= 3
        ? `Gấp ${mult.format(ratio)} lần ${label}`
        : `${up ? "Tăng" : "Giảm"} ${pct}% so với ${label}`}
    </small>
  );
}

function loadLevels(): [number, number] {
  try {
    const v = JSON.parse(localStorage.getItem(LS_KEY) ?? "");
    if (Array.isArray(v) && v[0] > 0 && v[1] > v[0]) return [v[0], v[1]];
  } catch {
    /* dùng mặc định */
  }
  return [100_000, 500_000];
}

function RangeToggle({
  range,
  onChange,
}: {
  range: "month" | "week";
  onChange: (r: "month" | "week") => void;
}) {
  const isWeek = range === "week";
  return (
    <div
      className={`rng${isWeek ? " week" : ""}`}
      role="radiogroup"
      aria-label="Khoảng thời gian"
    >
      <i className="rng-thumb" aria-hidden="true" />
      <button
        type="button"
        role="radio"
        aria-checked={!isWeek}
        className={!isWeek ? "on" : ""}
        onClick={() => onChange("month")}
      >
        Tháng
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={isWeek}
        className={isWeek ? "on" : ""}
        onClick={() => onChange("week")}
      >
        7 ngày
      </button>
    </div>
  );
}

export default function OverviewPage() {
  const nav = useNavigate();
  const now = new Date();
  const today = todayISO();
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() + 1 });
  const [sel, setSel] = useState(today);
  const [days, setDays] = useState<DailyTotal[] | null>(null);
  const [dayTx, setDayTx] = useState<Transaction[] | null>(null);
  const [summary, setSummary] = useState<WalletList["summary"] | null>(null);
  const [view, setView] = useState(0);
  const [hidden, toggleHidden] = useHideBalance();
  const [error, setError] = useState("");
  const [levels, setLevels] = useState<[number, number]>(loadLevels);
  const [editLv, setEditLv] = useState(false);
  const [lo, setLo] = useState("");
  const [hi, setHi] = useState("");
  const [tick, setTick] = useState(0);
  const [daysTick, setDaysTick] = useState(0);
  const [hold, setHold] = useState<{
    date: string;
    expense: number;
    income: number;
  } | null>(null);
  const [pending, setPending] = useState<(SavedTx & { tick: number }) | null>(
    null,
  );
  const [flight, setFlight] = useState<{
    rect: DOMRect;
    amount: number;
    type: TxType;
    date: string;
  } | null>(null);
  const [land, setLand] = useState("");
  const [range, setRange] = useState<"month" | "week">("month");
  const [cache, setCache] = useState<Record<string, DailyTotal[]>>({});
  const cells = useRef<Record<string, HTMLButtonElement | null>>({});
  const lastYm = useRef(monthKey(ym.y, ym.m));
  const lastSel = useRef(sel);

  useEffect(() => {
    getWallets()
      .then((w) => setSummary(w.summary))
      .catch((e) => setError(errMsg(e)));
  }, [tick]);

  useEffect(() => {
    let off = false;
    const k = monthKey(ym.y, ym.m);
    if (lastYm.current !== k) {
      lastYm.current = k;
      setDays(null);
    }
    getDaily(k)
      .then((d) => {
        if (off) return;
        setDays(d);
        setDaysTick(tick);
        setError("");
      })
      .catch((e) => {
        if (!off) setError(errMsg(e));
      });
    return () => {
      off = true;
    };
  }, [ym, tick]);

  useEffect(() => {
    let off = false;
    if (lastSel.current !== sel) {
      lastSel.current = sel;
      setDayTx(null);
    }
    getTransactions({
      page: 1,
      q: "",
      walletId: "",
      categoryId: "",
      type: "",
      from: sel,
      to: sel,
    })
      .then((d) => {
        if (!off) setDayTx(d.items);
      })
      .catch((e) => {
        if (!off) setError(errMsg(e));
      });
    return () => {
      off = true;
    };
  }, [sel, tick]);

  const needKey = [
    monthKey(ym.y, ym.m),
    monthKey(prevYm(ym.y, ym.m).y, prevYm(ym.y, ym.m).m),
    monthKey(now.getFullYear(), now.getMonth() + 1),
    monthKey(
      prevYm(now.getFullYear(), now.getMonth() + 1).y,
      prevYm(now.getFullYear(), now.getMonth() + 1).m,
    ),
  ]
    .filter((k, i, a) => a.indexOf(k) === i)
    .join(",");

  useEffect(() => {
    let off = false;
    Promise.all(
      needKey.split(",").map((k) => getDaily(k).then((d) => [k, d] as const)),
    )
      .then((r) => {
        if (!off) setCache((c) => ({ ...c, ...Object.fromEntries(r) }));
      })
      .catch(() => {});
    return () => {
      off = true;
    };
  }, [needKey, tick]);

  const byDate = useMemo(
    () => new Map((days ?? []).map((d) => [d.date, d])),
    [days],
  );
  const income = (days ?? []).reduce((s, d) => s + d.income, 0);
  const expense = (days ?? []).reduce((s, d) => s + d.expense, 0);

  // Thẻ số dư: xoay vòng giữa tổng / tiền mặt / ngân hàng / ví điện tử
  const v = VIEWS[view];
  let shown = 0;
  let heroSub = "";
  if (summary) {
    if (v.key === "all") {
      shown = summary.totalBalance;
      heroSub = `Tiền hiện có trong ${summary.walletCount} ví`;
    } else {
      shown = summary.byType[v.key].balance;
      heroSub = `${summary.byType[v.key].count} ví · ${v.label}`;
    }
  }

  const daysInMonth = new Date(ym.y, ym.m, 0).getDate();
  const prevDays = new Date(ym.y, ym.m - 1, 0).getDate(); // số ngày của tháng trước
  const offset = (new Date(ym.y, ym.m - 1, 1).getDay() + 6) % 7; // thứ Hai đầu tuần
  const isCurrent = today.startsWith(monthKey(ym.y, ym.m));
  const elapsed = isCurrent ? now.getDate() : daysInMonth;

  const spendDays = (days ?? []).filter((d) => d.expense > 0);
  const top = spendDays.reduce<DailyTotal | null>(
    (a, d) => (!a || d.expense > a.expense ? d : a),
    null,
  );

  const all = useMemo(
    () =>
      new Map(
        Object.values(cache)
          .flat()
          .map((d) => [d.date, d]),
      ),
    [cache],
  );
  const sum = (dates: string[]) =>
    dates.reduce(
      (a, d) => ({
        inc: a.inc + (all.get(d)?.income ?? 0),
        exp: a.exp + (all.get(d)?.expense ?? 0),
      }),
      { inc: 0, exp: 0 },
    );

  const isWeek = range === "week";
  const week = lastDays(7);
  const weekDays = week.map((d) => ({
    date: d,
    expense: all.get(d)?.expense ?? 0,
  }));
  const pm = prevYm(ym.y, ym.m);
  const prevLen = new Date(pm.y, pm.m, 0).getDate();
  // Tháng đang diễn ra thì chỉ so với cùng số ngày của tháng trước
  const prevCount = isCurrent ? Math.min(elapsed, prevLen) : prevLen;
  const prevMonthDates = Array.from(
    { length: prevCount },
    (_, i) => `${monthKey(pm.y, pm.m)}-${pad(i + 1)}`,
  );
  const cur = isWeek ? sum(week) : { inc: income, exp: expense };
  const prev = isWeek ? sum(lastDays(7, 7)) : sum(prevMonthDates);
  const prevLabel = isWeek
    ? "7 ngày trước"
    : isCurrent
      ? `cùng kỳ tháng ${pm.m}`
      : `tháng ${pm.m}`;
  const periodLabel = isWeek ? "7 ngày qua" : `tháng ${ym.m}`;
  const sDays = isWeek ? weekDays.filter((d) => d.expense > 0) : spendDays;
  const sTop = isWeek
    ? weekDays.reduce<DailyTotal | null>(
        (a, d) =>
          d.expense > 0 && (!a || d.expense > a.expense)
            ? { date: d.date, expense: d.expense, income: 0 }
            : a,
        null,
      )
    : top;
  const sSpan = isWeek ? 7 : elapsed;
  const barMax = Math.max(1, ...weekDays.map((d) => d.expense));

  const level = (n: number) =>
    n <= 0 ? 0 : n < levels[0] ? 1 : n < levels[1] ? 2 : 3;

  function step(delta: number) {
    const d = new Date(ym.y, ym.m - 1 + delta, 1);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    setYm({ y, m });
    const key = monthKey(y, m);
    setSel(today.startsWith(key) ? today : `${key}-01`);
  }

  function saveLevels() {
    const a = Number(lo);
    const b = Number(hi);
    if (a > 0 && b > a) {
      setLevels([a, b]);
      localStorage.setItem(LS_KEY, JSON.stringify([a, b]));
      setEditLv(false);
    }
  }

  const selSpent = byDate.get(sel)?.expense ?? 0;

  useEffect(() => {
    const onChanged = (ev: Event) => {
      const detail = (ev as CustomEvent<{ saved?: SavedTx[] }>).detail;
      const list = detail?.saved ?? [];
      if (list.length === 0) {
        setTick((t) => t + 1);
        return;
      }
      const last = list[list.length - 1];
      const sameDate = list.filter((x) => x.date === last.date);
      const expenseSum = sameDate
        .filter((x) => x.type === "expense")
        .reduce((s, x) => s + x.amount, 0);
      const incomeSum = sameDate
        .filter((x) => x.type === "income")
        .reduce((s, x) => s + x.amount, 0);

      setTick((nt) => {
        const nextTick = nt + 1;
        const [y, m] = last.date.split("-").map(Number);
        if (y !== ym.y || m !== ym.m) setYm({ y, m });
        setSel(last.date);
        setHold({ date: last.date, expense: expenseSum, income: incomeSum });
        setPending({
          date: last.date,
          amount:
            last.type === "expense"
              ? expenseSum || last.amount
              : incomeSum || last.amount,
          type: last.type,
          tick: nextTick,
        });
        return nextTick;
      });
    };
    window.addEventListener("finance:changed", onChanged);
    return () => window.removeEventListener("finance:changed", onChanged);
  }, [ym.y, ym.m]);

  // Chờ dữ liệu mới về rồi mới bay, để số trong ô đếm đúng
  useEffect(() => {
    if (!pending || !days || daysTick < pending.tick) return;
    const el = cells.current[pending.date];
    if (!el) {
      setHold(null);
      setPending(null);
      return;
    }
    el.scrollIntoView({ block: "nearest" });
    setFlight({
      rect: el.getBoundingClientRect(),
      amount: pending.amount,
      type: pending.type,
      date: pending.date,
    });
    setPending(null);
  }, [pending, days, daysTick]);

  return (
    <>
      <div className="pg ov-page">
        <section className="tx-sum ov-tx-sum">
          <div className="tx-sc hero has-mascot">
            <div className="ov-hero-top">
              <button
                type="button"
                className="ov-chip"
                onClick={() => setView((i) => (i + 1) % VIEWS.length)}
                title="Bấm để đổi: tổng, tiền mặt, ngân hàng, ví điện tử"
                aria-label={`Đang xem ${v.label}. Bấm để đổi cách xem`}
              >
                <LuWallet size={15} />
                {v.label}
                <LuArrowLeftRight size={14} />
              </button>
              <button
                type="button"
                className="ov-eye"
                onClick={toggleHidden}
                aria-pressed={hidden}
                aria-label={hidden ? "Hiện số dư" : "Ẩn số dư"}
                title={hidden ? "Hiện số dư" : "Ẩn số dư"}
              >
                {hidden ? <LuEyeOff size={18} /> : <LuEye size={18} />}
              </button>
            </div>
            <strong className="tx-sc-amount ov-balance">
              <Money
                value={shown}
                hidden={hidden}
                unit="VND"
                className="money-vnd"
              />
            </strong>
            <small>{heroSub}</small>
            <BalanceMascot />
          </div>
          <div className="ov-mobile-period">
            <span className="ov-mobile-period-label">Thu chi {periodLabel}</span>
            <RangeToggle range={range} onChange={setRange} />
          </div>
          <div className="tx-sc">
            <span className="tx-sc-label inc">
              <LuArrowDownLeft size={16} /> Thu {periodLabel}
            </span>
            <strong className="tx-sc-amount inc">
              <Money value={cur.inc} />
            </strong>
            <Delta cur={cur.inc} prev={prev.inc} good="up" label={prevLabel} />
          </div>
          <div className="tx-sc">
            <span className="tx-sc-label exp">
              <LuArrowUpRight size={16} /> Chi {periodLabel}
            </span>
            {isWeek && (
              <div className="ov-bars" aria-hidden="true">
                {weekDays.map((d) => (
                  <i
                    key={d.date}
                    className={d.date === today ? "now" : ""}
                    style={{
                      height: `${Math.max(10, (d.expense / barMax) * 100)}%`,
                    }}
                    title={`${dateVN(d.date)}: ${d.expense.toLocaleString("vi-VN")} ₫`}
                  />
                ))}
              </div>
            )}
            <strong className="tx-sc-amount exp">
              <Money value={cur.exp} />
            </strong>
            <Delta
              cur={cur.exp}
              prev={prev.exp}
              good="down"
              label={prevLabel}
            />
          </div>
        </section>

        {error && (
          <p className="pg-error" role="alert">
            {error}
          </p>
        )}

        <div className="ov-layout">
          <section className="pg-card cal">
            <header className="cal-head">
              <h2>Lịch tài chính</h2>
              <div className="cal-nav">
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Tháng trước"
                  onClick={() => step(-1)}
                >
                  <LuChevronLeft size={18} />
                </button>
                <strong>
                  Tháng {ym.m}, {ym.y}
                </strong>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Tháng sau"
                  onClick={() => step(1)}
                >
                  <LuChevronRight size={18} />
                </button>
              </div>
            </header>

            <div className="cal-grid">
              {DOW.map((d) => (
                <span key={d} className="cal-dow">
                  {d}
                </span>
              ))}
              {Array.from({ length: offset }, (_, i) => (
                <span key={`p${i}`} className="cal-day out" aria-hidden="true">
                  <b>{prevDays - offset + i + 1}</b>
                </span>
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const day = i + 1;
                const date = `${monthKey(ym.y, ym.m)}-${pad(day)}`;
                const row = byDate.get(date);
                const realExp = row?.expense ?? 0;
                const realInc = row?.income ?? 0;
                // Đang chờ chip bay vào thì giữ số cũ
                const spent =
                  hold && hold.date === date
                    ? Math.max(0, realExp - hold.expense)
                    : realExp;
                const inc =
                  hold && hold.date === date
                    ? Math.max(0, realInc - hold.income)
                    : realInc;
                const tipParts = [
                  inc > 0 ? `Thu +${inc.toLocaleString("vi-VN")} ₫` : "",
                  spent > 0 ? `Chi ${spent.toLocaleString("vi-VN")} ₫` : "",
                ].filter(Boolean);
                return (
                  <button
                    type="button"
                    key={date}
                    ref={(el) => {
                      cells.current[date] = el;
                    }}
                    className={`cal-day lv${level(spent)}${inc > 0 ? " has-inc" : ""}${date === today ? " today" : ""}${date === sel ? " sel" : ""}${date === land ? " land" : ""}`}
                    onClick={() => setSel(date)}
                    aria-pressed={date === sel}
                    title={tipParts.join(" · ") || "Không phát sinh"}
                  >
                    {inc > 0 && spent > 0 && (
                      <span
                        className="cal-inc-badge"
                        aria-label={`Thu +${short(inc)}`}
                      >
                        +{short(inc)}
                      </span>
                    )}
                    <b>{day}</b>
                    {spent > 0 ? (
                      <small>{short(spent)}</small>
                    ) : inc > 0 ? (
                      <small className="cal-inc">+{short(inc)}</small>
                    ) : (
                      <small />
                    )}
                  </button>
                );
              })}
              {Array.from({ length: 42 - offset - daysInMonth }, (_, i) => (
                <span key={`n${i}`} className="cal-day out" aria-hidden="true">
                  <b>{i + 1}</b>
                </span>
              ))}
            </div>

            <footer className="cal-foot">
              <span className="pg-muted">Mức chi tiêu</span>
              <span className="cal-key lv1">&lt; {short(levels[0])}</span>
              <span className="cal-key lv2">
                {short(levels[0])} – {short(levels[1])}
              </span>
              <span className="cal-key lv3">&gt; {short(levels[1])}</span>
              <span className="cal-key inc">+ Thu nhập</span>
              <button
                type="button"
                className="icon-btn cal-gear"
                aria-label="Chỉnh ngưỡng"
                onClick={() => {
                  setLo(String(levels[0]));
                  setHi(String(levels[1]));
                  setEditLv((x) => !x);
                }}
              >
                <LuSettings2 size={16} />
              </button>
            </footer>

            {editLv && (
              <div className="cal-levels">
                <label className="pg-label">
                  Từ mức này là chi vừa (₫)
                  <MoneyInput value={lo} onChange={setLo} />
                </label>
                <label className="pg-label">
                  Từ mức này là chi nhiều (₫)
                  <MoneyInput value={hi} onChange={setHi} />
                </label>
                <button
                  type="button"
                  className="pg-btn primary"
                  onClick={saveLevels}
                >
                  Lưu
                </button>
              </div>
            )}
          </section>

          <div className="ov-side">
            <section className="pg-card ov-card ov-summary-card">
              <header className="ov-card-head">
                <h2>Tóm tắt {periodLabel}</h2>
                <RangeToggle range={range} onChange={setRange} />
              </header>
              <dl className="ov-stats">
                <div className="ov-stat-mobile">
                  <dt>Thu {periodLabel}</dt>
                  <dd className="inc">
                    <Money value={cur.inc} />
                  </dd>
                </div>
                <div className="ov-stat-mobile">
                  <dt>Chi {periodLabel}</dt>
                  <dd className="exp">
                    <Money value={cur.exp} />
                  </dd>
                </div>
                <div>
                  <dt>Chi trung bình mỗi ngày</dt>
                  <dd>
                    <Money
                      value={sSpan > 0 ? Math.round(cur.exp / sSpan) : 0}
                    />
                  </dd>
                </div>
                <div>
                  <dt>Ngày chi nhiều nhất</dt>
                  <dd>
                    {sTop ? (
                      <>
                        <Money value={sTop.expense} />
                        <small>{dateVN(sTop.date)}</small>
                      </>
                    ) : (
                      "—"
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Số ngày có chi tiêu</dt>
                  <dd>
                    {sDays.length}
                    <small>/ {sSpan} ngày</small>
                  </dd>
                </div>
                <div>
                  <dt>Thu trừ chi</dt>
                  <dd className={cur.inc - cur.exp >= 0 ? "inc" : "exp"}>
                    <Money value={cur.inc - cur.exp} />
                  </dd>
                </div>
              </dl>
            </section>

            <section className="pg-card ov-card ov-day-card">
              <header className="ov-card-head">
                <div>
                  <h2>{sel === today ? "Hôm nay" : dateVN(sel)}</h2>
                  <span className="pg-muted">
                    {selSpent > 0 ? (
                      <>
                        Đã chi <Money value={selSpent} />
                      </>
                    ) : (
                      "Không có khoản chi"
                    )}
                  </span>
                </div>
                <button
                  type="button"
                  className="pg-btn"
                  onClick={() => nav(`/transactions?from=${sel}&to=${sel}`)}
                >
                  Xem trong Giao dịch
                </button>
              </header>

              {!dayTx ? (
                <p className="pg-empty">Đang tải...</p>
              ) : dayTx.length === 0 ? (
                <p className="pg-empty">Chưa có giao dịch trong ngày này.</p>
              ) : (
                <div className="ov-tx-list">
                  {dayTx.map((t) => {
                    const Icon = categoryIcon(t.category.name, t.type);
                    return (
                      <div className="ov-tx" key={t.id}>
                        <span
                          className="tx-ico colored"
                          style={categoryIconStyle(t.category.name, t.type)}
                          aria-hidden="true"
                        >
                          <Icon size={20} />
                        </span>
                        <div className="tx-main">
                          <strong>{t.description || t.category.name}</strong>
                          <span>
                            {t.description
                              ? `${t.category.name} · ${t.wallet.name}`
                              : t.wallet.name}
                          </span>
                        </div>
                        <span
                          className={`tx-amount ${t.type === "income" ? "inc" : "exp"}`}
                        >
                          <Money
                            value={t.amount}
                            sign={t.type === "income" ? "+" : "−"}
                          />
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
        <PlanSnapshot />
        <SavingsTips />
      </div>
      {flight && (
        <CalFly
          target={flight.rect}
          amount={flight.amount}
          type={flight.type}
          onLand={() => {
            setHold(null);
            setLand(flight.date);
            setTimeout(() => setLand(""), 450);
          }}
          onDone={() => setFlight(null)}
        />
      )}
    </>
  );
}
