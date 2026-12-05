"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";

const DEFAULT_FALLBACK = "/products/bead-object.svg";

export function StoreImage({
  src,
  alt,
  fallbackSrc = DEFAULT_FALLBACK,
  onError,
  ...props
}: ImageProps & { fallbackSrc?: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const currentSrc = typeof src === "string" && failedSrc === src ? fallbackSrc : src;

  return (
    <Image
      {...props}
      alt={alt}
      onError={(event) => {
        if (typeof src === "string" && src !== fallbackSrc) {
          setFailedSrc(src);
        }
        onError?.(event);
      }}
      src={currentSrc}
    />
  );
}
