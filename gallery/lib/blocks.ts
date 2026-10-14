import data from "@/data/blocks.json";

export type BlockDef = { id: string; label: string; when: string };
export type BlockCut = { type: string; what: string; at: number; poster: string; video: string };
export type PackBlocks = { label: string; blocks: Record<string, BlockCut> };

export const blockDefs = data.blocks as BlockDef[];
export const blockPacks = data.packs as Record<string, PackBlocks>;

// Rows for the catalog: every canonical block, with each style that has it (styles in a fixed order).
export function blockRows() {
  const names = Object.keys(blockPacks).sort();
  return blockDefs
    .map((b) => ({ ...b, cells: names.filter((n) => blockPacks[n].blocks[b.id]).map((n) => ({ pack: n, label: blockPacks[n].label, ...blockPacks[n].blocks[b.id] })) }))
    .filter((r) => r.cells.length);
}
export const blocksOf = (pack: string) => blockDefs.filter((b) => blockPacks[pack]?.blocks[b.id]).map((b) => ({ ...b, ...blockPacks[pack].blocks[b.id] }));
