import { inflateRawSync, inflateSync } from "node:zlib";

export interface ExtractedDocument {
  text: string;
  fileName: string;
  fileType: "pdf" | "docx" | "txt" | "md" | "eml" | "csv";
  pageCount: number | null;
  warnings: string[];
}

const MAX_INFLATE_BYTES = 2 * 1024 * 1024; // 2 MB safety cap per stream/entry
const MAX_PDF_STREAMS = 60;
const MAX_OUTPUT_CHARS = 30_000;

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    });
}

function cleanExtractedText(raw: string): string {
  return raw
    .replace(/\u0000/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function isMostlyReadable(str: string): boolean {
  if (!str) return false;
  let printable = 0;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (
      code === 9 ||
      code === 10 ||
      code === 13 ||
      (code >= 32 && code <= 126) ||
      (code >= 160 && code <= 0x2fff)
    ) {
      printable += 1;
    }
  }
  return printable / str.length >= 0.72;
}

// ---------------------------------------------------------------------------
// PDF Text Extraction (pure Node.js + built-in zlib — zero external packages)
// ---------------------------------------------------------------------------

function decodePdfLiteralString(raw: string): string {
  let out = "";
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === "\\" && i + 1 < raw.length) {
      const next = raw[i + 1];
      if (next === "n") {
        out += "\n";
        i += 1;
      } else if (next === "r") {
        out += "\r";
        i += 1;
      } else if (next === "t") {
        out += "\t";
        i += 1;
      } else if (next === "b" || next === "f") {
        i += 1;
      } else if (next === "(" || next === ")" || next === "\\") {
        out += next;
        i += 1;
      } else if (next === "\n" || next === "\r") {
        i += 1;
        if (next === "\r" && raw[i + 1] === "\n") i += 1;
      } else if (next >= "0" && next <= "7") {
        let oct = next;
        if (raw[i + 2] >= "0" && raw[i + 2] <= "7") oct += raw[i + 2];
        if (raw[i + 3] >= "0" && raw[i + 3] <= "7") oct += raw[i + 3];
        const code = Number.parseInt(oct, 8);
        if (code >= 32 || code === 9 || code === 10 || code === 13) {
          out += String.fromCharCode(code);
        }
        i += oct.length;
      } else {
        out += next;
        i += 1;
      }
    } else {
      out += ch;
    }
  }
  return out;
}

function decodePdfHexString(hex: string): string {
  const cleaned = hex.replace(/\s+/g, "");
  if (!cleaned) return "";
  const padded = cleaned.length % 2 === 1 ? `${cleaned}0` : cleaned;
  const bytes = Buffer.from(padded, "hex");
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let out = "";
    for (let i = 2; i + 1 < bytes.length; i += 2) {
      out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
    }
    return out;
  }
  return bytes.toString("latin1");
}

function extractTextFromPdfContentStream(content: string): string {
  const chunks: string[] = [];
  let i = 0;
  const len = content.length;

  const readLiteral = (): string => {
    i += 1; // skip '('
    let depth = 1;
    const start = i;
    while (i < len && depth > 0) {
      const ch = content[i];
      if (ch === "\\") {
        i += 2;
        continue;
      }
      if (ch === "(") depth += 1;
      else if (ch === ")") depth -= 1;
      i += 1;
    }
    const raw = content.slice(start, Math.max(start, i - 1));
    return decodePdfLiteralString(raw);
  };

  const readHex = (): string => {
    i += 1; // skip '<'
    const start = i;
    while (i < len && content[i] !== ">") i += 1;
    const raw = content.slice(start, i);
    if (i < len) i += 1;
    return decodePdfHexString(raw);
  };

  let inTextBlock = false;
  while (i < len) {
    const ch = content[i];
    if (ch === "%") {
      while (i < len && content[i] !== "\n" && content[i] !== "\r") i += 1;
      continue;
    }
    if (ch === "B" && content[i + 1] === "T" && (i + 2 >= len || /\s/.test(content[i + 2]))) {
      inTextBlock = true;
      i += 2;
      continue;
    }
    if (ch === "E" && content[i + 1] === "T" && (i + 2 >= len || /\s/.test(content[i + 2]))) {
      if (inTextBlock) chunks.push("\n");
      inTextBlock = false;
      i += 2;
      continue;
    }

    if (!inTextBlock) {
      i += 1;
      continue;
    }

    if (ch === "(") {
      const text = readLiteral();
      if (isMostlyReadable(text)) chunks.push(text);
      continue;
    }

    if (ch === "<" && content[i + 1] !== "<") {
      const text = readHex();
      if (isMostlyReadable(text)) chunks.push(text);
      continue;
    }

    if (ch === "[") {
      i += 1;
      while (i < len && content[i] !== "]") {
        const ac = content[i];
        if (ac === "(") {
          const text = readLiteral();
          if (isMostlyReadable(text)) chunks.push(text);
        } else if (ac === "<" && content[i + 1] !== "<") {
          const text = readHex();
          if (isMostlyReadable(text)) chunks.push(text);
        } else if (ac === "-" || (ac >= "0" && ac <= "9")) {
          const start = i;
          while (i < len && /[-0-9.]/.test(content[i])) i += 1;
          const kern = Number.parseFloat(content.slice(start, i));
          if (Number.isFinite(kern) && kern < -140) chunks.push(" ");
        } else {
          i += 1;
        }
      }
      if (i < len) i += 1;
      continue;
    }

    // Line-break text positioning operators
    if (
      (ch === "T" && (content[i + 1] === "d" || content[i + 1] === "D" || content[i + 1] === "*")) &&
      (i + 2 >= len || /\s/.test(content[i + 2]))
    ) {
      chunks.push("\n");
      i += 2;
      continue;
    }
    if (ch === "'") {
      chunks.push("\n");
      i += 1;
      continue;
    }

    i += 1;
  }

  return chunks.join("");
}

