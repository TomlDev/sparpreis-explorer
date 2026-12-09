import { describe, expect, it } from "vitest";
import { codeBox } from "@/lib/trips/codeCrop";

/** A phone screenshot: dark status bar, a code of random modules, then two lines of "text". */
function screenshot() {
  const w = 300;
  const h = 700;
  const g = new Uint8Array(w * h).fill(255);
  const fill = (x0: number, y0: number, x1: number, y1: number, v = 0) => {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) g[y * w + x] = v;
  };
  fill(0, 0, w, 60, 20); // status bar
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  // 40 × 40 modules of 6 px at (30, 120)
  for (let r = 0; r < 40; r++) for (let c = 0; c < 40; c++) if (rnd() < 0.5 || r === 0 || c === 0) fill(30 + c * 6, 120 + r * 6, 36 + c * 6, 126 + r * 6);
  // text: narrow glyphs, 14 px lines with blank rows between
  for (const y of [420, 450]) for (let x = 20; x < 280; x += 5) fill(x, y, x + 2, y + 14);
  return { g, w, h };
}

describe("codeBox", () => {
  it("finds the code, not the text or the status bar", () => {
    const { g, w, h } = screenshot();
    const b = codeBox(g, w, h)!;
    expect(b).not.toBeNull();
    expect(Math.abs(b.x - 30)).toBeLessThanOrEqual(6);
    expect(Math.abs(b.y - 120)).toBeLessThanOrEqual(6);
    expect(Math.abs(b.w - 240)).toBeLessThanOrEqual(12);
    expect(Math.abs(b.h - 240)).toBeLessThanOrEqual(12);
  });

  it("gives up when there is no square code", () => {
    const w = 300;
    const h = 400;
    const g = new Uint8Array(w * h).fill(255);
    for (let y = 100; y < 114; y++) for (let x = 20; x < 280; x += 5) g[y * w + x] = g[y * w + x + 1] = 0;
    expect(codeBox(g, w, h)).toBeNull();
  });
});
