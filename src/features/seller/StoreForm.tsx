import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { becomeSellerSchema, type BecomeSellerInput } from '@shared/schemas/user';
import { applyServerErrors } from '@/lib/forms';
import { Button, Field, Input, Textarea } from '@/components/ui';
import { FormAlert } from '@/features/auth/AuthCard';

export function StoreForm({
  defaultValues,
  submitLabel,
  onSubmit,
}: {
  defaultValues?: Partial<BecomeSellerInput>;
  submitLabel: string;
  onSubmit: (v: BecomeSellerInput) => Promise<unknown>;
}) {
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<BecomeSellerInput>({
    resolver: zodResolver(becomeSellerSchema),
    defaultValues: { storeName: '', bio: '', location: '', ...defaultValues },
  });
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={handleSubmit(async (v) => {
        setFormError(null);
        try {
          await onSubmit(v);
        } catch (err) {
          setFormError(applyServerErrors(err, setError, ['storeName', 'bio', 'location']));
        }
      })}
    >
      <FormAlert message={formError} />
      <Field
        label="Store name"
        htmlFor="storeName"
        error={errors.storeName?.message}
        required
        hint="Shown on every listing. You can change it later."
      >
        <Input
          id="storeName"
          aria-invalid={Boolean(errors.storeName)}
          aria-describedby="storeName-msg"
          {...register('storeName')}
        />
      </Field>
      <Field
        label="Location"
        htmlFor="location"
        error={errors.location?.message}
        hint="City or area buyers can pick up from"
      >
        <Input
          id="location"
          placeholder="e.g. Davao City"
          aria-invalid={Boolean(errors.location)}
          aria-describedby="location-msg"
          {...register('location')}
        />
      </Field>
      <Field label="About your store" htmlFor="storeBio" error={errors.bio?.message}>
        <Textarea
          id="storeBio"
          rows={4}
          maxLength={1000}
          placeholder="What do you sell? How do you ship?"
          aria-invalid={Boolean(errors.bio)}
          aria-describedby="storeBio-msg"
          {...register('bio')}
        />
      </Field>
      <div className="flex justify-end">
        <Button type="submit" loading={isSubmitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
