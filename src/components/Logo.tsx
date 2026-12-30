import Link from "next/link";
import { cn } from "@/lib/utils";

interface LogoProps {
  href?: string;
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
  className?: string;
}

export function Logo({
  href = "/",
  size = "md",
  showSubtitle = false,
  className,
}: LogoProps) {
  const iconDims =
    size === "sm" ? "h-8 w-8" : size === "lg" ? "h-11 w-11" : "h-9 w-9";
  const textClass =
    size === "sm" ? "text-base" : size === "lg" ? "text-xl" : "text-lg";

  const content = (
    <span className={cn("inline-flex items-center gap-2.5 group", className)}>
      <span
        className={cn(
          iconDims,
          "relative flex shrink-0 items-center justify-center rounded-xl border border-teal-400/35 bg-gradient-to-br from-teal-500/20 via-navy-850 to-sky-500/15 shadow-lg shadow-teal-500/10 transition-transform group-hover:scale-105"
        )}
      >
        <svg
          viewBox="0 0 28 28"
          fill="none"
          aria-hidden="true"
          className="h-5 w-5"
        >
          <path
            d="M14 2.75L23.5 6.5V13.4C23.5 19.2 19.45 23.85 14 25.5C8.55 23.85 4.5 19.2 4.5 13.4V6.5L14 2.75Z"
            stroke="#2DD4BF"
            strokeWidth="2"
            strokeLinejoin="round"
            fill="rgba(45, 212, 191, 0.12)"
          />
          <path
            d="M9.6 14.2L12.6 17.2L18.7 11.1"
            stroke="#5EEAD4"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className={cn("font-bold tracking-tight text-white", textClass)}>
          Brief<span className="text-teal-400">Ready</span>
        </span>
        {showSubtitle && (
          <span className="mt-1 text-[10px] font-medium uppercase tracking-[0.14em] text-slate-400">
            404 Founders
          </span>
        )}
      </span>
    </span>
  );

  if (!href) return content;
  return <Link href={href}>{content}</Link>;
}
