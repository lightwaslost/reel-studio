import data from "@/data/library.json";

export type Asset = {
  id: string;
  kind: string;
  tags: string[];
  w: number;
  h: number;
  alpha: boolean;
  bw: boolean;
  rating: number;
  licence: string;
  source: string | null;
  thumb: string;
  video: string | null;
};

export const assets = data.items as Asset[];
export const KINDS = [
  { id: "background", label: "Backgrounds", note: "full-frame paper, grids, newsprint" },
  { id: "texture", label: "Textures", note: "grain, dust, tape, torn edges, halftone" },
  { id: "object", label: "Objects", note: "photo cut-outs for the nouns you say" },
  { id: "hand", label: "Hands", note: "cut-out hands that perform the verbs" },
  { id: "figure", label: "Figures", note: "vintage people, heads, eyes, mouths" },
  { id: "shape", label: "Shapes", note: "starbursts, arrows, scribbles, stickers" },
  { id: "clip", label: "Clips", note: "green-screen footage, keyed to alpha" },
] as const;
