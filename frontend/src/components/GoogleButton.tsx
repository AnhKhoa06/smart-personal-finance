import { useEffect, useRef } from "react";

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

type GIS = {
  accounts: {
    id: {
      initialize(o: {
        client_id: string;
        callback: (r: { credential: string }) => void;
      }): void;
      renderButton(el: HTMLElement, o: Record<string, unknown>): void;
    };
  };
};
declare global {
  interface Window {
    google?: GIS;
  }
}

let loader: Promise<void> | null = null;
function loadGsi() {
  if (window.google) return Promise.resolve();
  loader ??= new Promise<void>((ok, fail) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => ok();
    s.onerror = () => {
      loader = null;
      fail(new Error("gsi"));
    };
    document.head.appendChild(s);
  });
  return loader;
}

export default function GoogleButton({
  onCredential,
}: {
  onCredential: (c: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const cb = useRef(onCredential);
  useEffect(() => {
    cb.current = onCredential;
  });

  useEffect(() => {
    if (!CLIENT_ID) return;
    let off = false;
    loadGsi()
      .then(() => {
        if (off || !box.current || !window.google) return;
        const el = box.current;
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: (r) => cb.current(r.credential),
        });
        el.innerHTML = "";
        window.google.accounts.id.renderButton(el, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          shape: "pill",
          locale: "vi",
          width: Math.min(400, Math.max(200, el.clientWidth)),
        });
        setTimeout(() => el.classList.add("ready"), 0);
      })
      .catch(() => {});
    return () => {
      off = true;
    };
  }, []);

  if (!CLIENT_ID) return null;
  return <div className="gsi" ref={box} />;
}
