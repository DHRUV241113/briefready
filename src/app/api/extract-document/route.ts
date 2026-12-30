import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { extractDocumentText } from "@/lib/document-parser";
import {
  checkContentLength,
  checkRateLimit,
  sanitizePublicError,
} from "@/lib/security";

export const runtime = "nodejs";

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_EXTENSIONS = new Set(["pdf", "docx", "txt", "md", "eml", "csv"]);

export async function POST(req: NextRequest) {
  const sizeErr = checkContentLength(req, 5.5 * 1024 * 1024);
  if (sizeErr) return sizeErr;

  const rateErr = checkRateLimit(req, "extract-document", 15, 60_000);
  if (rateErr) return rateErr;

  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "Please sign in first to upload documents." },
      { status: 401 }
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { error: "Please upload a file using multipart form data." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!file || !(file instanceof File)) {
    return NextResponse.json(
      { error: "No file received. Please select a PDF, DOCX, TXT, MD, or EML file." },
      { status: 400 }
    );
  }

  if (file.size === 0) {
    return NextResponse.json(
      { error: "The selected file is empty." },
      { status: 400 }
    );
  }

  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { error: "File exceeds the 5 MB upload limit." },
      { status: 413 }
    );
  }

  const ext = file.name.toLowerCase().split(".").pop() || "";
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return NextResponse.json(
      {
        error:
          "Unsupported file format. Accepted formats: .pdf, .docx, .txt, .md, .eml, .csv.",
      },
      { status: 400 }
    );
  }

  try {
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const extracted = extractDocumentText(buffer, file.name);
    const wordCount = extracted.text.trim()
      ? extracted.text.trim().split(/\s+/).length
      : 0;

    return NextResponse.json({
      text: extracted.text,
      fileName: extracted.fileName,
      fileType: extracted.fileType,
      pageCount: extracted.pageCount,
      charCount: extracted.text.length,
      wordCount,
      warnings: extracted.warnings,
    });
  } catch (err) {
    const message =
      err instanceof Error &&
      (err.message.includes("PDF") ||
        err.message.includes("Word") ||
        err.message.includes("docx") ||
        err.message.includes("empty") ||
        err.message.includes("Unsupported") ||
        err.message.includes("password-protected") ||
        err.message.includes("extract readable"))
        ? err.message
        : sanitizePublicError(
            "extract-document",
            err,
            "Unable to extract text from this document. Please paste the text manually."
          );

    return NextResponse.json({ error: message }, { status: 422 });
  }
}
