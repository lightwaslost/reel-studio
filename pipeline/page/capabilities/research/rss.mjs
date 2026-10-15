export const descriptor = {
  id: "rss", slot: "research", label: "RSS feeds",
  setup: "references/onboarding.md#rss",
  paths: [{ id: "default", runner: "script", requires: { bins: [], env: [], mcp: [] },
            cost: { per: "run", usd: 0, note: "free" } }]
};
export async function run() { throw new Error("research:rss is not implemented in M1"); }
