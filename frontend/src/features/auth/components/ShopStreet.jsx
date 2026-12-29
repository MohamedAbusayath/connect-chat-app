export default function ShopStreet() {
  return (
    <div
      className="pointer-events-none select-none w-full overflow-hidden hidden [@media(min-height:700px)]:block sm:block"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1200 135"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-20 sm:h-28 object-cover object-bottom"
        preserveAspectRatio="xMidYMax slice"
      >
        {/* Soft background skyline */}
        <rect x="70" y="38" width="56" height="82" rx="4" fill="#EAF7F0" />
        <rect x="330" y="30" width="64" height="90" rx="4" fill="#EAF7F0" />
        <rect x="790" y="34" width="60" height="86" rx="4" fill="#EAF7F0" />
        <rect x="1050" y="42" width="58" height="78" rx="4" fill="#EAF7F0" />

        {/* Animated dotted connection path */}
        <path
          d="M 210 56 Q 400 16, 600 44 T 990 52"
          stroke="#0A8F5B"
          strokeWidth="2"
          strokeDasharray="6 6"
          strokeOpacity="0.45"
          className="auth-dash-flow"
        />

        {/* Ground & sidewalk */}
        <rect x="0" y="120" width="1200" height="15" fill="#EAF7F0" />
        <line x1="0" y1="120" x2="1200" y2="120" stroke="#B9E4CD" strokeWidth="2" />

        {/* Trees */}
        <g transform="translate(115, 76)">
          <rect x="11" y="24" width="4" height="20" fill="#073B29" />
          <circle cx="13" cy="18" r="14" fill="#B9E4CD" />
          <circle cx="18" cy="22" r="10" fill="#0A8F5B" fillOpacity="0.35" />
        </g>
        <g transform="translate(740, 78)">
          <rect x="11" y="22" width="4" height="20" fill="#073B29" />
          <circle cx="13" cy="16" r="13" fill="#B9E4CD" />
        </g>

        {/* Bakery Storefront (bread & pastries) */}
        <g transform="translate(160, 44)">
          <rect x="0" y="18" width="136" height="58" rx="6" fill="#FFFFFF" stroke="#B9E4CD" strokeWidth="2" />
          <path d="M-4 18 H140 L132 2 H4 Z" fill="#0A8F5B" />
          <rect x="14" y="32" width="54" height="28" rx="4" fill="#EAF7F0" stroke="#B9E4CD" strokeWidth="1.5" />
          {/* Bread & pastry shapes */}
          <ellipse cx="29" cy="48" rx="8" ry="5" fill="#D97706" fillOpacity="0.75" />
          <ellipse cx="51" cy="49" rx="7" ry="4.5" fill="#B45309" fillOpacity="0.7" />
          <rect x="82" y="32" width="38" height="44" rx="4" fill="#0A8F5B" />
          <circle cx="112" cy="54" r="2.5" fill="#FFFFFF" />
        </g>

        {/* Central Local Store with Green Awning + Location Pin */}
        <g transform="translate(525, 36)">
          <rect x="0" y="22" width="150" height="62" rx="6" fill="#FFFFFF" stroke="#B9E4CD" strokeWidth="2" />
          <path d="M-5 22 H155 L146 4 H4 Z" fill="#073B29" />
          <rect x="18" y="38" width="56" height="28" rx="4" fill="#EAF7F0" stroke="#B9E4CD" strokeWidth="1.5" />
          <rect x="88" y="38" width="44" height="46" rx="4" fill="#0A8F5B" />
          {/* Location Pin */}
          <g transform="translate(65, -18)">
            <path
              d="M10 0C4.5 0 0 4.5 0 10C0 17.5 10 26 10 26C10 26 20 17.5 20 10C20 4.5 15.5 0 10 0Z"
              fill="#0A8F5B"
            />
            <circle cx="10" cy="10" r="3.5" fill="#FFFFFF" />
          </g>
        </g>

        {/* Grocery Storefront (visible produce crates) */}
        <g transform="translate(900, 44)">
          <rect x="0" y="18" width="136" height="58" rx="6" fill="#FFFFFF" stroke="#B9E4CD" strokeWidth="2" />
          <path d="M-4 18 H140 L132 2 H4 Z" fill="#0A8F5B" />
          <rect x="14" y="32" width="52" height="26" rx="4" fill="#EAF7F0" stroke="#B9E4CD" strokeWidth="1.5" />
          <circle cx="26" cy="45" r="4.5" fill="#0A8F5B" />
          <circle cx="39" cy="45" r="4.5" fill="#34D399" />
          <circle cx="52" cy="45" r="4.5" fill="#073B29" />
          <rect x="80" y="32" width="40" height="44" rx="4" fill="#073B29" />
        </g>

        {/* Delivery Scooter */}
        <g transform="translate(380, 96)" className="auth-scooter-move">
          <circle cx="8" cy="20" r="5.5" fill="#073B29" />
          <circle cx="36" cy="20" r="5.5" fill="#073B29" />
          <path d="M8 20 L16 10 H28 L36 20" stroke="#0A8F5B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="6" y="3" width="12" height="9" rx="2" fill="#0A8F5B" />
        </g>
      </svg>
    </div>
  )
}
