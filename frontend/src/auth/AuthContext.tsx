import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import * as api from "../api/auth";
import type { RegisterInput, User } from "../api/auth";
import { setSessionExpiredHandler } from "../api/http";

type Ctx = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  loginWithGoogle: (credential: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (user: User) => void;
};

const AuthContext = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [connError, setConnError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let off = false;
    api
      .fetchMe()
      .then((u) => {
        if (off) return;
        setUser(u);
        setConnError(false);
      })
      .catch(() => {
        if (!off) setConnError(true);
      })
      .finally(() => {
        if (!off) setLoading(false);
      });
    return () => {
      off = true;
    };
  }, [attempt]);

  // Phiên hết hạn thật sự (refresh bị từ chối) thì xóa người dùng để quay về trang đăng nhập
  useEffect(() => {
    setSessionExpiredHandler(() => setUser(null));
    return () => setSessionExpiredHandler(null);
  }, []);

  function retry() {
    setLoading(true);
    setConnError(false);
    setAttempt((a) => a + 1);
  }

  const value: Ctx = {
    user,
    loading,
    login: async (e, p) => setUser(await api.login(e, p)),
    register: async (i) => setUser(await api.register(i)),
    logout: async () => {
      await api.logout();
      setUser(null);
    },
    loginWithGoogle: async (c) => setUser(await api.loginWithGoogle(c)),
    updateUser: setUser,
  };

  if (connError) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          padding: 24,
          textAlign: "center",
        }}
      >
        <div>
          <p style={{ margin: "0 0 14px" }}>
            Không kết nối được máy chủ. Vui lòng kiểm tra mạng rồi thử lại.
          </p>
          <button type="button" className="pg-btn primary" onClick={retry}>
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth phải nằm trong AuthProvider");
  return ctx;
}
