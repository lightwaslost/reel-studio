export const descriptor = {
  id: "elevenlabs", slot: "voice", label: "ElevenLabs cloned voice",
  setup: "references/onboarding.md#elevenlabs",
  paths: [{ id: "api", runner: "script", requires: { bins: [], env: ["ELEVENLABS_API_KEY"], mcp: [] },
            cost: { per: "post", usd: 0.10, note: "≈45 s of speech" } }]
};
export async function run() { throw new Error("voice:elevenlabs is not implemented in M1"); }
