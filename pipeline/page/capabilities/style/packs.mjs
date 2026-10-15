export const descriptor = {
  id: "packs", slot: "style", label: "Style packs",
  setup: "references/onboarding.md#packs",
  paths: [{ id: "default", runner: "agent", requires: { bins: [], env: [], mcp: [] },
            cost: { per: "post", usd: 0, note: "free" } }]
};
export async function run() { throw new Error("style:packs is not implemented in M1"); }
