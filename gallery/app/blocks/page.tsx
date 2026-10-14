import type { Metadata } from "next";
import Link from "next/link";
import { VideoLoop } from "@/components/VideoLoop";
import { blockRows, blockPacks } from "@/lib/blocks";

export const metadata: Metadata = {
  title: "Blocks · Reel Styles",
  description: "Every content block — logos, maps, photos, numbers, lists — as each editing style draws it.",
};

export default function BlocksPage() {
  const rows = blockRows();
  return (
    <main className="mx-auto grid max-w-6xl gap-12 px-4 sm:px-6">
      <section className="grid gap-4 pt-6 sm:pt-10">
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-ink-2">{rows.length} blocks · {Object.keys(blockPacks).length} styles</p>
        <h1 className="max-w-3xl font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl">What you say decides the block. The style decides how it looks.</h1>
        <p className="max-w-2xl text-lg text-ink-2">
          Name a company and a logo appears; name countries and a map lights up. Each row is one kind of block, cut from the same 101-second clip in every style that has it.
        </p>
      </section>

      {rows.map((r) => (
        <section key={r.id} id={r.id} className="grid gap-4 border-t border-line pt-6">
          <header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <h2 className="font-display text-2xl font-bold tracking-tight">{r.label}</h2>
            <p className="text-ink-2">Used when {r.when}.</p>
          </header>
          <ul className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
            {r.cells.map((c) => (
              <li key={c.pack} className="w-[150px] shrink-0 snap-start sm:w-[170px]">
                <Link href={`/styles/${c.pack}`} className="group grid gap-2">
                  <div className="overflow-hidden rounded-[18px] border-[4px] border-frame bg-frame transition-transform group-hover:-translate-y-0.5">
                    <div className="aspect-[9/16]">
                      <VideoLoop src={c.video} poster={c.poster} label={`${c.label} — ${r.label}`} />
                    </div>
                  </div>
                  <div className="grid gap-0.5">
                    <span className="text-sm font-semibold">{c.label}</span>
                    <span className="truncate font-mono text-xs text-ink-2" title={c.what}>{c.what} · {c.at.toFixed(1)}s</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
