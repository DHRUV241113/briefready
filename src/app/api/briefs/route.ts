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
import { BriefRecordSchema } from "@/lib/types";
import { z } from "zod";

export const runtime = "nodejs";

const SaveBodySchema = z.object({
  brief: BriefRecordSchema,
  finalBriefMarkdown: z.string().optional().default(""),
});

export async function GET() {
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
    return NextResponse.json(
      { supabaseEnabled: true, error: error.message, briefs: [] },
      { status: 500 }
    );
  }

  const briefs = (data as SupabaseBriefRow[]).map(mapRowToRecord);
  return NextResponse.json({ supabaseEnabled: true, briefs });
}

export async function POST(req: NextRequest) {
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

  const row = mapRecordToRow(parsed.data.brief, parsed.data.finalBriefMarkdown);
  let { data, error } = await supabase
    .from("briefs")
    .upsert(row, { onConflict: "id" })
    .select("*")
    .single();

  if (error && isMissingColumnError(error.message)) {
    const fallbackRow = mapRecordToLegacyRow(
      parsed.data.brief,
      parsed.data.finalBriefMarkdown
    );
    const retry = await supabase
      .from("briefs")
      .upsert(fallbackRow, { onConflict: "id" })
      .select("*")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    return NextResponse.json(
      { supabaseEnabled: true, error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({
    supabaseEnabled: true,
    brief: mapRowToRecord(data as SupabaseBriefRow),
  });
}
