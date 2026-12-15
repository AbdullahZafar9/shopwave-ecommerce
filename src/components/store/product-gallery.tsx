"use client";

import { useState } from "react";
import Image from "next/image";

import { PLACEHOLDER_IMAGE } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function ProductGallery({
  images,
  name,
}: {
  images: Array<{ id: string; url: string; alt: string | null }>;
  name: string;
}) {
  const [active, setActive] = useState(0);
  const gallery = images.length ? images : [{ id: "placeholder", url: PLACEHOLDER_IMAGE, alt: name }];
  const current = gallery[Math.min(active, gallery.length - 1)];

  return (
    <div className="space-y-3">
      <div className="relative aspect-square overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
        <Image
          src={current.url}
          alt={current.alt ?? name}
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 560px"
          className="object-cover"
        />
      </div>

      {gallery.length > 1 ? (
        <div className="flex gap-2.5">
          {gallery.map((image, index) => (
            <button
              key={image.id}
              type="button"
              onClick={() => setActive(index)}
              className={cn(
                "relative h-20 w-20 overflow-hidden rounded-xl border bg-slate-100 transition-all",
                index === active
                  ? "border-violet-600 ring-2 ring-violet-100"
                  : "border-slate-200 hover:border-violet-300",
              )}
              aria-label={`View image ${index + 1} of ${gallery.length}`}
            >
              <Image
                src={image.url}
                alt={image.alt ?? `${name} thumbnail ${index + 1}`}
                fill
                sizes="80px"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
