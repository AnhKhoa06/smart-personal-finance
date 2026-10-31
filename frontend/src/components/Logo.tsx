import { useId } from "react";

export default function Logo({ size = 44 }: { size?: number }) {
  const id = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role="img"
      aria-label="Smart Finance"
    >
      <defs>
        <linearGradient
          id={id}
          x1="8"
          y1="4"
          x2="40"
          y2="46"
          gradientUnits="userSpaceOnUse"
        >
          <stop
            offset="0"
            style={{
              stopColor: "color-mix(in srgb, var(--primary) 65%, #fff)",
            }}
          />
          <stop
            offset="1"
            style={{
              stopColor: "color-mix(in srgb, var(--primary) 82%, #000)",
            }}
          />
        </linearGradient>
      </defs>

      <circle cx="24" cy="24" r="24" fill={`url(#${id})`} />
      {/* ánh sáng nhẹ phía trên */}
      <ellipse cx="19" cy="9" rx="13" ry="6" fill="#fff" opacity=".13" />

      {/* thân mầm */}
      <path
        d="M24 31V19"
        stroke="#fff"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* lá trái */}
      <path
        d="M24 22c-5.2 0-8.2-2.7-8.2-7.3 4.7 0 8.2 2.5 8.2 7.3z"
        fill="#fff"
      />
      {/* lá phải (điểm nhấn vàng nghệ) */}
      <path
        d="M24 18.5c0-4.8 3.3-7.7 8.4-7.7 0 4.8-3.5 7.7-8.4 7.7z"
        fill="#ffd25e"
      />

      {/* đồng xu */}
      <path
        d="M13 31v3c0 2.3 4.9 4.2 11 4.2s11-1.9 11-4.2v-3"
        fill="#fff"
        opacity=".55"
      />
      <ellipse cx="24" cy="31" rx="11" ry="4.2" fill="#fff" />
      <ellipse
        cx="24"
        cy="31"
        rx="6.5"
        ry="2.1"
        fill="none"
        stroke="color-mix(in srgb, var(--primary) 70%, #000)"
        strokeOpacity=".25"
        strokeWidth="1"
      />
    </svg>
  );
}
