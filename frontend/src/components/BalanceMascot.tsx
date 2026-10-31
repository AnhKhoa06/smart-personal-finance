export default function BalanceMascot() {
  return (
    <svg
      className="ov-mascot"
      viewBox="0 0 160 144"
      aria-hidden="true"
      focusable="false"
    >
      {/* bóng dưới chân */}
      <ellipse cx="80" cy="136" rx="42" ry="6" fill="#000" opacity="0.18" />

      {/* chân */}
      <ellipse cx="58" cy="128" rx="11" ry="7" fill="#FFD3BE" />
      <ellipse cx="102" cy="128" rx="11" ry="7" fill="#FFD3BE" />

      {/* tai */}
      <path d="M45 54 Q34 26 60 34 Q68 38 66 52 Z" fill="#FFD3BE" />
      <path d="M115 54 Q126 26 100 34 Q92 38 94 52 Z" fill="#FFD3BE" />

      {/* thân */}
      <circle cx="80" cy="82" r="48" fill="#FFF5EA" />

      {/* khe bỏ tiền */}
      <rect x="64" y="40" width="32" height="7" rx="3.5" fill="#E2B49C" />

      {/* mắt */}
      <ellipse cx="62" cy="78" rx="4.2" ry="5" fill="#2B2B2B" />
      <ellipse cx="98" cy="78" rx="4.2" ry="5" fill="#2B2B2B" />
      <circle cx="63.5" cy="76" r="1.5" fill="#fff" />
      <circle cx="99.5" cy="76" r="1.5" fill="#fff" />

      {/* má hồng */}
      <ellipse cx="50" cy="92" rx="7" ry="4.5" fill="#FFAFA0" opacity="0.7" />
      <ellipse cx="110" cy="92" rx="7" ry="4.5" fill="#FFAFA0" opacity="0.7" />

      {/* mõm và miệng */}
      <ellipse cx="80" cy="94" rx="14" ry="10" fill="#FFC9B5" />
      <ellipse cx="75" cy="94" rx="2" ry="3" fill="#C9806B" />
      <ellipse cx="85" cy="94" rx="2" ry="3" fill="#C9806B" />
      <path
        d="M72 108 Q80 114 88 108"
        fill="none"
        stroke="#B26A58"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* đồng xu rơi vào khe */}
      <g className="ov-coin">
        <circle
          cx="80"
          cy="20"
          r="13"
          fill="#F7BE2E"
          stroke="#D9930D"
          strokeWidth="2"
        />
        <circle
          cx="80"
          cy="20"
          r="9"
          fill="none"
          stroke="#E9A91A"
          strokeWidth="1.2"
        />
        <text
          x="80"
          y="25"
          textAnchor="middle"
          fontSize="14"
          fontWeight="700"
          fill="#B87A00"
        >
          ₫
        </text>
      </g>

      {/* lấp lánh */}
      <path
        className="ov-spark"
        d="M134 34 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 z"
        fill="#FFE9A8"
      />
      <path
        className="ov-spark ov-spark2"
        d="M22 58 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 z"
        fill="#FFE9A8"
        opacity="0.8"
      />
    </svg>
  );
}
