import { http } from "./http";
import type { WalletType } from "./auth";

export type TxType = "income" | "expense";

export type Wallet = {
  id: number;
  name: string;
  type: WalletType;
  balance: number;
  bankCode?: string | null;
  bankAccountNumber?: string | null;
  autoSyncEnabled?: boolean;
  createdAt: string;
};

export type WalletList = {
  items: Wallet[];
  summary: {
    totalBalance: number;
    walletCount: number;
    byType: Record<WalletType, { balance: number; count: number }>;
  };
};

export type Category = {
  id: number;
  name: string;
  type: TxType;
  /** null = danh mục mặc định dùng chung */
  userId?: number | null;
};

export type Transaction = {
  id: number;
  walletId: number;
  categoryId: number;
  type: TxType;
  amount: number;
  description: string | null;
  transactionDate: string; // YYYY-MM-DD
  isAutoCategorized?: boolean;
  category: Category;
  wallet: { id: number; name: string; type: WalletType };
};

export type TxList = {
  items: Transaction[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  summary: { income: number; expense: number };
};

export type TxFilters = {
  page: number;
  q: string;
  walletId: string;
  categoryId: string;
  type: "" | TxType;
  from: string;
  to: string;
};

export type TxInput = {
  walletId: number;
  categoryId: number;
  amount: number;
  description?: string;
  transactionDate?: string;
  isAutoCategorized?: boolean;
};

export type SavedTx = { date: string; amount: number; type: TxType };

export type TransferInput = {
  fromWalletId: number;
  toWalletId: number;
  amount: number;
  note?: string;
  transferDate?: string;
};

export type DailyTotal = { date: string; expense: number; income: number };

export const getWallets = () => http<WalletList>("/wallets");

export const createWallet = (body: {
  name: string;
  type: WalletType;
  balance?: number;
  bankCode?: string | null;
  bankAccountNumber?: string | null;
  autoSyncEnabled?: boolean;
}) => http<Wallet>("/wallets", { method: "POST", body });

export const updateWallet = (
  id: number,
  body: {
    name?: string;
    type?: WalletType;
    bankCode?: string | null;
    bankAccountNumber?: string | null;
    autoSyncEnabled?: boolean;
  },
) => http<Wallet>(`/wallets/${id}`, { method: "PATCH", body });

export const deleteWallet = (id: number) =>
  http<void>(`/wallets/${id}`, { method: "DELETE" });

export const getGpmPayOAuthStatus = () =>
  http<{ configured: boolean; webhookUrl: string | null }>(
    "/webhooks/gpmpay/oauth/status",
  );

export const startGpmPayOAuth = () =>
  http<{ consentUrl: string }>("/webhooks/gpmpay/oauth/start", {
    method: "POST",
  });

export const getCategories = () => http<Category[]>("/categories");

export function getTransactions(f: TxFilters) {
  const p = new URLSearchParams();
  p.set("page", String(f.page));
  p.set("limit", "15");
  if (f.q) p.set("q", f.q);
  if (f.walletId) p.set("walletId", f.walletId);
  if (f.categoryId) p.set("categoryId", f.categoryId);
  if (f.type) p.set("type", f.type);
  if (f.from) p.set("from", f.from);
  if (f.to) p.set("to", f.to);
  return http<TxList>(`/transactions?${p.toString()}`);
}

export const createTransaction = (body: TxInput) =>
  http<Transaction>("/transactions", { method: "POST", body });

export const updateTransaction = (id: number, body: TxInput) =>
  http<Transaction>(`/transactions/${id}`, { method: "PATCH", body });

export const deleteTransaction = (id: number) =>
  http<void>(`/transactions/${id}`, { method: "DELETE" });

export const createTransfer = (body: TransferInput) =>
  http<unknown>("/transfers", { method: "POST", body });

export const getDaily = (month: string) =>
  http<DailyTotal[]>(`/transactions/daily?month=${month}`);

// ---------- Mục tiêu tiết kiệm ----------
export type GoalStatus = "active" | "completed" | "overdue";

export type Goal = {
  id: number;
  name: string;
  targetAmount: number;
  savedAmount: number;
  deadline: string; // YYYY-MM-DD
  createdAt: string;
  remaining: number;
  percent: number;
  daysLeft: number;
  monthlyNeeded: number | null;
  status: GoalStatus;
};

export type GoalList = {
  items: Goal[];
  summary: {
    goalCount: number;
    completedCount: number;
    totalTarget: number;
    totalSaved: number;
  };
};

export type GoalInput = {
  name: string;
  targetAmount: number;
  deadline: string;
  savedAmount?: number;
};

export const getGoals = () => http<GoalList>("/goals");

export const createGoal = (body: GoalInput) =>
  http<Goal>("/goals", { method: "POST", body });

export const updateGoal = (id: number, body: Partial<GoalInput>) =>
  http<Goal>(`/goals/${id}`, { method: "PATCH", body });

export const depositGoal = (id: number, amount: number, walletId?: number) =>
  http<Goal>(`/goals/${id}/deposit`, {
    method: "POST",
    body: walletId ? { amount, walletId } : { amount },
  });

export const deleteGoal = (id: number) =>
  http<void>(`/goals/${id}`, { method: "DELETE" });

// ---------- Ngân sách ----------
export type BudgetStatus = "ok" | "warning" | "over";

export type Budget = {
  id: number;
  categoryId: number;
  month: string; // YYYY-MM
  amount: number;
  spent: number;
  remaining: number;
  percent: number;
  status: BudgetStatus;
  category: Category;
};

export type BudgetList = {
  month: string;
  items: Budget[];
  summary: {
    budgetCount: number;
    totalBudget: number;
    totalSpent: number;
    overCount: number;
  };
};

export const getBudgets = (month: string) =>
  http<BudgetList>(`/budgets?month=${month}`);

export const createBudget = (body: {
  categoryId: number;
  month: string;
  amount: number;
}) => http<Budget>("/budgets", { method: "POST", body });

export const updateBudget = (id: number, amount: number) =>
  http<Budget>(`/budgets/${id}`, { method: "PATCH", body: { amount } });

export const deleteBudget = (id: number) =>
  http<void>(`/budgets/${id}`, { method: "DELETE" });

export const copyBudgets = (from: string, to: string) =>
  http<{ copied: number; skipped: number }>("/budgets/copy", {
    method: "POST",
    body: { from, to },
  });

// ---------- Thông báo ----------
export type AppNotification = {
  id: string;
  type:
    | "budget_over"
    | "budget_warning"
    | "goal_overdue"
    | "goal_due"
    | "anomaly_tx"
    | "anomaly_month"
    | "anomaly_freq"
    | "bank_sync";
  severity: "danger" | "warning" | "info";
  title: string;
  message: string;
  link: string;
  unseen?: boolean;
};

export const getNotifications = () => http<AppNotification[]>("/notifications");

export const markBankSyncSeen = () =>
  http<{ ok: boolean }>("/notifications/bank-sync-seen", { method: "POST" });

export type CategoryUsage = { categoryId: number; count: number };

export const getCategoryUsage = () =>
  http<CategoryUsage[]>("/categories/usage");

export const createCategory = (body: { name: string; type: TxType }) =>
  http<Category>("/categories", { method: "POST", body });

export const updateCategory = (id: number, name: string) =>
  http<Category>(`/categories/${id}`, { method: "PATCH", body: { name } });

export const deleteCategory = (id: number) =>
  http<void>(`/categories/${id}`, { method: "DELETE" });

export type CategoryStat = {
  categoryId: number;
  count: number; // tổng giao dịch
  monthCount: number; // giao dịch trong tháng
  monthTotal: number; // số tiền trong tháng
};

export const getCategoryStats = (month: string) =>
  http<CategoryStat[]>(`/categories/stats?month=${month}`);

export type CategoryKeywords = {
  learned: { id: number; keyword: string }[];
  builtin: string[];
};

export const getCategoryKeywords = (id: number) =>
  http<CategoryKeywords>(`/categories/${id}/keywords`);

export const deleteCategoryKeyword = (id: number) =>
  http<void>(`/categories/keywords/${id}`, { method: "DELETE" });

export type ExportRow = {
  date: string;
  type: TxType;
  category: string;
  wallet: string;
  amount: number;
  description: string;
};

export const getExport = () => http<ExportRow[]>("/transactions/export");

// ---------- Gợi ý danh mục tự động ----------
export type Suggestion = {
  categoryId: number | null;
  /** learned = thói quen của người dùng, rule = từ khóa, llm = AI */
  source: "learned" | "rule" | "llm" | null;
};

export const suggestCategory = (text: string, type: TxType) =>
  http<Suggestion>("/classify", { method: "POST", body: { text, type } });

export type ReceiptScanResult = {
  available: boolean;
  recognized: boolean;
  type: TxType;
  amount: number | null;
  categoryId: number | null;
  description: string;
  date: string | null;
};

export const scanReceipt = (image: string) =>
  http<ReceiptScanResult>("/classify/receipt", {
    method: "POST",
    body: { image },
  });

export type TextParseResult = {
  available: boolean;
  recognized: boolean;
  type: TxType;
  amount: number | null;
  categoryId: number | null;
  walletId: number | null;
  description: string;
  date: string | null;
};

export const parseTransactionText = (text: string) =>
  http<TextParseResult>("/classify/parse", {
    method: "POST",
    body: { text },
  });

// ---------- Gợi ý tiết kiệm ----------
export type SavingsTip = {
  categoryId: number;
  categoryName: string;
  average: number; // trung bình mỗi tháng
  thisMonth: number; // đã chi tháng này
  saveAmount: number; // dành ra được mỗi tháng
  limit: number; // mức chi nên giữ dưới mỗi tháng
  budgetId: number | null; // ngân sách tháng này đã đặt cho mục này
  budgetAmount: number | null;
};

export type SavingsGoal = {
  id: number;
  name: string;
  daysLeft: number;
  remaining: number;
  monthlyNeeded: number;
};

export type UrgentGoal = {
  id: number;
  name: string;
  daysLeft: number;
  remaining: number;
  status: string;
};

export type SavingsAdvice = {
  mode: "none" | "short" | "normal";
  goals: SavingsGoal[]; // mục tiêu có thể tích chọn
  selectedIds: number[]; // mục tiêu đang được tính
  urgent: UrgentGoal[]; // mục tiêu gấp hoặc quá hạn, không tính
  tips: SavingsTip[];
  cutPercent: number;
  totalNeeded: number;
  totalSaving: number;
  coverage: number | null;
  monthsUsed: number;
};

/** excluded: id các mục tiêu bị bỏ tích. */
export const getSavingsAdvice = (excluded: number[] = []) =>
  http<SavingsAdvice>(
    `/insights/savings${excluded.length ? `?exclude=${excluded.join(",")}` : ""}`,
  );

export type SavingsAiResponse = {
  available: boolean;
  summary: string;
  categoryNotes: { categoryId: number; note: string }[];
  actions: string[];
  cached: boolean;
};

export const getSavingsAiInsight = (excluded: number[] = [], refresh = false) =>
  http<SavingsAiResponse>("/insights/savings/ai", {
    method: "POST",
    body: { excluded, refresh },
  });

export type AnomalyAiItem = {
  id: string;
  assessment: "concern" | "likely_normal";
  reason: string;
  suggestion: string;
};

export type AnomalyAiResponse = {
  available: boolean;
  overview: string;
  items: AnomalyAiItem[];
  cached: boolean;
};

export const getAnomaliesAiAnalysis = (refresh = false) =>
  http<AnomalyAiResponse>("/insights/anomalies/ai", {
    method: "POST",
    body: { refresh },
  });
