export function Targets() {
  return <svg viewBox="0 0 720 180" role="img" aria-label="Two equal reaches to a narrow and a wide target">
    {[24, 96].map((width, index) =>
      <g key={width} transform={`translate(0 ${50 + index * 80})`} fill="currentColor">
        <path d="M80 0H600" stroke="currentColor" strokeDasharray="3 5" />
        <circle cx="80" r="7" />
        <rect x={600 - width / 2} y="-30" width={width} height="60" fillOpacity=".16" stroke="currentColor" />
        <path d="M600 -30V30" stroke="currentColor" strokeDasharray="3 4" />
      </g>)}
  </svg>;
}

export function HitAreas() {
  return <svg viewBox="0 0 720 160" role="img" aria-label="A plus icon inside increasingly large buttons">
    {[40, 72, 112].map((size, index) =>
      <g key={size} transform={`translate(${120 + index * 240} 80)`} stroke="currentColor">
        <rect x={-size / 2} y={-size / 2} width={size} height={size} rx="6" fill="none" strokeDasharray="4 3" />
        <path d="M-10 0H10M0 -10V10" strokeWidth="2" />
      </g>)}
  </svg>;
}
