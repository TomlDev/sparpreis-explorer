import { beforeAll, describe, expect, it } from "vitest";
import { ensureReady } from "@/lib/bootstrap";
import { buildCalendar, calendarToken, tokenOk } from "@/lib/trips/calendarFeed";
import {
  activeBahnCard,
  applyBahnCardCancellation,
  parseBahnCardCancellation,
  getBahnCards,
  parseBahnCardOrder,
  parseBahnCardService,
  parsePoints,
  parsePromo,
  reminders,
  saveBahnCard,
  savePoints,
  updateBahnCard,
} from "@/lib/trips/loyalty";
import { claimBriefs, createTrip, getTrip, listTrips, openTickets, recordClaimContact, unsureTickets, saveClaim, tripIdsByOrder, updateTrip } from "@/lib/trips/repo";
import { addVoucher, deleteVoucher, getVouchers, inOneYear, updateVoucher } from "@/lib/trips/serviceMail";

beforeAll(() => ensureReady());

const ORDER = `Hallo Frau Erika Mustermann, vielen Dank für Ihre BahnCard-Bestellung.
 Ihre Bestelldaten Auftragsnummer: 400000000001 Produkt: BahnCard 25 Aktion Herbst 2026 Inhaber: Erika Mustermann
 Gültigkeitsbeginn: 30.09.2026 Gesamtpreis: 29,99 EUR Die Zahlung …`;
const SERVICE = `Hallo Frau Erika Mustermann, wir freuen uns … Zur digitalen Nutzung Ihrer BahnCard mit der Nummer 7081400000001234 loggen Sie sich …`;

