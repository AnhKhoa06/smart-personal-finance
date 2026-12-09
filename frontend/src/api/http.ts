let accessToken: string | null = null;

export const setAccessToken = (t: string | null) => {
  accessToken = t;
};

export const getAccessToken = () => accessToken;

export async function ensureAccessToken(): Promise<string | null> {
  if (accessToken) return accessToken;
  const res = await tryRefresh();
  return res === "ok" ? accessToken : null;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type Opts = { method?: string; body?: unknown; skipRefresh?: boolean };

const NETWORK_MSG =
  "Không kết nối được máy chủ, vui lòng kiểm tra mạng và thử lại.";

/** AuthProvider đăng ký hàm này để biết khi nào phiên đăng nhập thật sự hết hạn. */
let onSessionExpired: (() => void) | null = null;
export const setSessionExpiredHandler = (fn: (() => void) | null) => {
  onSessionExpired = fn;
};

// ok = có access token mới; denied = server từ chối (phiên hết hạn/bị thu hồi);
// offline = mất mạng hoặc server lỗi tạm thời, KHÔNG phải hết phiên
type RefreshResult = "ok" | "denied" | "offline";

let refreshing: Promise<RefreshResult> | null = null;

async function tryRefresh(): Promise<RefreshResult> {
  if (!refreshing) {
    refreshing = fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "include",
    })
      .then(async (res): Promise<RefreshResult> => {
        if (res.status === 401 || res.status === 403) return "denied";
        if (!res.ok) return "offline";
        const data = await res.json();
        accessToken = data.accessToken ?? null;
        return accessToken ? "ok" : "denied";
      })
      .catch((): RefreshResult => "offline")
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

async function request(path: string, opts: Opts) {
  try {
    return await fetch(`/api${path}`, {
      method: opts.method ?? "GET",
      credentials: "include",
      headers: {
        ...(opts.body ? { "Content-Type": "application/json" } : {}),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError(0, NETWORK_MSG);
  }
}

export async function http<T>(path: string, opts: Opts = {}): Promise<T> {
  let res = await request(path, opts);

  if (res.status === 401 && !opts.skipRefresh) {
    const result = await tryRefresh();
    if (result === "ok") {
      res = await request(path, { ...opts, skipRefresh: true });
    } else if (result === "offline") {
      throw new ApiError(0, NETWORK_MSG);
    } else {
      onSessionExpired?.(); // phiên hết hạn thật: đưa người dùng về trang đăng nhập
    }
  }

  if (!res.ok) {
    let msg = "Có lỗi xảy ra, vui lòng thử lại.";
    try {
      const data = await res.json();
      msg = Array.isArray(data.message)
        ? data.message[0]
        : (data.message ?? msg);
    } catch {
      /* body rỗng */
    }
    throw new ApiError(res.status, msg);
  }

  return res.status === 204 ? (undefined as T) : res.json();
}
