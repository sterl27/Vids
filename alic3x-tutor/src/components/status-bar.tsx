"use client";

import { useEffect, useState } from "react";
import { Activity, Radio } from "lucide-react";
import { cn } from "@/lib/utils";

export function StatusBar({ intent }: { intent: string | null }) {
  const [bridge, setBridge] = useState<"checking" | "live" | "offline">("checking");

  useEffect(() => {
    let cancelled = false;

    async function poll() {
      try {
        const res = await fetch("/api/bridge");
        const json = await res.json();
        if (!cancelled) setBridge(json.reachable ? "live" : "offline");
      } catch {
        if (!cancelled) setBridge("offline");
      }
    }

    poll();
    const timer = setInterval(poll, 15_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  return (
    <header className="flex items-center justify-between border-b border-edge px-6 py-4">
      <div className="flex items-baseline gap-3">
        <h1 className="font-display text-2xl tracking-widest text-ink">
          ALIC3X TUTOR
        </h1>
        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
          music production
        </span>
      </div>

      <div className="flex items-center gap-5 font-mono text-[11px] uppercase tracking-[0.14em]">
        {intent && (
          <span className="flex items-center gap-1.5 text-orange">
            <Activity className="size-3.5" />
            {intent}
          </span>
        )}

        <span
          className={cn(
            "flex items-center gap-1.5",
            bridge === "live" && "text-cyan",
            bridge === "offline" && "text-muted",
            bridge === "checking" && "text-muted/60",
          )}
          title={
            bridge === "live"
              ? "Ableton reachable — the tutor can drive Live"
              : "Ableton unreachable — the tutor will give click-paths instead"
          }
        >
          <Radio className="size-3.5" />
          bridge {bridge}
        </span>
      </div>
    </header>
  );
}
