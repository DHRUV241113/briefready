import type { BriefRecord } from "@/lib/types";
import { formatBriefNumber, formatFullDate } from "./utils";

/**
 * Pure TypeScript PDF 1.4 Generator (Zero External Dependencies)
 * ---------------------------------------------------------------------------
 * Builds a crisp, multi-page A4 editorial PDF directly in the browser or
 * server with running headers, footers, page numbers, exact evidence quotes,
 * conflicts, deliverables checklist, questions, and a Client Sign-Off block.
 * Works on desktop & mobile without popup blockers.
 */

const PAGE_W = 595.28; // A4 width (pt)
const PAGE_H = 841.89; // A4 height (pt)
const MARGIN_X = 40;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const TOP_Y = 62;
const BOTTOM_Y = 786;

type PdfFont = "F1" | "F2" | "F3" | "F4" | "F5";
// F1 = Helvetica, F2 = Helvetica-Bold, F3 = Courier, F4 = Times-Roman, F5 = Times-Italic

function escPdf(text: string): string {
  return String(text ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)")
    .replace(/\u00A0/g, " ")
    .replace(/[\u2014\u2015]/g, "--")
    .replace(/[\u2012\u2013]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/\u00B7/g, "|")
    .replace(/\u2192/g, "->")
    .replace(/\u2611/g, "[x]")
    .replace(/\u2610/g, "[ ]")
    .replace(/\u2022/g, "-")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ");
}

