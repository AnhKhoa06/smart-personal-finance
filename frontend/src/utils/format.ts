import { ApiError } from "../api/http";

const num = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 });

export const money = (n: number) => `${num.format(n)} đ`;

/** 2026-10-30 -> 30/10/2026 */
export const dateVN = (s: string) => {
  const [y, m, d] = s.split("-");
  return `${d}/${m}/${y}`;
};

export const todayISO = () => new Date().toLocaleDateString("en-CA");

export const errMsg = (e: unknown) =>
  e instanceof ApiError ? e.message : "Có lỗi xảy ra, vui lòng thử lại.";
