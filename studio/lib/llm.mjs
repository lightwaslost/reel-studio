// Models by role, all through OpenRouter. Override with CHAT_MODEL / EDIT_MODEL / STORYBOARD_MODEL.
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import "../../pipeline/lib/util.mjs"; // loads the repo .env

const DEFAULTS = { chat: "anthropic/claude-sonnet-5.5", edit: "anthropic/claude-sonnet-5.5", storyboard: "anthropic/claude-opus-5.5" };
const ENV = { chat: "CHAT_MODEL", edit: "EDIT_MODEL", storyboard: "STORYBOARD_MODEL" };
let provider;

export function model(role) {
  provider ||= createOpenRouter({ apiKey: process.env.OPENROUTER_API_KEY });
  return provider(process.env[ENV[role]] || DEFAULTS[role]);
}
