import data from "@/data/packs.json";

export type Reference = { creator: string; platform: "youtube" | "x" | "instagram" | "tiktok"; id?: string; url?: string; title?: string };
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
  sample: { video: string; teaser: string; poster: string; duration: number; sizeMB: number };
};

export const packs = data.packs as Pack[];
export const demo = data.demo;
export const getPack = (name: string) => packs.find((p) => p.name === name);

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
