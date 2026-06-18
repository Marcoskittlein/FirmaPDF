import { PDFDocument } from "pdf-lib";
import { SignatureConfig } from "../types";

/**
 * Parses a pages input string like "1, 3, 4-6, 8" into a list of 0-based page indices.
 */
export function parseCustomPageIndices(input: string, totalPages: number): number[] {
  const indices = new Set<number>();
  const chunks = input.split(",");

  for (const chunk of chunks) {
    const trimmed = chunk.trim();
    if (!trimmed) continue;

    if (trimmed.includes("-")) {
      const [startStr, endStr] = trimmed.split("-");
      const start = parseInt(startStr.trim(), 10);
      const end = parseInt(endStr.trim(), 10);

      if (!isNaN(start) && !isNaN(end)) {
        const first = Math.min(start, end);
        const last = Math.max(start, end);
        // Convert to 0-based, clamp between 1 and totalPages
        const clampedStart = Math.max(1, Math.min(first, totalPages));
        const clampedEnd = Math.max(1, Math.min(last, totalPages));

        for (let p = clampedStart; p <= clampedEnd; p++) {
          indices.add(p - 1);
        }
      }
    } else {
      const p = parseInt(trimmed, 10);
      if (!isNaN(p) && p >= 1 && p <= totalPages) {
        indices.add(p - 1);
      }
    }
  }

  return Array.from(indices).sort((a, b) => a - b);
}

/**
 * Gets the indices of pages to sign based on configuration.
 */
export function getPagesToSign(config: SignatureConfig, totalPages: number): number[] {
  switch (config.pageSelection) {
    case "first":
      return [0];
    case "all":
      return Array.from({ length: totalPages }, (_, i) => i);
    case "custom":
      const parsed = parseCustomPageIndices(config.customPages, totalPages);
      return parsed.length > 0 ? parsed : [totalPages - 1]; // Fallback to last page if empty/invalid
    case "last":
    default:
      return [totalPages - 1];
  }
}

/**
 * Applier function that embeds a PNG/JPEG base64 image into PDF ArrayBuffer
 */
export async function signPdf(
  originalBuffer: ArrayBuffer,
  signatureBase64Url: string,
  config: SignatureConfig
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(originalBuffer);
  const totalPages = pdfDoc.getPageCount();

  // Convert base64 signature Data URL to ArrayBuffer
  const response = await fetch(signatureBase64Url);
  const imageBytes = await response.arrayBuffer();

  // Embed signature image.
  // Standard signatures are png/jpeg.
  let signatureImg;
  try {
    signatureImg = await pdfDoc.embedPng(imageBytes);
  } catch (err) {
    // If it is jpeg, pdf-lib fails to load png and we try jpeg
    try {
      signatureImg = await pdfDoc.embedJpg(imageBytes);
    } catch (innerErr) {
      throw new Error(
        "Formato de firma no soportado. Asegúrese de que sea una imagen PNG o JPG válida."
      );
    }
  }

  const targetPages = getPagesToSign(config, totalPages);

  for (const pageIndex of targetPages) {
    if (pageIndex < 0 || pageIndex >= totalPages) continue;

    const page = pdfDoc.getPage(pageIndex);
    const { width: pageWidth, height: pageHeight } = page.getSize();

    // Calculate dimensions
    let drawWidth = config.width;
    let drawHeight = config.height;

    // Adjust size using aspect ratio if possible
    if (config.maintainAspectRatio && signatureImg) {
      const aspectRatio = signatureImg.width / signatureImg.height;
      if (drawWidth / drawHeight !== aspectRatio) {
        // Match the target height, fit width based on aspect ratio
        drawWidth = drawHeight * aspectRatio;
      }
    }

    // Coordinates: (0,0) is bottom-left corner of the page
    let x = 0;
    let y = 0;

    switch (config.anchor) {
      case "bottom-left":
        x = config.offsetX;
        y = config.offsetY;
        break;
      case "bottom-right":
        x = pageWidth - drawWidth - config.offsetX;
        y = config.offsetY;
        break;
      case "top-left":
        x = config.offsetX;
        y = pageHeight - drawHeight - config.offsetY;
        break;
      case "top-right":
        x = pageWidth - drawWidth - config.offsetX;
        y = pageHeight - drawHeight - config.offsetY;
        break;
      case "center":
        x = (pageWidth - drawWidth) / 2 + config.offsetX;
        y = (pageHeight - drawHeight) / 2 + config.offsetY;
        break;
    }

    // Render the signature image onto the page
    page.drawImage(signatureImg, {
      x,
      y,
      width: drawWidth,
      height: drawHeight,
    });
  }

  // Save the signed doc bytes
  return await pdfDoc.save();
}
