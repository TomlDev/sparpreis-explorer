"use client";

import * as React from "react";
import { dropOldPages } from "@/components/PwaClient";

/**
 * Last resort when the app crashes in the browser – mostly after a deploy, when old code on
 * the phone meets the new server. Reloads once by itself (dropping the saved pages of the old
 * build); otherwise says so in readable colours with a button, never a black page.
 */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  React.useEffect(() => {
    try {
      const n = Date.now();
      const last = Number(sessionStorage.getItem("bf-error-reload")) || 0;
      if (n - last < 30_000) return;
      sessionStorage.setItem("bf-error-reload", String(n));
    } catch {
      return;
    }
    dropOldPages().finally(() => window.location.reload());
  }, [error]);
  return (
    <html lang="de">
      <body style={{ margin: 0, minHeight: "100dvh", background: "#0b1220", color: "#e5e7eb", font: "16px system-ui, sans-serif" }}>
        <div style={{ padding: "4rem 1.5rem", textAlign: "center" }}>
          <p style={{ fontSize: "1.1rem", fontWeight: 600 }}>Die App wurde aktualisiert.</p>
          <p style={{ color: "#94a3b8" }}>Einmal neu laden, dann geht es weiter.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{ marginTop: "1rem", padding: "0.8rem 1.4rem", borderRadius: "0.75rem", border: 0, background: "#3b82f6", color: "#fff", font: "inherit", fontWeight: 600 }}
          >
            Neu laden
          </button>
        </div>
      </body>
    </html>
  );
}