function truncateText(text: string, maxLen: number): string {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(1, maxLen - 3)).trimEnd()}...`;
}

function rgb(hex: string): string {
  const clean = hex.replace("#", "");
  const r = Number.parseInt(clean.slice(0, 2), 16) / 255;
  const g = Number.parseInt(clean.slice(2, 4), 16) / 255;
  const b = Number.parseInt(clean.slice(4, 6), 16) / 255;
  return `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)}`;
}

function wrapLines(text: string, maxChars: number): string[] {
  const paragraphs = String(text ?? "").replace(/\r\n/g, "\n").split("\n");
  const result: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      result.push("");
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = "";
    for (const word of words) {
      if (word.length > maxChars) {
        if (current) {
          result.push(current);
          current = "";
        }
        for (let i = 0; i < word.length; i += maxChars) {
          result.push(word.slice(i, i + maxChars));
        }
        continue;
      }
      const next = current ? `${current} ${word}` : word;
      if (next.length <= maxChars) {
        current = next;
      } else {
        if (current) result.push(current);
        current = word;
      }
    }
    if (current) result.push(current);
  }
  return result.length > 0 ? result : [""];
}

class EditorialPdfWriter {
  private pages: string[][] = [];
  private current: string[] = [];
  public y = TOP_Y;

  constructor(private readonly docTitle: string, private readonly briefMeta: string) {
    this.addPage();
  }

  private addPage() {
    this.current = [];
    this.pages.push(this.current);
    // Warm alabaster background
    this.rect(0, 0, PAGE_W, PAGE_H, "#FAF8F4");
    // Top editorial navy header strip
    this.rect(0, 0, PAGE_W, 34, "#14233C");
    this.rect(0, 34, PAGE_W, 2.5, "#1F6F78");
    this.text(MARGIN_X, 21, "BRIEFREADY  |  VERIFIED PROJECT BRIEF", 8, "F2", "#FAF8F4");
    this.text(MARGIN_X + 340, 21, this.briefMeta, 7.5, "F3", "#CBD5E1");
    this.y = TOP_Y;
  }

  ensureSpace(needed: number) {
    if (this.y + needed > BOTTOM_Y) {
      this.addPage();
    }
  }

  rect(x: number, y: number, w: number, h: number, fill?: string, stroke?: string, lw = 0.6) {
    const py = PAGE_H - y - h;
    const ops: string[] = ["q"];
    if (fill) ops.push(`${rgb(fill)} rg`);
    if (stroke) ops.push(`${rgb(stroke)} RG ${lw.toFixed(2)} w`);
    ops.push(`${x.toFixed(2)} ${py.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re`);
    if (fill && stroke) ops.push("B");
    else if (fill) ops.push("f");
    else ops.push("S");
    ops.push("Q");
    this.current.push(ops.join(" "));
  }

  line(x1: number, y1: number, x2: number, y2: number, color = "#DDD7CB", lw = 0.6) {
    this.current.push(
      `q ${rgb(color)} RG ${lw.toFixed(2)} w ${x1.toFixed(2)} ${(PAGE_H - y1).toFixed(2)} m ${x2.toFixed(2)} ${(PAGE_H - y2).toFixed(2)} l S Q`
    );
  }

  text(x: number, y: number, value: string, size = 9, font: PdfFont = "F1", color = "#14233C") {
    const py = PAGE_H - y;
    this.current.push(
      `BT /${font} ${size.toFixed(2)} Tf ${rgb(color)} rg ${x.toFixed(2)} ${py.toFixed(2)} Td (${escPdf(value)}) Tj ET`
    );
  }

  sectionHeading(number: string, title: string) {
    this.ensureSpace(34);
    this.y += 8;
    this.line(MARGIN_X, this.y, PAGE_W - MARGIN_X, this.y, "#DDD7CB", 0.7);
    this.y += 16;
    this.text(MARGIN_X, this.y, number, 8.5, "F3", "#1F6F78");
    this.text(MARGIN_X + 26, this.y, title, 13, "F4", "#14233C");
    this.y += 14;
  }

  paragraph(value: string, opts?: { size?: number; leading?: number; color?: string; font?: PdfFont; maxChars?: number; indent?: number }) {
    const size = opts?.size ?? 9;
    const leading = opts?.leading ?? 12.6;
    const color = opts?.color ?? "#2D3744";
    const font = opts?.font ?? "F1";
    const indent = opts?.indent ?? 0;
    const maxChars = opts?.maxChars ?? 102;
    const lines = wrapLines(value, maxChars);
    for (const ln of lines) {
      if (!ln) {
        this.y += leading * 0.55;
        continue;
      }
      this.ensureSpace(leading + 4);
      this.text(MARGIN_X + indent, this.y, ln, size, font, color);
      this.y += leading;
    }
  }

  card(opts: {
    badge: string;
    badgeColor: string;
    title: string;
    body: string;
    quote?: string | null;
    lineRef?: string;
    meta?: string;
  }) {
    const bodyLines = wrapLines(opts.body, 96);
    const quoteLines = opts.quote ? wrapLines(`"${opts.quote}"`, 90) : [];
    const height =
      32 +
      bodyLines.length * 11.2 +
      (quoteLines.length > 0 ? 8 + quoteLines.length * 10.2 : 0) +
      10;

    this.ensureSpace(Math.min(height, 140) + 6);
    const cardY = this.y;
    const boxH = Math.max(height, 44);

    // If single card fits on remaining page, draw framed box; otherwise draw text cleanly
    if (cardY + boxH <= BOTTOM_Y) {
      this.rect(MARGIN_X, cardY, CONTENT_W, boxH, "#FFFFFF", "#DDD7CB", 0.6);
      this.rect(MARGIN_X, cardY, 3.2, boxH, opts.badgeColor);
      this.text(MARGIN_X + 12, cardY + 14, opts.badge, 7.2, "F2", opts.badgeColor);
      if (opts.meta) {
        this.text(MARGIN_X + 132, cardY + 14, truncateText(opts.meta, 48), 7.2, "F3", "#626A73");
      }
      this.text(MARGIN_X + 12, cardY + 26, truncateText(opts.title, 74), 9.2, "F2", "#14233C");

      let cy = cardY + 39;
      for (const ln of bodyLines) {
        this.text(MARGIN_X + 12, cy, ln, 8.1, "F1", "#2D3744");
        cy += 11.2;
      }
      if (quoteLines.length > 0) {
        cy += 3;
        const label = opts.lineRef ? `Evidence (${opts.lineRef}): ` : "Evidence: ";
        quoteLines.forEach((ql, idx) => {
          this.text(
            MARGIN_X + 14,
            cy,
            idx === 0 ? `${label}${ql}` : ql,
            7.6,
            "F5",
            "#626A73"
          );
          cy += 10.2;
        });
      }
      this.y = cardY + boxH + 7;
    } else {
      this.paragraph(`[${opts.badge}] ${opts.title}`, { font: "F2", size: 9, color: "#14233C" });
      this.paragraph(opts.body, { size: 8.2, indent: 8 });
      if (opts.quote) {
        this.paragraph(`"${opts.quote}"`, { font: "F5", size: 7.8, color: "#626A73", indent: 8 });
      }
      this.y += 5;
    }
  }

  buildBytes(): Uint8Array {
    // Stamp footers & page numbers onto every page
    const total = this.pages.length;
    this.pages.forEach((ops, idx) => {
      const footerLine =
        `q ${rgb("#DDD7CB")} RG 0.60 w ${MARGIN_X.toFixed(2)} ${(PAGE_H - 804).toFixed(2)} m ${(PAGE_W - MARGIN_X).toFixed(2)} ${(PAGE_H - 804).toFixed(2)} l S Q`;
      const left = `BT /F1 7.4 Tf ${rgb("#626A73")} rg ${MARGIN_X.toFixed(2)} ${(PAGE_H - 819).toFixed(2)} Td (${escPdf("Agree Scope. Then Build.  |  BriefReady by Team 404 Founders")}) Tj ET`;
      const right = `BT /F2 7.4 Tf ${rgb("#1F6F78")} rg ${(PAGE_W - MARGIN_X - 58).toFixed(2)} ${(PAGE_H - 819).toFixed(2)} Td (${escPdf(`Page ${idx + 1} of ${total}`)}) Tj ET`;
      ops.push(footerLine, left, right);
    });

    const objects: string[] = [];
    const addObj = (body: string) => {
      objects.push(body);
      return objects.length;
    };

    const f1 = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    const f2 = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    const f3 = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>");
    const f4 = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>");
    const f5 = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Times-Italic /Encoding /WinAnsiEncoding >>");

    const pagesId = addObj("");
    const pageIds: number[] = [];

    for (const ops of this.pages) {
      const stream = ops.join("\n");
      const contentId = addObj(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
      const pageId = addObj(
        `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_W.toFixed(2)} ${PAGE_H.toFixed(2)}] ` +
          `/Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R /F3 ${f3} 0 R /F4 ${f4} 0 R /F5 ${f5} 0 R >> >> ` +
          `/Contents ${contentId} 0 R >>`
      );
      pageIds.push(pageId);
    }

    objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;
    const infoId = addObj(`<< /Title (${escPdf(this.docTitle)}) /Producer (BriefReady PDF Engine) >>`);
    const catalogId = addObj(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

    const parts: string[] = ["%PDF-1.4\n"];
    const offsets: number[] = [0];
    let length = parts[0].length;

    objects.forEach((obj, idx) => {
      offsets.push(length);
      const chunk = `${idx + 1} 0 obj\n${obj}\nendobj\n`;
      parts.push(chunk);
      length += chunk.length;
    });

    const xrefPos = length;
    parts.push(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`);
    for (let i = 1; i <= objects.length; i++) {
      parts.push(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
    }
    parts.push(
      `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R /Info ${infoId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`
    );

    const full = parts.join("");
    const bytes = new Uint8Array(full.length);
    for (let i = 0; i < full.length; i++) {
      bytes[i] = full.charCodeAt(i) & 0xff;
    }
    return bytes;
  }
}

