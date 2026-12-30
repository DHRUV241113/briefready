export function ReadinessRing({
  score,
  size = 88,
  label = "Readiness",
}: {
  score: number;
  size?: number;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const stroke = Math.max(6, Math.round(size * 0.085));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const color =
    clamped >= 80 ? "#2DD4BF" : clamped >= 55 ? "#FBBF24" : "#FB7185";
  const textClass =
    clamped >= 80
      ? "text-teal-300"
      : clamped >= 55
        ? "text-amber-300"
        : "text-rose-300";

  return (
    <div
      className="relative inline-flex shrink-0 flex-col items-center justify-center"
      style={{ width: size, height: size }}
      aria-label={`Readiness score ${clamped} out of 100`}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(30, 41, 59, 0.9)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className={`font-bold tabular-nums ${textClass}`} style={{ fontSize: size * 0.27 }}>
          {clamped}
        </span>
        {label && (
          <span
            className="mt-1 uppercase tracking-wider text-slate-400"
            style={{ fontSize: Math.max(8, size * 0.1) }}
          >
            {label}
          </span>
        )}
      </div>
    </div>
  );
}
