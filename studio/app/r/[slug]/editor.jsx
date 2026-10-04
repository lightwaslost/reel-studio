"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const SKIP = new Set(["id", "w", "off", "type"]);
const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;

// Every array-of-objects field on a row is a timed sub-list (same rule as the pipeline).
const subLists = (row) => Object.keys(row).filter((k) => Array.isArray(row[k]) && row[k].length && typeof row[k][0] === "object");

function rowsOf(sb) {
  const out = [];
  for (const ch of sb?.chapters || []) {
    const rows = ch.rows.map((row) => {
      const subs = subLists(row).flatMap((k) => row[k].map((i) => i.at)).filter(Number.isFinite);
      return { row, chapter: ch, at: row.at ?? (subs.length ? Math.min(...subs) : ch.start) };
    });
    rows.sort((a, b) => a.at - b.at);
    rows.forEach((r, k) => (r.end = r.row.out ?? (rows[k + 1]?.at ?? ch.end)));
    out.push(...rows);
  }
  return out;
}

// Caption chunks, approximating build.mjs: ≤6 words, break on sentence end, clause end or a pause.
function chunksOf(words) {
  const out = [];
  let cur = [];
  (words || []).forEach((w, k) => {
    cur.push(w);
    const nxt = words[k + 1];
    if (!nxt || cur.length >= 6 || /[.?!]$/.test(w.text) || (/[,;:]$/.test(w.text) && cur.length >= 4) || nxt.start - w.end > 0.35) {
      out.push(cur);
      cur = [];
    }
  });
  return out;
}

const label = (row) => {
  const name = row.text || row.title || row.label || subLists(row).map((k) => row[k].map((i) => i.name || i.label || i.text || i.value).filter(Boolean).slice(0, 3).join(", ")).join(" ");
  return `${row.type}${name ? ` · ${name}` : ""}`;
};

