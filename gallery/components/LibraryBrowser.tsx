"use client";

import { useMemo, useState } from "react";
import type { Asset } from "@/lib/library";

type Kind = { id: string; label: string; note: string; count: number };
const PAGE = 120;

// Kind tabs, a tag search and a B&W filter over the library. Images load lazily; clips play on hover.
export function LibraryBrowser({ assets, kinds }: { assets: Asset[]; kinds: Kind[] }) {
  const [kind, setKind] = useState(kinds.find((k) => k.count)?.id ?? kinds[0].id);
  const [q, setQ] = useState("");
  const [bw, setBw] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = useMemo(
    () => assets.filter((a) => a.kind === kind && (!bw || a.bw) && words.every((w) => a.tags.some((t) => t.startsWith(w)))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [assets, kind, bw, q],
  );
  const current = kinds.find((k) => k.id === kind)!;
  const tall = kind === "background";

  return (
    <section className="grid gap-5">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Asset kind">
        {kinds.map((k) => (
          <button
            key={k.id}
            role="tab"
            aria-selected={k.id === kind}
            onClick={() => { setKind(k.id); setShown(PAGE); }}
            className={`rounded-full border px-3.5 py-1.5 text-sm transition-colors ${k.id === kind ? "border-ink bg-ink text-ground" : "border-line text-ink-2 hover:text-ink"}`}
          >
            {k.label} <span className="font-mono text-xs opacity-70">{k.count}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={q}
          onChange={(e) => { setQ(e.target.value); setShown(PAGE); }}
          placeholder={`Search ${current.label.toLowerCase()} by tag — e.g. ${kind === "hand" ? "point, fist" : kind === "object" ? "vintage, money" : "grid, kraft"}`}
          className="w-full max-w-md rounded-xl border border-line bg-sheet px-3.5 py-2 text-sm outline-none focus:border-ink"
        />
        <label className="flex items-center gap-2 text-sm text-ink-2">
          <input type="checkbox" checked={bw} onChange={(e) => setBw(e.target.checked)} /> black &amp; white only
        </label>
        <span className="font-mono text-xs text-ink-2">{list.length} shown · {current.note}</span>
      </div>
      <ul className={`grid gap-3 ${tall ? "grid-cols-3 sm:grid-cols-5 lg:grid-cols-8" : "grid-cols-2 sm:grid-cols-4 lg:grid-cols-6"}`}>
        {list.slice(0, shown).map((a) => (
          <li key={a.id} className="min-w-0">
            <Tile a={a} tall={tall} />
          </li>
        ))}
      </ul>
      {shown < list.length && (
        <button onClick={() => setShown((s) => s + PAGE)} className="justify-self-center rounded-full border border-line px-4 py-2 text-sm hover:border-ink">
          Show more ({list.length - shown} left)
        </button>
      )}
    </section>
  );
}

function Tile({ a, tall }: { a: Asset; tall: boolean }) {
  const [play, setPlay] = useState(false);
  return (
    <figure className="group grid min-w-0 gap-1.5" onMouseEnter={() => setPlay(true)} onMouseLeave={() => setPlay(false)}>
      <div className={`checker relative overflow-hidden rounded-xl border border-line ${tall ? "aspect-[9/16]" : "aspect-square"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={a.thumb} alt={a.tags.slice(0, 4).join(" ")} loading="lazy" decoding="async" className={`absolute inset-0 h-full w-full ${tall ? "object-cover" : "object-contain p-2"}`} />
        {play && a.video && <video src={a.video} autoPlay muted loop playsInline className="absolute inset-0 h-full w-full object-contain p-2" />}
        {a.rating > 0 && <span className="absolute left-1.5 top-1.5 rounded-full bg-tally px-1.5 text-[10px] font-semibold text-white">★ pick</span>}
        {a.video && <span className="absolute right-1.5 top-1.5 rounded-full bg-black/60 px-1.5 text-[10px] text-white">▶ clip</span>}
      </div>
      <figcaption className="grid">
        <span className="truncate text-xs" title={a.tags.join(" ")}>{a.tags.slice(0, 4).join(" · ") || "—"}</span>
        <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 font-mono text-[10px] text-ink-2">
          {a.w}×{a.h}
          {a.bw && <span>· b&amp;w</span>}
          {a.source ? <a href={a.source} target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">· {a.licence}</a> : <span>· {a.licence}</span>}
        </span>
      </figcaption>
    </figure>
  );
}