export function extractTextFromPdfBuffer(buffer: Buffer, fileName: string): ExtractedDocument {
  const header = buffer.subarray(0, 1024).toString("latin1");
  if (!header.includes("%PDF-")) {
    throw new Error("This file does not appear to be a valid PDF document.");
  }

  const rawLatin = buffer.toString("latin1");
  const isEncrypted = /\/Encrypt\b/.test(rawLatin);
  if (isEncrypted) {
    throw new Error(
      "This PDF is password-protected or encrypted. Please export an unlocked copy or paste the text manually."
    );
  }

  // Approximate page count from /Type /Page dictionaries
  const pageMatches = rawLatin.match(/\/Type\s*\/Page\b(?!s)/g);
  const pageCount = pageMatches ? pageMatches.length : null;

  const warnings: string[] = [];
  const extractedParts: string[] = [];
  let cursor = 0;
  let streamsProcessed = 0;

  while (cursor < buffer.length && streamsProcessed < MAX_PDF_STREAMS) {
    const streamToken = buffer.indexOf("stream", cursor, "latin1");
    if (streamToken === -1) break;

    // Look back slightly to inspect the stream dictionary
    const dictStart = Math.max(0, streamToken - 512);
    const dictText = buffer.subarray(dictStart, streamToken).toString("latin1");

    // Skip image/font/metadata streams to stay fast
    const isBinaryAsset = /\/Subtype\s*\/Image\b|\/Length1\b|\/Type\s*\/Metadata\b|\/Type\s*\/XRef\b/.test(dictText);

    let dataStart = streamToken + 6;
    if (buffer[dataStart] === 0x0d && buffer[dataStart + 1] === 0x0a) dataStart += 2;
    else if (buffer[dataStart] === 0x0a || buffer[dataStart] === 0x0d) dataStart += 1;

    const endToken = buffer.indexOf("endstream", dataStart, "latin1");
    if (endToken === -1) break;

    let dataEnd = endToken;
    while (dataEnd > dataStart && (buffer[dataEnd - 1] === 0x0a || buffer[dataEnd - 1] === 0x0d)) {
      dataEnd -= 1;
    }

    cursor = endToken + 9;
    if (isBinaryAsset || dataEnd <= dataStart) continue;

    streamsProcessed += 1;
    const streamSlice = buffer.subarray(dataStart, dataEnd);
    let content = "";

    const isFlate = /\/FlateDecode\b|\/Fl\b/.test(dictText);
    if (isFlate) {
      try {
        const inflated = inflateSync(streamSlice, { maxOutputLength: MAX_INFLATE_BYTES });
        content = inflated.toString("latin1");
      } catch {
        try {
          const inflated = inflateRawSync(streamSlice, { maxOutputLength: MAX_INFLATE_BYTES });
          content = inflated.toString("latin1");
        } catch {
          continue;
        }
      }
    } else {
      content = streamSlice.toString("latin1");
    }

    if (content.includes("BT") && (content.includes("Tj") || content.includes("TJ") || content.includes("'"))) {
      const text = extractTextFromPdfContentStream(content);
      const cleaned = cleanExtractedText(text);
      if (cleaned.length >= 2 && isMostlyReadable(cleaned)) {
        extractedParts.push(cleaned);
      }
    }
  }

  let finalText = cleanExtractedText(extractedParts.join("\n\n"));
  if (!finalText || finalText.length < 8) {
    throw new Error(
      "Could not extract readable text from this PDF. It may be a scanned image PDF or use custom font encodings — please paste the text manually or upload a .TXT/.DOCX file."
    );
  }

  if (finalText.length > MAX_OUTPUT_CHARS) {
    finalText = finalText.slice(0, MAX_OUTPUT_CHARS);
    warnings.push(
      `Document exceeded ${MAX_OUTPUT_CHARS.toLocaleString()} characters and was trimmed to fit the analysis limit.`
    );
  }

  return {
    text: finalText,
    fileName,
    fileType: "pdf",
    pageCount,
    warnings,
  };
}

// ---------------------------------------------------------------------------
// DOCX Text Extraction (built-in ZIP reader using Node.js zlib)
// ---------------------------------------------------------------------------

