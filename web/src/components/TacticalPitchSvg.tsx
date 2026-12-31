export function TacticalPitchSvg() {
  return (
    <svg
      viewBox="0 0 560 156"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className="pointer-events-none h-full w-full select-none"
      preserveAspectRatio="xMaxYMid slice"
    >
      {/* Tilted perspective football pitch wireframe */}
      <g
        transform="rotate(-24 370 96)"
        stroke="var(--header-pitch-line)"
        strokeWidth="1.2"
      >
        <rect
          x="105"
          y="-24"
          width="470"
          height="240"
          fill="var(--header-pitch-fill)"
        />
        <line x1="340" y1="-24" x2="340" y2="216" />
        <circle cx="340" cy="96" r="44" />
        <circle cx="340" cy="96" r="2.5" fill="var(--header-pitch-line)" />

        <rect x="466" y="24" width="109" height="144" />
        <rect x="525" y="58" width="50" height="76" />
        <path d="M466 66 A40 40 0 0 0 466 126" />
        <circle cx="508" cy="96" r="2" fill="var(--header-pitch-line)" />
        <rect x="105" y="24" width="90" height="144" />
      </g>

      {/* Curved dashed lime pass trajectory with arrowhead */}
      <path
        d="M86 58 C148 92, 186 138, 240 116 C288 96, 296 38, 418 54"
        stroke="var(--accent-lime)"
        strokeWidth="2.4"
        strokeDasharray="6 6"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M402 44 L423 54 L400 63"
        stroke="var(--accent-lime)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />

      <circle cx="255" cy="108" r="5.5" fill="var(--accent-lime)" />

      {/* Tactical markers (+, o, x) */}
      <g
        stroke="rgba(247, 246, 255, 0.78)"
        strokeWidth="1.8"
        strokeLinecap="round"
      >
        <path d="M138 62 L148 68 M146 60 L140 70" />
        <circle cx="254" cy="24" r="5" fill="none" strokeWidth="1.8" />
        <path d="M312 36 L321 48 M322 37 L311 47" />
        <path
          d="M236 138 L244 144 M243 137 L237 145"
          stroke="rgba(247, 246, 255, 0.42)"
        />
      </g>
    </svg>
  );
}

export function TacticalCourtSvg() {
  return (
    <svg
      viewBox="0 0 560 156"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className="pointer-events-none h-full w-full select-none"
      preserveAspectRatio="xMaxYMid slice"
    >
      <g
        transform="rotate(-18 370 96)"
        stroke="var(--header-pitch-line)"
        strokeWidth="1.2"
      >
        <rect
          x="120"
          y="-16"
          width="460"
          height="220"
          fill="var(--header-pitch-fill)"
        />
        <line x1="340" y1="-16" x2="340" y2="204" />
        <circle cx="340" cy="94" r="38" />
        <circle cx="340" cy="94" r="13" />
        <rect x="448" y="54" width="132" height="80" />
        <circle cx="448" cy="94" r="30" />
        <path d="M580 12 A116 116 0 0 0 580 176" />
      </g>

      <path
        d="M120 66 C196 112, 252 132, 314 96 C356 70, 386 42, 456 54"
        stroke="var(--accent-lime)"
        strokeWidth="2.4"
        strokeDasharray="6 6"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M440 44 L461 54 L438 63"
        stroke="var(--accent-lime)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <circle cx="292" cy="107" r="5.5" fill="var(--accent-lime)" />
      <g
        stroke="rgba(247, 246, 255, 0.78)"
        strokeWidth="1.8"
        strokeLinecap="round"
      >
        <path d="M174 58 L184 64 M182 56 L176 66" />
        <circle cx="288" cy="24" r="5" fill="none" />
        <path d="M350 38 L359 50 M360 39 L349 49" />
      </g>
    </svg>
  );
}
