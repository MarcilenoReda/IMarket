import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { addressSchema, type AddressInput } from '@shared/schemas/user';
import type { AddressDTO } from '@shared/types';
import { applyServerErrors } from '@/lib/forms';
import { qk } from '@/lib/queryClient';
import { accountService } from '@/services/account';
import { Button, Checkbox, Field, Input, useToast } from '@/components/ui';
import { FormAlert } from '@/features/auth/AuthCard';

const FIELDS = [
  'label',
  'fullName',
  'phone',
  'line1',
  'line2',
  'city',
  'province',
  'postalCode',
  'country',
  'isDefault',
] as const;

export function AddressForm({
  address,
  onDone,
  onCancel,
}: {
  address?: AddressDTO;
  onDone: (a: AddressDTO) => void;
  onCancel?: () => void;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<AddressInput>({
    resolver: zodResolver(addressSchema),
    defaultValues: address
      ? { ...address, line2: address.line2 ?? '' }
      : { label: 'Home', country: 'PH', isDefault: false },
  });

  const save = useMutation({
    mutationFn: (values: AddressInput) =>
      address
        ? accountService.updateAddress(address.id, values)
        : accountService.createAddress(values),
    onSuccess: (a) => {
      void qc.invalidateQueries({ queryKey: qk.addresses });
      toast.success(address ? 'Address updated' : 'Address saved');
      onDone(a);
    },
    onError: (err) => setFormError(applyServerErrors(err, setError, FIELDS)),
  });

  const f = (name: (typeof FIELDS)[number]) => ({
    id: `addr-${name}`,
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': `addr-${name}-msg`,
    ...register(name),
  });

  return (
    <form onSubmit={handleSubmit((v) => save.mutate(v))} noValidate className="space-y-4">
      <FormAlert message={formError} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Label"
          htmlFor="addr-label"
          error={errors.label?.message}
          hint="e.g. Home, Office"
        >
          <Input {...f('label')} />
        </Field>
        <Field label="Full name" htmlFor="addr-fullName" error={errors.fullName?.message}>
          <Input autoComplete="name" {...f('fullName')} />
        </Field>
        <Field
          label="Phone"
          htmlFor="addr-phone"
          error={errors.phone?.message}
          className="sm:col-span-2"
        >
          <Input type="tel" autoComplete="tel" {...f('phone')} />
        </Field>
        <Field
          label="Address line 1"
          htmlFor="addr-line1"
          error={errors.line1?.message}
          className="sm:col-span-2"
        >
          <Input autoComplete="address-line1" {...f('line1')} />
        </Field>
        <Field
          label="Address line 2 (optional)"
          htmlFor="addr-line2"
          error={errors.line2?.message}
          className="sm:col-span-2"
        >
          <Input autoComplete="address-line2" {...f('line2')} />
        </Field>
        <Field label="City" htmlFor="addr-city" error={errors.city?.message}>
          <Input autoComplete="address-level2" {...f('city')} />
        </Field>
        <Field label="Province" htmlFor="addr-province" error={errors.province?.message}>
          <Input autoComplete="address-level1" {...f('province')} />
        </Field>
        <Field label="Postal code" htmlFor="addr-postalCode" error={errors.postalCode?.message}>
          <Input autoComplete="postal-code" {...f('postalCode')} />
        </Field>
        <Field
          label="Country"
          htmlFor="addr-country"
          error={errors.country?.message}
          hint="2-letter code"
        >
          <Input maxLength={2} autoComplete="country" {...f('country')} />
        </Field>
      </div>
      <Checkbox label="Set as default address" {...register('isDefault')} />
      <div className="flex justify-end gap-2 pt-2">
        {onCancel && (
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" loading={save.isPending}>
          {address ? 'Save changes' : 'Save address'}
        </Button>
      </div>
    </form>
  );
}

export function AddressText({
  a,
}: {
  a: Pick<
    AddressDTO,
    'fullName' | 'phone' | 'line1' | 'line2' | 'city' | 'province' | 'postalCode' | 'country'
  >;
}) {
  return (
    <address className="text-muted text-sm leading-relaxed not-italic">
      <span className="text-text font-medium">{a.fullName}</span> · {a.phone}
      <br />
      {a.line1}
      {a.line2 ? `, ${a.line2}` : ''}
      <br />
      {a.city}, {a.province} {a.postalCode}, {a.country}
    </address>
  );
}
