import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { getBudgets } from "../api/finance";
import type { BudgetList } from "../api/finance";
import Money from "./Money";
import ProgressTrack from "./ProgressTrack";
import "../pages/plans.css";

const thisMonth = () => new Date().toLocaleDateString("en-CA").slice(0, 7);

/** Thẻ "Ngân sách tháng này" trên trang Tổng quan. */
export default function PlanSnapshot() {
  const [budgets, setBudgets] = useState<BudgetList | null>(null);

  useEffect(() => {
    getBudgets(thisMonth())
      .then(setBudgets)
      .catch(() => {});
  }, []);

  if (!budgets) return null;

  const items = [...budgets.items]
    .sort((a, b) => b.percent - a.percent)
    .slice(0, 6);
  const cols = Math.min(items.length, 3);

  return (
    <div className="pl-page">
      <section className="pg-card sn sn-budgets">
        <header className="sn-head">
          <div className="sn-title">
            <h2>Ngân sách tháng này</h2>
            {budgets.items.length > 0 && (
              <span className="sn-meta">
                Đã chi <Money value={budgets.summary.totalSpent} /> trên{" "}
                <Money value={budgets.summary.totalBudget} />
              </span>
            )}
          </div>
          <Link className="pg-btn" to="/budgets">
            Xem tất cả
          </Link>
        </header>

        {items.length === 0 ? (
          <div className="sn-empty-row">
            <span className="sn-empty">
              Chưa đặt ngân sách nào cho tháng này.
            </span>
            <Link className="pg-btn primary" to="/budgets">
              Đặt ngân sách
            </Link>
          </div>
        ) : (
          <div className="bt-grid" style={{ "--cols": cols } as CSSProperties}>
            {items.map((b) => (
              <div key={b.id} className={`sn-row bt st-${b.status}`}>
                <div className="sn-line">
                  <span>{b.category.name}</span>
                  <span>{b.percent}%</span>
                </div>
                <ProgressTrack
                  percent={b.percent}
                  label={`Đã dùng ${b.category.name}`}
                />
                <span className="sn-sub">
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
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
