export const descriptor = {
  id: "tts", slot: "voice", label: "HeyGen text-to-speech",
  setup: "references/onboarding.md#heygen",
  paths: [
    { id: "api",  runner: "script", requires: { bins: ["heygen"], env: ["HEYGEN_API_KEY"], mcp: [] },
      cost: { per: "post", usd: 0.10, note: "≈45 s take, prepaid API wallet" } },
    { id: "plan", runner: "agent",  requires: { bins: [], env: [], mcp: ["heygen"] },
      cost: { per: "post", usd: 0, note: "plan credits, not the API wallet" } }
  ]
};
export async function run() { throw new Error("voice:tts is not implemented in M1"); }
