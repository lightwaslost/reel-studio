export const descriptor = {
  id: "heygen", slot: "presenter", label: "HeyGen avatar",
  setup: "references/onboarding.md#heygen",
  paths: [
    { id: "api",  runner: "script",
      requires: { bins: ["heygen"], env: ["HEYGEN_API_KEY", "HEYGEN_AVATAR_ID"], mcp: [] },
      cost: { per: "post", usd: 1.73, note: "≈45 s, Avatar IV, prepaid API wallet" } },
    { id: "plan", runner: "agent",
      requires: { bins: [], env: ["HEYGEN_AVATAR_ID"], mcp: ["heygen"] },
      cost: { per: "post", usd: 0, note: "plan credits; caller-supplied audio unverified" } }
  ]
};
export async function run() { throw new Error("presenter:heygen is not implemented in M1"); }
