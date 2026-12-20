"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Download, ExternalLink, FileText } from "lucide-react";
import { CopyCode } from "@/components/CopyCode";
import { Spinner } from "@/components/ui";
import type { AttachmentRow, TripEventRow, TripRow } from "@/db/schema";
import { liftedUsableUntil } from "@/lib/trips/rules";

type Detail = TripRow & { attachments: AttachmentRow[]; events: TripEventRow[] };

const de = (d: string) => d.split("-").reverse().join(".");
const deMs = (v: number | string) => new Date(v).toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" });

type WakeLock = { release: () => Promise<void> };
type CardInfo = { id: string; product: string; number: string | null; validUntil: string | null; hasCode: boolean };

/**
 * The ticket to show in the train: the barcode as large as it scans well, on white
 * (also in dark mode), the screen kept on – and for an open ticket why it still
 * counts (DB's note that the Zugbindung was lifted).
 */
export default function ShowTicket() {
  const { id } = useParams<{ id: string }>();
  const [t, setT] = React.useState<Detail | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const [noCode, setNoCode] = React.useState(false);
  // the BahnCard valid today – shown at a check together with the ticket
  const [card, setCard] = React.useState<CardInfo | null>(null);
  const [show, setShow] = React.useState<"ticket" | "bahncard">("ticket");
  // no PDF yet: fetch it from the DB account (when one is set up)
  const [dbAccount, setDbAccount] = React.useState(false);
  const [fetching, setFetching] = React.useState(false);
  const [fetchMsg, setFetchMsg] = React.useState<string | null>(null);
  const load = React.useCallback(
    () =>
      fetch(`/api/trips/${id}`)
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .then((d) => setT(d.trip))
        .catch(() => setErr("Fahrt nicht gefunden")),
    [id],
  );
  async function fetchTicket() {
    setFetching(true);
    setFetchMsg(null);
    try {
      const r = await fetch(`/api/trips/${id}/dbticket`, { method: "POST" });
      const d = await r.json().catch(() => ({}));
      if (r.ok) await load();
      else setFetchMsg(d.message ?? "Ticket konnte nicht geholt werden.");
    } catch {
      setFetchMsg("Keine Verbindung.");
    }
    setFetching(false);
  }
  React.useEffect(() => {
    load();
    fetch("/api/dbaccount")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setDbAccount(!!d?.user && !!d?.hasPassword))
      .catch(() => {});
    fetch("/api/account")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setCard(d?.activeBahnCard ?? null))
      .catch(() => {});
  }, [id, load]);
  // keep the screen on while it is shown (where the browser allows it)
  React.useEffect(() => {
    let lock: WakeLock | null = null;
    const get = async () => {
      try {
        const wl = (navigator as unknown as { wakeLock?: { request: (t: "screen") => Promise<WakeLock> } }).wakeLock;
        lock = wl ? await wl.request("screen") : null;
      } catch {
        /* not allowed – fine */
      }
    };
    get();
    const again = () => {
      if (document.visibilityState === "visible") get();
    };
    document.addEventListener("visibilitychange", again);
    return () => {
      document.removeEventListener("visibilitychange", again);
      lock?.release().catch(() => {});
    };
  }, []);

  if (err) return <p className="p-6 text-center">{err}</p>;
  if (!t)
    return (
      <div className="p-10 text-center">
        <Spinner />
      </div>
    );
  const pdf = t.attachments.find((a) => a.kind === "ticket" && a.mime === "application/pdf");
  const tk = t.ticket;
  const lifted = t.status === "lifted";
  // DB's own word that the Zugbindung is lifted: the change mail, else the trip companion
  const companion = t.events.find((e) => /^DB-Reisebegleitung .*Zugbindung aufgehoben/.test(e.text ?? ""));
  const liftedBy = tk?.scheduleChange?.zugbindungLifted
    ? `Fahrplanänderung, Mail der DB vom ${deMs(tk.scheduleChange.notifiedAt)}`
    : companion
      ? `DB-Reisebegleitung am ${deMs(companion.at)}: Zugbindung aufgehoben`
      : null;
  const shots = t.attachments.filter((a) => a.kind === "screenshot" && a.mime.startsWith("image/"));

  return (
    <main className="min-h-dvh bg-white px-4 pb-10 pt-[max(1rem,env(safe-area-inset-top))] text-black">
      <div className="mx-auto flex max-w-md flex-col items-center gap-4">
        <Link href={`/reisen/${t.id}`} className="inline-flex items-center gap-1 self-start text-sm text-neutral-600">
          <ArrowLeft className="h-4 w-4" /> Zur Fahrt
        </Link>

        {/* the two codes the conductor wants, one tap apart */}
        {card && (
          <div className="grid w-full grid-cols-2 rounded-xl border border-neutral-300 p-1 text-sm font-semibold" role="tablist">
            {(["ticket", "bahncard"] as const).map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={show === k}
                onClick={() => setShow(k)}
                className={show === k ? "rounded-lg bg-black py-2 text-white" : "rounded-lg py-2 text-neutral-700"}
              >
                {k === "ticket" ? "Ticket" : "BahnCard"}
              </button>
            ))}
          </div>
        )}

        {show === "bahncard" && card ? (
          <div className="flex w-full flex-col items-center gap-2">
            {card.hasCode ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/account/bahncard-code?id=${card.id}`} alt="BahnCard" className="max-h-[70dvh] w-[min(86vw,22rem)] object-contain" />
            ) : (
              <div className="w-full rounded-xl border border-neutral-300 p-4 text-sm">
                Noch kein Code hinterlegt. Unter „Reisen“ → „BahnCard &amp; BahnBonus“ einen Screenshot der BahnCard aus DB Navigator
                hinterlegen – dann steht er hier.
              </div>
            )}
            <div className="text-center text-sm text-neutral-700">
              {card.product}
              {card.number ? ` · ${card.number}` : ""}
              {card.validUntil ? ` · gültig bis ${de(card.validUntil)}` : ""}
            </div>
          </div>
        ) : pdf && !noCode ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/api/attachments/${pdf.id}/barcode`}
            alt="Barcode des Tickets"
            onError={() => setNoCode(true)}
            className="aspect-square w-[min(86vw,22rem)] bg-white p-3 [image-rendering:pixelated]"
          />
        ) : (
          <div className="w-full space-y-3 rounded-xl border border-neutral-300 p-4 text-sm">
            <p>{pdf ? "Im Ticket-PDF ist kein Barcode zu finden." : "Zu dieser Fahrt ist kein Ticket-PDF gespeichert."}</p>
            {!pdf && t.orderNumber && dbAccount && (
              <div>
                <button
                  type="button"
                  disabled={fetching}
                  onClick={fetchTicket}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-black px-3 py-2.5 font-semibold text-white disabled:opacity-60"
                >
                  {fetching ? <Spinner /> : <Download className="h-4 w-4" />}
                  {fetching ? "Holt das Ticket bei der DB …" : "Ticket aus dem DB-Konto holen"}
                </button>
                {fetching && <p className="mt-1 text-xs text-neutral-600">Dauert bis zu einer Minute (Anmeldung bei bahn.de).</p>}
                {fetchMsg && <p className="mt-1 text-xs text-red-700">{fetchMsg}</p>}
              </div>
            )}
            {t.orderNumber && (
              <>
                <a
                  href={`https://www.bahn.de/buchung/reise?auftragsnummer=${encodeURIComponent(t.orderNumber)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-blue-700 underline"
                >
                  <ExternalLink className="h-4 w-4" /> Buchung auf bahn.de öffnen
                </a>
                <p className="text-neutral-700">
                  Oder in DB Navigator unter „Meine Reisen“ nach der Auftragsnummer suchen:
                  <CopyCode code={t.orderNumber} className="mt-1 flex text-base" />
                </p>
              </>
            )}
          </div>
        )}

        {show === "ticket" && (
        <>
        <div className="w-full space-y-1 text-center">
          <div className="text-lg font-semibold">
            {tk?.from ?? t.originName} → {tk?.to ?? t.destName}
          </div>
          <div className="text-sm text-neutral-700">
            {[tk?.tariff ?? t.ticketType, t.klasse ? `${t.klasse}. Klasse` : null, tk?.bahncard].filter(Boolean).join(" · ")}
          </div>
          <div className="text-sm text-neutral-700">
            Reisetag laut Ticket {de(t.date)}
            {t.orderNumber && (
              <>
                {" "}
                · Auftrag <CopyCode code={t.orderNumber} />
              </>
            )}
          </div>
        </div>

        {lifted && (
          <div className="w-full rounded-xl border border-amber-500 bg-amber-50 p-3 text-sm">
            <b>Zugbindung aufgehoben</b> – laut DB mit jedem Zug auf der Strecke des Tickets nutzbar, bis {de(liftedUsableUntil(t.date))}.
            {liftedBy && <div className="mt-1 text-neutral-700">Nachweis: {liftedBy}.</div>}
            {shots.length > 0 && (
              <div className="mt-2 flex gap-2 overflow-x-auto">
                {shots.map((a) => (
                  <a key={a.id} href={`/api/attachments/${a.id}`} target="_blank" rel="noreferrer" className="shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/attachments/${a.id}`} alt={a.filename} className="h-20 w-14 rounded border border-neutral-300 object-cover" />
                  </a>
                ))}
              </div>
            )}
          </div>
        )}

        </>
        )}

        <p className="text-center text-xs text-neutral-600">Bildschirm hell stellen. {tk?.bahncard ? `${tk.bahncard} und ` : ""}Ausweis bereithalten.</p>
        {pdf && (
          <a href={`/api/attachments/${pdf.id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-blue-700 underline">
            <FileText className="h-4 w-4" /> Ganzes Ticket (PDF)
          </a>
        )}
      </div>
    </main>
  );
}
