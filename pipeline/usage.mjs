// Paid-call report: OpenRouter image generations this month, per project, against the budget.
// usage: node pipeline/usage.mjs
import "./lib/util.mjs"; // loads .env
import { imageUsage } from "./lib/media.mjs";

const month = new Date().toISOString().slice(0, 7);
const log = imageUsage().filter((u) => u.at.startsWith(month));
const budget = Number(process.env.OPENROUTER_MONTHLY_BUDGET_USD ?? 5);
const byProject = {};
for (const u of log) {
  const p = (byProject[u.project] ||= { images: 0, cost: 0 });
  p.images++;
  p.cost += u.cost ?? 0;
}
const total = Object.values(byProject).reduce((a, p) => a + p.cost, 0);
console.log(`OpenRouter images, ${month}: ${log.length} calls · $${total.toFixed(3)} of $${budget} budget`);
for (const [k, p] of Object.entries(byProject)) console.log(`  ${k.padEnd(40)} ${String(p.images).padStart(3)} images  $${p.cost.toFixed(3)}`);
