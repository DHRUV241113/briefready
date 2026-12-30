import { LOCAL_STORAGE_KEY } from "@/lib/constants";
import type { BriefRecord } from "@/lib/types";
import { buildCompleteBriefMarkdown } from "./export";

async function safeReadJson<T>(res: Response): Promise<T | null> {
  try {
    const text = await res.text();
    if (!text) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

let activeStorageUserId: string | null = null;

export function setActiveStorageUser(userId: string | null): void {
  activeStorageUserId = userId && userId.trim() ? userId.trim() : null;
}

function getScopedStorageKey(): string {
  // Namespace local briefs per authenticated user so accounts never share
  // or leak each other's saved drafts inside the same browser.
  return activeStorageUserId
    ? `${LOCAL_STORAGE_KEY}:${activeStorageUserId}`
    : `${LOCAL_STORAGE_KEY}:guest`;
}

function readLocalBriefs(): BriefRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(getScopedStorageKey());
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
    window.localStorage.setItem(getScopedStorageKey(), JSON.stringify(briefs));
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
      const data = await safeReadJson<{
        briefs?: BriefRecord[];
        supabaseEnabled?: boolean;
      }>(res);
      if (data?.supabaseEnabled && Array.isArray(data.briefs)) {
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
      const data = await safeReadJson<{
        brief?: BriefRecord;
        supabaseEnabled?: boolean;
      }>(res);
      if (data?.supabaseEnabled && data.brief) {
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
  warning?: string;
}> {
  const stamped: BriefRecord = {
    ...brief,
    updatedAt: new Date().toISOString(),
  };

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

    const data = await safeReadJson<{
      brief?: BriefRecord;
      supabaseEnabled?: boolean;
      error?: string;
    }>(res);

    if (res.ok && data?.supabaseEnabled && data.brief) {
      const synced = { ...data.brief, persistenceSource: "supabase" as const };
      upsertLocalBrief(synced);
      return { brief: synced, persistedTo: "supabase" };
    }

    if (!res.ok && data?.error) {
      return {
        brief: { ...stamped, persistenceSource: "local" },
        persistedTo: "local",
        warning: data.error,
      };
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
