export const descriptor = {
  id: "none", slot: "presenter", label: "Faceless",
  setup: "references/onboarding.md#faceless",
  requiresFacelessPacks: true,          // read by schema.mjs for the cross-slot rule
  paths: [{ id: "default", runner: "script", requires: { bins: [], env: [], mcp: [] },
            cost: { per: "post", usd: 0, note: "no presenter render" } }]
};
export async function run() { throw new Error("presenter:none is not implemented in M1"); }
