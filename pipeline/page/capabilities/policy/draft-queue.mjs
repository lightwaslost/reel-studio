export const descriptor = {
  id: "draft-queue", slot: "policy", label: "Queue for approval",
  setup: "references/onboarding.md#draft-queue",
  paths: [{ id: "default", runner: "script", requires: { bins: [], env: [], mcp: [] },
            cost: { per: "post", usd: 0, note: "free" } }]
};
export async function run() { throw new Error("policy:draft-queue is not implemented in M1"); }
