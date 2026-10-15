export const descriptor = {
  id: "twitter",
  slot: "research",
  label: "Trending on X",
  setup: "references/onboarding.md#tweetapi",
  paths: [
    { id: "mcp", runner: "agent", requires: { bins: [], env: [], mcp: ["tweetapi"] },
      cost: { per: "run", usd: 0, note: "MCP calls, no per-use charge" } }
  ]
};
export async function run() { throw new Error("research:twitter is not implemented in M1"); }
