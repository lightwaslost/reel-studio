import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SamplePlayer, VideoLoop } from "@/components/VideoLoop";
import { COMPONENT_NAMES, PLATFORM_NAMES, demoOf, getPack, packs, referenceUrl } from "@/lib/packs";
import { blocksOf } from "@/lib/blocks";

export function generateStaticParams() {
  return packs.map((p) => ({ name: p.name }));
}

export async function generateMetadata({ params }: PageProps<"/styles/[name]">): Promise<Metadata> {
  const { name } = await params;
  const p = getPack(name);
  return p ? { title: `${p.label} · Reel Styles`, description: p.tagline } : {};
}

export default async function StylePage({ params }: PageProps<"/styles/[name]">) {
  const { name } = await params;
  const p = getPack(name);
  if (!p) notFound();
  const [lo, hi] = p.pacing.eventsPer10s || [];
  const facts = [
    { k: "Sample", v: demoOf(p).long },
    lo !== undefined && { k: "Graphics", v: `${lo}–${hi} new elements every 10 seconds` },
    p.pacing.hookFullFaceMax && { k: "Hook", v: `Full-screen face for the first ${p.pacing.hookFullFaceMax}s` },
    p.jumpCuts && { k: "Jump cuts", v: p.jumpCuts },
    p.soundNotes && { k: "Sound", v: p.soundNotes },
    { k: "Captions", v: "In their own band: never over the face or any graphic" },
  ].filter(Boolean) as { k: string; v: string }[];
  const blocks = blocksOf(p.name);
  const youtube = p.references.filter((r) => r.platform === "youtube" && r.id);
  const others = p.references.filter((r) => !(r.platform === "youtube" && r.id));

  return (
    <main className="mx-auto grid max-w-6xl gap-14 px-4 sm:px-6">
      <Link href="/" className="pt-2 text-sm text-ink-2 hover:text-ink">← All styles</Link>

      <section className="grid items-start gap-10 md:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        <div className="mx-auto w-full max-w-[360px] rounded-[28px] border-[6px] border-frame bg-frame">
          <SamplePlayer src={p.sample.video} poster={p.sample.poster} label={p.label} />
        </div>
        <div className="grid gap-6">
          <div className="grid gap-3">
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-ink-2">Style · {p.name}</p>
            <h1 className="font-display text-4xl font-bold leading-tight tracking-tight sm:text-5xl">{p.label}</h1>
            <p className="max-w-[60ch] text-lg">{p.tagline}</p>
            <p className="max-w-[65ch] text-ink-2">{p.summary}</p>
          </div>

          {p.bestFor.length > 0 && (
            <div className="grid gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-2">Best for</h2>
              <ul className="flex flex-wrap gap-2">
                {p.bestFor.map((b) => (
                  <li key={b} className="rounded-lg bg-sheet px-3 py-1.5 text-sm">{b}</li>
                ))}
              </ul>
            </div>
          )}

          <dl className="grid divide-y divide-line overflow-hidden rounded-2xl border border-line bg-sheet">
            {facts.map((f) => (
              <div key={f.k} className="grid gap-1 px-4 py-3 sm:grid-cols-[120px_minmax(0,1fr)] sm:gap-4">
                <dt className="text-sm font-semibold">{f.k}</dt>
                <dd className="text-sm text-ink-2">{f.v.charAt(0).toUpperCase() + f.v.slice(1)}</dd>
              </div>
            ))}
          </dl>

          <div className="grid gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-2">On-screen pieces</h2>
            <ul className="flex flex-wrap gap-2">
              {p.components.map((c) => (
                <li key={c} className="rounded-full border border-line px-3 py-1 text-sm">{COMPONENT_NAMES[c] || c}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {blocks.length > 0 && (
        <section className="grid gap-5">
          <div className="grid gap-1">
            <h2 className="font-display text-2xl font-bold tracking-tight">Blocks in this style</h2>
            <p className="text-ink-2">Each kind of on-screen block as this style draws it, cut from its demo reels. <Link href="/blocks" className="underline underline-offset-4 hover:text-ink">Compare every style →</Link></p>
          </div>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
            {blocks.map((b) => (
              <li key={b.id} className="grid gap-2">
                <Link href={`/blocks#${b.id}`} className="overflow-hidden rounded-[18px] border-[4px] border-frame bg-frame">
                  <div className="aspect-[9/16]"><VideoLoop src={b.video} poster={b.poster} label={`${p.label} — ${b.label}`} /></div>
                </Link>
                <div className="grid gap-0.5">
                  <span className="text-sm font-semibold">{b.label}</span>
                  <span className="truncate font-mono text-xs text-ink-2" title={b.what}>{b.what}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {p.references.length > 0 && (
        <section className="grid gap-5">
          <div className="grid gap-1">
            <h2 className="font-display text-2xl font-bold tracking-tight">Inspired by</h2>
            <p className="text-ink-2">The originals this style was studied from, playing from their own channels.</p>
          </div>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {youtube.map((r) => (
              <li key={r.id} className="grid gap-2">
                <div className="overflow-hidden rounded-2xl bg-frame">
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${r.id}`}
                    title={`${r.creator}: ${r.title || "reference reel"}`}
                    loading="lazy"
                    allow="encrypted-media; picture-in-picture"
                    allowFullScreen
                    className="block aspect-[9/16] w-full"
                  />
                </div>
                <p className="text-sm"><span className="font-semibold">{r.creator}</span>{r.title ? ` · ${r.title}` : ""}</p>
              </li>
            ))}
            {others.map((r) => (
              <li key={referenceUrl(r)} className="grid content-start gap-2">
                <a href={referenceUrl(r)} target="_blank" rel="noopener noreferrer" className="grid aspect-[9/16] place-items-center rounded-2xl border border-line bg-sheet p-4 text-center text-sm hover:border-ink-2">
                  Watch on {PLATFORM_NAMES[r.platform] || r.platform} ↗
                </a>
                <p className="text-sm"><span className="font-semibold">{r.creator}</span>{r.title ? ` · ${r.title}` : ""}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
