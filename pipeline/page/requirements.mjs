// usage: node pipeline/page/requirements.mjs <handle> [--json]
//
// Resolves a page manifest to the tools, keys and MCP servers it needs, picks the satisfied path per
// capability, and totals cost. MCP legs cannot be checked from node — the agent confirms them and passes
// them in as `mcpConfirmed`; unconfirmed means unmet, exactly like a missing key.
import { execFileSync } from "node:child_process";
import { PAGES, parseArgs } from "../lib/util.mjs";
import { SLOTS, descriptorFor } from "./capabilities/index.mjs";
import { loadPage } from "./capabilities/schema.mjs";

const defaultHasBin = (bin) => {
  try { execFileSync("sh", ["-c", `command -v ${bin}`], { stdio: "ignore" }); return true; }
  catch { return false; }
};

function gapsFor(reqPath, { env, hasBin, mcpConfirmed }) {
  return {
    bins: reqPath.requires.bins.filter((b) => !hasBin(b)),
    env: reqPath.requires.env.filter((e) => !env[e]),
    mcp: reqPath.requires.mcp.filter((m) => !mcpConfirmed.includes(m))
  };
}
const gapCount = (g) => g.bins.length + g.env.length + g.mcp.length;

export function resolveRequirements(page, {
  env = process.env, hasBin = defaultHasBin, mcpConfirmed = []
} = {}) {
  const capabilities = [];

  for (const slot of SLOTS) {
    const cap = page.capabilities[slot];
    const d = descriptorFor(slot, cap.kind);
    const scored = d.paths.map((p) => ({ p, gaps: gapsFor(p, { env, hasBin, mcpConfirmed }) }));
    // Prefer a satisfied path; among satisfied, the cheapest. Otherwise report the first path's gaps,
    // because that is the one the descriptor lists as primary.
    const satisfied = scored.filter((s) => gapCount(s.gaps) === 0)
                            .sort((a, b) => (a.p.cost.usd ?? 0) - (b.p.cost.usd ?? 0));
    const chosen = satisfied[0] ?? scored[0];

    capabilities.push({
      slot, kind: cap.kind, label: d.label,
      path: chosen.p.id, runner: chosen.p.runner, cost: chosen.p.cost,
      met: gapCount(chosen.gaps) === 0,
      missing: chosen.gaps,
      agentChecked: chosen.p.requires.mcp,
      setup: d.setup
    });
  }

  const sum = (per) => capabilities
    .filter((c) => c.cost.per === per)
    .reduce((n, c) => n + (c.cost.usd ?? 0), 0);

  return {
    handle: page.handle,
    ready: capabilities.every((c) => c.met),
    capabilities,
    costPerPost: Math.round(sum("post") * 100) / 100,
    costPerRun: Math.round(sum("run") * 100) / 100,
    missing: capabilities.filter((c) => !c.met)
      .map((c) => ({ slot: c.slot, kind: c.kind, ...c.missing, setup: c.setup }))
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs();
  const handle = args._[0];
  if (!handle) { console.error("usage: requirements.mjs <handle> [--json]"); process.exit(1); }
  const r = resolveRequirements(loadPage(handle, PAGES));
  if (args.json) { console.log(JSON.stringify(r, null, 2)); process.exit(r.ready ? 0 : 1); }
  console.log(`${r.handle}: ${r.ready ? "ready" : "not ready"}  ·  $${r.costPerPost}/post`);
  for (const c of r.capabilities) {
    const gaps = [...c.missing.bins, ...c.missing.env, ...c.missing.mcp];
    console.log(`  ${c.met ? "✓" : "✗"} ${c.slot.padEnd(10)} ${c.kind} (${c.path}, ${c.runner})` +
                (gaps.length ? `  needs ${gaps.join(", ")}` : ""));
  }
  process.exit(r.ready ? 0 : 1);
}
