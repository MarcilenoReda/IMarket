import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { CONDITION_LABELS, PRODUCT_CONDITIONS } from '@shared/constants';
import { createProductSchema, type CreateProductInput } from '@shared/schemas/product';
import { applyServerErrors } from '@/lib/forms';
import { useCategories } from '@/hooks/useCategories';
import {
  Button,
  Card,
  CardHeader,
  Checkbox,
  Field,
  Input,
  Select,
  Textarea,
} from '@/components/ui';
import { FormAlert } from '@/features/auth/AuthCard';
import { ImageManager } from './ImageManager';
import { TagInput } from './TagInput';

type Output = z.output<typeof createProductSchema>;
const FIELDS = [
  'title',
  'description',
  'price',
  'quantity',
  'categoryId',
  'condition',
  'location',
  'tags',
  'isActive',
  'images',
] as const;

export function ProductForm({
  defaultValues,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  defaultValues?: Partial<CreateProductInput>;
  submitLabel: string;
  onSubmit: (v: Output) => Promise<unknown>;
  onCancel: () => void;
}) {
  const categories = useCategories();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    watch,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<CreateProductInput, unknown, Output>({
    resolver: zodResolver(createProductSchema),
    defaultValues: {
      title: '',
      description: '',
      condition: 'NEW',
      tags: [],
      images: [],
      isActive: true,
      location: '',
      ...defaultValues,
    },
  });
  const images = watch('images') ?? [];
  const tags = watch('tags') ?? [];
  const description = watch('description') ?? '';

  const submit = handleSubmit(
    async (values) => {
      setFormError(null);
      try {
        await onSubmit(values);
      } catch (err) {
        setFormError(applyServerErrors(err, setError, FIELDS));
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    () => setFormError('Please fix the highlighted fields.'),
  );

  const a = (name: (typeof FIELDS)[number]) => ({
    id: `p-${name}`,
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': `p-${name}-msg`,
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <FormAlert message={formError} />
      <Card>
        <CardHeader
          title="Photos"
          description="Good photos sell faster. Drag order with the arrows; the first image is the cover."
        />
        <div className="p-5">
          <ImageManager
            value={images}
            onChange={(v) => setValue('images', v, { shouldDirty: true, shouldValidate: true })}
            error={errors.images?.message ?? errors.images?.root?.message}
          />
        </div>
      </Card>

      <Card>
        <CardHeader title="Details" />
        <div className="space-y-4 p-5">
          <Field label="Product name" htmlFor="p-title" error={errors.title?.message} required>
            <Input
              {...a('title')}
              maxLength={120}
              placeholder="e.g. Handwoven abaca tote bag"
              {...register('title')}
            />
          </Field>
          <Field
            label="Description"
            htmlFor="p-description"
            error={errors.description?.message}
            required
            hint={`${description.length}/5000 — at least 20 characters`}
          >
            <Textarea
              {...a('description')}
              rows={6}
              maxLength={5000}
              placeholder="Size, materials, condition details, what's included…"
              {...register('description')}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Category"
              htmlFor="p-categoryId"
              error={errors.categoryId?.message}
              required
            >
              <Select
                {...a('categoryId')}
                {...register('categoryId')}
                defaultValue={defaultValues?.categoryId ?? ''}
              >
                <option value="" disabled>
                  Select a category
                </option>
                {categories.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Condition"
              htmlFor="p-condition"
              error={errors.condition?.message}
              required
            >
              <Select {...a('condition')} {...register('condition')}>
                {PRODUCT_CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {CONDITION_LABELS[c]}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field
            label="Tags"
            htmlFor="p-tags"
            error={
              errors.tags?.message ??
              (Array.isArray(errors.tags) ? errors.tags.find(Boolean)?.message : undefined)
            }
            hint="Help buyers find your item (up to 10)"
          >
            <TagInput
              id="p-tags"
              value={tags}
              onChange={(v) => setValue('tags', v, { shouldDirty: true, shouldValidate: true })}
            />
          </Field>
        </div>
      </Card>

      <Card>
        <CardHeader title="Pricing & inventory" />
        <div className="grid gap-4 p-5 sm:grid-cols-3">
          <Field label="Price (₱)" htmlFor="p-price" error={errors.price?.message} required>
            <Input
              {...a('price')}
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              {...register('price')}
            />
          </Field>
          <Field
            label="Quantity in stock"
            htmlFor="p-quantity"
            error={errors.quantity?.message}
            required
          >
            <Input
              {...a('quantity')}
              type="number"
              inputMode="numeric"
              step="1"
              min="0"
              {...register('quantity')}
            />
          </Field>
          <Field
            label="Location"
            htmlFor="p-location"
            error={errors.location?.message}
            hint="Defaults to your store location"
          >
            <Input {...a('location')} placeholder="e.g. Davao City" {...register('location')} />
          </Field>
          <div className="sm:col-span-3">
            <Checkbox
              label="Active — visible to buyers in the marketplace"
              {...register('isActive')}
            />
          </div>
        </div>
      </Card>

      <div className="border-border bg-surface/95 sticky bottom-20 z-10 flex justify-end gap-2 rounded-xl border p-3 shadow-md backdrop-blur md:bottom-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          loading={isSubmitting}
          disabled={Boolean(defaultValues?.title) && !isDirty}
        >
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
