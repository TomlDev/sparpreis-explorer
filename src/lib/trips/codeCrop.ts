import sharp from "sharp";

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const DARK = 128;

/**
 * Where the 2D code (Aztec / QR) sits in a screenshot: the tallest block of rows
 * that are busy (many dark/light changes) without a break – text lines are busy
 * too, but each is short and has blank rows between it and the next. Its left and
 * right end are the outermost dark pixels in those rows. Only taken when the block
 * is roughly square and not tiny; otherwise null (keep the whole picture).
 */
export function codeBox(gray: Uint8Array, w: number, h: number): Box | null {
  const minT = Math.max(10, Math.round(w / 80));
  const busy = new Array<boolean>(h);
  for (let y = 0; y < h; y++) {
    let t = 0;
    let prev = gray[y * w] < DARK;
    for (let x = 1; x < w; x++) {
      const d = gray[y * w + x] < DARK;
      if (d !== prev) t++;
      prev = d;
    }
    busy[y] = t >= minT;
  }
  // a few quiet rows inside a code are fine (a module row that happens to be plain)
  const gap = Math.max(2, Math.round(h / 400));
  let best: [number, number] | null = null;
  for (let y = 0; y < h; ) {
    if (!busy[y]) {
      y++;
      continue;
    }
    let end = y;
    let quiet = 0;
    for (let k = y + 1; k < h && quiet <= gap; k++) {
      if (busy[k]) {
        end = k;
        quiet = 0;
      } else quiet++;
    }
    if (!best || end - y > best[1] - best[0]) best = [y, end];
    y = end + 1;
  }
  if (!best) return null;
  const [y0, y1] = best;
  let x0 = w;
  let x1 = -1;
  for (let y = y0; y <= y1; y++)
    for (let x = 0; x < w; x++)
      if (gray[y * w + x] < DARK) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
      }
  const bw = x1 - x0 + 1;
  const bh = y1 - y0 + 1;
  if (x1 < 0 || Math.min(bw, bh) < Math.min(w, h) / 5) return null;
  if (bw / bh < 0.6 || bw / bh > 1.67) return null;
  return { x: x0, y: y0, w: bw, h: bh };
}

/** The screenshot cut to the code with a white margin around it (PNG), or null when no code is found. */
export async function cropToCode(input: Buffer): Promise<Buffer | null> {
  const { data, info } = await sharp(input).rotate().greyscale().raw().toBuffer({ resolveWithObject: true });
  const box = codeBox(new Uint8Array(data.buffer, data.byteOffset, data.length), info.width, info.height);
  if (!box) return null;
  const m = Math.round(Math.max(box.w, box.h) * 0.06);
  return sharp(input)
    .rotate()
    .extract({ left: box.x, top: box.y, width: box.w, height: box.h })
    .extend({ top: m, bottom: m, left: m, right: m, background: "#ffffff" })
    .flatten({ background: "#ffffff" })
    .png()
    .toBuffer();
}
