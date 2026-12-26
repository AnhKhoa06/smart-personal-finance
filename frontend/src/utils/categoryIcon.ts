import type { CSSProperties } from "react";
import type { IconType } from "react-icons";
import {
  LuArrowDownLeft,
  LuArrowUpRight,
  LuBanknote,
  LuBriefcase,
  LuCar,
  LuCoffee,
  LuGamepad2,
  LuGift,
  LuGraduationCap,
  LuHeartPulse,
  LuKeyRound,
  LuPlane,
  LuShirt,
  LuShoppingBag,
  LuSmartphone,
  LuUtensils,
  LuZap,
} from "react-icons/lu";

// Từ khóa (đã bỏ dấu, viết thường) -> [icon, màu đại diện]. Khớp từ trên xuống, cái đầu tiên trúng thì dùng.
const RULES: [string[], IconType, string][] = [
  [
    ["an uong", "an sang", "an trua", "an toi", "nha hang", "do an"],
    LuUtensils,
    "#ea580c",
  ],
  [["cafe", "ca phe", "tra sua", "nuoc"], LuCoffee, "#b45309"],
  [["di chuyen", "xang", "xe", "grab", "taxi", "gui xe", "bus"], LuCar, "#2563eb"],
  [["mua sam", "sieu thi", "cho"], LuShoppingBag, "#db2777"],
  [["quan ao", "thoi trang", "giay"], LuShirt, "#9333ea"],
  [["nha", "thue", "tro", "chung cu"], LuKeyRound, "#0d9488"],
  [["dien", "nuoc", "internet", "hoa don", "wifi"], LuZap, "#d97706"],
  [["dien thoai", "sim", "nap"], LuSmartphone, "#0284c7"],
  [["suc khoe", "y te", "thuoc", "kham"], LuHeartPulse, "#dc2626"],
  [["hoc", "sach", "khoa hoc", "giao duc"], LuGraduationCap, "#4f46e5"],
  [["giai tri", "game", "phim"], LuGamepad2, "#7c3aed"],
  [["du lich", "ve may", "khach san"], LuPlane, "#0891b2"],
  [["qua", "tang", "tu thien", "hieu hi"], LuGift, "#e11d48"],
  [["luong", "thu nhap", "tien cong"], LuBanknote, "#16a34a"],
  [["thuong", "lam them", "freelance", "kinh doanh", "dau tu"], LuBriefcase, "#059669"],
];

const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");

export function categoryIcon(
  name: string,
  type: "income" | "expense",
): IconType {
  const n = plain(name);
  for (const [keys, icon] of RULES) {
    if (keys.some((k) => n.includes(k))) return icon;
  }
  return type === "income" ? LuArrowDownLeft : LuArrowUpRight;
}

export function categoryColor(
  name: string,
  type: "income" | "expense",
): string {
  const n = plain(name);
  for (const [keys, , color] of RULES) {
    if (keys.some((k) => n.includes(k))) return color;
  }
  return type === "income" ? "#16a34a" : "#64748b";
}

export function categoryIconStyle(
  name: string,
  type: "income" | "expense",
): CSSProperties {
  return { "--cat-c": categoryColor(name, type) } as CSSProperties;
}
