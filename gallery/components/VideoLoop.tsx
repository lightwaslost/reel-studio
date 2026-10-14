"use client";

import { useEffect, useRef, useState } from "react";

// Muted loop for grids. Nothing but a lazy WebP poster loads until the card is near the viewport; then the
// (small) loop is attached and plays, and it pauses again off-screen. The poster stays underneath until the
// first frame is ready, so there is never a black box.
export function VideoLoop({ src, poster, label, eager = false }: { src: string; poster: string; label: string; eager?: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        const v = ref.current;
        if (e.isIntersecting) {
          setNear(true);
          v?.play().catch(() => {});
        } else v?.pause();
      },
      { rootMargin: "200px 0px", threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={wrap} className="relative h-full w-full">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={poster} alt="" loading={eager ? "eager" : "lazy"} decoding="async" fetchPriority={eager ? "high" : "auto"} className="absolute inset-0 h-full w-full object-cover" />
      {near && (
        <video
          ref={ref}
          src={src}
          muted
          loop
          playsInline
          autoPlay
          preload="auto"
          aria-label={label}
          onPlaying={() => setReady(true)}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-200 ${ready ? "opacity-100" : "opacity-0"}`}
        />
      )}
    </div>
  );
}

// Full player on the style page: poster paints first, the video streams (faststart, 540p) and starts muted;
// one tap for sound.
export function SamplePlayer({ src, poster, label }: { src: string; poster: string; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  return (
    <div className="relative">
      <video ref={ref} src={src} poster={poster} autoPlay muted={muted} loop playsInline controls preload="metadata" aria-label={`${label} sample edit`} className="block aspect-[9/16] w-full rounded-[22px] bg-black object-cover" />
      {muted && (
        <button
          type="button"
          onClick={() => {
            setMuted(false);
            ref.current?.play().catch(() => {});
          }}
          className="absolute left-3 top-3 rounded-full bg-black/70 px-3 py-1.5 text-sm font-medium text-white backdrop-blur hover:bg-black/85"
        >
          Tap for sound
        </button>
      )}
    </div>
  );
}
