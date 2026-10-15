export const descriptor = {
  id: "none", slot: "research", label: "Operator supplies the topic",
  setup: "references/onboarding.md#topic",
  paths: [{ id: "default", runner: "script", requires: { bins: [], env: [], mcp: [] },
            cost: { per: "run", usd: 0, note: "free" } }]
};
export async function run() { throw new Error("research:none is not implemented in M1"); }