describe("BahnCard, BahnBonus, Aktionen", () => {
  it("liest Bestellung und Service-Mail und führt beide zu einer Karte zusammen", () => {
    expect(parseBahnCardOrder(ORDER)).toEqual({ product: "BahnCard 25 Aktion Herbst 2026", orderNumber: "400000000001", validFrom: "2026-09-30", price: 29.99 });
    expect(parseBahnCardService("(ID 1-X) Vielen Dank für Ihre Bestellung einer digitalen BahnCard 25", SERVICE)).toEqual({ product: "BahnCard 25", number: "7081400000001234" });
    saveBahnCard(parseBahnCardService("Bestellung einer digitalen BahnCard 25", SERVICE)!, new Date("2026-09-01T10:53:00Z"));
    saveBahnCard(parseBahnCardOrder(ORDER)!, new Date("2026-09-01T09:49:00Z"));
    const cards = getBahnCards();
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({
      product: "BahnCard 25 Aktion Herbst 2026",
      number: "7081400000001234",
      validFrom: "2026-09-30",
      validUntil: "2027-09-29", // assumed: 1 year
      cancelBy: "2027-08-18", // assumed: 6 weeks before the end
      autoRenew: true,
      confirmed: false,
    });
    expect(activeBahnCard("2026-10-05")?.id).toBe(cards[0].id);
    expect(activeBahnCard("2026-09-01")).toBeNull();
    // user corrects the end date → deadline moves along
    updateBahnCard(cards[0].id, { validUntil: "2027-01-29", confirmed: true });
    expect(getBahnCards()[0]).toMatchObject({ validUntil: "2027-01-29", cancelBy: "2026-12-18", confirmed: true });
  });

  it("erkennt die Kündigungsbestätigung", () => {
    const c = parseBahnCardCancellation(
      "Bestätigung Ihrer Kündigung",
      "Hallo Frau Erika Mustermann, schade, dass Sie Ihre BahnCard 1234 kündigen möchten. Wir bestätigen Ihnen die Kündigung zum 29.09.2027.",
    );
    expect(c).toEqual({ last4: "1234", until: "2027-09-29" });
    expect(parseBahnCardCancellation("Buchungsbestätigung", "x")).toBeNull();
    const card = applyBahnCardCancellation(c!)!;
    expect(card).toMatchObject({ cancelled: true, validUntil: "2027-09-29", confirmed: true });
    updateBahnCard(card.id, { cancelled: false, validUntil: "2027-01-29" }); // restore for the following tests
  });

  it("liest den Punktestand und behält den neuesten", () => {
    const p = parsePoints("Erika Mustermann, deine Punkteübersicht vom 18.8.2026 2.145 Prämienpunkte 1.090 Statuspunkte Verfallende Prämienpunkte zum 30.9.2026 : 120 Dein tagesaktueller");
    expect(p).toEqual({ asOf: "2026-08-18", praemien: 2145, status: 1090, expiring: { date: "2026-09-30", points: 120 } });
    savePoints(p!);
    savePoints({ ...p!, asOf: "2026-05-10", praemien: 1 }); // older overview arrives later
    expect(reminders("2026-09-01").find((r) => r.kind === "points")).toMatchObject({ date: "2026-09-30", title: "120 BahnBonus-Punkte verfallen" });
  });

  it("findet die Frist einer Aktion", () => {
    const d = new Date("2026-08-05T11:40:00Z");
    expect(parsePromo("Fwd: [Aktion] Exklusive Tickets", "Hallo, Buche dein Ticket bis zum 7. August 2026 und reise …", d).deadline).toBe("2026-08-07");
    expect(parsePromo("x", "Deutsche Bahn Nur bis 7.8. Nur bei BahnBonus. Hallo …", d)).toMatchObject({ subject: "x", deadline: "2026-08-07" });
  });

  it("erinnert an die Kündigungsfrist und an offene Fahrten", () => {
    createTrip({ legs: [{ fromName: "A", toName: "B", plannedDeparture: "2026-09-01T08:00:00Z", plannedArrival: "2026-09-01T09:00:00Z" }] });
    const r = reminders("2026-10-02");
    expect(r.find((x) => x.id.startsWith("bc-cancel"))).toMatchObject({ date: "2026-12-18", kind: "bahncard" });
    expect(r.find((x) => x.kind === "trip")?.title).toMatch(/Wie lief die Fahrt A → B/);
  });

  it("ein Teil-Update löscht keine anderen Felder (Gutschein, BahnCard)", () => {
    addVoucher({ number: "TESTV0001", value: 12.5, validUntil: "2030-01-31" });
    updateVoucher("TESTV0001", { value: undefined, validUntil: undefined, redeemed: true });
    expect(getVouchers().find((v) => v.number === "TESTV0001")).toMatchObject({ value: 12.5, validUntil: "2030-01-31", redeemed: true });
    deleteVoucher("TESTV0001");
    const c = getBahnCards()[0];
    updateBahnCard(c.id, { autoRenew: c.autoRenew, validUntil: undefined, cancelBy: undefined });
    expect(getBahnCards()[0]).toMatchObject({ validUntil: c.validUntil, cancelBy: c.cancelBy });
  });

  it("Gutschein: neu ein Jahr gültig; eine bekannte Nummer allein holt ihn zurück (auch gelöscht oder abgehakt)", () => {
    expect(inOneYear(new Date("2026-10-26T10:00:00Z"))).toBe("2027-10-26");
    expect(inOneYear(new Date("2028-02-29T10:00:00Z"))).toBe("2029-03-01");
    expect(() => addVoucher({ number: "TESTV0002" })).toThrow(/Betrag/);
    addVoucher({ number: "TESTV0002", value: 30 });
    expect(getVouchers().find((v) => v.number === "TESTV0002")?.validUntil).toBe(inOneYear());
    updateVoucher("TESTV0002", { value: 30, validUntil: "2030-05-01" });
    // worked out as used, then it wasn't: only the number
    updateVoucher("TESTV0002", { redeemed: true, autoRedeemed: true, usedOrder: "900000000001" });
    const r = addVoucher({ number: " testv0002 " });
    expect(r.restored).not.toBeNull();
    expect(getVouchers().find((v) => v.number === "TESTV0002")).toMatchObject({
      value: 30,
      validUntil: "2030-05-01",
      redeemed: false,
      usedOrder: null,
      notUsedIn: ["900000000001"],
    });
    // deleted: still comes back with the number
    deleteVoucher("TESTV0002");
    expect(getVouchers().some((v) => v.number === "TESTV0002")).toBe(false);
    expect(addVoucher({ number: "TESTV0002" }).restored).toMatchObject({ value: 30, validUntil: "2030-05-01" });
    expect(getVouchers().find((v) => v.number === "TESTV0002")?.redeemed).toBe(false);
    deleteVoucher("TESTV0002");
  });

  it("eine gekündigte BahnCard gilt bis zum Ende weiter, ohne Kündigungs-Erinnerung", () => {
    const c = getBahnCards()[0];
    updateBahnCard(c.id, { cancelled: true });
    expect(activeBahnCard("2026-12-01")?.id).toBe(c.id);
    const r = reminders("2026-10-02").filter((x) => x.kind === "bahncard");
    expect(r.map((x) => x.id.split("-").slice(0, 2).join("-"))).toEqual(["bc-end"]);
    expect(r[0].detail).toMatch(/Gekündigt/);
  });

  it("liefert einen gültigen Kalender nur mit dem richtigen Token", () => {
    const t = calendarToken();
    expect(t.length).toBeGreaterThanOrEqual(32);
    expect(tokenOk(t)).toBe(true);
    expect(tokenOk("x".repeat(t.length))).toBe(false);
    const ics = buildCalendar("https://example.org");
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("SUMMARY:🚆 A → B");
    expect(ics).toMatch(/SUMMARY:⏰ BahnCard 25 Aktion Herbst 2026 läuft ab/); // cancelled above → no cancel reminder
    expect(ics.split("\r\n").every((l) => Buffer.byteLength(l) <= 75)).toBe(true);
    const rotated = calendarToken(true);
    expect(rotated).not.toBe(t);
    expect(tokenOk(t)).toBe(false);
  });

  it("macht eine nicht genutzte Reserve-Buchung mit aufgehobener Zugbindung nach dem Reisetag zum offenen Ticket", () => {
    const mk = (orderNumber: string, date: string, lifted: boolean, plan: "skip" | null) => {
      const t = createTrip({
        orderNumber,
        direction: "outbound",
        legs: [{ fromName: "Bochum Hbf", toName: "Triberg", plannedDeparture: `${date}T05:00:00.000Z`, plannedArrival: `${date}T11:00:00.000Z` }],
      });
      updateTrip(t.id, { plan, ticket: lifted ? { scheduleChange: { notifiedAt: "2020-01-01T00:00:00.000Z", zugbindungLifted: true, text: "x" } } : null });
      return t.id;
    };
    const spare = mk("300000000021", "2020-03-02", true, "skip");
    const taken = mk("300000000022", "2020-03-02", true, null); // not marked as spare → stays
    const bound = mk("300000000023", "2020-03-02", false, "skip"); // Zugbindung not lifted → stays
    const future = mk("300000000024", "2999-03-02", true, "skip"); // day not over yet
    const ids = openTickets().map((t) => t.id);
    expect(ids).toContain(spare);
    expect(ids).not.toContain(taken);
    expect(ids).not.toContain(bound);
    expect(ids).not.toContain(future);
    expect(getTrip(spare)!.events.at(-1)?.text).toMatch(/Ticket offen/);
    expect(reminders().some((r) => r.id === `lifted-${spare}`)).toBe(true);
  });

  it("fragt bei vorbei + Zugbindung aufgehoben, aber ohne Angabe, ob gefahren", () => {
    const day = new Date(Date.now() - 3 * 86_400_000).toISOString().slice(0, 10);
    const mk = (order: string, plan: "take" | "skip" | null, lifted: boolean, d = day) => {
      const t = createTrip({
        orderNumber: order,
        legs: [{ fromName: "Bochum Hbf", toName: "Triberg", plannedDeparture: `${d}T05:00:00.000Z`, plannedArrival: `${d}T11:00:00.000Z` }],
      });
      updateTrip(t.id, { plan, dbStatus: lifted ? { status: "FAHRBAR", zugbindung: "AUFGEHOBEN" } : null } as never);
      return t.id;
    };
    const open = mk("300000000025", null, true);
    const taken = mk("300000000026", "take", true);
    const bound = mk("300000000027", null, false);
    const old = mk("300000000028", null, true, "2020-03-02"); // a year over – no use asking
    const ids = unsureTickets().map((t) => t.id);
    expect(ids).toEqual(expect.arrayContaining([open, taken]));
    expect(ids).not.toContain(bound);
    expect(ids).not.toContain(old);
    // not opened by itself
    expect(openTickets().map((t) => t.id)).not.toContain(open);
  });

  it("verknüpft Antrag, Hin-/Rückfahrt und Auftragsnummer mit der Fahrt", () => {
    const leg = (d: string) => [{ fromName: "Bochum Hbf", toName: "Triberg", plannedDeparture: `${d}T05:00:00.000Z`, plannedArrival: `${d}T11:00:00.000Z` }];
    const out = createTrip({ orderNumber: "300000000031", direction: "outbound", legs: leg("2020-05-04") });
    const back = createTrip({ orderNumber: "300000000031", direction: "return", legs: leg("2020-05-07") });
    saveClaim(out.id, { type: "delay", status: "draft", amount: 5 });
    saveClaim(out.id, { type: "delay", status: "submitted", amount: 11.2, caseId: "26V00000031" });
    // the sent claim wins over the draft
    expect(claimBriefs([out.id]).get(out.id)).toMatchObject({ status: "submitted", amount: 11.2, caseId: "26V00000031" });
    expect(listTrips("2020-05-04", "2020-05-07").find((t) => t.id === out.id)?.claim?.status).toBe("submitted");
    expect(listTrips("2020-05-04", "2020-05-07").find((t) => t.id === back.id)?.claim).toBeNull();
    expect(getTrip(out.id)!.sameOrder.map((t) => t.id)).toEqual([back.id]);
    expect(getTrip(back.id)!.sameOrder.map((t) => t.direction)).toEqual(["outbound"]);
    expect(tripIdsByOrder(["300000000031", null, "999"])).toEqual({ "300000000031": out.id });
  });

  it("setzt einen Antrag nach Kontakt mit der DB auf „In Klärung“ und erinnert ab dem Kontakt", () => {
    const t = createTrip({ orderNumber: "300000000041", direction: "outbound", legs: [{ fromName: "Bochum Hbf", toName: "Triberg", plannedDeparture: "2020-06-01T05:00:00.000Z", plannedArrival: "2020-06-01T11:00:00.000Z" }] });
    const c = saveClaim(t.id, { type: "aborted_return", status: "rejected", caseId: "26V00000041", submittedAt: Date.parse("2020-06-02T10:00:00Z") });
    const at = Date.parse("2020-07-10T09:00:00Z");
    const after = recordClaimContact(t.id, c.id, { channel: "phone", text: "Abbruch in Mannheim nachgewiesen", at })!;
    expect(after).toMatchObject({ status: "followup", contactedAt: at, caseId: "26V00000041" });
    const note = getTrip(t.id)!.events.at(-1)!;
    expect(note.text).toMatch(/26V00000041: Kontakt per Telefon \(nach Ablehnung\) – Abbruch in Mannheim nachgewiesen/);
    expect(claimBriefs([t.id]).get(t.id)?.status).toBe("followup");
    const r = reminders().find((x) => x.id === `claim-${c.id}`)!;
    expect(r.title).toMatch(/in Klärung/);
    expect(r.date).toBe("2020-08-07"); // 4 weeks after the contact
    expect(recordClaimContact("trip_x", c.id, { channel: "phone" })).toBeNull(); // other trip's claim
  });
});
