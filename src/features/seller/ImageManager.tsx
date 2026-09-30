import { useState } from 'react';
import { ArrowLeft, ArrowRight, ImagePlus, Star, Trash2 } from 'lucide-react';
import { LIMITS } from '@shared/constants';
import type { ProductImageInput } from '@shared/schemas/product';
import { imageUrlSchema } from '@shared/schemas/common';
import { cn } from '@/lib/cn';
import { Button, Input } from '@/components/ui';
import { ImageUploadButton } from '@/features/account/ImageUploadButton';

type Img = ProductImageInput;

/** Ordered image list: position 0 is the primary image shown on cards. */
export function ImageManager({
  value,
  onChange,
  error,
}: {
  value: Img[];
  onChange: (v: Img[]) => void;
  error?: string;
}) {
  const [url, setUrl] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);
  const full = value.length >= LIMITS.maxImagesPerProduct;

  const move = (from: number, to: number) => {
    if (to < 0 || to >= value.length) return;
    const next = [...value];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item!);
    onChange(next);
  };

  const addUrl = () => {
    const parsed = imageUrlSchema.safeParse(url);
    if (!parsed.success) return setUrlError('Enter a valid http(s) image URL.');
    if (value.some((i) => i.url === parsed.data))
      return setUrlError('This image is already added.');
    setUrlError(null);
    onChange([...value, { url: parsed.data, provider: 'external' }]);
    setUrl('');
  };

  return (
    <div>
      {value.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Product images">
          {value.map((img, i) => (
            <li
              key={img.url}
              className={cn(
                'group bg-surface-2 relative overflow-hidden rounded-xl border',
                i === 0 ? 'border-primary ring-primary ring-1' : 'border-border',
              )}
            >
              <img
                src={img.url}
                alt={img.alt ?? `Image ${i + 1}`}
                className="aspect-square w-full object-cover"
              />
              {i === 0 && (
                <span className="bg-primary text-primary-fg absolute top-2 left-2 rounded-full px-2 py-0.5 text-[11px] font-semibold">
                  Primary
                </span>
              )}
              <div className="border-border bg-surface flex items-center justify-between gap-1 border-t p-1">
                <div className="flex">
                  <button
                    type="button"
                    className="text-muted hover:bg-surface-2 hover:text-text rounded-md p-1.5 disabled:opacity-30"
                    onClick={() => move(i, i - 1)}
                    disabled={i === 0}
                    aria-label={`Move image ${i + 1} earlier`}
                  >
                    <ArrowLeft className="size-4" />
                  </button>
                  <button
                    type="button"
                    className="text-muted hover:bg-surface-2 hover:text-text rounded-md p-1.5 disabled:opacity-30"
                    onClick={() => move(i, i + 1)}
                    disabled={i === value.length - 1}
                    aria-label={`Move image ${i + 1} later`}
                  >
                    <ArrowRight className="size-4" />
                  </button>
                </div>
                <div className="flex">
                  {i !== 0 && (
                    <button
                      type="button"
                      className="text-muted hover:bg-surface-2 hover:text-text rounded-md p-1.5"
                      onClick={() => move(i, 0)}
                      aria-label={`Make image ${i + 1} primary`}
                    >
                      <Star className="size-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    className="text-muted hover:bg-danger-soft hover:text-danger rounded-md p-1.5"
                    onClick={() => onChange(value.filter((_, j) => j !== i))}
                    aria-label={`Delete image ${i + 1}`}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div
          className={cn(
            'flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-10 text-center',
            error ? 'border-danger' : 'border-border-strong',
          )}
        >
          <ImagePlus className="text-faint size-8" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium">Add at least one photo</p>
          <p className="text-muted text-xs">
            The first image is used as the cover. JPEG, PNG, WebP or AVIF up to 4 MB.
          </p>
        </div>
      )}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-start">
        <ImageUploadButton
          multiple
          disabled={full}
          onUploaded={(urls) =>
            onChange(
              [
                ...value,
                ...urls.map((u) => ({
                  url: u,
                  provider: u.startsWith('/uploads') ? ('local' as const) : ('cloudinary' as const),
                })),
              ].slice(0, LIMITS.maxImagesPerProduct),
            )
          }
        >
          Upload images
        </ImageUploadButton>
        <div className="flex flex-1 gap-2">
          <div className="flex-1">
            <label htmlFor="image-url" className="sr-only">
              Image URL
            </label>
            <Input
              id="image-url"
              value={url}
              disabled={full}
              placeholder="…or paste an image URL"
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addUrl();
                }
              }}
              aria-invalid={Boolean(urlError)}
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={addUrl}
            disabled={full || !url}
          >
            Add
          </Button>
        </div>
      </div>
      <p className="text-muted mt-2 text-xs">
        {value.length}/{LIMITS.maxImagesPerProduct} images{full && ' — maximum reached'}
      </p>
      {(urlError || error) && (
        <p className="text-danger mt-1 text-sm" role="alert">
          {urlError ?? error}
        </p>
      )}
    </div>
  );
}
