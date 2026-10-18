import data from "@/data/packs.json";

export type Reference = { creator: string; platform: "youtube" | "x" | "instagram" | "tiktok" | "pinterest"; id?: string; url?: string; title?: string };
export type Pack = {
  name: string;
  label: string;
  summary: string;
  tagline: string;
  bestFor: string[];
  tags: string[];
  references: Reference[];
  components: string[];
  pacing: { eventsPer10s?: number[]; hookFullFaceMax?: number; maxRowsPerChapter?: number };
  soundNotes: string;
  jumpCuts: string;
  demo?: string;
  sample: { video: string; teaser: string; poster: string; duration: number; sizeMB: number };
};

export const packs = data.packs as Pack[];
export const demo = data.demo;
export const getPack = (name: string) => packs.find((p) => p.name === name);

// The demo reels styles are shown on. Most styles share the chips clip, so they compare like for like.
export const DEMOS: Record<string, { short: string; long: string }> = {
  "chips-supply-chain": { short: "Chip supply chain · 101 s", long: "the 101-second talking-head clip about the chip supply chain" },
  "ios-jailbreak": { short: "iPhone hack · 43 s", long: "a 43-second avatar reel about a hacked iPhone" },
};
export const demoOf = (p: Pack) => DEMOS[p.demo || demo] || { short: p.demo || demo, long: p.demo || demo };

export const PLATFORM_NAMES: Record<Reference["platform"], string> = { youtube: "YouTube", x: "X", instagram: "Instagram", tiktok: "TikTok", pinterest: "Pinterest" };

export function referenceUrl(r: Reference) {
  if (r.url) return r.url;
  if (r.platform === "youtube" && r.id) return `https://www.youtube.com/shorts/${r.id}`;
  return "#";
}

// Plain-language names for component ids shown on the style page.
export const COMPONENT_NAMES: Record<string, string> = {
  title: "Section headline", pills: "Big-number pills", ledger: "Labelled status rows", logos: "Company logo cards",
  bars: "Bar chart", map: "Animated map", countUp: "Counting hero number", callout: "Punchline sticker",
  steps: "Process chain", image: "Story still",
};
