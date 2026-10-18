// collage-camera: the camera plan. Every chapter that shows graphics gets a CELL on one big table (a 1080 × 1920
// "screen" of world space, cells a stride apart); the camera travels from cell to cell instead of flipping cards.
// Pure function of the storyboard, used by compose.mjs (→ window.REEL.cam, evaluated by engine/01-cam.js) and by
// tools/cam-sfx.mjs (whooshes on the moves), so picture and sound share one plan.
//
// Storyboard keys (all optional — defaults rotate so no two consecutive moves are the same kind):
//   chapter.cam = { move: pan | whip | pull | dive | cut | stay, dir: right | left | down | up | down-right | …,
//                   target: "<row id in the chapter before>" | rect: [x, y, w, h] (dive), rest: true, hold: push | drift | pullout | still }
//   chapter.surface = grid | black | kraft | news | yellow   (the sheet the cell sits on; bg: "black" → black)
//   clip row .big = true | { at, dur }   (the camera dives into the footage until it fills the frame, then pulls back)
// A chapter with no rows inside an evidence board's span stays on the board's cell (the board frames itself).

export const STRIDE = { x: 1200, y: 2080 };
const C = { x: 540, y: 960 };
const DIRS = { right: [1, 0], left: [-1, 0], down: [0, 1], up: [0, -1], "down-right": [1, 1], "up-right": [1, -1], "down-left": [-1, 1], "up-left": [-1, -1] };
const AUTO_DIR = ["right", "down", "left", "down", "right", "right", "up", "right", "down", "down-left"];
const AUTO_MOVE = ["pan", "whip", "pan", "pull", "whip", "cut", "pan", "whip"];
// lead = how long before the chapter's first word the move starts; dur = its length (s)
const TIMING = { pan: [0.18, 0.62], whip: [0.1, 0.34], pull: [0.4, 1.2], dive: [0.5, 0.5], cut: [0, 0], stay: [0, 0] };
const LAND = 0.45;          // after a dive cuts into the next cell, the camera settles from 1.4× over this long
const NO_CELL = new Set(["face", "close", "phone"]);
const r3 = (x) => Math.round(x * 1000) / 1000;

// the state that frames a cell at zoom z with `focus` (cell coords) held where it sits at zoom 1
export function frame(cell, z = 1, focus = C) {
  return { cx: r3(cell.x + focus.x - (focus.x - C.x) / z), cy: r3(cell.y + focus.y - (focus.y - C.y) / z), z: r3(z), r: 0 };
}
// the state that fills the screen with rect {x, y, w, h} (world coords)
const cover = (R, k = 1.03) => ({ cx: r3(R.x + R.w / 2), cy: r3(R.y + R.h / 2), z: r3(Math.max(1080 / R.w, 1920 / R.h) * k), r: 0 });

// footage rect of a clip row in its zone — the same arithmetic as gcClip (engine/40-setpieces.js)
export function clipRect(row, z) {
  const ar = row.fw / row.fh, maxH = z.h * 0.9 - (row.label ? 80 : 0);
  let w = z.w * (row.w ?? 0.9), h = w / ar;
  if (h > maxH) { h = maxH; w = h * ar; }
  const cx = z.x + z.w / 2, cy = z.y + z.h / 2 - (row.label ? 34 : 0);
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}
// a dive target in its zone: clips exactly, anything else ≈ the middle of the zone
function targetRect(row, z) {
  if (row?.type === "clip" && row.fw) return clipRect(row, z);
  const w = z.w * 0.5, h = Math.min(z.h * 0.5, w * 1.3);
  return { x: z.x + (z.w - w) / 2, y: z.y + (z.h - h) / 2, w, h };
}

