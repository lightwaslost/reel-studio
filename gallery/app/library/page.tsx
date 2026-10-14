import type { Metadata } from "next";
import { LibraryBrowser } from "@/components/LibraryBrowser";
import { KINDS, assets } from "@/lib/library";

export const metadata: Metadata = {
  title: "Asset library · Reel Styles",
  description: "Backgrounds, textures, cut-out objects, hands, shapes and keyed clips the collage styles build reels from.",
  robots: { index: false, follow: false },
};

export default function LibraryPage() {
  const counts = Object.fromEntries(KINDS.map((k) => [k.id, assets.filter((a) => a.kind === k.id).length]));
  return (
    <main className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6">
      <section className="grid gap-4 pt-6 sm:pt-10">
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-ink-2">{assets.length} assets · {KINDS.length} kinds</p>
        <h1 className="max-w-3xl font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl">The parts box the collage styles cut from.</h1>
        <p className="max-w-2xl text-lg text-ink-2">
          When a sentence names a thing, the edit asks this library for it: the noun becomes an object, the verb becomes a hand. Anything missing is generated, cut out and added here.
        </p>
      </section>
      <LibraryBrowser assets={assets} kinds={KINDS.map((k) => ({ ...k, count: counts[k.id] }))} />
      <p className="text-sm text-ink-2">Assets marked “unverified” were collected from Pinterest for drafts; their owners are unknown. Check the source before publishing an edit that uses one.</p>
    </main>
  );
}
