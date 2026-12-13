import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  LuBellRing,
  LuCircleCheck,
  LuLandmark,
  LuRefreshCw,
  LuSparkles,
  LuTrendingUp,
  LuTriangleAlert,
} from "react-icons/lu";
import { getAnomaliesAiAnalysis, getNotifications } from "../api/finance";
import type { AnomalyAiResponse, AppNotification } from "../api/finance";
import EmptyState from "../components/EmptyState";
import { useToast } from "../components/toastContext";
import { errMsg } from "../utils/format";
import "./pages.css";
import "./plans.css";

export default function NotificationsPage() {
  const toast = useToast();
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [tab, setTab] = useState<"transactions" | "reminders">("transactions");
  const [error, setError] = useState("");
  const [ai, setAi] = useState<AnomalyAiResponse | null>(null);
  const [aiBusy, setAiBusy] = useState(false);

  useEffect(() => {
    const load = () => {
      getNotifications()
        .then(setItems)
        .catch((e) => setError(errMsg(e)));
    };
    load();
    window.addEventListener("finance:changed", load);
    return () => window.removeEventListener("finance:changed", load);
  }, []);

  const txItems = (items ?? []).filter((n) => n.type === "bank_sync");
  const reminderItems = (items ?? []).filter((n) => n.type !== "bank_sync");
  const visibleItems = tab === "transactions" ? txItems : reminderItems;

  const hasAnomalies = reminderItems.some((n) => n.type.startsWith("anomaly"));

  async function runAi(refresh = false) {
    setAiBusy(true);
    try {
      const res = await getAnomaliesAiAnalysis(refresh);
      setAi(res);
      if (!res.available) {
        toast.info("AI tạm thời chưa sẵn sàng, vui lòng thử lại sau.");
      }
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setAiBusy(false);
    }
  }

  const aiById = new Map(
    (ai?.available ? ai.items : []).map((x) => [x.id, x]),
  );

  return (
    <div className="pg pl-page">
      {error && (
        <p className="pg-error" role="alert">
          {error}
        </p>
      )}

      <div className="nt-toolbar">
        <div
          className="ct-tabs"
          data-tab={tab === "reminders" ? "income" : "expense"}
          role="tablist"
          aria-label="Phân loại thông báo"
        >
          <span className="ct-thumb" aria-hidden="true" />
          <button
            type="button"
            role="tab"
            aria-selected={tab === "transactions"}
            className={`ct-tab${tab === "transactions" ? " on" : ""}`}
            onClick={() => setTab("transactions")}
          >
            Giao dịch <em>{txItems.length}</em>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "reminders"}
            className={`ct-tab${tab === "reminders" ? " on" : ""}`}
            onClick={() => setTab("reminders")}
          >
            Nhắc nhở <em>{reminderItems.length}</em>
          </button>
        </div>

        {tab === "reminders" && hasAnomalies && (!ai || !ai.available) && (
          <button
            type="button"
            className="pg-btn ai-btn nt-ai-btn"
            onClick={() => void runAi(false)}
            disabled={aiBusy}
          >
            <LuSparkles size={16} aria-hidden="true" />
            {aiBusy
              ? "Đang phân tích nguyên nhân..."
              : "Giải thích & đánh giá bất thường bằng AI"}
          </button>
        )}
      </div>

      {tab === "reminders" && hasAnomalies && ai?.available && (
        <div className="ai-bar">
          <div className="pg-card ai-box nt-ai-overview">
            <div className="ai-box-head">
              <strong>
                <LuSparkles size={15} aria-hidden="true" /> Đánh giá bất thường
                từ AI
              </strong>
              <button
                type="button"
                className="ai-refresh"
                onClick={() => void runAi(true)}
                disabled={aiBusy}
              >
                <LuRefreshCw size={13} aria-hidden="true" />
                {aiBusy ? "Đang cập nhật..." : "Phân tích lại"}
              </button>
            </div>
            <p className="ai-summary">{ai.overview}</p>
          </div>
        </div>
      )}

      <section className="pg-card">
        {!items ? (
          <p className="pg-empty">Đang tải...</p>
        ) : visibleItems.length === 0 ? (
          <EmptyState
            icon={tab === "transactions" ? LuLandmark : LuCircleCheck}
            title={
              tab === "transactions"
                ? "Chưa có thông báo giao dịch"
                : "Mọi thứ đang ổn"
            }
            text={
              tab === "transactions"
                ? "Các giao dịch tự động ghi nhận từ ngân hàng (GPMPay) sẽ xuất hiện tại đây."
                : "Hiện không có ngân sách nào sắp hết hay mục tiêu nào sắp đến hạn. Cảnh báo sẽ xuất hiện ở đây khi cần."
            }
          />
        ) : (
          <div className="nt-list">
            {visibleItems.map((n) => {
              const Icon =
                n.type === "bank_sync"
                  ? LuLandmark
                  : n.type.startsWith("anomaly")
                    ? LuTrendingUp
                    : n.severity === "danger"
                      ? LuTriangleAlert
                      : LuBellRing;
              const info = aiById.get(n.id);
              return (
                <div
                  key={n.id}
                  className={`nt ${n.severity === "danger" ? "st-over" : n.severity === "info" ? "st-info" : "st-warning"}`}
                >
                  <span className="nt-ico" aria-hidden="true">
                    <Icon size={20} />
                  </span>
                  <div>
                    <strong>{n.title}</strong>
                    <p>{n.message}</p>
                    {info && (
                      <div className="nt-ai">
                        <span
                          className={`ai-badge ${info.assessment === "concern" ? "warn" : "ok"}`}
                        >
                          {info.assessment === "concern"
                            ? "Cần chú ý"
                            : "Có thể là định kỳ"}
                        </span>
                        <span>
                          {info.reason} — <em>{info.suggestion}</em>
                        </span>
                      </div>
                    )}
                  </div>
                  <Link className="pg-btn" to={n.link}>
                    Xem
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
