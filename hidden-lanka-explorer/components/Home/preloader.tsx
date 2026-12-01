"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const TITLE = "CeylonTrail";
const TAGLINE = "Discovering the island's hidden wonders";

export default function Preloader() {
  const [visible, setVisible] = useState(true);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setFading(true), 2500);
    const removeTimer = window.setTimeout(() => setVisible(false), 2800);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(removeTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-label="Loading Hidden Lanka Explorer"
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-white transition-opacity duration-1000 motion-reduce:transition-none ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
      style={{ fontFamily: "Arial, Helvetica, sans-serif", fontSize: 20 }}
    >
      <style>{`
        @keyframes hl-splash {
          0%   { opacity: 0; transform: translateY(28px) scale(0.4); filter: blur(8px); }
          60%  { opacity: 1; transform: translateY(-5px) scale(1.15); filter: blur(0); }
          100% { opacity: 1; transform: translateY(0) scale(1); filter: blur(0); }
        }
        @keyframes hl-ripple {
          0%   { transform: scale(0.6); opacity: 0.45; }
          100% { transform: scale(2.2); opacity: 0; }
        }
        @keyframes hl-progress {
          0%   { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        @keyframes hl-fade-up {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .hl-letter {
          display: inline-block;
          opacity: 0;
          animation: hl-splash 0.7s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        @media (prefers-reduced-motion: reduce) {
          .hl-letter, .hl-ripple, .hl-bar, .hl-tagline {
            animation: none !important;
            opacity: 1 !important;
          }
        }
      `}</style>

      <div className="flex flex-col items-center text-center">
        {/* Logo with ripple */}
        <div className="relative mb-6 flex h-20 w-20 items-center justify-center">
          <span
            className="hl-ripple absolute inset-0 rounded-full bg-[#c99a43]/30"
            style={{ animation: "hl-ripple 1.6s ease-out infinite" }}
          />
          <span
            className="hl-ripple absolute inset-0 rounded-full bg-[#c99a43]/20"
            style={{ animation: "hl-ripple 1.6s ease-out 0.5s infinite" }}
          />
          <Image
            src="/images/logo/Logo.png"
            alt=""
            width={88}
            height={88}
            priority
            className="relative h-20 w-20 object-contain"
          />
        </div>

        {/* Splashing title */}
        <p
          aria-label={TITLE}
          className="font-bold tracking-wide text-[black]"
          style={{ fontSize: 30 }}
        >
          {TITLE.split("").map((char, i) => (
            <span
              key={i}
              aria-hidden="true"
              className="hl-letter"
              style={{ animationDelay: `${0.50 + i * 0.0250}s` }}
            >
              {char === " " ? "\u00A0" : char}
            </span>
          ))}
        </p>

        {/* Tagline */}
        <p
          className="hl-tagline mt-2 text-[#718078] opacity-0"
          style={{
            fontSize: 20,
            animation: "hl-fade-up 0.6s ease-out 1.1s forwards",
          }}
        >
          {TAGLINE}
        </p>

        {/* Progress bar */}
        <div className="mt-7 h-[3px] w-40 overflow-hidden rounded-full bg-[blue]/10">
          <div
            className="hl-bar h-full w-full rounded-full bg-[blue]"
            style={{ animation: "hl-progress 1.2s ease-in-out infinite" }}
          />
        </div>
      </div>
    </div>
  );
}