// When the matted subject must be on screen: each `embed` title from just before it lands until it has
// blurred away. Shared by matte.mjs (what to matte) and compose.mjs (when to show it).
export function windows(sb, duration) {
  const out = [];
  for (const ch of sb.chapters)
    for (const row of ch.rows)
      if (row.type === "embed") out.push([Math.max(0, row.at - 0.15), Math.min(duration, (row.out ?? ch.end) + 0.45)]);
  return out;
}