export default function Editor({ slug }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [t, setT] = useState(0);
  const [version, setVersion] = useState(0);
  const [rebuild, setRebuild] = useState(null);
  const [sel, setSel] = useState(null);
  const [drag, setDrag] = useState(null);
  const [say, setSay] = useState("");
  const [sent, setSent] = useState("");
  const player = useRef(null);
  const lane = useRef(null);

  const load = useCallback(async () => {
    const r = await fetch(`/api/projects/${slug}`);
    const d = await r.json();
    if (!r.ok) return setError(d.error || "Couldn't load this reel");
    setData(d);
  }, [slug]);

  useEffect(() => {
    import("@hyperframes/player");
    load();
    const es = new EventSource(`/api/projects/${slug}/events`);
    es.onmessage = (ev) => {
      const e = JSON.parse(ev.data);
      if (e.type === "change" || e.type === "job") load();
      if (e.type === "rebuild") {
        setRebuild(e);
        if (e.state === "done") {
          setVersion((v) => v + 1);
          load();
        }
      }
    };
    return () => es.close();
  }, [slug, load]);

  // Follow the player's clock.
  useEffect(() => {
    let raf;
    const tick = () => {
      const p = player.current;
      if (p && typeof p.currentTime === "number") setT(p.currentTime);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const D = data?.cuts?.cutDuration || 1;
  const rows = useMemo(() => rowsOf(data?.storyboard), [data]);
  const chunks = useMemo(() => chunksOf(data?.wordsCut), [data]);
  const removed = useMemo(() => new Set((data?.cuts?.removed || []).map((r) => r.i)), [data]);
  const nowSrc = useMemo(() => data?.wordsCut?.find((w) => w.start <= t && t < w.end)?.src, [data, t]);
  const locked = Boolean(data?.job);
  const pct = (s) => `${(s / D) * 100}%`;

  async function act(body) {
    if (locked && body.type !== "final") return;
    const r = await fetch(`/api/projects/${slug}/action`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json();
    if (!r.ok) setError(d.error || "That edit failed");
    else setError("");
    load();
    return d;
  }
  const patch = (op) => act({ type: "patch", op });
  const seek = (s) => player.current?.seek?.(Math.max(0, Math.min(D, s)));

  function laneTime(e) {
    const box = lane.current.getBoundingClientRect();
    return ((e.clientX - box.left) / box.width) * D;
  }

  // Drag a graphic row or sound cue to retime it; one patch on release.
  function startDrag(e, item) {
    if (locked) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ ...item, x0: e.clientX, dt: 0 });
    setSel(item);
  }
  function moveDrag(e) {
    if (!drag) return;
    const box = lane.current.getBoundingClientRect();
    setDrag({ ...drag, dt: ((e.clientX - drag.x0) / box.width) * D });
  }
  async function endDrag() {
    if (!drag) return;
    const d = drag;
    setDrag(null);
    if (Math.abs(d.dt) < 0.05) return;
    const dt = Math.round(d.dt * 1000) / 1000;
    await patch(d.kind === "gfx" ? { op: "shiftItem", id: d.id, dt } : { op: "moveItem", id: d.id, at: Math.round((d.at + dt) * 1000) / 1000 });
  }
  const shift = (id) => (drag?.id === id ? drag.dt : 0);

  if (error && !data) return <main className="settings"><Link href="/" className="btn ghost">← Chat</Link><p className="err">{error}</p></main>;
  if (!data) return <main className="settings muted">Loading…</main>;

  const selRow = sel?.kind === "gfx" ? rows.find((r) => r.row.id === sel.id)?.row : null;
  const selSfx = sel?.kind === "snd" ? (data.audio?.sfx || [])[sel.index] : null;
  const selChunk = sel?.kind === "cap" ? chunks[sel.index] : null;
  const emphasis = new Set((data.storyboard?.emphasis || []).map((w) => w.toLowerCase()));
  const ticks = Array.from({ length: Math.floor(D / 5) + 1 }, (_, k) => k * 5);

  return (
    <main className="editor">
      <div className="ebar">
        <Link href="/" className="btn ghost">← Chat</Link>
        <h3>{data.storyboard?.title || slug}</h3>
        <span className="pill">{fmt(D)}</span>
        <div className="sp">
          <span className="muted" style={{ fontSize: 13 }}>
            {rebuild?.state === "running" ? "Rebuilding…" : rebuild?.state === "queued" ? "Saved, rebuilding soon…" : rebuild?.state === "failed" ? "Rebuild failed" : "Saved"}
          </span>
          <button className="btn ghost" onClick={() => act({ type: "undo" })} disabled={locked}>Undo</button>
          <button className="btn ghost" onClick={() => act({ type: "redo" })} disabled={locked}>Redo</button>
          <button className="btn" onClick={() => act({ type: "final" })} disabled={locked}>Render final</button>
        </div>
      </div>
      {locked && <div className="banner">Your editor is working on this reel ({data.job.stage || data.job.status})… editing unlocks when it's done.</div>}
      {error && <div className="banner bad">{error}</div>}
      {rebuild?.state === "failed" && <div className="banner bad">{rebuild.output}</div>}

      <div className="egrid">
        <div className="pane">
          <div className="label">Transcript · click a word to cut or restore it</div>
          <div className="transcript">
            {(data.words || []).map((w) => (
              <span key={w.i}>
                <span
                  className={`w${removed.has(w.i) ? " cut" : ""}${nowSrc === w.i ? " now" : ""}`}
                  onClick={() => patch({ op: removed.has(w.i) ? "restoreWords" : "cutWords", ids: [w.i] })}
                  title={`${w.start.toFixed(2)}s`}
                >
                  {data.edits?.fix?.[w.i] ?? w.text}
                </span>{" "}
              </span>
            ))}
          </div>
        </div>

        <div className="pane center">
          <hyperframes-player ref={player} src={`/api/projects/${slug}/file/build/index.html?v=${version}`} controls />
        </div>

        <div className="pane">
          <div className="label">Inspector</div>
          {!sel && <p className="muted" style={{ fontSize: 13, margin: 0 }}>Select a graphic, caption or sound on the timeline.</p>}
          {selRow && <RowInspector key={selRow.id + version} row={selRow} disabled={locked} onSave={(props) => patch({ op: "setItemProps", id: selRow.id, props })} onDelete={() => { patch({ op: "removeItem", id: selRow.id }); setSel(null); }} />}
          {selChunk && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div className="label">Caption words · edit text, toggle emphasis</div>
              {selChunk.map((w) => (
                <div key={w.src} style={{ display: "flex", gap: 6 }}>
                  <input id={`word-${w.src}`} defaultValue={w.text} disabled={locked} onBlur={(e) => e.target.value !== w.text && patch({ op: "fixWord", id: w.src, text: e.target.value })} style={{ flex: 1 }} />
                  <button
                    className={`btn ${emphasis.has(w.text.toLowerCase().replace(/[^a-z0-9]/g, "")) ? "" : "ghost"}`}
                    disabled={locked}
                    onClick={() => {
                      const key = w.text.replace(/[^A-Za-z0-9]/g, "");
                      const cur = data.storyboard?.emphasis || [];
                      const on = cur.some((x) => x.toLowerCase() === key.toLowerCase());
                      patch({ op: "setEmphasis", words: on ? cur.filter((x) => x.toLowerCase() !== key.toLowerCase()) : [...cur, key] });
                    }}
                  >★</button>
                </div>
              ))}
            </div>
          )}
          {selSfx && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div className="field"><label>Sound</label><input value={selSfx.key} disabled /></div>
              <div className="field">
                <label htmlFor="gain">Volume (dB)</label>
                <input id="gain" type="number" step="1" defaultValue={selSfx.gainDb} disabled={locked} onBlur={(e) => patch({ op: "setVolume", target: `sfx-${sel.index + 1}`, db: Number(e.target.value) })} />
              </div>
              <button className="btn ghost" disabled={locked} onClick={() => { patch({ op: "removeItem", id: `sfx-${sel.index + 1}` }); setSel(null); }}>Remove sound</button>
            </div>
          )}

          <form
            className="minichat"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!say.trim()) return;
              await fetch("/api/thread", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: `(about ${slug}) ${say}` }) });
              setSay("");
              setSent("Sent. Your editor will change it and reply in chat.");
            }}
          >
            <div className="label">Ask your editor</div>
            <input id="mini" placeholder="Make the map bigger…" value={say} onChange={(e) => setSay(e.target.value)} />
            {sent && <span className="muted" style={{ fontSize: 12 }}>{sent}</span>}
          </form>
        </div>
      </div>

      <div className="timeline" onPointerMove={moveDrag} onPointerUp={endDrag}>
        <div className="tl">
          <div className="ruler"><span /><div className="ticks">{ticks.map((s) => <span key={s} style={{ left: pct(s) }}>{fmt(s)}</span>)}</div></div>
          <Track name="Footage" laneRef={lane} onSeek={(e) => seek(laneTime(e))}>
            {(data.cuts?.segments || []).map((s, k) => (
              <div key={k} className="clip foot" style={{ left: pct(s.at), width: `calc(${pct(s.out - s.in)} - 2px)` }}>seg {k + 1}</div>
            ))}
          </Track>
          <Track name="Graphics" onSeek={(e) => seek(laneTime(e))}>
            {rows.map(({ row, at, end }) => (
              <div
                key={row.id}
                className={`clip gfx${sel?.id === row.id ? " sel" : ""}`}
                style={{ left: pct(at + shift(row.id)), width: `calc(${pct(Math.max(0.2, end - at))} - 2px)` }}
                title={label(row)}
                onPointerDown={(e) => startDrag(e, { kind: "gfx", id: row.id, at })}
                onClick={(e) => { e.stopPropagation(); seek(at); }}
              >
                {label(row)}
              </div>
            ))}
          </Track>
          <Track name="Captions" onSeek={(e) => seek(laneTime(e))}>
            {chunks.map((c, k) => (
              <div key={k} className={`clip cap${sel?.kind === "cap" && sel.index === k ? " sel" : ""}`} style={{ left: pct(c[0].start), width: `calc(${pct(c.at(-1).end - c[0].start)} - 1px)` }} title={c.map((w) => w.text).join(" ")} onClick={(e) => { e.stopPropagation(); setSel({ kind: "cap", index: k }); seek(c[0].start); }}>
                {c.map((w) => w.text).join(" ")}
              </div>
            ))}
          </Track>
          <Track name="Sound" onSeek={(e) => seek(laneTime(e))}>
            {data.audio?.music && <div className="clip music" style={{ left: 0, width: "100%" }}>music · {data.audio.music.intent?.slice(0, 40)}</div>}
            {(data.audio?.sfx || []).map((c, k) => {
              const id = `sfx-${k + 1}`;
              return (
                <div key={id} className={`clip snd${sel?.id === id ? " sel" : ""}`} style={{ left: pct(c.at + shift(id)), width: `max(28px, ${pct(c.duration || 0.4)})` }} title={c.key} onPointerDown={(e) => startDrag(e, { kind: "snd", id, index: k, at: c.at })}>
                  {c.key}
                </div>
              );
            })}
          </Track>
          <div className="playhead" style={{ left: `calc(80px + (100% - 80px) * ${t / D})` }} />
        </div>
      </div>
    </main>
  );
}

