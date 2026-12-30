import Link from "next/link";
import { cn } from "@/lib/utils";

interface LogoProps {
  href?: string;
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
  editorial?: boolean;
  className?: string;
}

export function Logo({
  href = "/",
  size = "md",
  showSubtitle = false,
  editorial = false,
  className,
}: LogoProps) {
  const iconDims =
    size === "sm" ? "h-7 w-7" : size === "lg" ? "h-10 w-10" : "h-8 w-8";
  const textClass =
    size === "sm" ? "text-base" : size === "lg" ? "text-2xl" : "text-lg";

  const content = editorial ? (
    <span className={cn("inline-flex items-baseline gap-2.5", className)}>
      <span
        className={cn(
          "font-display font-semibold tracking-tight text-white",
          textClass
        )}
      >
        BriefReady
      </span>
      {showSubtitle && (
        <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-slate-400">
          Team 404
        </span>
      )}
    </span>
  ) : (
    <span className={cn("inline-flex items-center gap-2.5 group", className)}>
      <span
        className={cn(
          iconDims,
          "relative flex shrink-0 items-center justify-center rounded-[4px] border border-teal-400/35 bg-teal-500/10 transition-colors group-hover:border-teal-400"
        )}
      >
        <svg
          viewBox="0 0 28 28"
          fill="none"
          aria-hidden="true"
          className="h-4 w-4"
        >
          <path
            d="M14 2.75L23.5 6.5V13.4C23.5 19.2 19.45 23.85 14 25.5C8.55 23.85 4.5 19.2 4.5 13.4V6.5L14 2.75Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
            className="text-teal-400"
          />
          <path
            d="M9.6 14.2L12.6 17.2L18.7 11.1"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-teal-400"
          />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-display font-semibold tracking-tight text-white",
            textClass
          )}
        >
          BriefReady
        </span>
        {showSubtitle && (
          <span className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-slate-400">
            Team 404
          </span>
        )}
      </span>
    </span>
  );

  if (!href) return content;
  return <Link href={href}>{content}</Link>;
}
