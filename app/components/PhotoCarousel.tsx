"use client";

import { useState } from "react";
import Image from "next/image";

// Accepts whatever the database holds: plain URLs, or objects like
// { url } / { secure_url } / { src }. A path without a leading slash
// ("uploads/a.jpg") gets one, because next/image rejects it otherwise.
export function toImageUrls(images: unknown): string[] {
  if (!Array.isArray(images)) return [];

  return images
    .map(item => {
      if (typeof item === "string") return item;
      if (item && typeof item === "object") {
        const o = item as { url?: unknown; secure_url?: unknown; src?: unknown };
        const value = o.url ?? o.secure_url ?? o.src;
        return typeof value === "string" ? value : "";
      }
      return "";
    })
    .map(s => s.trim())
    .filter(Boolean)
    .map(s => (/^(https?:\/\/|\/|data:)/.test(s) ? s : `/${s}`));
}

interface PhotoCarouselProps {
  images?: unknown;
  alt: string;
  /** Shown when a listing has no photos, or when a photo fails to load. */
  fallback: string;
  /** Height and rounding, e.g. "h-64" or "h-72 md:h-[28rem] rounded-2xl". */
  className?: string;
  sizes?: string;
  priority?: boolean;
}

const ARROW_CLASS =
  "absolute top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#1F3A34] shadow-md transition hover:bg-white hover:scale-105";

export default function PhotoCarousel({
  images,
  alt,
  fallback,
  className = "h-64",
  sizes = "(max-width: 768px) 100vw, 50vw",
  priority = false,
}: PhotoCarouselProps) {
  const urls = toImageUrls(images);
  const slides = urls.length > 0 ? urls : [fallback];
  const last = slides.length - 1;
  const hasMultiple = slides.length > 1;

  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState<number[]>([]);

  const current = Math.min(index, last);

  const go = (e: React.MouseEvent, next: number) => {

    e.preventDefault();
    e.stopPropagation();
    setIndex(Math.min(Math.max(next, 0), last));
  };

  const markFailed = (i: number) =>
    setFailed(prev => (prev.includes(i) ? prev : [...prev, i]));

  return (
    <div
      role="group"
      aria-roledescription="carousel"
      aria-label={alt}
      className={`relative w-full overflow-hidden ${className}`}
    >
      {/* Slides */}
      <div
        className="flex h-full transition-transform duration-500 ease-out"
        style={{ transform: `translateX(-${current * 100}%)` }}
      >
        {slides.map((src, i) => (
          <div
            key={`${src}-${i}`}
            className="relative h-full w-full shrink-0 overflow-hidden"
          >
            {/* Only the current photo and its neighbours are loaded */}
            {Math.abs(i - current) <= 1 && (
              <Image
                src={failed.includes(i) ? fallback : src}
                alt={`${alt} – photo ${i + 1}`}
                fill
                sizes={sizes}
                priority={priority && i === 0}
                onError={() => markFailed(i)}
                className="object-cover transition duration-500 group-hover:scale-105"
              />
            )}
          </div>
        ))}
      </div>

      {hasMultiple && (
        <>
          {current > 0 && (
            <button
              type="button"
              onClick={e => go(e, current - 1)}
              aria-label="Previous photo"
              className={`${ARROW_CLASS} left-3`}
            >
              <svg
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          )}

          {current < last && (
            <button
              type="button"
              onClick={e => go(e, current + 1)}
              aria-label="Next photo"
              className={`${ARROW_CLASS} right-3`}
            >
              <svg
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          )}

          {/* Dots for a few photos, a counter for many */}
          {slides.length > 6 ? (
            <span className="absolute bottom-3 right-3 z-10 rounded-full bg-black/40 px-2.5 py-1 text-xs font-medium text-white">
              {current + 1} / {slides.length}
            </span>
          ) : (
            <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 gap-1.5 rounded-full bg-black/30 px-2 py-1.5">
              {slides.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={e => go(e, i)}
                  aria-label={`Show photo ${i + 1}`}
                  aria-current={i === current}
                  className={
                    "h-1.5 rounded-full transition-all " +
                    (i === current
                      ? "w-4 bg-white"
                      : "w-1.5 bg-white/60 hover:bg-white")
                  }
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}