export function generateBriefPdfBytes(brief: BriefRecord): Uint8Array {
  const safeTitle = brief.projectTitle?.trim() || "Untitled Project Brief";
  const safeRequirements = Array.isArray(brief.requirements) ? brief.requirements : [];
  const safeConflicts = Array.isArray(brief.conflicts) ? brief.conflicts : [];
  const safeDeliverables = Array.isArray(brief.deliverables) ? brief.deliverables : [];
  const safeQuestions = Array.isArray(brief.questions) ? brief.questions : [];
  const safeOriginal = brief.originalRequest || "No original client request recorded.";
  const safeDate = brief.updatedAt || brief.createdAt || new Date().toISOString();

  const briefNo = formatBriefNumber(brief.briefNumber || 1);
  const rev = String(brief.revision || 1).padStart(2, "0");
  const writer = new EditorialPdfWriter(
    `${safeTitle} — BriefReady`,
    `NO. ${briefNo}  |  REV. ${rev}`
  );

  // Title Block
  writer.text(MARGIN_X, writer.y, `Prepared for ${brief.clientName || "Client"}  |  Updated ${formatFullDate(safeDate)}`, 8, "F3", "#626A73");
  writer.y += 22;

  const titleLines = wrapLines(safeTitle, 44);
  for (const tl of titleLines) {
    writer.text(MARGIN_X, writer.y, tl, 22, "F4", "#14233C");
    writer.y += 26;
  }

  const statusText = brief.isLockedApproved
    ? "LOCKED APPROVED"
    : String(brief.briefStatus || "draft").replace(/_/g, " ").toUpperCase();
  const safeScore = Number.isFinite(brief.readinessScore) ? brief.readinessScore : 0;
  writer.text(
    MARGIN_X,
    writer.y + 2,
    `Status: ${statusText}   |   Readiness Score: ${safeScore}/100   |   Engine: ${
      brief.analysisMode === "gemini" ? brief.modelUsed || "Gemini AI" : "Demo Mode"
    }`,
    8.2,
    "F2",
    "#1F6F78"
  );
  writer.y += 22;

  // Metrics Strip (4 boxes)
  const approved = safeRequirements.filter((r) => r.approvalStatus === "approved");
  const pendingOrTbc = safeRequirements.filter(
    (r) =>
      r.status !== "MISSING" &&
      r.approvalStatus !== "approved" &&
      r.approvalStatus !== "rejected"
  );
  const missing = safeRequirements.filter(
    (r) =>
      r.status === "MISSING" &&
      r.approvalStatus !== "approved" &&
      r.approvalStatus !== "rejected"
  );
  const openConflicts = safeConflicts.filter((c) => !c.resolved);

  const metrics = [
    { label: "APPROVED SCOPE", val: String(approved.length), col: "#1F6F78" },
    { label: "PENDING / TBC", val: String(pendingOrTbc.length), col: "#94631E" },
    { label: "MISSING INFO", val: String(missing.length), col: "#1C5B7D" },
    { label: "OPEN CONFLICTS", val: String(openConflicts.length), col: "#9A3931" },
  ];
  const mw = (CONTENT_W - 24) / 4;
  metrics.forEach((m, i) => {
    const mx = MARGIN_X + i * (mw + 8);
    writer.rect(mx, writer.y, mw, 44, "#FFFFFF", "#DDD7CB", 0.6);
    writer.rect(mx, writer.y, mw, 3, m.col);
    writer.text(mx + 10, writer.y + 22, m.val, 16, "F2", m.col);
    writer.text(mx + 10, writer.y + 35, m.label, 6.8, "F3", "#626A73");
  });
  writer.y += 56;

  // 1. Project Overview & Objective
  writer.sectionHeading("1.0", "Project Overview & Objective");
  writer.paragraph(brief.projectOverview || "No overview provided.");
  if (brief.finalObjective?.trim()) {
    writer.y += 4;
    writer.paragraph("Editorial Objective:", { font: "F2", size: 8.5, color: "#14233C" });
    writer.paragraph(brief.finalObjective.trim(), { size: 8.6 });
  }
  if (brief.finalBriefNotes?.trim()) {
    writer.y += 4;
    writer.paragraph("Designer Scope Notes / Terms:", { font: "F2", size: 8.5, color: "#14233C" });
    writer.paragraph(brief.finalBriefNotes.trim(), { size: 8.6 });
  }

  // 2. Scope Boundaries & Timeline
  if (brief.finalAssumptions?.trim() || brief.finalTimeline?.trim()) {
    writer.sectionHeading("2.0", "Scope Boundaries, Assumptions & Timeline");
    if (brief.finalAssumptions?.trim()) {
      writer.paragraph("Assumptions & Out-of-Scope Protections", { font: "F2", size: 8.6, color: "#14233C" });
      writer.paragraph(brief.finalAssumptions.trim(), { size: 8.2, indent: 6 });
      writer.y += 4;
    }
    if (brief.finalTimeline?.trim()) {
      writer.paragraph("Timeline & Milestones", { font: "F2", size: 8.6, color: "#14233C" });
      writer.paragraph(brief.finalTimeline.trim(), { size: 8.2, indent: 6 });
    }
  }

  // 3. Approved Requirements (Locked Scope)
  writer.sectionHeading("3.0", `Approved Requirements — Locked Scope (${approved.length})`);
  if (approved.length === 0) {
    writer.paragraph(
      "No requirements have been approved yet. Pending and TBC items remain strictly outside locked scope until approved by the designer.",
      { font: "F5", color: "#626A73", size: 8.6 }
    );
  } else {
    approved.forEach((r) => {
      writer.card({
        badge: r.isNegation ? "EXCLUSION (APPROVED)" : `APPROVED · ${r.status}`,
        badgeColor: r.isNegation ? "#5B3B9E" : "#1F6F78",
        title: `${r.code ? `${r.code} — ` : ""}${r.title}`,
        body: r.explanation,
        quote: r.evidenceQuote,
        lineRef: r.lineStart > 0 ? `L${String(r.lineStart).padStart(2, "0")}` : undefined,
        meta: `${r.category || "Scope"} · ${r.impact} impact`,
      });
    });
  }

  // 4. Pending / TBC & Missing Info
  writer.sectionHeading("4.0", `Pending, TBC & Missing Information (${pendingOrTbc.length + missing.length})`);
  if (pendingOrTbc.length === 0 && missing.length === 0) {
    writer.paragraph("All requirements have been resolved.", { color: "#1F6F78", size: 8.6 });
  } else {
    pendingOrTbc.forEach((r) => {
      writer.card({
        badge: `${r.status} · ${r.approvalStatus.toUpperCase()}`,
        badgeColor: r.status === "CLASH" ? "#9A3931" : "#94631E",
        title: `${r.code ? `${r.code} — ` : ""}${r.title}`,
        body: r.explanation,
        quote: r.evidenceQuote,
        lineRef: r.lineStart > 0 ? `L${String(r.lineStart).padStart(2, "0")}` : undefined,
        meta: `${r.category || "Scope"}`,
      });
    });
    missing.forEach((r) => {
      writer.card({
        badge: "MISSING · NO QUOTE",
        badgeColor: "#1C5B7D",
        title: `${r.code ? `${r.code} — ` : ""}${r.title}`,
        body: r.explanation,
        meta: `${r.impact} impact`,
      });
    });
  }

  // 5. Conflicts
  writer.sectionHeading("5.0", `Conflicts & Trade-Offs (${openConflicts.length} unresolved)`);
  if (safeConflicts.length === 0) {
    writer.paragraph("No direct conflicts detected.", { color: "#1F6F78", size: 8.6 });
  } else {
    safeConflicts.forEach((c) => {
      writer.card({
        badge: c.resolved ? "RESOLVED" : `CONFLICT · ${String(c.severity || "high").toUpperCase()}`,
        badgeColor: c.resolved ? "#1F6F78" : "#9A3931",
        title: c.title,
        body: `${c.description} Recommendation: ${c.recommendation}${
          c.resolved && c.resolutionNote ? ` Resolution: ${c.resolutionNote}` : ""
        }`,
      });
    });
  }

  // 6. Deliverables Checklist
  writer.sectionHeading("6.0", `Deliverables Checklist (${safeDeliverables.length})`);
  if (safeDeliverables.length === 0) {
    writer.paragraph("No deliverables defined yet.", { color: "#626A73", size: 8.5 });
  } else {
    safeDeliverables.forEach((d) => {
      const box = d.completed ? "[x]" : "[ ]";
      const tag = d.category === "conditional" ? " (conditional / TBC)" : "";
      writer.paragraph(`${box}  ${d.title}${tag}`, { size: 8.5, indent: 6, leading: 12 });
    });
  }

  // 7. Prioritized Client Questions
  writer.sectionHeading("7.0", `Client Clarification Questions (${safeQuestions.length})`);
  if (safeQuestions.length === 0) {
    writer.paragraph("No open clarification questions.", { color: "#626A73", size: 8.5 });
  } else {
    safeQuestions.forEach((q, idx) => {
      const state = q.answered ? "ANSWERED" : String(q.priority || "high").toUpperCase();
      writer.paragraph(`${idx + 1}. [${state}] ${q.question}`, { font: "F2", size: 8.5, leading: 11.8 });
      if (q.reason) writer.paragraph(`Why it matters: ${q.reason}`, { size: 7.9, color: "#626A73", indent: 14, leading: 10.8 });
      if (q.answerText) writer.paragraph(`Client Answer: ${q.answerText}`, { size: 8, color: "#1F6F78", indent: 14, leading: 11 });
      writer.y += 3;
    });
  }

  // 8. Original Client Request
  writer.sectionHeading("8.0", "Original Client Request (Preserved Verbatim)");
  writer.paragraph(safeOriginal, { font: "F3", size: 7.6, color: "#2D3744", leading: 10.4, maxChars: 92 });

  // Client Sign-Off Block
  writer.ensureSpace(90);
  writer.y += 14;
  writer.rect(MARGIN_X, writer.y, CONTENT_W, 76, "#F2EFE8", "#DDD7CB", 0.7);
  writer.text(MARGIN_X + 14, writer.y + 18, "CLIENT SIGN-OFF & SCOPE APPROVAL", 8, "F2", "#14233C");
  const colW = (CONTENT_W - 60) / 3;
  ["Signature", "Name & Title", "Date"].forEach((lbl, i) => {
    const lx = MARGIN_X + 14 + i * (colW + 16);
    writer.line(lx, writer.y + 52, lx + colW, writer.y + 52, "#14233C", 0.7);
    writer.text(lx, writer.y + 64, lbl, 7.2, "F1", "#626A73");
  });
  writer.y += 84;

  return writer.buildBytes();
}

export function downloadBriefPdfFile(brief: BriefRecord): string {
  const bytes = generateBriefPdfBytes(brief);
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  const blob = new Blob([copy], { type: "application/pdf" });
  const slug = String(brief.projectTitle || "project")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  const filename = `brief-${formatBriefNumber(brief.briefNumber || 1)}-${slug || "project"}.pdf`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  // Delay revocation so Safari, Firefox, and mobile browsers finish reading the Blob.
  window.setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 10_000);
  return filename;
}
