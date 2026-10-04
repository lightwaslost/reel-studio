"use client";

import { useEffect, useRef, useState } from "react";

// Muted autoplay loop for the grid; pauses when off-screen so a long grid stays light.
export function VideoLoop({ src, poster, label }: { src: string; poster: string; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? v.play().catch(() => {}) : v.pause()), { threshold: 0.25 });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  return <video ref={ref} src={src} poster={poster} muted loop playsInline preload="metadata" aria-label={`${label} sample edit`} className="block h-full w-full object-cover" />;
}

// Full player on the style page: starts muted, one tap for sound.
export function SamplePlayer({ src, poster, label }: { src: string; poster: string; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  return (
    <div className="relative">
      <video ref={ref} src={src} poster={poster} autoPlay muted={muted} loop playsInline controls aria-label={`${label} sample edit`} className="block aspect-[9/16] w-full rounded-[22px] bg-black object-cover" />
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
