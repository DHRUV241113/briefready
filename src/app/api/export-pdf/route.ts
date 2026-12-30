import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { generateBriefPdfBytes } from "@/lib/pdf-generator";
import { checkContentLength, checkRateLimit, sanitizePublicError } from "@/lib/security";
import type { BriefRecord } from "@/lib/types";
import { formatBriefNumber } from "@/lib/utils";

export const runtime = "nodejs";

function safeFilename(brief: BriefRecord): string {
  const slug = String(brief.projectTitle || "project")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return `brief-${formatBriefNumber(brief.briefNumber || 1)}-${slug || "project"}.pdf`;
}

export async function POST(req: NextRequest) {
  const sizeErr = checkContentLength(req, 512_000);
  if (sizeErr) return sizeErr;

  const rateErr = checkRateLimit(req, "export-pdf", 30, 60_000);
  if (rateErr) return rateErr;

  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "Please sign in first to export a PDF." },
      { status: 401 }
    );
  }

  let payload: unknown = null;
  const contentType = (req.headers.get("content-type") || "").toLowerCase();

  try {
    if (contentType.includes("application/json")) {
      const json = (await req.json()) as { brief?: unknown };
      payload = json && typeof json === "object" && "brief" in json ? json.brief : json;
    } else if (
      contentType.includes("application/x-www-form-urlencoded") ||
      contentType.includes("multipart/form-data")
    ) {
      const formData = await req.formData();
      const raw = formData.get("payload");
      if (typeof raw !== "string" || !raw.trim()) {
        return NextResponse.json(
          { error: "Missing brief payload for PDF export." },
          { status: 400 }
        );
      }
      if (raw.length > 500_000) {
        return NextResponse.json(
          { error: "Brief payload is too large to export." },
          { status: 413 }
        );
      }
      payload = JSON.parse(raw);
    } else {
      const rawText = await req.text();
      if (!rawText.trim()) {
        return NextResponse.json(
          { error: "Empty request body." },
          { status: 400 }
        );
      }
      payload = JSON.parse(rawText);
    }
  } catch {
    return NextResponse.json(
      { error: "Invalid brief data received for PDF export." },
      { status: 400 }
    );
  }

  if (!payload || typeof payload !== "object") {
    return NextResponse.json(
      { error: "Brief object is required to generate a PDF." },
      { status: 400 }
    );
  }

  const brief = payload as BriefRecord;
  try {
    const pdfBytes = generateBriefPdfBytes(brief);
    const filename = safeFilename(brief);
    const copy = new ArrayBuffer(pdfBytes.byteLength);
    new Uint8Array(copy).set(pdfBytes);

    return new NextResponse(copy, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": String(pdfBytes.byteLength),
        "Cache-Control": "no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    const msg = sanitizePublicError(
      "export-pdf",
      err,
      "Unable to generate PDF for this brief."
    );
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
