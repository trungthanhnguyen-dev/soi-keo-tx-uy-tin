"use client";

import { useEffect, useRef, useState } from "react";

export interface TeamCrestProps {
  name: string;
  src: string | null;
  size?: "sm" | "md" | "lg";
  tone?: "default" | "overlay";
}

export function TeamCrest({
  name,
  src,
  size = "sm",
  tone = "default",
}: TeamCrestProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const normalizedSrc = src?.trim() || null;

  useEffect(() => {
    const img = imgRef.current;
    if (
      normalizedSrc &&
      img &&
      img.complete &&
      img.naturalWidth === 0
    ) {
      setFailedSrc(normalizedSrc);
    }
  }, [normalizedSrc]);

  const sizeClasses =
    size === "lg"
      ? "h-12 w-12 text-base sm:h-14 sm:w-14 sm:text-lg"
      : size === "md"
        ? "h-8 w-8 text-xs"
        : "h-6 w-6 text-[11px]";
  const dimension = size === "lg" ? 56 : size === "md" ? 32 : 24;

  const fallbackToneClasses =
    tone === "overlay"
      ? "border-white/25 bg-white/15 text-[#F6F9FF]"
      : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)]";

  if (normalizedSrc && failedSrc !== normalizedSrc) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        ref={imgRef}
        src={normalizedSrc}
        alt=""
        width={dimension}
        height={dimension}
        decoding="async"
        onError={() => setFailedSrc(normalizedSrc)}
        className={`${sizeClasses} shrink-0 object-contain`}
      />
    );
  }

  const initial = name.trim().slice(0, 1).toUpperCase() || "?";
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full border font-bold ${sizeClasses} ${fallbackToneClasses}`}
    >
      {initial}
    </span>
  );
}
