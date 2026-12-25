"use client";

import { useState } from "react";
import Image from "next/image";
import {
  normalizeProductImageSrc,
  PRODUCT_PLACEHOLDER_IMAGE,
} from "@/services/imageHelpers";

interface ProductImageProps {
  src?: string | null;
  alt: string;
  sizes: string;
  className?: string;
}

/**
 * Client-safe product image renderer with deterministic fallback to
 * /products/placeholder.svg on missing, invalid, or failing image URLs.
 */
export default function ProductImage({
  src,
  alt,
  sizes,
  className = "object-contain",
}: ProductImageProps) {
  const resolvedSrc = normalizeProductImageSrc(src);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const activeSrc =
    failedSrc === resolvedSrc ? PRODUCT_PLACEHOLDER_IMAGE : resolvedSrc;

  return (
    <Image
      src={activeSrc}
      alt={alt}
      fill
      sizes={sizes}
      unoptimized
      onError={() => setFailedSrc(resolvedSrc)}
      className={className}
    />
  );
}
