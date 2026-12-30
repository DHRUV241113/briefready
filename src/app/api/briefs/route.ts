import { NextRequest, NextResponse } from "next/server";
import { calculateReadinessScore, deriveBriefStatus } from "@/lib/scoring";
import {
  checkContentLength,
  checkRateLimit,
  sanitizePublicError,
} from "@/lib/security";
import {
  getServerSupabaseClient,
  isMissingColumnError,
  isSupabaseConfigured,
  mapRecordToLegacyRow,
  mapRecordToRow,
  mapRowToRecord,
  type SupabaseBriefRow,
} from "@/lib/supabase";
import { buildCompleteBriefMarkdown } from "@/lib/export";
import { BriefRecordSchema } from "@/lib/types";
import { z } from "zod";

export const runtime = "nodejs";

const SaveBodySchema = z.object({
  brief: BriefRecordSchema,
  finalBriefMarkdown: z.string().max(100_000).optional().default(""),
});

export async function GET(req: NextRequest) {
  const rateErr = checkRateLimit(req, "briefs:list", 60, 60_000);
  if (rateErr) return rateErr;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      supabaseEnabled: false,
      briefs: [],
    });
  }

  const supabase = getServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ supabaseEnabled: false, briefs: [] });
  }

  const { data, error } = await supabase
    .from("briefs")
    .select("*")
    .order("updated_at", { ascending: false })
    .limit(100);

  if (error) {
    const safeError = sanitizePublicError(
      "briefs:list",
      error,
      "Unable to load briefs from the database."
    );
    return NextResponse.json(
      { supabaseEnabled: true, error: safeError, briefs: [] },
      { status: 500 }
    );
  }

  const briefs = (data as SupabaseBriefRow[]).map(mapRowToRecord);
  return NextResponse.json({ supabaseEnabled: true, briefs });
}

export async function POST(req: NextRequest) {
  const sizeErr = checkContentLength(req, 512_000);
  if (sizeErr) return sizeErr;

  const rateErr = checkRateLimit(req, "briefs:save", 40, 60_000);
  if (rateErr) return rateErr;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ supabaseEnabled: false });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = SaveBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid brief payload." },
      { status: 400 }
    );
  }

  const supabase = getServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ supabaseEnabled: false });
  }

  const incoming = parsed.data.brief;
  const now = new Date().toISOString();

  // Check if record already exists to enforce immutability & Terminal Approval Lock
  const { data: existingRow } = await supabase
    .from("briefs")
    .select("id, created_at, original_request, is_locked_approved, revision")
    .eq("id", incoming.id)
    .maybeSingle();

  if (existingRow) {
    const wasLocked = Boolean(existingRow.is_locked_approved);
    const reopening = incoming.isLockedApproved === false && incoming.revision > (existingRow.revision ?? 1);
    if (wasLocked && !reopening) {
      return NextResponse.json(
        {
          supabaseEnabled: true,
          error: "This brief is locked as Approved. Reopen it for a new revision before saving edits.",
        },
        { status: 409 }
      );
    }
  }

  // Enforce server-authoritative timestamps, immutable fields, and deterministic score/status
  const safeBrief = {
    ...incoming,
    createdAt: existingRow?.created_at || incoming.createdAt || now,
    originalRequest: existingRow?.original_request || incoming.originalRequest,
    updatedAt: now,
    readinessScore: calculateReadinessScore(incoming),
    briefStatus: deriveBriefStatus(incoming),
  };

  const md = parsed.data.finalBriefMarkdown || buildCompleteBriefMarkdown(safeBrief);
  const row = mapRecordToRow(safeBrief, md);
  let { data, error } = await supabase
    .from("briefs")
    .upsert(row, { onConflict: "id" })
    .select("*")
    .single();

  if (error && isMissingColumnError(error.message)) {
    const fallbackRow = mapRecordToLegacyRow(safeBrief, md);
    const retry = await supabase
      .from("briefs")
      .upsert(fallbackRow, { onConflict: "id" })
      .select("*")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    const safeError = sanitizePublicError(
      "briefs:upsert",
      error,
      "Unable to save brief to the database."
    );
    return NextResponse.json(
      { supabaseEnabled: true, error: safeError },
      { status: 500 }
    );
  }

  return NextResponse.json({
    supabaseEnabled: true,
    brief: mapRowToRecord(data as SupabaseBriefRow),
  });
}
