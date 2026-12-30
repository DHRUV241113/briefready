import { NextRequest, NextResponse } from "next/server";
import {
  attachRefreshedSessionCookies,
  getServerSession,
  getUserScopedSupabaseClient,
} from "@/lib/auth";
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
import {
  BriefIdSchema,
  BriefRecordSchema,
  BriefUpdatePayloadSchema,
} from "@/lib/types";
import { buildCompleteBriefMarkdown } from "@/lib/export";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

function validateId(rawId: string): string | null {
  const res = BriefIdSchema.safeParse(rawId);
  return res.success ? res.data : null;
}

export async function GET(req: NextRequest, context: RouteContext) {
  const rateErr = checkRateLimit(req, "briefs:get", 90, 60_000);
  if (rateErr) return rateErr;

  const { id: rawId } = await context.params;
  const id = validateId(rawId);
  if (!id) {
    return NextResponse.json({ error: "Invalid brief ID." }, { status: 400 });
  }

  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ supabaseEnabled: false, brief: null });
  }

  const supabase =
    (session.accessToken ? getUserScopedSupabaseClient(session.accessToken) : null) ||
    getServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ supabaseEnabled: false, brief: null });
  }

  const { data, error } = await supabase
    .from("briefs")
    .select("*")
    .eq("id", id)
    .eq("owner_id", session.user.id)
    .maybeSingle();

  if (error) {
    const safeError = sanitizePublicError(
      "briefs:get",
      error,
      "Unable to fetch brief from the database."
    );
    return NextResponse.json(
      { supabaseEnabled: true, error: safeError },
      { status: 500 }
    );
  }

  if (!data) {
    return NextResponse.json(
      { supabaseEnabled: true, brief: null },
      { status: 404 }
    );
  }

  return attachRefreshedSessionCookies(
    NextResponse.json({
      supabaseEnabled: true,
      brief: mapRowToRecord(data as SupabaseBriefRow),
    }),
    session
  );
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const sizeErr = checkContentLength(req, 512_000);
  if (sizeErr) return sizeErr;

  const rateErr = checkRateLimit(req, "briefs:patch", 40, 60_000);
  if (rateErr) return rateErr;

  const { id: rawId } = await context.params;
  const id = validateId(rawId);
  if (!id) {
    return NextResponse.json({ error: "Invalid brief ID." }, { status: 400 });
  }

  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ supabaseEnabled: false });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = BriefUpdatePayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update payload." },
      { status: 400 }
    );
  }

  const supabase =
    (session.accessToken ? getUserScopedSupabaseClient(session.accessToken) : null) ||
    getServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ supabaseEnabled: false });
  }

  const { data: existing, error: fetchError } = await supabase
    .from("briefs")
    .select("*")
    .eq("id", id)
    .eq("owner_id", session.user.id)
    .maybeSingle();

  if (fetchError) {
    const safeError = sanitizePublicError(
      "briefs:patch_fetch",
      fetchError,
      "Unable to verify brief state."
    );
    return NextResponse.json(
      { supabaseEnabled: true, error: safeError },
      { status: 500 }
    );
  }

  if (!existing) {
    return NextResponse.json(
      { supabaseEnabled: true, error: "Brief not found." },
      { status: 404 }
    );
  }

  const currentRecord = mapRowToRecord(existing as SupabaseBriefRow);

  // Server-side Terminal Approval Lock (mirrors Firestore security invariant)
  const isReopening =
    currentRecord.isLockedApproved &&
    parsed.data.isLockedApproved === false &&
    (parsed.data.revision ?? currentRecord.revision) > currentRecord.revision;

  if (currentRecord.isLockedApproved && !isReopening) {
    return NextResponse.json(
      {
        supabaseEnabled: true,
        error: "This brief is locked as Approved. Reopen it for a new revision before editing.",
      },
      { status: 409 }
    );
  }

  const candidate = {
    ...currentRecord,
    ...parsed.data,
    // Immutable fields preserved server-side
    id,
    createdAt: currentRecord.createdAt,
    originalRequest: currentRecord.originalRequest,
    updatedAt: new Date().toISOString(),
  };

  // Recompute score & status server-side instead of trusting client values
  candidate.readinessScore = calculateReadinessScore(candidate);
  candidate.briefStatus = deriveBriefStatus(candidate);

  const mergedResult = BriefRecordSchema.safeParse(candidate);
  if (!mergedResult.success) {
    return NextResponse.json(
      { error: mergedResult.error.issues[0]?.message || "Merged brief invalid." },
      { status: 400 }
    );
  }

  const md = buildCompleteBriefMarkdown(mergedResult.data);
  const row = mapRecordToRow(mergedResult.data, md, session.user.id);
  let { data: updated, error: updateError } = await supabase
    .from("briefs")
    .update(row)
    .eq("id", id)
    .eq("owner_id", session.user.id)
    .select("*")
    .single();

  if (updateError && isMissingColumnError(updateError.message)) {
    const legacyRow = mapRecordToLegacyRow(mergedResult.data, md);
    const retry = await supabase
      .from("briefs")
      .update(legacyRow)
      .eq("id", id)
      .select("*")
      .single();
    updated = retry.data;
    updateError = retry.error;
  }

  if (updateError) {
    const safeError = sanitizePublicError(
      "briefs:patch_update",
      updateError,
      "Unable to update brief in the database."
    );
    return NextResponse.json(
      { supabaseEnabled: true, error: safeError },
      { status: 500 }
    );
  }

  return NextResponse.json({
    supabaseEnabled: true,
    brief: mapRowToRecord(updated as SupabaseBriefRow),
  });
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const rateErr = checkRateLimit(req, "briefs:delete", 30, 60_000);
  if (rateErr) return rateErr;

  const { id: rawId } = await context.params;
  const id = validateId(rawId);
  if (!id) {
    return NextResponse.json({ error: "Invalid brief ID." }, { status: 400 });
  }

  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ supabaseEnabled: false, deleted: false });
  }

  const supabase =
    (session.accessToken ? getUserScopedSupabaseClient(session.accessToken) : null) ||
    getServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ supabaseEnabled: false, deleted: false });
  }

  const { data, error } = await supabase
    .from("briefs")
    .delete()
    .eq("id", id)
    .eq("owner_id", session.user.id)
    .select("id");

  if (error) {
    const safeError = sanitizePublicError(
      "briefs:delete",
      error,
      "Unable to delete brief from the database."
    );
    return NextResponse.json(
      { supabaseEnabled: true, error: safeError },
      { status: 500 }
    );
  }

  if (!data || data.length === 0) {
    return NextResponse.json(
      { supabaseEnabled: true, deleted: false, error: "Brief not found." },
      { status: 404 }
    );
  }

  return NextResponse.json({ supabaseEnabled: true, deleted: true });
}
