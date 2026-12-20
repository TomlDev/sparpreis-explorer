import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { attachments, trips, type TripRow } from "@/db/schema";
import { DbLoginError, withDbSession, type DbSession } from "./dbBrowser";
import { getDbUser, hasDbPassword } from "./dbAccount";
import { saveAttachment, updateTrip } from "./repo";

/**
 * The ticket PDF straight from the DB account – what "Ticket herunterladen" on
 * bahn.de does: the order's detail names its tickets (ticketMaterialisierungsInfos,
 * per direction in dokumentAnzeige), POST /web/api/buchung/ticket returns each PDF.
 * Kept with the trip(s) of the order like an imported ticket PDF, so the ticket page
 * shows its Aztec code (also offline).
 */

export interface DbTicketInfo {
  leistungsbuendelId?: string;
  materialisierungsArtId?: string;
}
export interface DbTicketDetail {
  ticketMaterialisierungsInfos?: DbTicketInfo[];
  dokumentAnzeige?: { leistungsbuendelId?: string; fahrtrichtung?: string }[];
}
export interface DbTicketPdf {
  /** outbound | return | null (one ticket for the whole order) */
  direction: string | null;
  bytes: Buffer;
}

/** The tickets to ask for, each with its direction (as far as DB says). */
export function ticketRequests(d: DbTicketDetail): { info: DbTicketInfo; direction: string | null }[] {
  const seen = new Set<string>();
  const out: { info: DbTicketInfo; direction: string | null }[] = [];
  for (const info of d.ticketMaterialisierungsInfos ?? []) {
    const id = info.leistungsbuendelId;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const dirs = new Set((d.dokumentAnzeige ?? []).filter((x) => x.leistungsbuendelId === id).map((x) => x.fahrtrichtung));
    out.push({ info, direction: dirs.size === 1 ? (dirs.has("HINFAHRT") ? "outbound" : dirs.has("RUECKFAHRT") ? "return" : null) : null });
  }
  return out;
}

/**
 * The PDF for this trip. A single journey: the order's one ticket (DB calls every single
 * booking "Hinfahrt", also the way home). Hin+Rück: the one of its direction, else one for
 * the whole order – never the other direction's.
 */
export function pdfFor(t: Pick<TripRow, "direction" | "roundTrip">, pdfs: DbTicketPdf[]): DbTicketPdf | null {
  if (!t.roundTrip && pdfs.length === 1) return pdfs[0];
  return pdfs.find((p) => p.direction === (t.direction ?? "outbound")) ?? pdfs.find((p) => !p.direction) ?? null;
}

const isPdf = (b: Buffer) => b.subarray(0, 5).toString("latin1") === "%PDF-";

/** DB answers {"data": "<PDF, base64>"} (201) – or, should it change, the PDF itself. */
export function pdfOf(body: Buffer): Buffer | null {
  if (isPdf(body)) return body;
  try {
    const d = JSON.parse(body.toString("utf8")) as { data?: unknown };
    const b = typeof d.data === "string" ? Buffer.from(d.data, "base64") : null;
    return b && isPdf(b) ? b : null;
  } catch {
    return null;
  }
}

export async function downloadTickets(s: Pick<DbSession, "getJson" | "apiBytes">, orderNumber: string): Promise<DbTicketPdf[]> {
  const d = await s.getJson<DbTicketDetail>(`/web/api/buchung/auftrag/${encodeURIComponent(orderNumber)}`);
  const out: DbTicketPdf[] = [];
  for (const { info, direction } of ticketRequests(d)) {
    const r = await s.apiBytes("POST", "/web/api/buchung/ticket", JSON.stringify({ ticketMaterialisierungsInfo: info }), {
      "Content-Type": "application/json",
      Accept: "application/json",
    });
    const bytes = r.status >= 200 && r.status < 300 ? pdfOf(r.bytes) : null;
    if (bytes) out.push({ direction, bytes });
  }
  return out;
}

const hasPdf = (tripId: string) =>
  !!db
    .select({ id: attachments.id })
    .from(attachments)
    .where(and(eq(attachments.tripId, tripId), eq(attachments.kind, "ticket"), eq(attachments.mime, "application/pdf")))
    .get();

/** Keep the PDFs with the order's trips that have none yet; how many got one. */
export function attachTickets(orderNumber: string, pdfs: DbTicketPdf[]): number {
  let n = 0;
  for (const t of db.select().from(trips).where(eq(trips.orderNumber, orderNumber)).all()) {
    const p = pdfFor(t, pdfs);
    if (!p || hasPdf(t.id)) continue;
    saveAttachment(t.id, { name: `DB_Ticket_${orderNumber}.pdf`, type: "application/pdf", bytes: p.bytes }, "ticket", "Ticket (aus dem DB-Konto)");
    n++;
  }
  return n;
}

const DAY = 86_400_000;

/**
 * Trips whose ticket is worth fetching: booked, no PDF yet, still of use (coming up or an
 * open ticket), not tried in the last week (a booking that isn't in the account stays so).
 */
export function tripsWithoutTicket(now = Date.now()): TripRow[] {
  const yesterday = new Date(now - DAY).toISOString().slice(0, 10);
  const list = db
    .select()
    .from(trips)
    .where(inArray(trips.status, ["planned", "lifted", "delayed"]))
    .all()
    .filter((t) => t.orderNumber && (t.status === "lifted" || t.date >= yesterday))
    .filter((t) => !t.ticket?.dbPdfTriedAt || now - Date.parse(t.ticket.dbPdfTriedAt) > 7 * DAY)
    .filter((t) => !hasPdf(t.id));
  return list;
}

/** Inside a running session (the daily sync): fetch what is missing, a few orders per run. */
export async function fetchMissingTickets(s: Pick<DbSession, "getJson" | "apiBytes">, now = Date.now(), max = 8): Promise<number> {
  const orders = [...new Set(tripsWithoutTicket(now).map((t) => t.orderNumber!))].slice(0, max);
  let n = 0;
  for (const nr of orders) {
    const pdfs = await downloadTickets(s, nr).catch(() => []);
    n += attachTickets(nr, pdfs);
    for (const t of db.select().from(trips).where(eq(trips.orderNumber, nr)).all())
      if (!hasPdf(t.id)) updateTrip(t.id, { ticket: { ...(t.ticket ?? {}), dbPdfTriedAt: new Date(now).toISOString() } });
  }
  return n;
}

/** "Ticket aus dem DB-Konto holen" on the ticket page. */
export async function fetchTicketForTrip(tripId: string): Promise<{ ok: boolean; message: string }> {
  const t = db.select().from(trips).where(eq(trips.id, tripId)).get();
  if (!t?.orderNumber) return { ok: false, message: "Zu dieser Fahrt ist keine Auftragsnummer bekannt." };
  if (!getDbUser() || !hasDbPassword()) return { ok: false, message: "Kein DB-Konto eingerichtet (Einstellungen → DB-Konto)." };
  try {
    const pdfs = await withDbSession((s) => downloadTickets(s, t.orderNumber!));
    if (!pdfs.length) return { ok: false, message: "Im DB-Konto ist zu diesem Auftrag kein Ticket abrufbar (z. B. als Gast gebucht)." };
    attachTickets(t.orderNumber, pdfs);
    return hasPdf(tripId) ? { ok: true, message: "Ticket geholt." } : { ok: false, message: "Das Ticket der DB passt zu keiner Richtung dieser Fahrt." };
  } catch (e) {
    return { ok: false, message: e instanceof DbLoginError ? e.message : `DB-Konto nicht erreichbar: ${(e as Error).message.slice(0, 120)}` };
  }
}
