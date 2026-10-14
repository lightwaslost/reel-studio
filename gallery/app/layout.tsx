import type { Metadata } from "next";
import Link from "next/link";
import { Bricolage_Grotesque, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";

const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"], weight: ["500", "700"] });
const plex = IBM_Plex_Sans({ variable: "--font-plex", subsets: ["latin"], weight: ["400", "500", "600"] });
const plexMono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: "Reel Styles",
  description: "Editing styles for talking-head reels — every style shown on the same raw clip.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${bricolage.variable} ${plex.variable} ${plexMono.variable} antialiased`}>
      <body className="min-h-screen">
        <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-display text-lg font-bold tracking-tight">
            <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-full bg-tally" />
            Reel Styles
          </Link>
          <nav className="flex items-center gap-5 text-sm">
            <Link href="/" className="text-ink-2 hover:text-ink">Styles</Link>
            <Link href="/blocks" className="text-ink-2 hover:text-ink">Blocks</Link>
            <Link href="/library" className="text-ink-2 hover:text-ink">Library</Link>
            <span className="hidden font-mono text-xs text-ink-2 sm:inline">9:16 · 1080×1920 · 30 fps</span>
          </nav>
        </header>
        {children}
        <footer className="mx-auto max-w-6xl px-4 pb-10 pt-16 text-sm text-ink-2 sm:px-6">
          Reference reels belong to their creators and play from their own platforms. Every sample here is our own edit of one raw clip.
        </footer>
      </body>
    </html>
  );
}
