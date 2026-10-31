import { useState } from "react";

type Look = { skin: string; hair: string; shirt: string; bg: string };

const LOOKS: Look[] = [
  { skin: "#f6d0b0", hair: "#3b2a20", shirt: "#2f7d5b", bg: "#d9efe4" },
  { skin: "#e8b88f", hair: "#1f1a17", shirt: "#e3a21a", bg: "#fbefd0" },
  { skin: "#f9dcc4", hair: "#a8561f", shirt: "#4a7fd6", bg: "#dce8fa" },
  { skin: "#c98f65", hair: "#2a1d16", shirt: "#d9674f", bg: "#f9e0da" },
  { skin: "#f2c6a0", hair: "#6b4a2f", shirt: "#8d6cc7", bg: "#e8e0f6" },
];

function pick(seed: string) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return LOOKS[h % LOOKS.length];
}

function Cartoon({ seed }: { seed: string }) {
  const { skin, hair, shirt, bg } = pick(seed || "user");
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="32" fill={bg} />
      {/* vai áo */}
      <path d="M6 66C6 51 17 46 32 46s26 5 26 20z" fill={shirt} />
      <path d="M26 46.5c1.5 4 4 6 6 6s4.5-2 6-6z" fill={skin} />
      {/* cổ */}
      <rect x="28" y="38" width="8" height="10" rx="3" fill={skin} />
      <rect
        x="28"
        y="38"
        width="8"
        height="4"
        rx="2"
        fill="#000"
        opacity=".08"
      />
      {/* tai */}
      <circle cx="20" cy="30" r="2.6" fill={skin} />
      <circle cx="44" cy="30" r="2.6" fill={skin} />
      {/* mặt */}
      <ellipse cx="32" cy="29" rx="12" ry="13" fill={skin} />
      {/* tóc */}
      <path
        d="M19.5 28C17.5 15.5 25 9.5 33 9.5c8.5 0 14 6 11.5 18.5-1.5-5-4.5-8.5-9-9-4 3-10 4-15 9z"
        fill={hair}
      />
      {/* mắt, miệng, má */}
      <circle cx="27.5" cy="30.5" r="1.8" fill="#2b2118" />
      <circle cx="36.5" cy="30.5" r="1.8" fill="#2b2118" />
      <circle cx="28" cy="30" r=".6" fill="#fff" />
      <circle cx="37" cy="30" r=".6" fill="#fff" />
      <path
        d="M28.2 35.5q3.8 3.6 7.6 0"
        fill="none"
        stroke="#2b2118"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <ellipse
        cx="24.5"
        cy="34.5"
        rx="2.4"
        ry="1.6"
        fill="#ff7b6b"
        opacity=".35"
      />
      <ellipse
        cx="39.5"
        cy="34.5"
        rx="2.4"
        ry="1.6"
        fill="#ff7b6b"
        opacity=".35"
      />
    </svg>
  );
}

export default function Avatar({
  seed,
  src,
}: {
  seed: string;
  src?: string | null;
}) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) {
    return (
      <img
        src={src}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
      />
    );
  }
  return <Cartoon seed={seed} />;
}
