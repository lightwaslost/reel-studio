// Canonical content blocks: WHAT a beat shows, independent of the style pack that draws it. Every pack's
// component types map onto these, so storyboards can be written once per reel and the gallery can compare
// styles block by block. A style is a skin over these blocks, never a replacement for them.
export const BLOCKS = [
  { id: "logos", label: "Logos", when: "a company, product or tool is named", types: ["logos", "item"] },
  { id: "map", label: "Map", when: "countries or places are named", types: ["map"] },
  { id: "photo", label: "Photo / B-roll", when: "a thing you can picture: a machine, a place, a product", types: ["image", "meme"] },
  { id: "number", label: "Big number", when: "the speaker says a figure", types: ["stat", "countUp", "pills", "levelup"] },
  { id: "chart", label: "Chart", when: "figures compared side by side", types: ["bars", "metricBars"] },
  { id: "list", label: "List", when: "the speaker walks through items", types: ["checklist", "ledger", "priceList", "stack", "quest"] },
  { id: "chain", label: "Chain / process", when: "steps or linked parts", types: ["chain", "steps", "fan"] },
  { id: "headline", label: "Headline", when: "the chapter's claim in a few words", types: ["title", "heading", "headline", "paperTitle", "titleChip", "kineticType", "serif", "say", "embed", "series", "scene"] },
  { id: "quote", label: "Quote / clipping", when: "the speaker's own sentence, highlighted", types: ["clipping", "highlight"] },
  { id: "stamp", label: "Stamp / callout", when: "a short verdict or label", types: ["stamp", "callout", "tag", "chips"] },
  { id: "compare", label: "Compare", when: "two to four peers or overlaps", types: ["boxes", "venn"] },
  { id: "icons", label: "Icons", when: "abstract nouns with no logo or photo", types: ["icons", "iconTiles"] },
  { id: "ui", label: "UI / terminal", when: "software, code, an app screen", types: ["code", "terminal", "inspector", "dialog"] },
  { id: "board", label: "Evidence board", when: "a story whose clues build up: an investigation, a leak, a case", types: ["board"] },
  { id: "chat", label: "Chat window", when: "someone asked an AI or sent a message — the exact prompt", types: ["chat"] },
  { id: "cctv", label: "CCTV / surveillance", when: "camera footage, security, someone was watched", types: ["cctv"] },
  { id: "price", label: "Price tag", when: "what something costs, said as a price", types: ["pricetag"] },
  { id: "timeline", label: "Timeline", when: "dated events in order", types: ["timeline"] },
  { id: "clip", label: "Footage print", when: "real footage of what's described: a demo, a stage, a screen recording", types: ["clip"] },
  { id: "prints", label: "Screenshot prints", when: "one to three screens or frames shown side by side, ticked or crossed", types: ["prints"] },
  { id: "poweroff", label: "Phone screen", when: "a phone action the speaker describes: slide to power off, a restart", types: ["poweroff"] },
  { id: "browser", label: "Website", when: "a website or download page, e.g. a scam page to avoid", types: ["browser"] },
  { id: "cta", label: "Call to action", when: "comment / follow / DM ending", types: ["comment", "commentCta", "end", "cta", "report"] },
];

const BY_TYPE = new Map(BLOCKS.flatMap((b) => b.types.map((t) => [t, b.id])));
export const blockOf = (type) => BY_TYPE.get(type) || null;
