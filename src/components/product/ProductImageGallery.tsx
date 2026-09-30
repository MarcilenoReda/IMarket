import { useState } from 'react';
import { ChevronLeft, ChevronRight, ImageOff } from 'lucide-react';
import type { ProductImageDTO } from '@shared/types';
import { cn } from '@/lib/cn';

export function ProductImageGallery({
  images,
  title,
}: {
  images: ProductImageDTO[];
  title: string;
}) {
  const [index, setIndex] = useState(0);
  const current = images[index];
  const go = (d: number) => setIndex((i) => (i + d + images.length) % images.length);

  if (!current) {
    return (
      <div className="border-border bg-surface-2 text-faint flex aspect-square items-center justify-center rounded-2xl border">
        <ImageOff className="size-10" aria-label="No image available" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 lg:flex-row-reverse">
      <div className="border-border bg-surface-2 relative aspect-square flex-1 overflow-hidden rounded-2xl border">
        <img
          src={current.url}
          alt={current.alt ?? title}
          className="size-full object-cover"
          fetchPriority="high"
        />
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Previous image"
              className="bg-surface/90 hover:bg-surface absolute top-1/2 left-3 flex size-10 -translate-y-1/2 items-center justify-center rounded-full shadow-sm backdrop-blur"
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Next image"
              className="bg-surface/90 hover:bg-surface absolute top-1/2 right-3 flex size-10 -translate-y-1/2 items-center justify-center rounded-full shadow-sm backdrop-blur"
            >
              <ChevronRight className="size-5" />
            </button>
            <span
              className="bg-text/75 text-bg tabular absolute right-3 bottom-3 rounded-full px-2.5 py-1 text-xs font-medium"
              aria-live="polite"
            >
              {index + 1} / {images.length}
            </span>
          </>
        )}
      </div>
      {images.length > 1 && (
        <ul
          className="flex scrollbar-none gap-2 overflow-x-auto lg:w-20 lg:flex-col"
          aria-label="Product images"
        >
          {images.map((img, i) => (
            <li key={img.id}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show image ${i + 1}`}
                aria-current={i === index}
                className={cn(
                  'block size-16 overflow-hidden rounded-lg border-2 transition-colors lg:size-20',
                  i === index
                    ? 'border-primary'
                    : 'border-transparent opacity-70 hover:opacity-100',
                )}
              >
                <img src={img.url} alt="" className="size-full object-cover" loading="lazy" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
