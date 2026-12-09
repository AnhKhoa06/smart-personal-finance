import { http } from "./http";

export type ChatRole = "user" | "assistant";

export type ChatHistoryItem = {
  role: ChatRole;
  content: string;
};

export type ProposedTransaction = {
  type: "income" | "expense";
  amount: number;
  categoryId: number;
  categoryName: string;
  walletId: number;
  walletName: string;
  description: string;
  date: string;
};

export type ProposedTransfer = {
  fromWalletId: number;
  fromWalletName: string;
  toWalletId: number;
  toWalletName: string;
  amount: number;
  note: string;
  date: string;
};

export type ChatbotReply = {
  reply: string;
  proposedTransactions: ProposedTransaction[];
  proposedTransfer: ProposedTransfer | null;
  suggestions: string[];
  aiAvailable: boolean;
};

export const sendChatMessage = (body: {
  message: string;
  route?: string;
  history?: ChatHistoryItem[];
}) =>
  http<ChatbotReply>("/chatbot/message", {
    method: "POST",
    body,
  });

export const executeChatActions = (body: {
  transactions?: {
    walletId: number;
    categoryId: number;
    amount: number;
    description?: string;
    transactionDate?: string;
  }[];
  transfer?: {
    fromWalletId: number;
    toWalletId: number;
    amount: number;
    note?: string;
    transferDate?: string;
  };
}) =>
  http<{ savedCount: number; savedTransfer: unknown }>("/chatbot/execute", {
    method: "POST",
    body,
  });