function Track({ name, children, laneRef, onSeek }) {
  return (
    <div className="track">
      <span className="tname">{name}</span>
      <div className="lane" ref={laneRef} onClick={onSeek}>{children}</div>
    </div>
  );
}

// Generic inspector: one field per primitive prop, so new packs and components need no new forms.
function RowInspector({ row, disabled, onSave, onDelete }) {
  const fields = Object.entries(row).filter(([k, v]) => !SKIP.has(k) && (typeof v === "string" || typeof v === "number" || typeof v === "boolean"));
  const [vals, setVals] = useState(Object.fromEntries(fields));
  const changed = Object.fromEntries(Object.entries(vals).filter(([k, v]) => v !== row[k]));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div className="field"><label>Component</label><input value={row.type} disabled /></div>
      {fields.map(([k, v]) => (
        <div className="field" key={k}>
          <label htmlFor={`f-${k}`}>{k}</label>
          {typeof v === "boolean" ? (
            <input id={`f-${k}`} type="checkbox" checked={vals[k]} disabled={disabled} onChange={(e) => setVals({ ...vals, [k]: e.target.checked })} />
          ) : (
            <input id={`f-${k}`} type={typeof v === "number" ? "number" : "text"} step="any" value={vals[k]} disabled={disabled} onChange={(e) => setVals({ ...vals, [k]: typeof v === "number" ? Number(e.target.value) : e.target.value })} />
          )}
        </div>
      ))}
      <div style={{ display: "flex", gap: 8 }}>
        <button className="btn" disabled={disabled || !Object.keys(changed).length} onClick={() => onSave(changed)}>Apply</button>
        <button className="btn ghost" disabled={disabled} onClick={onDelete}>Delete</button>
      </div>
    </div>
  );
}
