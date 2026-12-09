import fs from "node:fs";
import { NextResponse } from "next/server";
import { ensureReady } from "@/lib/bootstrap";
import { getAttachment } from "@/lib/trips/repo";
import { ticketBarcode } from "@/lib/trips/ticketBarcode";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

/** The Aztec code of a ticket PDF as PNG (to show for scanning). */
export async function GET(_req: Request, { params }: Ctx) {
  ensureReady();
  const a = getAttachment((await params).id);
  if (!a || a.mime !== "application/pdf" || !fs.existsSync(a.abs)) return NextResponse.json({ error: "nicht gefunden" }, { status: 404 });
  try {
    const png = await ticketBarcode(a.abs);
    if (!png) return NextResponse.json({ error: "Kein Barcode im PDF gefunden" }, { status: 404 });
    return new NextResponse(new Uint8Array(png), {
      headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=604800", "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return NextResponse.json({ error: "Barcode nicht lesbar" }, { status: 500 });
  }
}