export function planCamera(sb, D, layoutAt, geometry) {
  const chs = [...sb.chapters].sort((a, b) => a.start - b.start);
  const zoneOf = (lay) => geometry[lay]?.zone || geometry.full?.zone || { x: 60, y: 220, w: 880, h: 1070 };
  const focusOf = (lay) => { const z = zoneOf(lay); return { x: z.x + z.w / 2, y: z.y + z.h / 2 }; };
  const boards = chs.flatMap((ch) => ch.rows.filter((r) => r.type === "board").map((r) => ({ ch: ch.id, start: r.start ?? ch.start, until: r.until ?? ch.end })));

  // ---- cells: a walk across the table
  const cells = [], occ = new Set(), visits = [];
  let gx = 0, gy = 0, ai = 0;
  for (const ch of chs) {
    const lay = ch.layout || layoutAt(ch.start + 0.01);
    if (NO_CELL.has(lay)) continue;
    const cam = ch.cam || {};
    const inBoard = !ch.rows.length && boards.some((b) => ch.start >= b.start - 0.01 && ch.start < b.until);
    if (cells.length && cam.cell !== "new" && (cam.move === "stay" || cam.cell === "same" || inBoard)) {
      visits.push({ ch, lay, cell: cells.length - 1, same: true });
      continue;
    }
    if (cells.length) {
      const order = [cam.dir, ...AUTO_DIR.slice(ai), ...AUTO_DIR.slice(0, ai)].filter(Boolean);
      let ok = false;
      for (const d of order) {
        const [dx, dy] = DIRS[d] || [1, 0];
        if (!occ.has(`${gx + dx},${gy + dy}`)) { gx += dx; gy += dy; ok = true; if (d !== cam.dir) ai = (AUTO_DIR.indexOf(d) + 1) % AUTO_DIR.length; break; }
      }
      if (!ok) gy += 2;
    }
    occ.add(`${gx},${gy}`);
    cells.push({ x: gx * STRIDE.x, y: gy * STRIDE.y, gx, gy, ch: ch.id, surface: ch.surface || (ch.bg === "black" ? "black" : null) });
    visits.push({ ch, lay, cell: cells.length - 1, same: false });
  }
  if (!cells.length) cells.push({ x: 0, y: 0, gx: 0, gy: 0, ch: null, surface: null });

  // ---- moves into each new cell
  const moves = [];
  let prevKind = null, lastPull = -99;
  for (const [i, v] of visits.entries()) {
    if (i === 0 || v.same) continue;
    const cam = v.ch.cam || {}, prevV = visits[i - 1], s = v.ch.start;
    let kind = cam.move;
    if (!kind) {
      for (let k = 0; k < AUTO_MOVE.length; k++) {
        const cand = AUTO_MOVE[(moves.length + k) % AUTO_MOVE.length];
        if (cand === prevKind) continue;
        if (cand === "pull" && (s - lastPull < 9 || cells.length < 3 || v.ch.end - s < 1.6)) continue;
        kind = cand; break;
      }
    }
    if (kind === "pull") lastPull = s;
    const [lead, dur] = TIMING[kind] || TIMING.pan;
    const mv = { kind, at: s, t0: s - lead, t1: s - lead + dur, from: prevV.cell, to: v.cell, lay: v.lay, ch: v.ch.id };
    if (kind === "dive") {
      const pch = prevV.ch, row = pch.rows.find((r) => r.id === cam.target) || pch.rows.find((r) => r.type === "clip") || pch.rows[0];
      const R = cam.rect ? { x: cam.rect[0], y: cam.rect[1], w: cam.rect[2], h: cam.rect[3] } : targetRect(row, zoneOf(prevV.lay));
      const pc = cells[prevV.cell];
      mv.rect = { x: pc.x + R.x, y: pc.y + R.y, w: R.w, h: R.h };
      mv.t1 = s; mv.land = s + LAND;
    }
    moves.push(mv);
    prevKind = kind;
  }
  // moves never overlap: a move starts at least 0.3 s after the one before ends
  for (let i = 1; i < moves.length; i++) {
    const p = moves[i - 1], m = moves[i], pEnd = p.land ?? p.t1;
    if (m.t0 < pEnd + 0.3) { const sh = pEnd + 0.3 - m.t0; m.t0 += sh; if (m.kind !== "dive") m.t1 = Math.max(m.t0 + 0.2, m.t1); }
  }

  // ---- holds between moves, and the segments the browser evaluates
  const segs = [];
  const focusFor = (v) => focusOf(v.lay);
  let state = frame(cells[0], 0.95, focusFor(visits[0] || { lay: "full" }));
  let t = 0, cellNow = 0, lastRest = 0, holdN = 0, lastLay = visits[0]?.lay || "full";
  const restSpans = [];
  const holdTo = (tEnd, cell, lay, cam = {}) => {
    const dur = tEnd - t; if (dur <= 0.01) return;
    const f = focusOf(lay), still = frame(cells[cell], 1, f);
    const rest = cam.rest || cam.hold === "still" || (t - lastRest >= 7 && dur >= 1.4 && cam.hold == null);
    if (rest) {
      // settle onto the designed framing, then hold dead still (pack-authoring: rests are still)
      const tS = Math.min(tEnd, t + 0.35);
      segs.push({ t0: r3(t), t1: r3(tS), A: state, B: still, curve: "cubicOut" });
      segs.push({ t0: r3(tS), t1: r3(tEnd), A: still, B: still, curve: "linear", hold: "rest" });
      restSpans.push([r3(tS), r3(tEnd)]); lastRest = tEnd; state = still; t = tEnd; return;
    }
    const kind = cam.hold || ["push", "drift", "push"][holdN++ % 3];
    let B;
    if (kind === "drift") B = { ...state, cx: r3(state.cx + 30 * (holdN % 2 ? 1 : -1)), cy: r3(state.cy - 18) };
    else B = still;                                           // push: from the arrival zoom (≈ 0.94) to the designed frame
    segs.push({ t0: r3(t), t1: r3(tEnd), A: state, B, curve: "sineInOut", hold: kind });
    state = B; t = tEnd;
  };
  for (const m of moves) {
    const v = visits.find((x) => x.ch.id === m.ch);
    // hold on the cell we're in until this move starts (chapters on the same cell share the hold)
    const prevVisit = [...visits].reverse().find((x) => x.cell === m.from && x.ch.start < m.at);
    holdTo(m.t0, m.from, prevVisit?.lay || lastLay, prevVisit?.ch.cam);
    t = Math.max(t, m.t0);
    const f = focusFor(v), to = cells[m.to];
    if (m.kind === "dive") {
      const B = cover(m.rect, 1.0);
      segs.push({ t0: r3(m.t0), t1: r3(m.t1 - 1 / 12), A: state, B, curve: "expoIn", dive: m.rect });   // the last drawing before the cut is the target filling the frame
      const L = frame(to, 1.4, f), E = frame(to, 0.97, f);
      segs.push({ t0: r3(m.t1), t1: r3(m.land), A: L, B: E, curve: "expoOut" });
      state = E; t = m.land;
    } else if (m.kind === "cut" || m.t1 <= m.t0) {
      const E = frame(to, 0.95, f);
      segs.push({ t0: r3(m.at), t1: r3(m.at), A: E, B: E, curve: "linear" });
      state = E; t = m.at;
    } else {
      const E = frame(to, 0.95, f);
      const seg = { t0: r3(m.t0), t1: r3(m.t1), A: state, B: E, curve: m.kind === "whip" ? "expoInOut" : m.kind === "pull" ? "sineInOut" : "cubicInOut" };
      if (m.kind === "pull") seg.zmid = 0.42;
      if (m.kind === "whip") seg.rk = (to.x >= cells[m.from].x ? 1 : -1) * 2.2;
      if (m.kind === "pan") seg.rk = (to.x >= cells[m.from].x ? -1 : 1) * 0.8;
      segs.push(seg);
      state = E; t = m.t1;
    }
    cellNow = m.to; lastLay = v.lay;
  }
  const lastVisit = visits[visits.length - 1];
  holdTo(D, cellNow, lastVisit?.lay || lastLay, lastVisit?.ch.cam);

  // ---- footage goes big: clip rows with `big` — the camera fills the frame with the footage for its key second
  const bigs = [];
  for (const v of visits) for (const row of v.ch.rows) {
    if (row.type !== "clip" || !row.big || !row.fw) continue;
    const o = row.big === true ? {} : row.big, at = o.at ?? (row.at ?? v.ch.start) + 0.35, dur = o.dur ?? 1.1;
    const z = zoneOf(v.lay), R = clipRect(row, z), c = cells[v.cell];
    const next = moves.find((m) => m.t0 > at - 0.01);
    const t1 = Math.min(at + dur + 0.45, next ? next.t0 - 0.02 : D);
    // portrait footage fills the frame; landscape footage fills the width (a cover would crop it to a sliver and blow it up)
    const W0 = { x: c.x + R.x, y: c.y + R.y, w: R.w, h: R.h }, B = R.w / R.h < 0.75 ? cover(W0, 1.02) : { cx: r3(W0.x + W0.w / 2), cy: r3(W0.y + W0.h / 2), z: r3((1080 * 1.06) / W0.w), r: 0 };
    bigs.push({ t0: r3(at - 0.32), tin: r3(at), tout: r3(Math.min(at + dur, t1 - 0.3)), t1: r3(t1), B, row: row.id });
  }
  // ---- contact kicks: punches, presses and stamps shake the camera on their hit
  const kicks = [];
  for (const v of visits) for (const row of v.ch.rows) {
    if (row.type === "object" && (row.verb === "punch" || row.verb === "press")) kicks.push({ at: r3(row.handAt ?? (row.at ?? v.ch.start) + 0.5), amp: row.verb === "punch" ? 16 : 7 });
    if (row.type === "stamp" && row.at != null) kicks.push({ at: r3(row.at), amp: 9 });
  }
  // face rests (layouts with no cell) are still, too
  const chapterCells = visits.map((v) => ({ id: v.ch.id, start: v.ch.start, end: v.ch.end, cell: v.cell, lay: v.lay }));
  return { cells, chapterCells, moves, segs, bigs, kicks, rests: restSpans };
}
