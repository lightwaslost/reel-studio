"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

export default function Settings() {
  const [text, setText] = useState(null);
  const [saved, setSaved] = useState("");
  useEffect(() => {
    fetch("/api/profile").then((r) => r.json()).then((d) => setText(d.text ?? ""));
  }, []);
  async function save() {
    await fetch("/api/profile", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) });
    setSaved("Saved");
    setTimeout(() => setSaved(""), 1500);
  }
  return (
    <main className="settings">
      <Link href="/" className="btn ghost" style={{ alignSelf: "flex-start" }}>← Chat</Link>
      <h1>Your profile</h1>
      <p className="muted" style={{ margin: 0 }}>What your editor knows about your style. It adds to this when you tell it "always…" or "never…".</p>
      <textarea id="profile" value={text ?? "Loading…"} onChange={(e) => setText(e.target.value)} disabled={text === null} />
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <button className="btn" onClick={save} disabled={text === null}>Save</button>
        <span className="muted">{saved}</span>
      </div>
    </main>
  );
}