function extractZipEntry(zip: Buffer, targetName: string): Buffer | null {
  let offset = 0;
  while (offset + 30 <= zip.length) {
    const signature = zip.readUInt32LE(offset);
    if (signature !== 0x04034b50) break; // Local file header signature

    const flags = zip.readUInt16LE(offset + 6);
    const compression = zip.readUInt16LE(offset + 8);
    const compressedSize = zip.readUInt32LE(offset + 18);
    const nameLen = zip.readUInt16LE(offset + 26);
    const extraLen = zip.readUInt16LE(offset + 28);

    const nameStart = offset + 30;
    const nameEnd = nameStart + nameLen;
    if (nameEnd > zip.length) break;

    const entryName = zip.subarray(nameStart, nameEnd).toString("utf8");
    const dataStart = nameEnd + extraLen;

    // Handle data descriptor bit (bit 3) by locating next PK signature if size is 0
    let dataEnd = dataStart + compressedSize;
    if (compressedSize === 0 && (flags & 0x08) !== 0) {
      const nextHeader = zip.indexOf(Buffer.from([0x50, 0x4b, 0x03, 0x04]), dataStart);
      const nextCentral = zip.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]), dataStart);
      const candidates = [nextHeader, nextCentral].filter((idx) => idx !== -1);
      dataEnd = candidates.length > 0 ? Math.min(...candidates) : zip.length;
    }

    if (entryName === targetName) {
      if (dataEnd > zip.length) return null;
      const payload = zip.subarray(dataStart, dataEnd);
      if (compression === 0) {
        return payload.length <= MAX_INFLATE_BYTES ? payload : null;
      }
      if (compression === 8) {
        return inflateRawSync(payload, { maxOutputLength: MAX_INFLATE_BYTES });
      }
      return null;
    }

    offset = dataEnd;
    if (
      (flags & 0x08) !== 0 &&
      compressedSize > 0 &&
      offset + 4 <= zip.length &&
      zip.readUInt32LE(offset) === 0x08074b50
    ) {
      offset += 16;
    }
  }
  return null;
}

export function extractTextFromDocxBuffer(buffer: Buffer, fileName: string): ExtractedDocument {
  if (buffer.length < 4 || buffer.readUInt32LE(0) !== 0x04034b50) {
    throw new Error("This file does not appear to be a valid Word (.docx) document.");
  }

  let xmlBuffer: Buffer | null = null;
  try {
    xmlBuffer = extractZipEntry(buffer, "word/document.xml");
  } catch {
    throw new Error("Could not unpack this .docx file. It may be corrupted or too large.");
  }

  if (!xmlBuffer) {
    throw new Error("Could not locate text content inside this .docx file.");
  }

  const xml = xmlBuffer.toString("utf8");
  const withBreaks = xml
    .replace(/<w:tab\s*\/>/g, "\t")
    .replace(/<w:br\s*\/>/g, "\n")
    .replace(/<\/w:p>/g, "\n")
    .replace(/<\/w:tr>/g, "\n")
    .replace(/<\/w:tc>/g, "  ")
    .replace(/<[^>]+>/g, "");

  const warnings: string[] = [];
  let text = cleanExtractedText(decodeXmlEntities(withBreaks));

  if (!text || text.length < 4) {
    throw new Error("This Word document appears to be empty or contains only images.");
  }

  if (text.length > MAX_OUTPUT_CHARS) {
    text = text.slice(0, MAX_OUTPUT_CHARS);
    warnings.push(
      `Document exceeded ${MAX_OUTPUT_CHARS.toLocaleString()} characters and was trimmed to fit the analysis limit.`
    );
  }

  return {
    text,
    fileName,
    fileType: "docx",
    pageCount: null,
    warnings,
  };
}

// ---------------------------------------------------------------------------
// Unified Document Router
// ---------------------------------------------------------------------------

export function extractDocumentText(buffer: Buffer, rawFileName: string): ExtractedDocument {
  const fileName = rawFileName.replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "document";
  const ext = fileName.toLowerCase().split(".").pop() || "";

  if (ext === "pdf") {
    return extractTextFromPdfBuffer(buffer, fileName);
  }

  if (ext === "docx") {
    return extractTextFromDocxBuffer(buffer, fileName);
  }

  if (ext === "txt" || ext === "md" || ext === "eml" || ext === "csv") {
    const warnings: string[] = [];
    let text = cleanExtractedText(buffer.toString("utf8"));
    if (!text) {
      throw new Error("This text file appears to be empty.");
    }
    if (text.length > MAX_OUTPUT_CHARS) {
      text = text.slice(0, MAX_OUTPUT_CHARS);
      warnings.push(
        `File exceeded ${MAX_OUTPUT_CHARS.toLocaleString()} characters and was trimmed to fit the analysis limit.`
      );
    }
    return {
      text,
      fileName,
      fileType: ext,
      pageCount: null,
      warnings,
    };
  }

  throw new Error(
    "Unsupported file format. Please upload a .PDF, .DOCX, .TXT, .MD, or .EML file."
  );
}
