// Storyboard times follow the speech: every timed object stores an anchor word (source index `w`) and an
// offset, so after the rough cut changes, at = onset(w) + off on the new cut timeline.
export const r3 = (n) => Math.round(n * 1000) / 1000;

// Every array-of-objects field on a row is a timed sub-list (same rule as pipeline/build.mjs).
export function subLists(row) {
  return Object.keys(row).filter((k) => Array.isArray(row[k]) && row[k].length && typeof row[k][0] === "object" && !Array.isArray(row[k][0]));
}

// Yields [object, containerArray] for every addressable object, assigning missing ids on the way.
export function* walk(sb) {
  for (const [c, ch] of (sb.chapters || []).entries()) {
    ch.id ||= `ch${c + 1}`;
    for (const [r, row] of ch.rows.entries()) {
      row.id ||= `${ch.id}-r${r + 1}`;
      yield [row, ch.rows];
      for (const key of subLists(row))
        for (const [k, it] of row[key].entries()) {
          it.id ||= `${row.id}-${k + 1}`;
          yield [it, row[key]];
        }
    }
  }
  for (const [k, a] of (sb.actions || []).entries()) yield [((a.id ||= `act-${k + 1}`), a), sb.actions];
  for (const [k, s] of (sb.audio?.sfx || []).entries()) yield [((s.id ||= `sfx-${k + 1}`), s), sb.audio.sfx];
  for (const [k, c] of (sb.camera || []).entries()) yield [((c.id ||= `cam-${k + 1}`), c), sb.camera];
}

export function anchor(t, words) {
  let best = words[0];
  for (const w of words) {
    if (w.start <= t + 1e-6) best = w;
    else break;
  }
  return { w: best.src, off: r3(t - best.start) };
}

export function onset(w, words) {
  const hit = words.find((x) => x.src >= w);
  return hit ? hit.start : words.at(-1).end;
}

export function backfill(sb, words) {
  for (const ch of sb.chapters || []) if (ch.w === undefined) Object.assign(ch, anchor(ch.start, words));
  for (const [o] of walk(sb)) if (o.at !== undefined && o.w === undefined) Object.assign(o, anchor(o.at, words));
  return sb;
}

export function remap(sb, words, cutDuration) {
  backfill(sb, words); // objects added without anchors get one before moving
  for (const [o] of walk(sb)) {
    if (o.at === undefined) continue;
    const at = r3(Math.max(0, onset(o.w, words) + o.off));
    if (o.out !== undefined) o.out = r3(o.out + (at - o.at));
    o.at = at;
  }
  const chs = sb.chapters || [];
  chs.forEach((ch, k) => (ch.start = k === 0 ? 0 : r3(Math.max(0, onset(ch.w, words) + ch.off))));
  chs.forEach((ch, k) => (ch.end = k < chs.length - 1 ? chs[k + 1].start : r3(cutDuration)));
  return sb;
}
