import Link from "next/link";
import { VideoLoop } from "@/components/VideoLoop";
import { DEMOS, demoOf, packs } from "@/lib/packs";

export default function Home() {
  return (
    <main className="mx-auto max-w-6xl px-4 sm:px-6">
      <section className="grid gap-4 pb-10 pt-6 sm:pt-12">
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-ink-2">{packs.length} styles · real reels</p>
        <h1 className="max-w-3xl font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
          Pick how your video is edited before you hit record.
        </h1>
        <p className="max-w-2xl text-lg text-ink-2">
          Each style below is a real talking-head reel edited a different way. Most are {DEMOS["chips-supply-chain"].long}; the newest are {DEMOS["ios-jailbreak"].long}. Watch them side by side and choose the one that fits what you say.
        </p>
      </section>

      <ul className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {packs.map((p, i) => (
          <li key={p.name}>
            <Link href={`/styles/${p.name}`} className="group grid gap-4">
              <div className="overflow-hidden rounded-[26px] border-[6px] border-frame bg-frame shadow-[0_18px_40px_-20px_rgba(0,0,0,0.45)] transition-transform group-hover:-translate-y-1">
                <div className="aspect-[9/16]">
                  <VideoLoop src={p.sample.teaser} poster={p.sample.poster} label={p.label} eager={i < 3} />
                </div>
              </div>
              <div className="grid gap-1.5">
                <h2 className="font-display text-2xl font-bold tracking-tight">{p.label}</h2>
                <p className="font-mono text-xs uppercase tracking-[0.12em] text-ink-2">{demoOf(p).short}</p>
                <p className="text-ink-2">{p.tagline}</p>
                <ul className="flex flex-wrap gap-1.5 pt-1">
                  {p.tags.map((t) => (
                    <li key={t} className="rounded-full border border-line px-2.5 py-0.5 text-xs text-ink-2">{t}</li>
                  ))}
                </ul>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
