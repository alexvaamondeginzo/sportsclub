/**
 * A court seen from the stands under floodlights: the court in the
 * club's main colour, the area around it in the secondary one.
 * Stands in for the club's cover photo until clubs can upload one
 * (white-label phase). Decorative only.
 */
export function CourtScene() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
    >
      <defs>
        <linearGradient id="cs-surround" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--brand-secondary)", stopOpacity: 0.35 }} />
          <stop offset="1" style={{ stopColor: "var(--brand-secondary)", stopOpacity: 0.95 }} />
        </linearGradient>
        <linearGradient id="cs-turf" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--brand-fill)", stopOpacity: 0.35 }} />
          <stop offset="1" style={{ stopColor: "var(--brand-fill)", stopOpacity: 0.95 }} />
        </linearGradient>
        <radialGradient id="cs-light" cx="50%" cy="35%" r="65%">
          <stop offset="0" stopColor="#fff" stopOpacity=".16" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="cs-shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity=".55" />
          <stop offset=".45" stopColor="#000" stopOpacity=".15" />
          <stop offset="1" stopColor="#000" stopOpacity=".95" />
        </linearGradient>
        <linearGradient id="cs-side" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity=".85" />
          <stop offset=".5" stopColor="#000" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="#050505" />
      <polygon points="260,250 1340,250 1720,900 -120,900" fill="url(#cs-surround)" />
      <polygon points="430,300 1170,300 1420,860 180,860" fill="url(#cs-turf)" />
      <g fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="3">
        <polygon points="430,300 1170,300 1420,860 180,860" />
        <polyline points="500,300 300,860" />
        <polyline points="1100,300 1300,860" />
        <line x1="471" y1="392" x2="1129" y2="392" />
        <line x1="352" y1="660" x2="1248" y2="660" />
        <line x1="800" y1="392" x2="800" y2="660" />
      </g>
      <line x1="395" y1="500" x2="1205" y2="500" stroke="#fff" strokeOpacity=".85" strokeWidth="4" />
      <rect x="395" y="470" width="810" height="30" fill="#fff" fillOpacity=".05" />
      <rect x="0" y="0" width="1600" height="250" fill="#0b0b0b" />
      <g fill="#fff" fillOpacity=".05">
        {[0, 1, 2, 3, 4, 5].map((r) => (
          <rect key={r} x="0" y={30 + r * 36} width="1600" height="2" />
        ))}
      </g>
      <rect width="1600" height="900" fill="url(#cs-light)" />
      <rect width="1600" height="900" fill="url(#cs-shade)" />
      <rect width="1600" height="900" fill="url(#cs-side)" />
    </svg>
  );
}
