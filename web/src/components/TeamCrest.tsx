"use client";

import { useEffect, useRef, useState } from "react";
import { needsDarkCrestBacking } from "@/lib/team-colors";

export interface TeamCrestProps {
  name: string;
  src: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  tone?: "default" | "overlay";
}

export function TeamCrest({
  name,
  src,
  size = "sm",
  tone = "default",
}: TeamCrestProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const normalizedSrc = src?.trim() || null;
  const darkBacking = tone !== "overlay" && needsDarkCrestBacking(name);
  const isLoaded = normalizedSrc !== null && loadedSrc === normalizedSrc;

  useEffect(() => {
    const img = imgRef.current;
    if (!normalizedSrc || !img) return;
    if (img.complete) {
      if (img.naturalWidth === 0) {
        setFailedSrc(normalizedSrc);
      } else {
        setLoadedSrc(normalizedSrc);
      }
    }
  }, [normalizedSrc]);

  const sizeClasses =
    size === "lg"
      ? "h-11 w-11 text-sm md:h-11 md:w-11 md:text-base"
      : size === "md"
        ? "h-9 w-9 text-xs"
        : size === "xs"
          ? "h-[26px] w-[26px] text-[10.5px]"
          : "h-8 w-8 text-[11px]";
  const dimension =
    size === "lg" ? 44 : size === "md" ? 36 : size === "xs" ? 26 : 32;

  const fallbackToneClasses =
    tone === "overlay"
      ? "border-white/25 bg-white/15 text-[#F7F6FF]"
      : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)]";

  if (normalizedSrc && failedSrc !== normalizedSrc) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center ${sizeClasses} ${
          darkBacking && isLoaded ? "crest-plate-dark" : ""
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={imgRef}
          src={normalizedSrc}
          alt=""
          width={dimension}
          height={dimension}
          decoding="async"
          onLoad={() => setLoadedSrc(normalizedSrc)}
          onError={() => setFailedSrc(normalizedSrc)}
          className="h-full w-full object-contain"
        />
      </span>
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
