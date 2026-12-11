import { useState } from "react";

const FALLBACK_IMAGE = "/eventhub-event-fallback.svg";

type EventImageProps = {
  imageUrl?: string | null;
  alt: string;
  className: string;
};

export function EventImage({ imageUrl, alt, className }: EventImageProps) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const [fallbackUnavailable, setFallbackUnavailable] = useState(false);
  const source = imageUrl?.trim() || null;
  const showingFallback = !source || failedSource === source;

  if (fallbackUnavailable) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`${className} bg-slate-200`}
      />
    );
  }

  return (
    <img
      src={showingFallback ? FALLBACK_IMAGE : source}
      alt={alt}
      loading="lazy"
      className={className}
      onError={() => {
        if (!source || showingFallback) {
          setFallbackUnavailable(true);
          return;
        }
        setFailedSource(source);
      }}
    />
  );
}
