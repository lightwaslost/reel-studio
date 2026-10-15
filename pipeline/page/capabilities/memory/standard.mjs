export const descriptor = {
  id: "standard", slot: "memory", label: "Topics, positions and series",
  setup: "references/onboarding.md#memory",
  paths: [{ id: "default", runner: "script", requires: { bins: [], env: [], mcp: [] },
            cost: { per: "post", usd: 0, note: "free" } }]
};
export async function run() { throw new Error("memory:standard is not implemented in M1"); }
