import { useSyncExternalStore } from "react";

const KEY = "sf-hide-balance";
const listeners = new Set<() => void>();

const read = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};

function setHidden(v: boolean) {
  try {
    localStorage.setItem(KEY, v ? "1" : "0");
  } catch {
    /* bỏ qua */
  }
  listeners.forEach((f) => f());
}

export function useHideBalance() {
  const hidden = useSyncExternalStore((cb) => {
    listeners.add(cb);
    return () => listeners.delete(cb);
  }, read);
  return [hidden, () => setHidden(!hidden)] as const;
}
