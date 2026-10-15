export const descriptor = {
  id: "folder", slot: "publisher", label: "Drop into a folder",
  setup: "references/onboarding.md#folder",
  paths: [{ id: "default", runner: "script", requires: { bins: [], env: [], mcp: [] },
            cost: { per: "post", usd: 0, note: "free" } }]
};
export async function run() { throw new Error("publisher:folder is not implemented in M1"); }
