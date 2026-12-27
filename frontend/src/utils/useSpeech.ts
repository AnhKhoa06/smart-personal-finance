import { useCallback, useEffect, useRef, useState } from "react";

// Web Speech API chưa có trong lib.dom của TypeScript, tự khai báo phần cần dùng.
type SRAlt = { transcript: string };
type SRResult = { isFinal: boolean; 0: SRAlt };
type SREvent = { results: { length: number; [i: number]: SRResult } };
type SRErrorEvent = { error: string };
type SR = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SREvent) => void) | null;
  onerror: ((e: SRErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type SRCtor = new () => SR;

function getCtor(): SRCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: SRCtor;
    webkitSpeechRecognition?: SRCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Trình duyệt có hỗ trợ nhận diện giọng nói không (Chrome, Edge, Safari; Firefox thì không). */
export const speechSupported = () => getCtor() !== null;

const NO_PERMISSION =
  "Chưa cấp quyền micro. Hãy cho phép micro cho trang web rồi chạm lại vào nút micro.";
const SERVICE_NOT_ALLOWED =
  "Trình duyệt này chặn nhận diện giọng nói tự động. Trên iPhone hãy mở bằng Safari (bật Đọc chính tả trong Cài đặt bàn phím), hoặc chạm vào ô nhập bên trên để gõ / dùng micro trên bàn phím.";
const ERRORS: Record<string, string> = {
  "not-allowed": NO_PERMISSION,
  "service-not-allowed": SERVICE_NOT_ALLOWED,
  "no-speech": "Không nghe thấy giọng nói. Chạm vào micro để nói lại.",
  "audio-capture": "Không tìm thấy micro trên thiết bị.",
  network:
    "Không kết nối được dịch vụ nhận diện giọng nói. Kiểm tra mạng rồi thử lại.",
  "language-not-supported":
    "Trình duyệt chưa hỗ trợ tiếng Việt cho nhận diện giọng nói.",
};

function detach(r: SR) {
  r.onresult = null;
  r.onerror = null;
  r.onend = null;
}

/** onResult được gọi một lần với câu nói cuối cùng khi người dùng nói xong. */
export function useSpeech(onResult: (text: string) => void) {
  const recRef = useRef<SR | null>(null);
  const cbRef = useRef(onResult);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    cbRef.current = onResult;
  });

  useEffect(
    () => () => {
      const r = recRef.current;
      if (r) {
        detach(r);
        r.abort();
      }
    },
    [],
  );

  const stop = useCallback(() => recRef.current?.stop(), []);

  const start = useCallback(() => {
    const Ctor = getCtor();
    if (!Ctor) {
      setError("Trình duyệt này chưa hỗ trợ nhận diện giọng nói.");
      return;
    }
    const old = recRef.current;
    if (old) {
      detach(old);
      old.abort();
    }

    const rec = new Ctor();
    rec.lang = "vi-VN";
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    let finalText = "";
    let heard = "";
    let failed = false;

    rec.onresult = (e) => {
      let fin = "";
      let tmp = "";
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) fin += r[0].transcript;
        else tmp += r[0].transcript;
      }
      finalText = fin.trim();
      heard = (fin + tmp).trim();
      setInterim(heard);
    };
    rec.onerror = (e) => {
      if (e.error === "aborted") return;
      failed = true;
      setListening(false);
      setError(
        ERRORS[e.error] ?? "Không nhận diện được giọng nói, thử lại nhé.",
      );
    };
    rec.onend = () => {
      recRef.current = null;
      setListening(false);
      const text = (finalText || heard).trim();
      if (text && !failed) cbRef.current(text);
    };

    recRef.current = rec;
    setError("");
    setInterim("");
    try {
      rec.start();
      setListening(true);
    } catch {
      recRef.current = null;
      setError("Không bật được micro, thử lại nhé.");
    }
  }, []);

  return { listening, interim, error, start, stop };
}
