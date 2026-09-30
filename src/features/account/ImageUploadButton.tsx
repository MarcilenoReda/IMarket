import { useRef, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Upload } from 'lucide-react';
import { ALLOWED_IMAGE_TYPES, LIMITS } from '@shared/constants';
import { errorMessage } from '@/lib/api';
import { uploadService } from '@/services/account';
import { Button, useToast } from '@/components/ui';

export function useUploadConfig() {
  return useQuery({
    queryKey: ['uploads', 'config'],
    queryFn: uploadService.config,
    staleTime: Infinity,
  });
}

/** Validates type/size client-side (server re-validates with magic bytes) and uploads via the storage abstraction. */
export function useImageUpload() {
  const toast = useToast();
  const [uploading, setUploading] = useState(0);
  const upload = async (files: File[]): Promise<string[]> => {
    const valid = files.filter((f) => {
      if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(f.type)) {
        toast.error(`${f.name} was skipped`, 'Only JPEG, PNG, WebP or AVIF images are allowed.');
        return false;
      }
      if (f.size > LIMITS.maxUploadBytes) {
        toast.error(
          `${f.name} is too large`,
          `Images must be ${LIMITS.maxUploadBytes / 1024 / 1024} MB or smaller.`,
        );
        return false;
      }
      return true;
    });
    setUploading((n) => n + valid.length);
    const urls: string[] = [];
    for (const file of valid) {
      try {
        urls.push((await uploadService.upload(file)).url);
      } catch (err) {
        toast.error(`Could not upload ${file.name}`, errorMessage(err));
      } finally {
        setUploading((n) => n - 1);
      }
    }
    return urls;
  };
  return { upload, uploading: uploading > 0 };
}

export function ImageUploadButton({
  onUploaded,
  multiple,
  children,
  disabled,
}: {
  onUploaded: (urls: string[]) => void;
  multiple?: boolean;
  children?: ReactNode;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const { upload, uploading } = useImageUpload();
  const config = useUploadConfig();
  if (config.data && !config.data.enabled) return null;
  return (
    <>
      <input
        ref={input}
        type="file"
        accept={ALLOWED_IMAGE_TYPES.join(',')}
        multiple={multiple}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={async (e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = '';
          if (files.length) {
            const urls = await upload(files);
            if (urls.length) onUploaded(urls);
          }
        }}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        loading={uploading}
        disabled={disabled}
        onClick={() => input.current?.click()}
        leftIcon={<Upload className="size-4" />}
      >
        {children ?? 'Upload'}
      </Button>
    </>
  );
}
