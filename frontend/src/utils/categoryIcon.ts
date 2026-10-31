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

// Từ khóa (đã bỏ dấu, viết thường) -> icon. Khớp từ trên xuống, cái đầu tiên trúng thì dùng.
const RULES: [string[], IconType][] = [
  [
    ["an uong", "an sang", "an trua", "an toi", "nha hang", "do an"],
    LuUtensils,
  ],
  [["cafe", "ca phe", "tra sua", "nuoc"], LuCoffee],
  [["di chuyen", "xang", "xe", "grab", "taxi", "gui xe", "bus"], LuCar],
  [["mua sam", "sieu thi", "cho"], LuShoppingBag],
  [["quan ao", "thoi trang", "giay"], LuShirt],
  [["nha", "thue", "tro", "chung cu"], LuKeyRound],
  [["dien", "nuoc", "internet", "hoa don", "wifi"], LuZap],
  [["dien thoai", "sim", "nap"], LuSmartphone],
  [["suc khoe", "y te", "thuoc", "kham"], LuHeartPulse],
  [["hoc", "sach", "khoa hoc"], LuGraduationCap],
  [["giai tri", "game", "phim", "du lich"], LuGamepad2],
  [["du lich", "ve may", "khach san"], LuPlane],
  [["qua", "tang", "tu thien", "hieu hi"], LuGift],
  [["luong", "thu nhap", "tien cong"], LuBanknote],
  [["thuong", "lam them", "freelance", "kinh doanh"], LuBriefcase],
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
