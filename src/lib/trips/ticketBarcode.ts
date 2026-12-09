import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * The Aztec code of a DB ticket PDF, as the original image (no re-rendering, so it
 * scans like the PDF). In DB's tickets it is a square black-and-white image on
 * page 1 (e.g. 348×348, 1 bit), next to logos and photos in colour.
 */

const run = (cmd: string, args: string[]) =>
  new Promise<string>((resolve, reject) =>
    execFile(cmd, args, { timeout: 20_000, maxBuffer: 5 * 1024 * 1024 }, (err, out) => (err ? reject(err) : resolve(String(out)))),
  );

/** From `pdfimages -list`: the number of the barcode image (square, ≥ 150 px, black-and-white first), or null. */
export function pickBarcode(list: string): number | null {
  const rows = list
    .split("\n")
    .map((l) => l.trim().split(/\s+/))
    .filter((c) => c.length >= 8 && /^\d+$/.test(c[0]) && /^\d+$/.test(c[1]) && c[2] === "image")
    .map((c) => ({ num: Number(c[1]), w: Number(c[3]), h: Number(c[4]), bpc: Number(c[7]) }))
    .filter((r) => r.w >= 150 && Math.abs(r.w - r.h) <= 2);
  rows.sort((a, b) => a.bpc - b.bpc || b.w - a.w);
  return rows[0]?.num ?? null;
}

/** PNG of the ticket's barcode, kept next to the PDF after the first time; null if the PDF has none. */
export async function ticketBarcode(pdf: string): Promise<Buffer | null> {
  const cached = `${pdf}.aztec.png`;
  if (fs.existsSync(cached)) return fs.readFileSync(cached);
  const num = pickBarcode(await run("pdfimages", ["-list", "-f", "1", "-l", "1", pdf]));
  if (num == null) return null;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bf-aztec-"));
  try {
    await run("pdfimages", ["-png", "-f", "1", "-l", "1", pdf, path.join(dir, "img")]);
    const file = path.join(dir, `img-${String(num).padStart(3, "0")}.png`);
    if (!fs.existsSync(file)) return null;
    const png = fs.readFileSync(file);
    fs.writeFileSync(cached, png);
    return png;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
