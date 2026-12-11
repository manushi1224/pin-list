"use client";

import { useState } from "react";
import { Check, Copy, Mail, MessageCircle, MessageSquare } from "lucide-react";
import { formatPrice, getPillTextColor } from "@/lib/wishes";
import ProductArt, { type ProductArtId } from "./ProductArt";

const PREVIEW_STRIP: { id: string; label: string; art: ProductArtId }[] = [
  { id: "s1", label: "Desk lamp", art: "lamp" },
  { id: "s2", label: "Headphones", art: "headphones" },
  { id: "s3", label: "Coffee grinder", art: "grinder" },
  { id: "s4", label: "Tea sampler", art: "tea" },
];

export default function ShareControlsPreview() {
  const [hidePrices, setHidePrices] = useState(false);
  const [allowComments, setAllowComments] = useState(true);
  const [copiedDemo, setCopiedDemo] = useState(false);

  function handleCopyDemo() {
    setCopiedDemo(true);
    window.setTimeout(() => setCopiedDemo(false), 1800);
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center lg:gap-10">
      {/* Left column: Copy + interactive access switches */}
      <div className="space-y-6 lg:col-span-5">
        <div className="space-y-3">
          <h2 className="font-display text-4xl leading-[1.02] text-white text-balance sm:text-5xl">
            Share one link, keep control
          </h2>
          <p className="text-base leading-relaxed text-zinc-300">
            Pick all categories or just a few, hide prices whenever you prefer,
            and let friends leave a note without creating an account.
          </p>
        </div>

        {/* Interactive toggles matching /share */}
        <div className="space-y-3">
          <button
            type="button"
            role="switch"
            aria-checked={hidePrices}
            onClick={() => setHidePrices((prev) => !prev)}
            className="flex min-h-[56px] w-full items-center justify-between gap-4 rounded-2xl bg-card px-4 py-3.5 text-left transition-colors duration-150 hover:bg-[#232328]"
          >
            <div>
              <div className="text-sm font-medium text-white">Hide prices</div>
              <div className="text-xs text-zinc-400">
                Keep item costs private on your shared link
              </div>
            </div>
            <span
              aria-hidden="true"
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 ${
                hidePrices ? "bg-accent" : "bg-zinc-700"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-background transition-transform duration-200 motion-reduce:transition-none ${
                  hidePrices ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={allowComments}
            onClick={() => setAllowComments((prev) => !prev)}
            className="flex min-h-[56px] w-full items-center justify-between gap-4 rounded-2xl bg-card px-4 py-3.5 text-left transition-colors duration-150 hover:bg-[#232328]"
          >
            <div>
              <div className="text-sm font-medium text-white">
                Allow commenting
              </div>
              <div className="text-xs text-zinc-400">
                Friends can ask about size, color, or edition
              </div>
            </div>
            <span
              aria-hidden="true"
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 ${
                allowComments ? "bg-accent" : "bg-zinc-700"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-background transition-transform duration-200 motion-reduce:transition-none ${
                  allowComments ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </span>
          </button>
        </div>
      </div>

      {/* Right column: Live Share Preview card */}
      <div className="space-y-4 lg:col-span-7" aria-live="polite">
        {/* Signature warm-gradient thumbnail strip from /share */}
        <div
          className="rounded-3xl p-5"
          style={{
            background:
              "linear-gradient(135deg, #C83E1B 0%, #8C2B14 55%, #2B1713 100%)",
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-full bg-black/30 px-3 py-1 text-xs font-semibold tabular-nums text-white">
              4 products
            </span>
            <span className="text-xs font-medium text-white/85">
              wishnest.app/w/ananya-bday
            </span>
          </div>

          <div className="mt-4 grid grid-cols-4 gap-2.5 sm:gap-3">
            {PREVIEW_STRIP.map((item) => (
              <div key={item.id} className="space-y-1.5">
                <div className="aspect-square overflow-hidden rounded-xl bg-zinc-900">
                  <ProductArt id={item.art} />
                </div>
                <div className="truncate text-[11px] font-medium text-white/90">
                  {item.label}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Live shared wish row responding to toggles */}
        <div className="rounded-3xl bg-card p-5">
          <div className="flex items-center gap-3.5">
            <div className="h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl bg-zinc-900">
              <ProductArt id="headphones" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span
                  style={{
                    backgroundColor: "#38BDF8",
                    color: getPillTextColor("#38BDF8"),
                  }}
                  className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                >
                  Electronics
                </span>
                {!hidePrices && (
                  <span className="shrink-0 text-sm font-medium tabular-nums text-white">
                    {formatPrice(8990, "INR")}
                  </span>
                )}
              </div>
              <div className="truncate text-sm font-medium text-white">
                Wireless noise-canceling headphones
              </div>
              <div className="truncate text-xs text-zinc-400">
                Over-ear matte black for flights and focus
              </div>
            </div>
          </div>

          {/* Comment preview reacts to Allow commenting */}
          {allowComments && (
            <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-background px-3.5 py-3">
              <MessageSquare
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 text-accent"
              />
              <div className="min-w-0 flex-1 text-xs leading-relaxed">
                <span className="font-semibold text-white">Rohan: </span>
                <span className="text-zinc-300">
                  Do you prefer the matte black or silver finish?
                </span>
              </div>
            </div>
          )}

          {/* Share channel action strip */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyDemo}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-accent px-4 py-2 text-xs font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-hover active:scale-[0.98]"
            >
              {copiedDemo ? (
                <>
                  <Check aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Link copied</span>
                </>
              ) : (
                <>
                  <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Copy share link</span>
                </>
              )}
            </button>
            <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-background px-3.5 py-2 text-xs font-medium text-zinc-300">
              <MessageCircle aria-hidden="true" className="h-3.5 w-3.5" />
              <span>WhatsApp</span>
            </span>
            <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-background px-3.5 py-2 text-xs font-medium text-zinc-300">
              <Mail aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Email</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
