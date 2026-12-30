import { LOCAL_STORAGE_KEY } from "@/lib/constants";
import type { BriefRecord } from "@/lib/types";
import { buildCompleteBriefMarkdown } from "./export";

function readLocalBriefs(): BriefRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BriefRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalBriefs(briefs: BriefRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(briefs));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

export function upsertLocalBrief(brief: BriefRecord): void {
  const existing = readLocalBriefs();
  const idx = existing.findIndex((b) => b.id === brief.id);
  const normalizedBrief: BriefRecord =
    idx >= 0
      ? {
          ...brief,
          briefNumber:
            brief.briefNumber && brief.briefNumber > 0
              ? brief.briefNumber
              : existing[idx].briefNumber || 1,
        }
      : {
          ...brief,
          briefNumber:
            brief.briefNumber && brief.briefNumber > 1
              ? brief.briefNumber
              : existing.reduce((max, b) => Math.max(max, b.briefNumber || 0), 0) + 1,
        };
  const next =
    idx >= 0
      ? existing.map((b) => (b.id === brief.id ? normalizedBrief : b))
      : [normalizedBrief, ...existing];
  next.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
  writeLocalBriefs(next);
}

export function removeLocalBrief(id: string): void {
  const existing = readLocalBriefs();
  writeLocalBriefs(existing.filter((b) => b.id !== id));
}

export async function listBriefs(): Promise<{
  briefs: BriefRecord[];
  source: "supabase" | "local";
}> {
  const local = readLocalBriefs();

  try {
    const res = await fetch("/api/briefs", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as {
        briefs?: BriefRecord[];
        supabaseEnabled?: boolean;
      };
      if (data.supabaseEnabled && Array.isArray(data.briefs)) {
        // Merge server briefs with any unsynced local drafts
        const mergedMap = new Map<string, BriefRecord>();
        for (const item of local) mergedMap.set(item.id, item);
        for (const item of data.briefs) mergedMap.set(item.id, item);
        const merged = Array.from(mergedMap.values()).sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
        writeLocalBriefs(merged);
        return { briefs: merged, source: "supabase" };
      }
    }
  } catch {
    // Offline or API unreachable — fall back cleanly to localStorage
  }

  return {
    briefs: local.sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    ),
    source: "local",
  };
}

export async function getBriefById(id: string): Promise<BriefRecord | null> {
  const local = readLocalBriefs();
  const localMatch = local.find((b) => b.id === id) ?? null;

  try {
    const res = await fetch(`/api/briefs/${encodeURIComponent(id)}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as {
        brief?: BriefRecord;
        supabaseEnabled?: boolean;
      };
      if (data.supabaseEnabled && data.brief) {
        upsertLocalBrief(data.brief);
        return data.brief;
      }
    }
  } catch {
    // Fallback to localStorage
  }

  return localMatch;
}

export async function saveBrief(brief: BriefRecord): Promise<{
  brief: BriefRecord;
  persistedTo: "supabase" | "local";
}> {
  const stamped: BriefRecord = {
    ...brief,
    updatedAt: new Date().toISOString(),
  };

  // Always save locally immediately for instant responsiveness
  upsertLocalBrief(stamped);

  try {
    const res = await fetch("/api/briefs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        brief: stamped,
        finalBriefMarkdown: buildCompleteBriefMarkdown(stamped),
      }),
    });

    if (res.ok) {
      const data = (await res.json()) as {
        brief?: BriefRecord;
        supabaseEnabled?: boolean;
      };
      if (data.supabaseEnabled && data.brief) {
        const synced = { ...data.brief, persistenceSource: "supabase" as const };
        upsertLocalBrief(synced);
        return { brief: synced, persistedTo: "supabase" };
      }
    }
  } catch {
    // Local fallback already persisted
  }

  return { brief: { ...stamped, persistenceSource: "local" }, persistedTo: "local" };
}

export async function deleteBrief(id: string): Promise<void> {
  removeLocalBrief(id);
  try {
    await fetch(`/api/briefs/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  } catch {
    // Local delete already completed
  }
}
