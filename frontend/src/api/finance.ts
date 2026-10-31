import { http } from "./http";
import type { WalletType } from "./auth";

export type TxType = "income" | "expense";

export type Wallet = {
  id: number;
  name: string;
  type: WalletType;
  balance: number;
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

export type Category = { id: number; name: string; type: TxType };

export type Transaction = {
  id: number;
  walletId: number;
  categoryId: number;
  type: TxType;
  amount: number;
  description: string | null;
  transactionDate: string; // YYYY-MM-DD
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
}) => http<Wallet>("/wallets", { method: "POST", body });

export const updateWallet = (
  id: number,
  body: { name?: string; type?: WalletType },
) => http<Wallet>(`/wallets/${id}`, { method: "PATCH", body });

export const deleteWallet = (id: number) =>
  http<void>(`/wallets/${id}`, { method: "DELETE" });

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
