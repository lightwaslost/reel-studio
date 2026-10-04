"use client";
import { createBrowserClient } from "@supabase/ssr";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const STAGE = { ingest: "reading video", transcribe: "transcribing", understand: "reading the script", roughcut: "cutting", storyboard: "storyboarding", assets: "gathering assets", build: "building", visual: "checking the look", preview: "rendering preview", revise: "making the change", final: "rendering final" };

export default function Home({ email }) {
  const [messages, setMessages] = useState([]);
  const [status, setStatus] = useState(null);
  const [reels, setReels] = useState([]);
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const list = useRef(null);
  const fileInput = useRef(null);

  useEffect(() => {
    fetch("/api/thread").then((r) => r.json()).then((d) => {
      setMessages(d.messages || []);
      setStatus(d.status);
      setReels(d.reels || []);
    });
    const es = new EventSource("/api/thread/stream");
    es.onmessage = (ev) => {
      const e = JSON.parse(ev.data);
      if (e.type === "message") setMessages((m) => (m.some((x) => x.id === e.message.id) ? m : [...m, e.message]));
      if (e.type === "status") setStatus(e.status);
      if (e.type === "reels") setReels(e.reels);
    };
    return () => es.close();
  }, []);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [messages.length]);

  async function send(e) {
    e.preventDefault();
    if (!text.trim() && !file) return;
    setSending(true);
    setError("");
    try {
      let upload;
      if (file) {
        const r = await fetch("/api/uploads", { method: "POST", headers: { "x-filename": encodeURIComponent(file.name) }, body: file });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "upload failed");
        upload = { id: d.uploadId, name: d.name };
      }
      const r = await fetch("/api/thread", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, upload }) });
      if (!r.ok) throw new Error((await r.json()).error || "send failed");
      setText("");
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="home">
      <section className="thread">
        <header className="thead">
          <div className="avatar">R</div>
          <div>
            <b>Your editor</b>
            <small>one thread, remembers every reel</small>
          </div>
          {status && (
            <div className="status">
              <span className="dot" />
              {status.status === "waiting_user" ? "waiting for you" : status.status === "queued" ? "queued" : STAGE[status.stage] || status.stage}
            </div>
          )}
        </header>
        <div className="msgs" ref={list}>
          {!messages.length && (
            <div className="empty">
              <h2>Send me a raw video.</h2>
              <p>Talking-head footage, retakes and all. I'll cut it, add captions and graphics, and send you a draft.</p>
            </div>
          )}
          {messages.map((m) => <Message key={m.id} m={m} />)}
        </div>
        {file && <div className="attach">📎 {file.name} · {(file.size / 1e6).toFixed(1)} MB</div>}
        {error && <div className="attach err">{error}</div>}
        <form className="composer" onSubmit={send}>
          <input ref={fileInput} id="video" type="file" accept="video/*" hidden onChange={(e) => setFile(e.target.files?.[0] || null)} />
          <button type="button" className="icon-btn" aria-label="Attach video" onClick={() => fileInput.current?.click()}>＋</button>
          <input id="say" type="text" placeholder={file ? "Anything I should know? (optional)" : "Message your editor…"} value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
          <button className="btn" disabled={sending}>{sending ? (file ? "Uploading…" : "Sending…") : "Send"}</button>
        </form>
      </section>
      <aside className="rail">
        <div>
          <div className="label" style={{ marginBottom: 8 }}>Your reels</div>
          <div className="reels">
            {!reels.length && <span className="muted" style={{ fontSize: 13 }}>Nothing yet.</span>}
            {reels.map((r) => (
              <Link key={r.slug} href={`/r/${r.slug}`} className="reel">
                <span>{r.title}</span>
                <span className={`pill ${r.status === "drafting" ? "live" : ""}`}>{r.status}</span>
              </Link>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <Link href="/settings" className="btn ghost">Profile & style</Link>
          <span className="muted" style={{ fontSize: 12 }}>{email}</span>
          {process.env.NEXT_PUBLIC_SUPABASE_URL && (
            <button
              className="btn ghost"
              onClick={async () => {
                await createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY).auth.signOut();
                location.href = "/login";
              }}
            >
              Sign out
            </button>
          )}
        </div>
      </aside>
    </main>
  );
}

function Message({ m }) {
  const file = (slug, f) => `/api/projects/${slug}/file/${f}`;
  if (m.role === "user")
    return (
      <div className="m me">
        {m.upload && <div className="vidchip">🎥 {m.upload.name}</div>}
        {m.text}
      </div>
    );
  if (m.role === "assistant") return <div className="m ai">{m.text}</div>;
  if (m.kind === "memory") return <div className="memo">✎ Saved to profile: {m.text}</div>;
  if (m.kind === "stuck") return <div className="m ai bad">{m.text}</div>;
  if (m.kind === "draft_ready")
    return (
      <div className="card">
        <video src={`${file(m.slug, "out/preview.mp4")}?v=${m.id}`} controls playsInline preload="metadata" />
        <div className="body">
          <b>{m.title || m.slug}</b>
          <div className="label">{m.text ? "updated draft" : `draft${m.duration ? ` · ${Math.round(m.duration)}s` : ""}`}</div>
          {m.text && <div style={{ fontSize: 13 }}>{m.text}</div>}
          {!!m.notes?.length && <ul>{m.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
          <div className="row">
            <Link className="btn" href={`/r/${m.slug}`}>Open in editor</Link>
          </div>
        </div>
      </div>
    );
  if (m.kind === "final_ready")
    return (
      <div className="card">
        <video src={`${file(m.slug, "out/final.mp4")}?v=${m.id}`} controls playsInline preload="metadata" />
        <div className="body">
          <b>Final is ready</b>
          <div className="row">
            <a className="btn" href={`${file(m.slug, "out/final.mp4")}?download`}>Download MP4</a>
            <a className="btn ghost" href={`${file(m.slug, "out/captions.srt")}?download`}>Captions (.srt)</a>
          </div>
        </div>
      </div>
    );
  return null;
}
