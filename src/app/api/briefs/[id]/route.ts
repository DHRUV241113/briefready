import { NextRequest, NextResponse } from "next/server";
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

export async function GET(_req: NextRequest, context: RouteContext) {
  const { id: rawId } = await context.params;
  const id = validateId(rawId);
  if (!id) {
    return NextResponse.json({ error: "Invalid brief ID." }, { status: 400 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ supabaseEnabled: false, brief: null });
  }

  const supabase = getServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ supabaseEnabled: false, brief: null });
  }

  const { data, error } = await supabase
    .from("briefs")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { supabaseEnabled: true, error: error.message },
      { status: 500 }
    );
  }

  if (!data) {
    return NextResponse.json(
      { supabaseEnabled: true, brief: null },
      { status: 404 }
    );
  }

  return NextResponse.json({
    supabaseEnabled: true,
    brief: mapRowToRecord(data as SupabaseBriefRow),
  });
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const { id: rawId } = await context.params;
  const id = validateId(rawId);
  if (!id) {
    return NextResponse.json({ error: "Invalid brief ID." }, { status: 400 });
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

  const supabase = getServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ supabaseEnabled: false });
  }

  const { data: existing, error: fetchError } = await supabase
    .from("briefs")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (fetchError) {
    return NextResponse.json(
      { supabaseEnabled: true, error: fetchError.message },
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
  const mergedResult = BriefRecordSchema.safeParse({
    ...currentRecord,
    ...parsed.data,
    id,
    createdAt: currentRecord.createdAt,
    updatedAt: new Date().toISOString(),
  });

  if (!mergedResult.success) {
    return NextResponse.json(
      { error: mergedResult.error.issues[0]?.message || "Merged brief invalid." },
      { status: 400 }
    );
  }

  const md = buildCompleteBriefMarkdown(mergedResult.data);
  const row = mapRecordToRow(mergedResult.data, md);
  let { data: updated, error: updateError } = await supabase
    .from("briefs")
    .update(row)
    .eq("id", id)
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
    return NextResponse.json(
      { supabaseEnabled: true, error: updateError.message },
      { status: 500 }
    );
  }

  return NextResponse.json({
    supabaseEnabled: true,
    brief: mapRowToRecord(updated as SupabaseBriefRow),
  });
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  const { id: rawId } = await context.params;
  const id = validateId(rawId);
  if (!id) {
    return NextResponse.json({ error: "Invalid brief ID." }, { status: 400 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ supabaseEnabled: false, deleted: false });
  }

  const supabase = getServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ supabaseEnabled: false, deleted: false });
  }

  const { error } = await supabase.from("briefs").delete().eq("id", id);
  if (error) {
    return NextResponse.json(
      { supabaseEnabled: true, error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ supabaseEnabled: true, deleted: true });
}
