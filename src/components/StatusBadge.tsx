import type React from "react";
import {
  AlertOctagon,
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  HelpCircle,
  SearchX,
} from "lucide-react";
import { STATUS_META } from "@/lib/constants";
import type {
  ApprovalStatus,
  ImpactLevel,
  QuestionPriority,
  RequirementStatus,
} from "@/lib/types";
import { cn } from "@/lib/utils";

export function RequirementStatusBadge({
  status,
  size = "sm",
}: {
  status: RequirementStatus;
  size?: "xs" | "sm";
}) {
  const meta = STATUS_META[status];
  const Icon =
    status === "CONFIRMED"
      ? CheckCircle2
      : status === "UNCLEAR"
        ? AlertTriangle
        : status === "MISSING"
          ? SearchX
          : AlertOctagon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-semibold uppercase tracking-wide",
        meta.bg,
        meta.border,
        meta.text,
        size === "xs" ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-[11px]"
      )}
    >
      <Icon className={size === "xs" ? "h-3 w-3" : "h-3.5 w-3.5"} />
      {meta.label}
    </span>
  );
}

export function ApprovalStatusBadge({ status }: { status: ApprovalStatus }) {
  const styles: Record<ApprovalStatus, { label: string; className: string; icon: React.ReactNode }> = {
    approved: {
      label: "Approved",
      className: "border-emerald-400/40 bg-emerald-500/15 text-emerald-300",
      icon: <CheckCircle2 className="h-3 w-3" />,
    },
    rejected: {
      label: "Rejected",
      className: "border-slate-600/60 bg-slate-700/30 text-slate-400",
      icon: <Ban className="h-3 w-3" />,
    },
    tbc: {
      label: "TBC",
      className: "border-amber-400/40 bg-amber-500/15 text-amber-300",
      icon: <HelpCircle className="h-3 w-3" />,
    },
    pending: {
      label: "Pending",
      className: "border-slate-700 bg-navy-800 text-slate-300",
      icon: <Clock className="h-3 w-3" />,
    },
  };

  const s = styles[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
        s.className
      )}
    >
      {s.icon}
      {s.label}
    </span>
  );
}

export function ImpactBadge({ level }: { level: ImpactLevel | QuestionPriority }) {
  const classes =
    level === "Critical"
      ? "border-rose-400/35 bg-rose-500/15 text-rose-300"
      : level === "High"
        ? "border-amber-400/35 bg-amber-500/15 text-amber-300"
        : level === "Medium"
          ? "border-sky-400/35 bg-sky-500/15 text-sky-300"
          : "border-slate-700 bg-slate-800/60 text-slate-300";

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
        classes
      )}
    >
      {level}
    </span>
  );
}
