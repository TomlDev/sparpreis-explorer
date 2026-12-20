import { NextResponse } from "next/server";
import { ensureReady } from "@/lib/bootstrap";
import { fetchTicketForTrip } from "@/lib/trips/dbTicket";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

/** The trip's ticket PDF from the DB account (as "Ticket herunterladen" on bahn.de). */
export async function POST(_req: Request, { params }: Ctx) {
  ensureReady();
  const r = await fetchTicketForTrip((await params).id);
  return NextResponse.json(r, { status: r.ok ? 200 : 422 });
}
