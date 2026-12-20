import { beforeAll, describe, expect, it } from "vitest";
import { ensureReady } from "@/lib/bootstrap";
import { attachTickets, downloadTickets, pdfFor, ticketRequests, tripsWithoutTicket } from "@/lib/trips/dbTicket";
import { createTrip, getTrip, updateTrip } from "@/lib/trips/repo";

const pdf = (tag: string) => Buffer.from(`%PDF-1.7 ${tag}`);

describe("Ticket-PDF aus dem DB-Konto", () => {
  beforeAll(() => ensureReady());

  it("liest die Tickets eines Auftrags samt Richtung", () => {
    const one = ticketRequests({
      ticketMaterialisierungsInfos: [{ leistungsbuendelId: "AAA", materialisierungsArtId: "2" }],
      dokumentAnzeige: [{ leistungsbuendelId: "AAA", fahrtrichtung: "HINFAHRT" }],
    });
    expect(one).toEqual([{ info: { leistungsbuendelId: "AAA", materialisierungsArtId: "2" }, direction: "outbound" }]);
    // one ticket for both directions → no direction; duplicates once
    const both = ticketRequests({
      ticketMaterialisierungsInfos: [{ leistungsbuendelId: "B" }, { leistungsbuendelId: "B" }],
      dokumentAnzeige: [
        { leistungsbuendelId: "B", fahrtrichtung: "HINFAHRT" },
        { leistungsbuendelId: "B", fahrtrichtung: "RUECKFAHRT" },
      ],
    });
    expect(both).toEqual([{ info: { leistungsbuendelId: "B" }, direction: null }]);
  });

  it("ordnet das PDF der passenden Richtung zu", () => {
    const out = { direction: "outbound", bytes: pdf("hin") };
    const back = { direction: "return", bytes: pdf("rück") };
    expect(pdfFor({ direction: "return", roundTrip: true }, [out, back])).toBe(back);
    expect(pdfFor({ direction: null, roundTrip: true }, [out, back])).toBe(out);
    const whole = { direction: null, bytes: pdf("beide") };
    expect(pdfFor({ direction: "return", roundTrip: true }, [whole])).toBe(whole);
    expect(pdfFor({ direction: "return", roundTrip: true }, [out])).toBeNull(); // never the other direction's
    // a single booking home: DB calls it "Hinfahrt"
    expect(pdfFor({ direction: "return", roundTrip: false }, [out])).toBe(out);
  });

  it("holt nur echte PDFs", async () => {
    const calls: string[] = [];
    const s = {
      getJson: async <J,>() => ({ ticketMaterialisierungsInfos: [{ leistungsbuendelId: "X" }, { leistungsbuendelId: "Y" }] }) as J,
      apiBytes: async (_m: string, _p: string, body?: string) => {
        calls.push(body!);
        // as bahn.de answers: 201, {"data": base64}
        return body!.includes("X")
          ? { status: 201, type: "application/json", bytes: Buffer.from(JSON.stringify({ data: pdf("x").toString("base64") })) }
          : { status: 201, type: "application/json", bytes: Buffer.from(JSON.stringify({ data: "bm8gcGRm" })) };
      },
    };
    const got = await downloadTickets(s, "300000000041");
    expect(calls).toHaveLength(2);
    expect(got).toHaveLength(1);
    expect(got[0].bytes.toString("latin1")).toBe("%PDF-1.7 x");
  });

  it("hängt das PDF an die Fahrten des Auftrags und fragt danach nicht mehr", () => {
    const day = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);
    const legs = [{ fromName: "Bochum Hbf", toName: "Triberg", plannedDeparture: `${day}T05:00:00.000Z`, plannedArrival: `${day}T11:00:00.000Z` }];
    const out = createTrip({ orderNumber: "300000000042", direction: "outbound", legs });
    const back = createTrip({ orderNumber: "300000000042", direction: "return", legs });
    const old = createTrip({ orderNumber: "300000000043", legs: [{ ...legs[0], plannedDeparture: "2020-01-01T05:00:00.000Z", plannedArrival: "2020-01-01T11:00:00.000Z" }] });
    updateTrip(old.id, { status: "done" });
    const ids = () => tripsWithoutTicket().map((t) => t.id);
    expect(ids()).toEqual(expect.arrayContaining([out.id, back.id]));
    expect(ids()).not.toContain(old.id);
    expect(attachTickets("300000000042", [{ direction: null, bytes: pdf("beide") }])).toBe(2); // one for the whole order
    expect(getTrip(back.id)!.attachments.some((a) => a.kind === "ticket" && a.mime === "application/pdf")).toBe(true);
    expect(ids()).not.toContain(out.id);
    expect(attachTickets("300000000042", [{ direction: null, bytes: pdf("beide") }])).toBe(0); // only once
  });
});
