// Creator interview questions for G1. Quick = the 4 that change the edit most; deep adds the rest.
import fs from "node:fs";
import path from "node:path";
import { PACKS, readJson } from "../lib/util.mjs";

export function interview(state, brand) {
  const packs = fs
    .readdirSync(PACKS)
    .filter((p) => fs.existsSync(path.join(PACKS, p, "pack.json")))
    .map((p) => readJson(path.join(PACKS, p, "pack.json")));

  const quick = [
    {
      id: "targetLength",
      label: "How long should the reel be?",
      help: "The rough cut trims toward this. If it can't fit without losing content, Claude will suggest what to cut.",
      options: [
        { value: "keep", label: "Keep it all, just tighter" },
        { value: "60", label: "60 seconds or less" },
        { value: "90", label: "90 seconds or less" },
        { value: "30", label: "30 seconds or less" },
      ],
    },
    {
      id: "pack",
      label: "Which editing style?",
      options: packs.map((p) => ({ value: p.name, label: `${p.label} (like ${p.reference.replace(/\s*\(.*\)$/, "")})` })),
    },
    {
      id: "graphicsMode",
      label: "How should the graphics be made?",
      help: "Library uses tested components and looks consistent. Freeform lets Claude design one-off moments from your script.",
      options: [
        { value: "mixed", label: "Mixed (recommended)" },
        { value: "library", label: "Library only" },
        { value: "freeform", label: "Freeform" },
      ],
    },
    {
      id: "enrich",
      label: "Can Claude add researched facts to the graphics?",
      help: "For example a market-share number next to a company you mention. Every added fact shows its source on the storyboard for you to approve.",
      options: [
        { value: "no", label: "No, only what I said" },
        { value: "yes", label: "Yes, with sources" },
      ],
    },
  ];

  const deep = [
    {
      id: "energy",
      label: "Energy",
      options: [
        { value: "calm", label: "Calm, let it breathe" },
        { value: "balanced", label: "Balanced" },
        { value: "high", label: "High, something new every second" },
      ],
    },
    {
      id: "hook",
      label: "Opening shot",
      options: [
        { value: "fullface", label: "Full-screen face on the first line" },
        { value: "graphic", label: "Open on a graphic" },
      ],
    },
    { id: "ctaKeyword", label: "Comment keyword for the call to action", type: "text", placeholder: "e.g. CHIPS" },
    {
      id: "music",
      label: "Music",
      options: [
        { value: "none", label: "None" },
        { value: "ambient", label: "Quiet ambient bed" },
        { value: "upbeat", label: "Upbeat" },
      ],
    },
    {
      id: "emphasis",
      label: "Words to highlight in captions",
      type: "text",
      placeholder: "Comma-separated, e.g. ASML, TSMC, choke point",
    },
    { id: "mustShow", label: "Anything that must appear on screen?", type: "longtext", placeholder: "A number, a logo, a chart…" },
    { id: "avoid", label: "Anything to avoid?", type: "longtext", placeholder: "Colours, words, sounds…" },
  ];

  const defaults = {
    targetLength: state.targetLength ? String(state.targetLength) : "keep",
    pack: state.pack || brand.defaultPack,
    graphicsMode: state.graphicsMode || "mixed",
    enrich: state.enrich ? "yes" : "no",
    energy: "balanced",
    hook: "fullface",
    music: "none",
  };
  // G0 already chose the style: don't ask again.
  const picked = state.direction?.pick;
  return { quick: picked ? quick.filter((q) => q.id !== "pack") : quick, deep, defaults };
}
