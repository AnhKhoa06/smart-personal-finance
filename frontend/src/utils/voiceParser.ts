import type { Category, TxType } from "../api/finance";
import { dateVN, todayISO } from "./format";

/** Kết quả phân tích một câu nói. */
export type VoiceResult = {
  amount: number | null;
  type: TxType;
  categoryId: number | null;
  description: string;
  date: string; // YYYY-MM-DD
};

/** Dữ liệu điền sẵn cho TransactionModal khi bấm "Sửa chi tiết" hoặc quét hóa đơn. */
export type TxDraft = {
  type: TxType;
  walletId: number;
  categoryId: number | null;
  amount: number;
  description: string;
  date: string;
  receiptImage?: string;
};

const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");

const iso = (d: Date) => d.toLocaleDateString("en-CA");

export function dateLabel(s: string) {
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (s === todayISO()) return "Hôm nay";
  if (s === iso(y)) return "Hôm qua";
  return dateVN(s);
}

/* ------------------------------------------------------------------ */
/* Tách từ                                                             */
/* ------------------------------------------------------------------ */

function tokenize(raw: string): string[] {
  return raw
    .toLowerCase()
    .normalize("NFC")
    .replace(/[“”"'!?;:()]/g, " ")
    .replace(/(\d)([^\d\s.,/-])/g, "$1 $2") // "20k" -> "20 k"
    .replace(/([^\d\s.,/-])(\d)/g, "$1 $2") // "grab50" -> "grab 50"
    .replace(/[.,]+(?=\s|$)/g, " ") // bỏ dấu câu cuối từ
    .split(/\s+/)
    .filter(Boolean);
}

/* ------------------------------------------------------------------ */
/* Ngày                                                                */
/* ------------------------------------------------------------------ */

const REL: Record<string, number> = {
  "hom nay": 0,
  "hom qua": -1,
  "hom kia": -2,
  "sang nay": 0,
  "trua nay": 0,
  "chieu nay": 0,
  "toi nay": 0,
  "dem nay": 0,
  "sang qua": -1,
  "trua qua": -1,
  "chieu qua": -1,
  "toi qua": -1,
  "dem qua": -1,
};

const isReal = (r: Date, y: number, mo: number, d: number) =>
  r.getFullYear() === y && r.getMonth() === mo - 1 && r.getDate() === d;

/** Tìm ngày trong câu, đánh dấu các từ đã dùng. Không thấy thì trả về hôm nay. */
function extractDate(P: string[], used: boolean[], now: Date): string {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  for (let i = 0; i < P.length; i++) {
    if (used[i]) continue;

    // 5/10, 05-10, 5/10/2026
    const m = /^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?$/.exec(P[i]);
    if (m) {
      const d = Number(m[1]);
      const mo = Number(m[2]);
      let y = m[3] ? Number(m[3]) : today.getFullYear();
      if (m[3] && m[3].length === 2) y += 2000;
      let r = new Date(y, mo - 1, d);
      if (isReal(r, y, mo, d)) {
        if (!m[3] && r > today) {
          y -= 1;
          r = new Date(y, mo - 1, d);
        }
        used[i] = true;
        if (P[i - 1] === "ngay") used[i - 1] = true;
        return iso(r);
      }
      continue;
    }

    // ngày 5, ngày 5 tháng 10
    if (P[i] === "ngay" && /^\d{1,2}$/.test(P[i + 1] ?? "")) {
      const d = Number(P[i + 1]);
      const hasMonth = P[i + 2] === "thang" && /^\d{1,2}$/.test(P[i + 3] ?? "");
      const mo = hasMonth ? Number(P[i + 3]) : today.getMonth() + 1;
      const y = today.getFullYear();
      let r = new Date(y, mo - 1, d);
      if (isReal(r, y, mo, d)) {
        if (r > today) {
          r = hasMonth ? new Date(y - 1, mo - 1, d) : new Date(y, mo - 2, d);
        }
        const len = hasMonth ? 4 : 2;
        for (let k = i; k < i + len; k++) used[k] = true;
        return iso(r);
      }
    }

    // hôm nay, hôm qua, sáng nay, tối qua...
    const key = `${P[i]} ${P[i + 1] ?? ""}`;
    if (REL[key] !== undefined) {
      used[i] = true;
      used[i + 1] = true;
      if (P[i - 1] === "ngay") used[i - 1] = true;
      const r = new Date(today);
      r.setDate(r.getDate() + REL[key]);
      return iso(r);
    }
  }
  return iso(today);
}

/* ------------------------------------------------------------------ */
/* Số tiền                                                             */
/* ------------------------------------------------------------------ */

const UNIT: Record<string, number> = {
  k: 1e3,
  nghin: 1e3,
  ngan: 1e3,
  tr: 1e6,
  trieu: 1e6,
  cu: 1e6,
  ty: 1e9,
  tram: 100,
  chuc: 10,
};
const CURRENCY = new Set(["đ", "đồng", "vnd", "vnđ"]);
// Đứng sau một con số thì đó là số lượng/thời gian, không phải tiền.
const QTY = new Set([
  "nguoi",
  "cai",
  "ly",
  "phan",
  "chai",
  "to",
  "kg",
  "ky",
  "lit",
  "thang",
  "ngay",
  "gio",
  "phut",
  "lan",
  "chiec",
  "bua",
  "suat",
  "goi",
  "hop",
]);

function parseNum(t: string): { v: number; sep: boolean } | null {
  if (!/^\d+([.,]\d+)*$/.test(t)) return null;
  // 50.000, 1.500.000: dấu phân cách hàng nghìn
  if (/^\d{1,3}([.,]\d{3})+$/.test(t))
    return { v: Number(t.replace(/[.,]/g, "")), sep: true };
  // 1,5 hoặc 2.25: số thập phân
  if (/^\d+[.,]\d{1,2}$/.test(t))
    return { v: Number(t.replace(",", ".")), sep: false };
  if (/^\d+$/.test(t)) return { v: Number(t), sep: false };
  return null;
}

/** "1 triệu 2" = 1,2 triệu; "1 triệu 250" = 1,25 triệu; "2 nghìn 5" = 2,5 nghìn. */
function fraction(g: number, unit: number) {
  if (g < 10) return (g * unit) / 10;
  if (g < 100) return (g * unit) / 100;
  return (g * unit) / 1000;
}

type Cand = { value: number; from: number; to: number; strong: boolean };

function digitCandidates(T: string[], P: string[], used: boolean[]): Cand[] {
  const out: Cand[] = [];
  for (let i = 0; i < T.length; i++) {
    if (used[i]) continue;
    const n = parseNum(T[i]);
    if (!n) continue;

    let value = n.v;
    let to = i;
    let strong = n.sep || n.v >= 1000;
    const u = used[i + 1] ? undefined : UNIT[P[i + 1] ?? ""];

    if (u) {
      value = n.v * u;
      to = i + 1;
      strong = true;
      if (u >= 1e6) {
        const nx = P[to + 1];
        if (nx === "ruoi" && !used[to + 1]) {
          value += u / 2;
          to += 1;
        } else if (nx !== undefined && !used[to + 1]) {
          const g = parseNum(T[to + 1]);
          if (
            g &&
            !g.sep &&
            Number.isInteger(g.v) &&
            g.v >= 1 &&
            g.v < 1000 &&
            !QTY.has(P[to + 2] ?? "")
          ) {
            value += fraction(g.v, u);
            to += 1;
          }
        }
      }
    } else if (QTY.has(P[i + 1] ?? "") || P[i - 1] === "luc") {
      continue; // "2 người", "lúc 8 giờ"
    }

    if (CURRENCY.has(T[to + 1] ?? "")) {
      to += 1;
      strong = true;
    }
    out.push({ value, from: i, to, strong });
    i = to;
  }
  return out;
}

const DIGIT = new Map<string, number>([
  ["không", 0],
  ["một", 1],
  ["mốt", 1],
  ["hai", 2],
  ["ba", 3],
  ["bốn", 4],
  ["tư", 4],
  ["năm", 5],
  ["lăm", 5],
  ["nhăm", 5],
  ["sáu", 6],
  ["bảy", 7],
  ["bẩy", 7],
  ["tám", 8],
  ["chín", 9],
]);
const MAG = new Set([
  "trăm",
  "chục",
  "mươi",
  "mười",
  "nghìn",
  "ngàn",
  "triệu",
  "tỷ",
  "tỉ",
]);
const FILL = new Set(["lẻ", "linh", "rưỡi"]);
const isNumWord = (w: string) => DIGIT.has(w) || MAG.has(w) || FILL.has(w);

function evalWords(ws: string[]): number {
  let total = 0;
  let group = 0;
  let cur = 0;
  let unit = 0;
  const flush = (mult: number) => {
    total += (group + cur || 1) * mult;
    group = 0;
    cur = 0;
    unit = mult;
  };
  for (const w of ws) {
    const d = DIGIT.get(w);
    if (d !== undefined) {
      cur = cur > 0 && cur < 10 && d > 0 ? cur * 10 + d : d; // "hai lăm" = 25
    } else if (w === "mười") {
      group += 10;
      cur = 0;
    } else if (w === "mươi" || w === "chục") {
      group += (cur || 1) * 10;
      cur = 0;
    } else if (w === "trăm") {
      group += (cur || 1) * 100;
      cur = 0;
    } else if (w === "nghìn" || w === "ngàn") flush(1e3);
    else if (w === "triệu") flush(1e6);
    else if (w === "tỷ" || w === "tỉ") flush(1e9);
    else if (w === "rưỡi" && unit) total += unit / 2;
  }
  const rem = group + cur;
  if (rem > 0) total += unit && total > 0 ? fraction(rem, unit) : rem;
  return total;
}

/** "hai mươi nghìn", "một triệu rưỡi", "năm trăm". Phải có ít nhất một từ chỉ bậc. */
function wordAmount(T: string[], used: boolean[]) {
  let i = 0;
  while (i < T.length) {
    if (used[i] || !isNumWord(T[i])) {
      i++;
      continue;
    }
    let j = i;
    while (j < T.length && !used[j] && isNumWord(T[j])) j++;
    const run = T.slice(i, j);
    if (run.some((w) => MAG.has(w))) {
      const value = evalWords(run);
      if (value > 0) return { value, from: i, to: j - 1 };
    }
    i = j;
  }
  return null;
}

/** Nói "20", "500" thường là 20k, 500k. */
const scale = (v: number) => Math.round(v < 1000 ? v * 1000 : v);

/* ------------------------------------------------------------------ */
/* Danh mục                                                            */
/* ------------------------------------------------------------------ */

// Khóa là tên danh mục đã bỏ dấu. Danh mục tự tạo thì khớp theo chính tên của nó.
const KW: Record<string, string[]> = {
  "an uong": [
    "an",
    "an sang",
    "an trua",
    "an toi",
    "an vat",
    "an khuya",
    "an nhe",
    "bua sang",
    "bua trua",
    "bua toi",
    "com",
    "pho",
    "bun",
    "mi",
    "mi tom",
    "banh",
    "banh mi",
    "hu tieu",
    "chao",
    "xoi",
    "lau",
    "nuong",
    "bbq",
    "quan an",
    "nha hang",
    "tra sua",
    "tra da",
    "tra dao",
    "tra chanh",
    "cafe",
    "ca phe",
    "cf",
    "nuoc",
    "nuoc ngot",
    "bia",
    "ruou",
    "nhau",
    "sinh to",
    "kem",
    "do an",
    "thuc an",
    "thuc uong",
    "uong",
    "di cho",
    "thuc pham",
    "rau",
    "thit",
    "trung",
    "sua",
  ],
  "di chuyen": [
    "xang",
    "do xang",
    "xe",
    "xe om",
    "xe bus",
    "xe buyt",
    "bus",
    "grab",
    "gojek",
    "taxi",
    "gui xe",
    "ve xe",
    "tau",
    "ve tau",
    "may bay",
    "ve may bay",
    "thue xe",
    "sua xe",
    "rua xe",
    "bao duong",
    "cau duong",
    "phi cau duong",
  ],
  "mua sam": [
    "mua",
    "shopee",
    "lazada",
    "tiki",
    "tiktok shop",
    "sieu thi",
    "quan ao",
    "ao",
    "quan jean",
    "quan dai",
    "giay",
    "dep",
    "tui",
    "thoi trang",
    "my pham",
    "son",
    "do dung",
    "phu kien",
    "dien thoai",
    "laptop",
    "may tinh",
    "tai nghe",
    "nuoc hoa",
  ],
  "hoa don": [
    "tien dien",
    "tien nuoc",
    "dien nuoc",
    "internet",
    "wifi",
    "tien mang",
    "cuoc",
    "nap dien thoai",
    "nap tien",
    "tien dien thoai",
    "cuoc dien thoai",
    "tien nha",
    "thue nha",
    "tien thue",
    "tien tro",
    "tro",
    "phi chung cu",
    "tien phong",
    "bao hiem",
    "truyen hinh",
    "gas",
    "tien gas",
    "phi quan ly",
  ],
  "giai tri": [
    "phim",
    "xem phim",
    "rap",
    "game",
    "nap game",
    "karaoke",
    "du lich",
    "di choi",
    "picnic",
    "netflix",
    "spotify",
    "youtube",
    "nhac",
    "concert",
    "bar",
    "pub",
    "cam trai",
    "vui choi",
  ],
  "suc khoe": [
    "thuoc",
    "kham",
    "kham benh",
    "benh vien",
    "bac si",
    "nha khoa",
    "rang",
    "vitamin",
    "gym",
    "phong gym",
    "the thao",
    "yoga",
    "xet nghiem",
    "tiem",
    "tiem chung",
    "khau trang",
  ],
  "giao duc": [
    "hoc",
    "hoc phi",
    "sach",
    "khoa hoc",
    "hoc them",
    "hoc tieng",
    "tai lieu",
    "van phong pham",
    "but",
    "vo",
    "in an",
    "photo",
    "thi",
    "le phi",
    "lop",
    "gia su",
  ],
  luong: ["tien luong", "nhan luong", "salary", "luong thang"],
  thuong: ["bonus", "tien thuong", "thuong tet"],
  "thu nhap khac": [
    "thu nhap",
    "lam them",
    "freelance",
    "tien lai",
    "lai suat",
    "hoan tien",
    "duoc cho",
    "duoc tang",
    "tien mung",
    "li xi",
    "ban do",
    "ban hang",
    "tien ban",
    "nhan tien",
    "nhan duoc",
    "tien cong",
  ],
};

function keywordsFor(c: Category): string[] {
  const name = plain(c.name);
  const known = KW[name];
  const own = known ? [] : name.split(/\s+/).filter((w) => w.length >= 3);
  return [...new Set([name, ...(known ?? []), ...own])];
}

/* ------------------------------------------------------------------ */
/* Hàm chính                                                           */
/* ------------------------------------------------------------------ */

const EDGE_FILLER = new Set([
  "hết",
  "mất",
  "tốn",
  "khoảng",
  "tầm",
  "chừng",
  "là",
  "giá",
  "vừa",
  "đã",
  "mình",
  "tôi",
  "em",
  "anh",
  "chi",
  "trả",
  "với",
]);

/** Bỏ giờ giấc trong câu ("lúc 12 giờ", "lúc 8 giờ 30") khỏi ghi chú. */
function dropTime(P: string[], used: boolean[]) {
  for (let i = 0; i < P.length; i++) {
    if (used[i] || P[i] !== "luc" || !/^\d{1,2}$/.test(P[i + 1] ?? ""))
      continue;
    if (P[i + 2] !== "gio" && P[i + 2] !== "h") continue;
    let end = i + 2;
    if (/^\d{1,2}$/.test(P[end + 1] ?? ""))
      end += P[end + 2] === "phut" ? 2 : 1;
    for (let k = i; k <= end; k++) used[k] = true;
  }
}

export function parseVoice(
  raw: string,
  categories: Category[],
  now: Date = new Date(),
): VoiceResult {
  const T = tokenize(raw);
  const P = T.map(plain);
  const used: boolean[] = T.map(() => false);

  const date = extractDate(P, used, now);
  dropTime(P, used);

  // Số tiền: ưu tiên "20k", "50.000", "1 triệu rưỡi"; không có thì đọc chữ.
  const cands = digitCandidates(T, P, used);
  const strong = cands.find((c) => c.strong);
  let amount: number | null = null;
  let span: { from: number; to: number } | null = null;
  if (strong) {
    amount = scale(strong.value);
    span = strong;
  } else {
    const w = wordAmount(T, used);
    if (w) {
      amount = scale(w.value);
      span = w;
    } else if (cands[0]) {
      amount = scale(cands[0].value);
      span = cands[0];
    }
  }
  if (span) {
    for (let k = span.from; k <= span.to; k++) used[k] = true;
    if (CURRENCY.has(T[span.to + 1] ?? "")) used[span.to + 1] = true;
  }

  const left = T.map((_, i) => i).filter(
    (i) => !used[i] && !CURRENCY.has(T[i]),
  );

  // Danh mục: từ khóa dài nhất trúng thì thắng.
  const hay = ` ${left.map((i) => P[i]).join(" ")} `;
  let best: { c: Category; score: number } | null = null;
  for (const c of categories) {
    for (const k of keywordsFor(c)) {
      if (hay.includes(` ${k} `) && (!best || k.length > best.score))
        best = { c, score: k.length };
    }
  }

  const incomeCue = / (nhan|duoc) /.test(hay);
  const type: TxType = best?.c.type ?? (incomeCue ? "income" : "expense");
  const fallbackName = type === "income" ? "thu nhap khac" : "khac";
  const category =
    best?.c ??
    categories.find((c) => c.type === type && plain(c.name) === fallbackName) ??
    null;

  // Ghi chú: phần còn lại, bỏ từ đệm ở hai đầu.
  const idx = [...left];
  while (idx.length && EDGE_FILLER.has(T[idx[0]])) idx.shift();
  while (idx.length && EDGE_FILLER.has(T[idx[idx.length - 1]])) idx.pop();
  const text = idx.map((i) => T[i]).join(" ");
  const description = text.charAt(0).toLocaleUpperCase("vi-VN") + text.slice(1);

  return {
    amount,
    type,
    categoryId: category?.id ?? null,
    description,
    date,
  };
}
