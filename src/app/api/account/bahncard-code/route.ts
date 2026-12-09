import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { ensureReady } from "@/lib/bootstrap";
import { activeBahnCard, getBahnCards, setBahnCardCode } from "@/lib/trips/loyalty";
import { uploadsDir } from "@/lib/trips/repo";

export const runtime = "nodejs";

const EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
const MIME: Record<string, string> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };
const dir = () => path.join(uploadsDir(), "bahncard");
const cardOf = (id: string | null) => (id ? getBahnCards().find((c) => c.id === id) : activeBahnCard()) ?? null;

/** ?id= (default: the card valid today) → the screenshot of its code. */
export async function GET(req: Request) {
  ensureReady();
  const c = cardOf(new URL(req.url).searchParams.get("id"));
  const file = c?.codeImage ? path.join(dir(), path.basename(c.codeImage)) : null;
  if (!file || !fs.existsSync(file)) return NextResponse.json({ error: "kein Code hinterlegt" }, { status: 404 });
  return new NextResponse(new Uint8Array(fs.readFileSync(file)), {
    headers: { "Content-Type": MIME[path.extname(file).slice(1)] ?? "application/octet-stream", "Cache-Control": "private, no-cache", "X-Content-Type-Options": "nosniff" },
  });
}

/** form: id, file (screenshot of the code in DB Navigator). */
export async function POST(req: Request) {
  ensureReady();
  const fd = await req.formData().catch(() => null);
  const id = fd?.get("id");
  const f = fd?.get("file");
  const c = typeof id === "string" ? cardOf(id) : null;
  if (!c || !(f instanceof File)) return NextResponse.json({ error: "BahnCard oder Bild fehlt" }, { status: 400 });
  const ext = EXT[f.type];
  if (!ext) return NextResponse.json({ error: "Bitte einen Screenshot (PNG oder JPG)" }, { status: 400 });
  if (f.size > 10 * 1024 * 1024) return NextResponse.json({ error: "Bild zu groß (max. 10 MB)" }, { status: 413 });
  fs.mkdirSync(dir(), { recursive: true });
  const name = `${c.id}.${ext}`;
  for (const old of Object.values(EXT)) if (old !== ext) fs.rmSync(path.join(dir(), `${c.id}.${old}`), { force: true });
  fs.writeFileSync(path.join(dir(), name), Buffer.from(await f.arrayBuffer()));
  setBahnCardCode(c.id, name);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  ensureReady();
  const c = cardOf(new URL(req.url).searchParams.get("id"));
  if (!c) return NextResponse.json({ error: "nicht gefunden" }, { status: 404 });
  if (c.codeImage) fs.rmSync(path.join(dir(), path.basename(c.codeImage)), { force: true });
  setBahnCardCode(c.id, null);
  return NextResponse.json({ ok: true });
}
