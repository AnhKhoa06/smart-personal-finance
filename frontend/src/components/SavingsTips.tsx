import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  LuArrowRight,
  LuCircleCheck,
  LuInfo,
  LuPiggyBank,
  LuRefreshCw,
  LuSparkles,
  LuTriangleAlert,
} from "react-icons/lu";
import {
  createBudget,
  getSavingsAdvice,
  getSavingsAiInsight,
  updateBudget,
} from "../api/finance";
import type { SavingsAdvice, SavingsAiResponse } from "../api/finance";
import { errMsg } from "../utils/format";
import Money from "./Money";
import { useToast } from "./toastContext";
import "../pages/plans.css";

const STORE_KEY = "savings.excludedGoals";

/** Các mục tiêu người dùng đã bỏ tích (lưu trên trình duyệt). Mục tiêu mới mặc định được tính. */
function loadExcluded(): number[] {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    const v = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v.filter((n) => Number.isInteger(n)) : [];
  } catch {
    return [];
  }
}

function saveExcluded(ids: number[]) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(ids));
  } catch {
    /* bỏ qua: chỉ là tiện ích */
  }
}

export default function SavingsTips() {
  const toast = useToast();
  const [data, setData] = useState<SavingsAdvice | null>(null);
  const [excluded, setExcluded] = useState<number[]>(loadExcluded);
  const [applying, setApplying] = useState(false);
  const [ai, setAi] = useState<SavingsAiResponse | null>(null);
  const [aiBusy, setAiBusy] = useState(false);

  useEffect(() => {
    let off = false;
    getSavingsAdvice(excluded)
      .then((d) => {
        if (!off) setData(d);
      })
      .catch(() => {});
    return () => {
      off = true;
    };
  }, [excluded]);

  async function runAi(refresh = false) {
    setAiBusy(true);
    try {
      const res = await getSavingsAiInsight(excluded, refresh);
      setAi(res);
      if (!res.available) {
        toast.info(
          "AI tạm thời chưa sẵn sàng, bạn vẫn có thể dùng bảng số liệu bên trên.",
        );
      }
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setAiBusy(false);
    }
  }

  function toggle(id: number) {
    const next = excluded.includes(id)
      ? excluded.filter((x) => x !== id)
      : [...excluded, id];
    saveExcluded(next);
    setAi(null);
    setExcluded(next);
  }

  if (!data) return null;
  const { mode, goals, urgent, tips, coverage, selectedIds } = data;
  const multi = goals.length > 1;
  const hasSelection = selectedIds.length > 0;
  const selectedGoals = goals.filter((g) => selectedIds.includes(g.id));

  // Ngân sách: tạo cho mục chưa có, cập nhật cho mục đã đặt nhưng khác mức gợi ý
  const createCount = tips.filter((t) => t.budgetAmount === null).length;
  const diffCount = tips.filter(
    (t) => t.budgetAmount !== null && t.budgetAmount !== t.limit,
  ).length;
  const todoCount = createCount + diffCount;

  async function apply() {
    if (diffCount > 0) {
      const ok = window.confirm(
        `Cập nhật ngân sách của ${diffCount} mục đã đặt theo gợi ý mới?`,
      );
      if (!ok) return;
    }
    setApplying(true);
    const month = new Date().toLocaleDateString("en-CA").slice(0, 7);
    const jobs = tips.flatMap((t) => {
      if (t.budgetAmount === null) {
        return [
          createBudget({ categoryId: t.categoryId, month, amount: t.limit }),
        ];
      }
      if (t.budgetAmount !== t.limit && t.budgetId !== null) {
        return [updateBudget(t.budgetId, t.limit)];
      }
      return [];
    });
    const results = await Promise.allSettled(jobs);
    const failed = results.find(
      (r) =>
        r.status === "rejected" &&
        !errMsg(r.reason).includes("đã có ngân sách"),
    );
    try {
      setData(await getSavingsAdvice(excluded)); // lấy lại trạng thái thật từ server
    } catch {
      /* giữ dữ liệu cũ */
    }
    setApplying(false);
    if (failed && failed.status === "rejected") {
      toast.error(errMsg(failed.reason));
    } else {
      toast.success(
        diffCount > 0
          ? `Đã cập nhật ngân sách cho ${todoCount} mục`
          : `Đã đặt ngân sách cho ${todoCount} mục`,
      );
    }
  }

  const subtitle =
    mode === "none"
      ? "Dựa trên thói quen chi tiêu của bạn"
      : mode === "short"
        ? "Mục tiêu cần góp gấp"
        : !hasSelection
          ? "Chưa chọn mục tiêu nào"
          : selectedGoals.length === 1
            ? `Cho mục tiêu "${selectedGoals[0].name}"`
            : `Cho ${selectedGoals.length} mục tiêu đã chọn`;

  return (
    <section className="pg-card sv">
      <header className="sv-head">
        <span className="sv-ico" aria-hidden="true">
          <LuPiggyBank size={20} />
        </span>
        <div>
          <h2>Gợi ý tiết kiệm</h2>
          <p>{subtitle}</p>
        </div>
      </header>

      {mode === "none" ? (
        <div className="sv-verdict info">
          <span className="v-ico" aria-hidden="true">
            <LuInfo size={20} />
          </span>
          <p>
            <b>Chưa có mục tiêu</b>
            Tạo một mục tiêu để nhận gợi ý tiết kiệm.
          </p>
          <div className="sv-actions">
            <Link className="pg-btn primary" to="/goals">
              Tạo mục tiêu
            </Link>
          </div>
        </div>
      ) : mode === "short" ? (
        <div className="sv-verdict warn">
          <span className="v-ico" aria-hidden="true">
            <LuTriangleAlert size={20} />
          </span>
          <p>
            <b>
              {urgent.length === 1
                ? urgent[0].status === "overdue"
                  ? `"${urgent[0].name}" đã quá hạn ${Math.abs(urgent[0].daysLeft)} ngày`
                  : `"${urgent[0].name}" còn ${urgent[0].daysLeft} ngày đến hạn`
                : `${urgent.length} mục tiêu cần góp gấp`}
            </b>
            Cắt giảm chi tiêu không kịp bù. Hãy góp từ ví hoặc dời hạn.
          </p>
          <div className="sv-actions">
            <Link className="pg-btn primary" to="/goals">
              Đến mục tiêu
            </Link>
          </div>
        </div>
      ) : (
        <div className="sv-body">
          <div className="sv-panel">
            {multi && (
              <div className="sv-goals">
                <span className="f-label">Chọn mục tiêu để tính</span>
                {goals.map((g) => (
                  <label key={g.id} className="sv-goal">
                    <input
                      type="checkbox"
                      checked={!excluded.includes(g.id)}
                      onChange={() => toggle(g.id)}
                    />
                    <span className="sv-goal-main">
                      <b>{g.name}</b>
                      <small>
                        <Money value={g.monthlyNeeded} />
                        /tháng · còn {g.daysLeft} ngày
                      </small>
                    </span>
                  </label>
                ))}
              </div>
            )}

            {hasSelection && (
              <>
                <div className={`sv-fact${multi ? " divided" : ""}`}>
                  <span className="f-label">
                    {multi
                      ? "Cần góp mỗi tháng (đã chọn)"
                      : "Cần góp mỗi tháng"}
                  </span>
                  <b className="f-value">
                    <Money value={data.totalNeeded} />
                  </b>
                  {!multi && selectedGoals[0] && (
                    <span className="f-sub">
                      {selectedGoals[0].name} · còn {selectedGoals[0].daysLeft}{" "}
                      ngày
                    </span>
                  )}
                </div>

                <div className="sv-fact divided">
                  <span className="f-label">Dành ra được mỗi tháng</span>
                  <b className="f-value">
                    <Money value={data.totalSaving} />
                  </b>
                  {coverage !== null && (
                    <span
                      className={`sv-chip ${coverage >= 100 ? "" : "warn"}`}
                      title={
                        coverage >= 100
                          ? "Giữ đúng các mức bên phải là đủ góp cho mục tiêu"
                          : "Chỉ cắt giảm chi tiêu chưa đủ, cần thêm thu nhập hoặc dời hạn mục tiêu"
                      }
                    >
                      {coverage >= 100
                        ? "Đủ để kịp hạn"
                        : `Mới bù ${coverage}% số cần góp`}
                    </span>
                  )}
                </div>

                {tips.length > 0 &&
                  (todoCount === 0 ? (
                    <div className="sv-done">
                      <span>
                        <LuCircleCheck size={18} aria-hidden="true" />
                        Đã đặt ngân sách tháng này
                      </span>
                      <Link className="pg-btn" to="/budgets">
                        Xem
                      </Link>
                    </div>
                  ) : (
                    <div className="sv-act">
                      <button
                        type="button"
                        className="pg-btn primary"
                        onClick={apply}
                        disabled={applying}
                      >
                        {applying
                          ? "Đang xử lý..."
                          : diffCount > 0
                            ? `Cập nhật ${todoCount} mục`
                            : createCount === tips.length
                              ? "Áp dụng thành ngân sách"
                              : `Đặt thêm ${createCount} mục`}
                      </button>
                      <small>
                        {diffCount > 0
                          ? "Ngân sách đã đặt khác gợi ý sẽ được đổi."
                          : "Để được cảnh báo khi sắp chi vượt mức."}
                      </small>
                    </div>
                  ))}
              </>
            )}

            {urgent.length > 0 && (
              <div className="sv-urgent">
                <LuTriangleAlert size={16} aria-hidden="true" />
                <div>
                  <b>Cần góp gấp, không tính ở đây</b>
                  {urgent.map((g) => (
                    <span key={g.id}>
                      {g.name} ·{" "}
                      {g.status === "overdue"
                        ? `quá hạn ${Math.abs(g.daysLeft)} ngày`
                        : `còn ${g.daysLeft} ngày`}
                    </span>
                  ))}
                  <Link to="/goals">Đến mục tiêu</Link>
                </div>
              </div>
            )}
          </div>

          <div className="sv-main">
            {!hasSelection ? (
              <p className="sv-empty">
                Chọn ít nhất một mục tiêu để xem gợi ý.
              </p>
            ) : tips.length === 0 ? (
              <p className="sv-empty">
                Chưa đủ dữ liệu để gợi ý. Cần ít nhất một tháng chi tiêu trước
                đó ở các mục như ăn uống, mua sắm, giải trí.
              </p>
            ) : (
              <>
                <p className="sv-lead">
                  {selectedGoals.length > 1
                    ? "Giảm chi các mục dưới đây để dành thêm tiền cho các mục tiêu đã chọn:"
                    : "Giảm chi các mục dưới đây để dành thêm tiền cho mục tiêu:"}
                </p>

                <div className="sv-table">
                  <div className="sv-th" aria-hidden="true">
                    <span>Danh mục</span>
                    <span>Thường chi/tháng</span>
                    <span />
                    <span>
                      Nên chi tối đa
                      <i
                        className="sv-info"
                        title={`Tính từ chi tiêu ${data.monthsUsed} tháng gần nhất, giảm ${data.cutPercent}% (mức giảm vừa đủ để đạt số cần góp, tối đa 30%). Đã bỏ qua các khoản thiết yếu như nhà ở, hóa đơn, sức khỏe, giáo dục.`}
                      >
                        <LuInfo size={13} />
                      </i>
                    </span>
                    <span>Giảm {data.cutPercent}%</span>
                  </div>

                  {tips.map((t) => {
                    const aiNote = ai?.available
                      ? ai.categoryNotes.find(
                          (n) => n.categoryId === t.categoryId,
                        )?.note
                      : undefined;
                    return (
                      <div key={t.categoryId} className="sv-tr">
                        <b className="c-name">
                          {t.categoryName}
                          {t.budgetAmount !== null &&
                            (t.budgetAmount === t.limit ? (
                              <span className="sv-tag">Có ngân sách</span>
                            ) : (
                              <span
                                className="sv-tag warn"
                                title="Ngân sách đã đặt khác mức gợi ý"
                              >
                                Đang đặt <Money value={t.budgetAmount} />
                              </span>
                            ))}
                          {aiNote && <small className="sv-ai-note">{aiNote}</small>}
                        </b>
                        <span className="c-from">
                          <Money value={t.average} />
                        </span>
                        <LuArrowRight
                          className="c-arrow"
                          size={16}
                          aria-hidden="true"
                        />
                        <b className="c-to">
                          <Money value={t.limit} />
                        </b>
                        <span className="c-cut">
                          −<Money value={t.saveAmount} />
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="ai-wrap">
                  {!ai || !ai.available ? (
                    <button
                      type="button"
                      className="pg-btn ai-btn"
                      onClick={() => void runAi(false)}
                      disabled={aiBusy}
                    >
                      <LuSparkles size={16} aria-hidden="true" />
                      {aiBusy
                        ? "Đang phân tích thói quen..."
                        : "Phân tích thói quen & dự báo bằng AI"}
                    </button>
                  ) : (
                    <div className="ai-box">
                      <div className="ai-box-head">
                        <strong>
                          <LuSparkles size={15} aria-hidden="true" /> Nhận xét từ
                          trợ lý AI
                        </strong>
                        <button
                          type="button"
                          className="ai-refresh"
                          onClick={() => void runAi(true)}
                          disabled={aiBusy}
                          title="Phân tích lại với dữ liệu mới nhất"
                        >
                          <LuRefreshCw size={13} aria-hidden="true" />
                          {aiBusy ? "Đang cập nhật..." : "Phân tích lại"}
                        </button>
                      </div>
                      <p className="ai-summary">{ai.summary}</p>
                      {ai.actions.length > 0 && (
                        <ul className="ai-actions">
                          {ai.actions.map((act, i) => (
                            <li key={i}>{act}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
